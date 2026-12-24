import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { isSafeOAuthAuthorizeNext } from '@/lib/oauth21';

// Initiates Google OAuth 2.0 flow
export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  const proto = request.headers.get('x-forwarded-proto') || 'http';
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost:3000';
  const baseUrl = (process.env.KADALINK_DATA_DIR ? '' : process.env.NEXTAUTH_URL || process.env.APP_URL) || `${proto}://${host}`;
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${baseUrl}/login?oauth_missing=true`);
  }

  const googleAuthUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  googleAuthUrl.searchParams.set('client_id', clientId);
  googleAuthUrl.searchParams.set('redirect_uri', redirectUri);
  googleAuthUrl.searchParams.set('response_type', 'code');
  googleAuthUrl.searchParams.set('scope', 'openid email profile');
  googleAuthUrl.searchParams.set('access_type', 'offline');
  googleAuthUrl.searchParams.set('prompt', 'select_account');

  const { searchParams } = new URL(request.url);
  const requestedNext = searchParams.get('next') || '/';
  const isSafeDashboardStore = /^\/dashboard\?store=[a-zA-Z0-9_-]+$/.test(requestedNext);
  const safeNext =
    ['/', '/onboarding', '/dashboard'].includes(requestedNext) ||
    isSafeDashboardStore ||
    isSafeOAuthAuthorizeNext(requestedNext)
      ? requestedNext
      : '/';

  const state = randomBytes(32).toString('base64url');
  googleAuthUrl.searchParams.set('state', state);
  const response = NextResponse.redirect(googleAuthUrl.toString());
  const cookieOpts = { httpOnly: true, sameSite: 'lax' as const, secure: proto === 'https', maxAge: 600, path: '/' };
  response.cookies.set('kadalink_oauth_state', state, cookieOpts);
  response.cookies.set('kadalink_oauth_next', safeNext, cookieOpts);
  return response;
}
