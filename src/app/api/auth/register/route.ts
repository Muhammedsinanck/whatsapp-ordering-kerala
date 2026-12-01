import { NextRequest, NextResponse } from 'next/server';
import { getUserByEmail, saveUser } from '@/lib/db';
import { User } from '@/types';
import { isAdminEmail } from '@/lib/accounts';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { attachSession, hashPassword, publicProfile } from '@/lib/session';
import { normalizePhone } from '@/lib/commerce';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`register:ip:${ip}`, 5, 60 * 60 * 1000);
    if (!limit.allowed) {
      return rateLimitResponse(limit.retryAfterSeconds, 'Too many sign-up attempts. Please try again later.');
    }

    const body = await request.json();
    const { name, email, password, phone, locale } = body;

    if (typeof name !== 'string' || !name.trim() || name.length > 120) {
      return NextResponse.json({ error: 'Please enter your name' }, { status: 400 });
    }

    if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
    }

    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { error: 'Password must be between 8 and 128 characters long' },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    if (isAdminEmail(cleanEmail)) {
      return NextResponse.json({ error: 'Please sign in with Google for this account.' }, { status: 403 });
    }
    const existing = await getUserByEmail(cleanEmail);

    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please log in.' },
        { status: 409 }
      );
    }

    const newUser: User = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      email: cleanEmail,
      businessWhatsapp: typeof phone === 'string' ? normalizePhone(phone) || undefined : undefined,
      locale: ['en','ml','hi','ar'].includes(locale) ? locale : undefined,
      password: hashPassword(password),
      avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name.trim())}`,
      createdAt: new Date().toISOString()
    };

    await saveUser(newUser);

    const response = NextResponse.json({ success: true, user: publicProfile(newUser, false) }, { status: 201 });
    return attachSession(response, newUser, request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https');
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: 'Failed to create account. Please try again.' }, { status: 500 });
  }
}
