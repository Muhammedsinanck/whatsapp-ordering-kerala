import { NextRequest, NextResponse } from 'next/server';
import { buildOAuthCorsHeaders, registerOAuthClient, type RegisterClientInput } from '@/lib/oauth21';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: buildOAuthCorsHeaders() });
}

export async function POST(request: NextRequest) {
  const cors = buildOAuthCorsHeaders();
  const ip = getClientIp(request);
  const limit = checkRateLimit(`oauth-register:${ip}`, 30, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'rate_limit_exceeded', error_description: 'Too many client registrations. Try again shortly.' },
      { status: 429, headers: { ...cors, 'Retry-After': String(limit.retryAfterSeconds), 'Cache-Control': 'no-store' } }
    );
  }

  let body: RegisterClientInput;
  try {
    body = (await request.json()) as RegisterClientInput;
  } catch {
    return NextResponse.json(
      { error: 'invalid_client_metadata', error_description: 'Request body must be valid JSON.' },
      { status: 400, headers: { ...cors, 'Cache-Control': 'no-store' } }
    );
  }

  const result = registerOAuthClient(body);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, error_description: result.error_description },
      { status: 400, headers: { ...cors, 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(result.response, {
    status: 201,
    headers: { ...cors, 'Cache-Control': 'no-store', Pragma: 'no-cache' }
  });
}
