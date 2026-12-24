import { NextRequest, NextResponse } from 'next/server';
import { buildOAuthCorsHeaders, revokeToken } from '@/lib/oauth21';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: buildOAuthCorsHeaders() });
}

export async function POST(request: NextRequest) {
  const cors = buildOAuthCorsHeaders();
  try {
    const contentType = (request.headers.get('content-type') || '').toLowerCase();
    let token = '';
    if (contentType.includes('application/json')) {
      const json = (await request.json()) as { token?: unknown };
      if (typeof json?.token === 'string') token = json.token.trim();
    } else {
      const params = new URLSearchParams(await request.text());
      token = (params.get('token') || '').trim();
    }
    if (token) {
      revokeToken(token);
    }
  } catch {
    // Per RFC 7009, always respond 200 OK even for unknown/malformed tokens
  }

  return new NextResponse(null, {
    status: 200,
    headers: { ...cors, 'Cache-Control': 'no-store' }
  });
}
