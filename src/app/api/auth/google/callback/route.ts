import { NextRequest, NextResponse } from 'next/server';
import { getUserByEmail, saveUser } from '@/lib/db';
import { attachSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import { isSafeOAuthAuthorizeNext } from '@/lib/oauth21';

// Handles redirect callback from Google OAuth 2.0
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');

  const proto = request.headers.get('x-forwarded-proto') || 'http';
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost:3000';
  const baseUrl = (process.env.KADALINK_DATA_DIR ? '' : process.env.NEXTAUTH_URL || process.env.APP_URL) || `${proto}://${host}`;
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  const expectedState = request.cookies.get('kadalink_oauth_state')?.value;
  if (!expectedState || expectedState !== searchParams.get('state')) {
    return NextResponse.redirect(`${baseUrl}/login?error=invalid_session`);
  }

  if (error || !code) {
    console.warn('Google OAuth error or missing code:', error);
    const nextCookie = request.cookies.get('kadalink_oauth_next')?.value;
    if (isSafeOAuthAuthorizeNext(nextCookie)) {
      const sep = nextCookie!.includes('?') ? '&' : '?';
      return NextResponse.redirect(
        `${baseUrl}${nextCookie}${sep}choose=1&error=${encodeURIComponent(error || 'Authorization was cancelled')}`
      );
    }
    return NextResponse.redirect(`${baseUrl}/login?error=${encodeURIComponent(error || 'Authorization was cancelled')}`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${baseUrl}/login?oauth_missing=true`);
  }

  try {
    // 1. Exchange authorization code for Google access token
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code'
      })
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      console.error('Google token exchange failed:', errText);
      return NextResponse.redirect(`${baseUrl}/login?error=token_exchange_failed`);
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;

    // 2. Fetch authenticated user profile from Google Userinfo API
    const userinfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    if (!userinfoRes.ok) {
      console.error('Failed to fetch userinfo from Google');
      return NextResponse.redirect(`${baseUrl}/login?error=userinfo_failed`);
    }

    const profile = await userinfoRes.json();
    const cleanEmail = profile.email?.toLowerCase().trim();

    if (!cleanEmail || profile.email_verified !== true) {
      return NextResponse.redirect(`${baseUrl}/login?error=no_email_provided`);
    }

    // 3. Find or register user in database
    const isOwnerAdmin = isAdminEmail(cleanEmail);
    let user = await getUserByEmail(cleanEmail);
    if (!user) {
      user = {
        id: `usr-google-${profile.sub || Date.now()}`,
        name: profile.name || cleanEmail.split('@')[0],
        email: cleanEmail,
        avatar: profile.picture || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(profile.name || cleanEmail)}`,
        role: isOwnerAdmin ? 'admin' : 'seller',
        createdAt: new Date().toISOString()
      };
      await saveUser(user);
    } else if (isOwnerAdmin && user.role !== 'admin') {
      user.role = 'admin';
      await saveUser(user);
    }

    // 4. Respect intent: preserve /oauth/authorize, /onboarding, or /dashboard?store=<slug>; otherwise return to /admin (admins) or safeNext
    const nextCookie = request.cookies.get('kadalink_oauth_next')?.value;
    const isSafeDashboardStore = Boolean(nextCookie && /^\/dashboard\?store=[a-zA-Z0-9_-]+$/.test(nextCookie));
    const isOAuthConsent = isSafeOAuthAuthorizeNext(nextCookie);
    const safeNext =
      nextCookie && (['/', '/onboarding', '/dashboard'].includes(nextCookie) || isSafeDashboardStore || isOAuthConsent)
        ? nextCookie
        : '/';
    const redirectUrl = isOAuthConsent
      ? `${baseUrl}${safeNext}`
      : (() => {
          const destination =
            safeNext === '/onboarding' || isSafeDashboardStore ? safeNext : isOwnerAdmin ? '/admin' : safeNext;
          const separator = destination.includes('?') ? '&' : '?';
          return `${baseUrl}${destination}${separator}auth=google_success`;
        })();

    const response = NextResponse.redirect(redirectUrl);
    response.cookies.delete('kadalink_oauth_state');
    response.cookies.delete('kadalink_oauth_next');
    return attachSession(response, user, proto === 'https', true);
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    return NextResponse.redirect(`${baseUrl}/login?error=oauth_internal_error`);
  }
}
