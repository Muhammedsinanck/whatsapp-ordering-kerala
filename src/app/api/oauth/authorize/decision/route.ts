import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import {
  getMcpResourceUrl,
  getPublicOrigin,
  issueAuthorizationCode,
  parseScopes,
  resolveOAuthClient,
  verifyConsentCsrf
} from '@/lib/oauth21';

export const dynamic = 'force-dynamic';

interface DecisionPayload {
  decision?: string;
  csrf?: string;
  client_id?: string;
  redirect_uri?: string;
  state?: string;
  scope?: string;
  code_challenge?: string;
  code_challenge_method?: string;
  resource?: string;
}

async function readPayload(request: NextRequest): Promise<DecisionPayload> {
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json')) {
    return (await request.json()) as DecisionPayload;
  }
  const params = new URLSearchParams(await request.text());
  return {
    decision: params.get('decision') || undefined,
    csrf: params.get('csrf') || undefined,
    client_id: params.get('client_id') || undefined,
    redirect_uri: params.get('redirect_uri') || undefined,
    state: params.get('state') || undefined,
    scope: params.get('scope') || undefined,
    code_challenge: params.get('code_challenge') || undefined,
    code_challenge_method: params.get('code_challenge_method') || undefined,
    resource: params.get('resource') || undefined
  };
}

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Please sign in to authorize this app.' }, { status: 401 });
  }

  let body: DecisionPayload;
  try {
    body = await readPayload(request);
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const csrf = typeof body.csrf === 'string' ? body.csrf.trim() : '';
  if (!verifyConsentCsrf(csrf, session.email)) {
    return NextResponse.json({ error: 'Your approval session expired. Please refresh and try again.' }, { status: 403 });
  }

  const clientId = typeof body.client_id === 'string' ? body.client_id.trim() : '';
  const redirectUri = typeof body.redirect_uri === 'string' ? body.redirect_uri.trim() : '';
  const codeChallenge = typeof body.code_challenge === 'string' ? body.code_challenge.trim() : '';
  const codeChallengeMethod = typeof body.code_challenge_method === 'string' ? body.code_challenge_method.trim() : '';
  const state = typeof body.state === 'string' ? body.state : '';

  if (!clientId || !redirectUri) {
    return NextResponse.json({ error: 'Missing client_id or redirect_uri.' }, { status: 400 });
  }

  const client = await resolveOAuthClient(clientId);
  if (!client || !client.redirect_uris.includes(redirectUri)) {
    return NextResponse.json({ error: 'Unknown client or unapproved redirect_uri.' }, { status: 400 });
  }

  if (codeChallengeMethod !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) {
    return NextResponse.json({ error: 'PKCE S256 code_challenge is required.' }, { status: 400 });
  }

  const target = new URL(redirectUri);

  if (body.decision !== 'allow') {
    target.searchParams.set('error', 'access_denied');
    target.searchParams.set('error_description', 'Seller denied authorization.');
    if (state) target.searchParams.set('state', state);
    return NextResponse.json({ redirectTo: target.toString() }, { status: 200 });
  }

  const origin = getPublicOrigin(request);
  const canonicalResource = getMcpResourceUrl(origin);
  let resource = canonicalResource;
  if (typeof body.resource === 'string' && body.resource.trim()) {
    const rawResource = body.resource.trim();
    try {
      const parsedResource = new URL(rawResource);
      const parsedOrigin = new URL(origin);
      const normalizedPath = parsedResource.pathname.replace(/\/+$/, '');
      if (
        parsedResource.origin !== parsedOrigin.origin ||
        (normalizedPath && normalizedPath !== '/api/mcp' && normalizedPath !== '/api/mcp/public')
      ) {
        return NextResponse.json({ error: 'Invalid OAuth resource indicator.' }, { status: 400 });
      }
      resource = normalizedPath === '/api/mcp/public' ? `${parsedOrigin.origin}/api/mcp/public` : canonicalResource;
    } catch {
      return NextResponse.json({ error: 'Invalid OAuth resource indicator.' }, { status: 400 });
    }
  }
  const scopes = parseScopes(body.scope);

  const code = issueAuthorizationCode({
    clientId: client.client_id,
    redirectUri,
    codeChallenge,
    codeChallengeMethod: 'S256',
    email: session.email,
    role: session.role,
    scopes,
    resource
  });

  target.searchParams.set('code', code);
  if (state) target.searchParams.set('state', state);

  return NextResponse.json(
    { redirectTo: target.toString() },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
