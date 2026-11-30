import { NextRequest, NextResponse } from 'next/server';
import { getUserByEmail } from '@/lib/db';
import { PROFILE_COOKIE, SESSION_COOKIE, publicProfile, readSession } from '@/lib/session';

export async function GET(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  const user = session && await getUserByEmail(session.email);
  return NextResponse.json({ user: user ? publicProfile(user, session.role === 'admin') : null });
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.delete(SESSION_COOKIE);
  response.cookies.delete(PROFILE_COOKIE);
  return response;
}
