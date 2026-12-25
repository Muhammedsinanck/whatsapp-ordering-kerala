import { NextRequest, NextResponse } from 'next/server';
import {
  buildOAuthCorsHeaders,
  consumeAuthorizationCode,
  consumeRefreshToken,
  readAuthorizationCode,
  getMcpResourceUrl,
  getPublicOrigin,
  issueTokenPair,
  parseScopes,
  resolveOAuthClient,
  verifyClientSecret,
  verifyPkceS256,
  verifyRefreshToken
} from '@/lib/oauth21';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

function tokenError(error: string, errorDescription: string, status = 400) {
  return NextResponse.json(
    { error, error_description: errorDescription },
    {
      status,
      headers: {
        ...buildOAuthCorsHeaders(),
        'Cache-Control': 'no-store',
        Pragma: 'no-cache'
      }
    }
  );
}

async function parseTokenBody(request: NextRequest): Promise<Record<string, string>> {
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json')) {
    const json = (await request.json()) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(json || {})) {
      if (typeof v === 'string') out[k] = v;
    }
    return out;
  }

  const text = await request.text();
  const params = new URLSearchParams(text);
  const out: Record<string, string> = {};
  params.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

function readBasicAuth(request: NextRequest): { clientId?: string; clientSecret?: string } {
  const header = request.headers.get('authorization') || '';
  if (!header.toLowerCase().startsWith('basic ')) return {};
  try {
    const decoded = Buffer.from(header.slice(6).trim(), 'base64').toString('utf8');
    const sep = decoded.indexOf(':');
    if (sep < 0) return {};
    return {
      clientId: decodeURIComponent(decoded.slice(0, sep)),
      clientSecret: decodeURIComponent(decoded.slice(sep + 1))
    };
  } catch {
    return {};
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: buildOAuthCorsHeaders() });
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`oauth-token:${ip}`, 60, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'rate_limit_exceeded', error_description: 'Too many token requests. Please wait.' },
      {
        status: 429,
        headers: {
          ...buildOAuthCorsHeaders(),
          'Retry-After': String(limit.retryAfterSeconds),
          'Cache-Control': 'no-store'
        }
      }
    );
  }

  let body: Record<string, string>;
  try {
    body = await parseTokenBody(request);
  } catch {
    return tokenError('invalid_request', 'Could not parse token request body.');
  }

  const basic = readBasicAuth(request);
  const clientId = (basic.clientId || body.client_id || '').trim();
  const clientSecret = basic.clientSecret ?? body.client_secret ?? '';
  const grantType = (body.grant_type || '').trim();

  if (!clientId) {
    return tokenError('invalid_client', 'Missing client_id.', 401);
  }

  const client = await resolveOAuthClient(clientId);
  if (!client) {
    return tokenError('invalid_client', 'Unknown or invalid client_id.', 401);
  }

  if (!verifyClientSecret(client, clientSecret)) {
    return tokenError('invalid_client', 'Invalid client authentication.', 401);
  }

  const origin = getPublicOrigin(request);
  const defaultResource = getMcpResourceUrl(origin);

  if (grantType === 'authorization_code') {
    const code = (body.code || '').trim();
    const redirectUri = (body.redirect_uri || '').trim();
    const codeVerifier = (body.code_verifier || '').trim();

    if (!code || !codeVerifier) {
      return tokenError('invalid_request', 'code and code_verifier are required.');
    }

    const record = readAuthorizationCode(code);
    if (!record) {
      return tokenError('invalid_grant', 'Authorization code is invalid, expired, or already used.');
    }

    if (record.clientId !== client.client_id) {
      return tokenError('invalid_grant', 'Authorization code was issued to a different client.');
    }

    if (redirectUri && record.redirectUri !== redirectUri) {
      return tokenError('invalid_grant', 'redirect_uri does not match the authorization request.');
    }

    if (!verifyPkceS256(codeVerifier, record.codeChallenge)) {
      return tokenError('invalid_grant', 'PKCE code_verifier validation failed.');
    }

    try {
      if (!(await consumeAuthorizationCode(code))) {
        return tokenError('invalid_grant', 'Authorization code is invalid, expired, or already used.');
      }
    } catch {
      return tokenError('temporarily_unavailable', 'Authorization service temporarily unavailable.', 503);
    }

    const tokens = issueTokenPair({
      clientId: record.clientId,
      email: record.email,
      role: record.role,
      scopes: record.scopes,
      resource: record.resource || defaultResource
    });

    return NextResponse.json(tokens, {
      status: 200,
      headers: {
        ...buildOAuthCorsHeaders(),
        'Cache-Control': 'no-store',
        Pragma: 'no-cache'
      }
    });
  }

  if (grantType === 'refresh_token') {
    const refreshToken = (body.refresh_token || '').trim();
    if (!refreshToken) {
      return tokenError('invalid_request', 'refresh_token is required.');
    }

    let record;
    try {
      record = await verifyRefreshToken(refreshToken);
    } catch {
      return tokenError('temporarily_unavailable', 'Authorization service temporarily unavailable.', 503);
    }
    if (!record) {
      return tokenError('invalid_grant', 'Refresh token is invalid, expired, or revoked.');
    }

    if (record.clientId !== client.client_id) {
      return tokenError('invalid_grant', 'Refresh token was issued to a different client.');
    }

    const requestedScopes = body.scope ? parseScopes(body.scope) : record.scopes;
    const allowedScopes = requestedScopes.filter((s) => record.scopes.includes(s));
    const scopes = allowedScopes.length > 0 ? allowedScopes : record.scopes;

    try {
      if (!(await consumeRefreshToken(refreshToken))) {
        return tokenError('invalid_grant', 'Refresh token is invalid, expired, or revoked.');
      }
    } catch {
      return tokenError('temporarily_unavailable', 'Authorization service temporarily unavailable.', 503);
    }

    const tokens = issueTokenPair({
      clientId: record.clientId,
      email: record.email,
      role: record.role,
      scopes,
      resource: record.resource || defaultResource
    });

    return NextResponse.json(tokens, {
      status: 200,
      headers: {
        ...buildOAuthCorsHeaders(),
        'Cache-Control': 'no-store',
        Pragma: 'no-cache'
      }
    });
  }

  return tokenError('unsupported_grant_type', 'Supported grant types are authorization_code and refresh_token.');
}
