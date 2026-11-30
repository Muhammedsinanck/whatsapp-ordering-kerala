import { NextRequest, NextResponse } from 'next/server';
import { isAdminEmail } from '@/lib/accounts';
import { getUserByEmail, saveUser } from '@/lib/db';
import { attachSession, checkPassword, hashPassword, publicProfile } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (typeof email !== 'string' || !email.trim()) {
      return NextResponse.json({ error: 'Please enter your email' }, { status: 400 });
    }

    if (typeof password !== 'string' || !password || password.length > 128) {
      return NextResponse.json({ error: 'Please enter your password' }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    if (isAdminEmail(cleanEmail)) {
      return NextResponse.json({ error: 'Please sign in with Google for this account.' }, { status: 403 });
    }
    const user = await getUserByEmail(cleanEmail);

    if (!user) {
      return NextResponse.json(
        { error: 'No account found with this email. Please check or sign up.' },
        { status: 404 }
      );
    }

    if (!checkPassword(password, user.password)) {
      return NextResponse.json({ error: 'Incorrect password. Please try again.' }, { status: 401 });
    }

    if (!user.password!.startsWith('scrypt:')) {
      await saveUser({ ...user, password: hashPassword(password) });
    }
    const response = NextResponse.json({ success: true, user: publicProfile(user, false) });
    return attachSession(response, user, request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https');
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Authentication failed. Please try again.' }, { status: 500 });
  }
}
