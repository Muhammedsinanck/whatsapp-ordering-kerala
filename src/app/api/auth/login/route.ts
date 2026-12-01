import { NextRequest, NextResponse } from 'next/server';
import { isAdminEmail } from '@/lib/accounts';
import { getUserByEmail } from '@/lib/db';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { attachSession, checkPassword, publicProfile } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const ipLimit = checkRateLimit(`login:ip:${ip}`, 10, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return rateLimitResponse(ipLimit.retryAfterSeconds, 'Too many sign-in attempts. Please wait a few minutes.');
    }

    const body = await request.json();
    const { email, password } = body;

    if (typeof email !== 'string' || !email.trim()) {
      return NextResponse.json({ error: 'Please enter your email' }, { status: 400 });
    }

    if (typeof password !== 'string' || !password || password.length > 128) {
      return NextResponse.json({ error: 'Please enter your password' }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    const emailLimit = checkRateLimit(`login:email:${cleanEmail}`, 6, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      return rateLimitResponse(emailLimit.retryAfterSeconds, 'Too many sign-in attempts for this email. Try again later.');
    }

    if (isAdminEmail(cleanEmail)) {
      return NextResponse.json({ error: 'Please sign in with Google for this account.' }, { status: 403 });
    }
    const user = await getUserByEmail(cleanEmail);

    if (!user || !checkPassword(password, user.password)) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const response = NextResponse.json({ success: true, user: publicProfile(user, false) });
    return attachSession(response, user, request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https');
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Authentication failed. Please try again.' }, { status: 500 });
  }
}
