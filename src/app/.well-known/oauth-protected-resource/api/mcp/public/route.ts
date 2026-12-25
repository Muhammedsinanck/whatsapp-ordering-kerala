import { NextRequest, NextResponse } from 'next/server';
import {
  buildOAuthCorsHeaders,
  buildProtectedResourceMetadata,
  getPublicOrigin
} from '@/lib/oauth21';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: buildOAuthCorsHeaders() });
}

export async function GET(request: NextRequest) {
  const origin = getPublicOrigin(request);
  return NextResponse.json(buildProtectedResourceMetadata(origin, '/api/mcp/public'), {
    status: 200,
    headers: {
      ...buildOAuthCorsHeaders(),
      'Cache-Control': 'public, max-age=300'
    }
  });
}
