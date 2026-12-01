import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import type { User } from '@/types';
import { isAdminEmail } from './accounts';

const lifetime = 30 * 24 * 60 * 60;
const localSecret = randomBytes(32).toString('hex');
export const SESSION_COOKIE = 'kadalink_identity';
export const PROFILE_COOKIE = 'kadalink_user_session';

type Identity = { email: string; role: 'admin' | 'seller'; expires: number };

function signature(value: string) {
  const secret = process.env.KADALINK_SESSION_SECRET || process.env.GOOGLE_CLIENT_SECRET
    || (!process.env.VERCEL ? localSecret : '');
  if (!secret) throw new Error('Set KADALINK_SESSION_SECRET to enable account sessions');
  return createHmac('sha256', secret).update('kadalink-session:' + value).digest('base64url');
}

export function readSession(token?: string): Identity | null {
  if (!token) return null;
  try {
    const segments = token.split('.');
    if (segments.length !== 2) return null;
    const [data, signed] = segments;
    const expected = Buffer.from(signature(data));
    const actual = Buffer.from(signed);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    const identity = JSON.parse(Buffer.from(data, 'base64url').toString()) as Identity;
    return identity.expires > Date.now() ? identity : null;
  } catch {
    return null;
  }
}

export function publicProfile(user: User, admin: boolean): User {
  const { id, email, name, avatar, phone, businessWhatsapp, locale } = user;
  return { id, email, name, avatar, phone, businessWhatsapp, locale, role: admin ? 'admin' : 'seller' };
}

export function attachSession(response: NextResponse, user: User, secure: boolean, verified = false) {
  const profile = publicProfile(user, verified && isAdminEmail(user.email));
  const identity: Identity = { email: profile.email, role: profile.role!, expires: Date.now() + lifetime * 1000 };
  const data = Buffer.from(JSON.stringify(identity)).toString('base64url');
  const options = { path: '/', maxAge: lifetime, sameSite: 'lax' as const, secure };
  response.cookies.set(SESSION_COOKIE, data + '.' + signature(data), { ...options, httpOnly: true });
  response.cookies.set(PROFILE_COOKIE, JSON.stringify(profile), options);
  return response;
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return 'scrypt:' + salt + ':' + scryptSync(password, salt, 64).toString('hex');
}

export function checkPassword(password: string, stored?: string) {
  if (!stored || !stored.startsWith('scrypt:')) return false;
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [, salt, encoded] = parts;
  if (!salt || !encoded) return false;
  const expected = Buffer.from(encoded, 'hex');
  return expected.length === 64 && timingSafeEqual(expected, scryptSync(password, salt, 64));
}
