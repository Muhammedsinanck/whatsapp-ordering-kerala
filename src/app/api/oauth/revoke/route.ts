import { NextRequest, NextResponse } from 'next/server';
import { buildOAuthCorsHeaders, revokeToken } from '@/lib/oauth21';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: buildOAuthCorsHeaders() });
}

export async function POST(request: NextRequest) {
  const cors = buildOAuthCorsHeaders();
  let token = '';
  try {
    const contentType = (request.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('application/json')) {
      const json = (await request.json()) as { token?: unknown };
      if (typeof json?.token === 'string') token = json.token.trim();
    } else {
      const params = new URLSearchParams(await request.text());
      token = (params.get('token') || '').trim();
    }
  } catch {
    // Unknown/malformed tokens intentionally return HTTP 200.
  }
  if (token) {
    try {
      await revokeToken(token);
    } catch {
      // Do not report successful revocation when the durable state store is unavailable.
      return NextResponse.json(
        { error: 'temporarily_unavailable' },
        { status: 503, headers: { ...cors, 'Cache-Control': 'no-store' } }
      );
    }
  }

  return new NextResponse(null, {
    status: 200,
    headers: { ...cors, 'Cache-Control': 'no-store' }
  });
}
