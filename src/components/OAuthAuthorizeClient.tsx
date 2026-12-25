'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  LogOut,
  MessageCircle,
  PencilLine,
  ShieldCheck
} from 'lucide-react';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { clearStoredUser } from '@/lib/auth';
import { useLocalizedCopy } from '@/lib/i18n';
import { OAUTH_COPY } from '@/lib/v1-copy';
import type { OAuthScope } from '@/lib/oauth21';

interface OAuthUserSummary {
  name: string;
  email: string;
  avatar: string;
}

interface OAuthAuthorizeClientProps {
  valid: boolean;
  invalidReason?: string;
  currentUser: OAuthUserSummary | null;
  clientName?: string;
  callbackHost?: string;
  scopes?: OAuthScope[];
  csrfToken?: string;
  returnPath?: string;
  initialError?: string;
  params?: {
    client_id: string;
    redirect_uri: string;
    state: string;
    scope: string;
    code_challenge: string;
    code_challenge_method: string;
    resource: string;
  };
}

export default function OAuthAuthorizeClient({
  valid,
  invalidReason,
  currentUser,
  clientName,
  callbackHost,
  scopes = [],
  csrfToken,
  returnPath,
  initialError,
  params
}: OAuthAuthorizeClientProps) {
  const { copy: c, isRTL } = useLocalizedCopy(OAUTH_COPY);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError || '');
  const [submitting, setSubmitting] = useState(false);

  const handleDecision = async (decision: 'allow' | 'deny') => {
    if (!params || !csrfToken) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/oauth/authorize/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          csrf: csrfToken,
          ...params
        })
      });
      const data = (await res.json()) as { redirectTo?: string; error?: string };
      if (!res.ok || !data.redirectTo) {
        setError(data.error || c.actionFailed);
        setSubmitting(false);
        return;
      }
      window.location.href = data.redirectTo;
    } catch {
      setError(c.actionFailed);
      setSubmitting(false);
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || c.actionFailed);
        setSubmitting(false);
        return;
      }
      window.location.reload();
    } catch {
      setError(c.actionFailed);
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = () => {
    const next = returnPath ? encodeURIComponent(returnPath) : encodeURIComponent('/dashboard');
    window.location.href = `/api/auth/google?next=${next}`;
  };

  const handleSwitchAccount = async () => {
    setSubmitting(true);
    try {
      await clearStoredUser();
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('choose', '1');
      nextUrl.searchParams.delete('error');
      window.location.href = nextUrl.toString();
    } catch {
      setSubmitting(false);
    }
  };

  const hasRead = scopes.includes('seller:read') || scopes.includes('seller:write');
  const hasWrite = scopes.includes('seller:write');

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <Link
            href="/"
            data-ai-target="nav-oauth-brand-home"
            data-ai-action="Go to KadaLink Home page"
            className="flex items-center gap-2 shrink-0"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-sm">
              <MessageCircle className="w-4 h-4 fill-white" />
            </div>
            <span className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight">
              Kada<span className="text-emerald-600">Link</span>
            </span>
          </Link>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="max-w-md w-full mx-auto p-4 my-6 sm:my-10">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-5 sm:p-7 space-y-5">
          {!valid ? (
            <div className="text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-lg font-extrabold text-slate-900">{c.invalidRequestTitle}</h1>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {invalidReason || c.invalidRequestFallback}
                </p>
              </div>
              <Link
                href="/"
                data-ai-target="link-oauth-invalid-home"
                data-ai-action="Return to KadaLink Home page"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
              >
                {c.backHome}
              </Link>
            </div>
          ) : (
            <>
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h1 className="text-xl font-black text-slate-900 tracking-tight">{c.title}</h1>
                <p className="text-xs text-slate-600 leading-relaxed">{c.subtitle}</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500 font-medium">{c.requestingApp}</span>
                  <span className="font-bold text-slate-900 break-all">{clientName}</span>
                </div>
                {callbackHost && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500 font-medium">{c.callbackHost}</span>
                    <span className="font-mono text-[11px] text-slate-700 break-all">{callbackHost}</span>
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {currentUser ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={currentUser.avatar}
                        alt={currentUser.name}
                        className="w-9 h-9 rounded-full object-cover border border-white shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                          {c.signedInAs}
                        </div>
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {currentUser.name}
                        </div>
                        <div className="text-[11px] text-slate-600 font-mono truncate">
                          {currentUser.email}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      data-ai-target="btn-oauth-switch-account"
                      data-ai-action="Sign out and switch seller account"
                      onClick={handleSwitchAccount}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 whitespace-nowrap shrink-0"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>{c.switchAccountBtn}</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <h2 className="text-xs font-extrabold text-slate-800">{c.permissionsHeading}</h2>
                    {hasRead && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3">
                        <Eye className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-slate-900">{c.scopeReadTitle}</div>
                          <div className="text-[11px] text-slate-600 leading-relaxed">{c.scopeReadDesc}</div>
                        </div>
                      </div>
                    )}
                    {hasWrite && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                        <PencilLine className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-slate-900">{c.scopeWriteTitle}</div>
                          <div className="text-[11px] text-slate-600 leading-relaxed">{c.scopeWriteDesc}</div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={submitting}
                      data-ai-target="btn-oauth-deny"
                      data-ai-action="Cancel MCP authorization request"
                      onClick={() => handleDecision('deny')}
                      className="flex-1 min-w-[110px] py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors disabled:opacity-60"
                    >
                      {c.denyBtn}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      data-ai-target="btn-oauth-allow"
                      data-ai-action="Approve MCP access to seller account"
                      onClick={() => handleDecision('allow')}
                      className="flex-[2] min-w-[150px] py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{submitting ? c.allowingBtn : c.allowBtn}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-slate-600 text-center">{c.signInPrompt}</p>

                  <button
                    type="button"
                    disabled={submitting}
                    data-ai-target="btn-oauth-google-signin"
                    data-ai-action="Sign in with Google to authorize MCP"
                    onClick={handleGoogleLogin}
                    className="w-full py-3 px-4 rounded-xl border-2 border-slate-200 hover:border-emerald-500 bg-white hover:bg-slate-50 text-slate-900 text-xs font-extrabold flex items-center justify-center gap-2.5 transition-colors"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>{c.continueGoogle}</span>
                  </button>

                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <div className="h-px bg-slate-200 flex-1" />
                    <span>{c.orEmailLogin}</span>
                    <div className="h-px bg-slate-200 flex-1" />
                  </div>

                  <form onSubmit={handleEmailLogin} className="space-y-3">
                    <div className="space-y-1">
                      <label htmlFor="oauth-email" className="block text-[11px] font-bold text-slate-700">
                        {c.emailLabel}
                      </label>
                      <input
                        id="oauth-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        placeholder="seller@example.com"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="oauth-password" className="block text-[11px] font-bold text-slate-700">
                        {c.passwordLabel}
                      </label>
                      <input
                        id="oauth-password"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      data-ai-target="btn-oauth-email-signin"
                      data-ai-action="Sign in with email and password to authorize MCP"
                      className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors disabled:opacity-60"
                    >
                      {submitting ? c.signingInBtn : c.signInBtn}
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <footer className="py-4 text-center text-[11px] text-slate-400">
        KadaLink OAuth 2.1
      </footer>
    </div>
  );
}
