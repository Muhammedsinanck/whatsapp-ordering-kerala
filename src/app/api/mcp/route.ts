import { NextRequest, NextResponse } from 'next/server';
import {
  InsufficientScopeError,
  MCP_SUPPORTED_PROTOCOL_VERSIONS,
  handleMcpJsonRpc,
  type JsonRpcRequest,
  type JsonRpcResponse
} from '@/lib/mcp-seller-server';
import {
  buildOAuthCorsHeaders,
  buildWwwAuthenticateHeader,
  getMcpResourceUrl,
  getPublicOrigin,
  verifyAccessToken
} from '@/lib/oauth21';
import { checkRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: buildOAuthCorsHeaders()
  });
}

export async function GET(request: NextRequest) {
  const origin = getPublicOrigin(request);
  const authHeader = request.headers.get('authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return unauthorized(origin);
  }
  const token = authHeader.slice(7).trim();
  const resourceUrl = getMcpResourceUrl(origin);
  let verified;
  try {
    verified = await verifyAccessToken(token, resourceUrl);
  } catch {
    return authUnavailable();
  }
  if (!verified) {
    return unauthorized(origin, 'invalid_token', 'Access token is invalid or expired.');
  }
  return new NextResponse('Method Not Allowed. Use POST for Streamable HTTP MCP requests.', {
    status: 405,
    headers: {
      ...buildOAuthCorsHeaders(),
      Allow: 'POST, OPTIONS, DELETE'
    }
  });
}

export async function DELETE() {
  return new NextResponse(null, {
    status: 204,
    headers: buildOAuthCorsHeaders()
  });
}

function authUnavailable() {
  return NextResponse.json(
    { jsonrpc: '2.0', id: null, error: { code: -32003, message: 'Authorization service temporarily unavailable.' } },
    { status: 503, headers: { ...buildOAuthCorsHeaders(), 'Cache-Control': 'no-store' } }
  );
}

function unauthorized(origin: string, error?: string, description?: string) {
  return NextResponse.json(
    {
      jsonrpc: '2.0',
      id: null,
      error: {
        code: -32001,
        message: description || 'Bearer access token required.'
      }
    },
    {
      status: 401,
      headers: {
        ...buildOAuthCorsHeaders(),
        'WWW-Authenticate': buildWwwAuthenticateHeader(origin, {
          error,
          errorDescription: description
        }),
        'Cache-Control': 'no-store'
      }
    }
  );
}

function formatMcpResponse(
  request: NextRequest,
  payload: JsonRpcResponse | JsonRpcResponse[],
  protocolVersion: string
) {
  const accept = (request.headers.get('accept') || '').toLowerCase();
  const baseHeaders: Record<string, string> = {
    ...buildOAuthCorsHeaders(),
    'MCP-Protocol-Version': protocolVersion,
    'Cache-Control': 'no-store'
  };

  if (accept.includes('text/event-stream') && !accept.includes('application/json')) {
    const body = `event: message\ndata: ${JSON.stringify(payload)}\n\n`;
    return new NextResponse(body, {
      status: 200,
      headers: {
        ...baseHeaders,
        'Content-Type': 'text/event-stream; charset=utf-8'
      }
    });
  }

  return NextResponse.json(payload, {
    status: 200,
    headers: baseHeaders
  });
}

export async function POST(request: NextRequest) {
  const origin = getPublicOrigin(request);
  const authHeader = request.headers.get('authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return unauthorized(origin);
  }

  const token = authHeader.slice(7).trim();
  const resourceUrl = getMcpResourceUrl(origin);
  let verified;
  try {
    verified = await verifyAccessToken(token, resourceUrl);
  } catch {
    return authUnavailable();
  }
  if (!verified) {
    return unauthorized(origin, 'invalid_token', 'Access token is invalid or expired.');
  }

  const rate = checkRateLimit(`mcp:${verified.email}`, 120, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32029, message: 'Rate limit exceeded. Please wait a moment.' }
      },
      {
        status: 429,
        headers: {
          ...buildOAuthCorsHeaders(),
          'Retry-After': String(rate.retryAfterSeconds),
          'Cache-Control': 'no-store'
        }
      }
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error: invalid JSON payload.' }
      },
      { status: 400, headers: buildOAuthCorsHeaders() }
    );
  }

  const authContext = {
    email: verified.email,
    role: verified.role,
    scopes: verified.scopes,
    origin
  };

  let protocolVersion = request.headers.get('mcp-protocol-version')?.trim() || MCP_SUPPORTED_PROTOCOL_VERSIONS[0];

  try {
    if (Array.isArray(parsedBody)) {
      if (parsedBody.length === 0) {
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32600, message: 'Invalid empty batch request.' }
          },
          { status: 400, headers: buildOAuthCorsHeaders() }
        );
      }

      const responses: JsonRpcResponse[] = [];
      for (const item of parsedBody.slice(0, 20)) {
        const result = await handleMcpJsonRpc(item as JsonRpcRequest, authContext);
        if (result.protocolVersion) protocolVersion = result.protocolVersion;
        if (result.response) responses.push(result.response);
      }

      if (responses.length === 0) {
        return new NextResponse(null, { status: 202, headers: buildOAuthCorsHeaders() });
      }
      return formatMcpResponse(request, responses, protocolVersion);
    }

    const result = await handleMcpJsonRpc(parsedBody as JsonRpcRequest, authContext);
    if (result.protocolVersion) protocolVersion = result.protocolVersion;
    if (!result.response) {
      return new NextResponse(null, { status: 202, headers: buildOAuthCorsHeaders() });
    }
    return formatMcpResponse(request, result.response, protocolVersion);
  } catch (err) {
    if (err instanceof InsufficientScopeError) {
      return NextResponse.json(
        {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32003, message: err.message }
        },
        {
          status: 403,
          headers: {
            ...buildOAuthCorsHeaders(),
            'WWW-Authenticate': buildWwwAuthenticateHeader(origin, {
              error: 'insufficient_scope',
              errorDescription: err.message,
              scope: err.requiredScope
            }),
            'Cache-Control': 'no-store'
          }
        }
      );
    }

    console.error('MCP request error:', err);
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32603, message: 'Internal server error.' }
      },
      { status: 500, headers: buildOAuthCorsHeaders() }
    );
  }
}
