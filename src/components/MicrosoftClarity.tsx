'use client';

import { useEffect } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { getClientLanguage } from '@/lib/i18n';

declare global {
  interface Window {
    clarity?: (...args: unknown[]) => void;
  }
}

const VALID_CLARITY_ID_RE = /^[a-zA-Z0-9_-]{4,40}$/;

function resolvePageType(pathname: string): string {
  if (pathname === '/') return 'home';
  if (pathname.startsWith('/onboarding') || pathname.startsWith('/setup')) return 'onboarding';
  if (pathname.startsWith('/dashboard')) return 'dashboard';
  if (pathname.startsWith('/store/')) return 'storefront';
  if (pathname.startsWith('/login') || pathname.startsWith('/signup')) return 'auth';
  return 'other';
}

/**
 * Loads Microsoft Clarity after hydration with strict route and PII safeguards.
 * Set NEXT_PUBLIC_CLARITY_ID in environment variables to enable session recordings.
 */
export default function MicrosoftClarity() {
  const pathname = usePathname() || '/';
  const rawId = process.env.NEXT_PUBLIC_CLARITY_ID?.trim() || '';
  const clarityId = VALID_CLARITY_ID_RE.test(rawId) ? rawId : '';
  const isAdminRoute = pathname.startsWith('/admin');

  useEffect(() => {
    if (!clarityId || isAdminRoute || typeof window === 'undefined' || typeof window.clarity !== 'function') {
      return;
    }

    const host = window.location.hostname;
    const env = host === 'localhost' || host === '127.0.0.1' ? 'local' : 'production';
    window.clarity('set', 'env', env);
    window.clarity('set', 'page_type', resolvePageType(pathname));
    window.clarity('set', 'locale', getClientLanguage());
  }, [clarityId, isAdminRoute, pathname]);

  if (!clarityId || isAdminRoute) {
    return null;
  }

  return (
    <Script
      id="microsoft-clarity"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",${JSON.stringify(clarityId)});`
      }}
    />
  );
}
