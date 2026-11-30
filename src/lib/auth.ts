'use client';

import type { GoogleUser } from '@/types';
import { isAdminEmail } from './accounts';

export function getStoredUser(): GoogleUser | null {
  if (typeof document === 'undefined') return null;
  try {
    const profile = document.cookie.match(/(?:^|; )kadalink_user_session=([^;]+)/)?.[1];
    return profile ? JSON.parse(decodeURIComponent(profile)) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: GoogleUser): void {
  document.cookie = 'kadalink_user_session=' + encodeURIComponent(JSON.stringify(user)) +
    '; Path=/; max-age=2592000; SameSite=Lax';
  window.dispatchEvent(new Event('auth-state-changed'));
}

export async function clearStoredUser() {
  await fetch('/api/auth/session', { method: 'DELETE' });
  window.dispatchEvent(new Event('auth-state-changed'));
}

export function isPlatformAdmin(user: GoogleUser | null): boolean {
  return user?.role === 'admin' && isAdminEmail(user.email);
}
