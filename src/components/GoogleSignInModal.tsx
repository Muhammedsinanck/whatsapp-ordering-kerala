'use client';

import Link from 'next/link';
import { useLanguage, TRANSLATIONS } from '@/lib/i18n';
import { DASHBOARD_COPY } from '@/lib/dashboard-copy';
import type { GoogleUser } from '@/types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user: GoogleUser) => void;
  nextPath?: string;
}

export default function GoogleSignInModal({ isOpen, onClose, nextPath = '/' }: Props) {
  const { lang, isRTL } = useLanguage();
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const d = DASHBOARD_COPY[lang] || DASHBOARD_COPY.en;

  if (!isOpen) return null;

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 backdrop-blur-xs p-4">
      <section aria-label={t.sellerLogin} role="dialog" aria-modal="true" className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900">{t.sellerLogin}</h2>
          <button
            type="button"
            data-ai-target="btn-signin-modal-close"
            data-ai-action="Close Google sign-in modal"
            onClick={onClose}
            className="min-h-11 px-3 text-sm text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
          >
            ✕
          </button>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">{d.ownerLoginSub}</p>
        <Link
          href={`/api/auth/google?next=${encodeURIComponent(nextPath)}`}
          data-ai-target="link-google-signin"
          data-ai-action="Sign in with Google account"
          className="flex items-center justify-center gap-2.5 rounded-xl border-2 border-slate-200 hover:border-emerald-600 bg-white hover:bg-slate-50 p-3 text-center font-bold text-xs text-slate-800 shadow-xs hover:shadow-sm transition-all"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          <span>{d.continueGoogle}</span>
        </Link>
        <p className="text-[11px] text-center text-slate-400">🔒 Google OAuth 2.0</p>
      </section>
    </div>
  );
}
