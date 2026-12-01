'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { clearStoredUser, isPlatformAdmin } from '@/lib/auth';
import { GoogleUser } from '@/types';
import GoogleSignInModal from './GoogleSignInModal';
import LanguageSwitcher from './LanguageSwitcher';
import { Store, LogOut, ArrowRight, MessageCircle, Shield } from 'lucide-react';
import { getClientLanguage, TRANSLATIONS, SupportedLanguage } from '@/lib/i18n';
import { DASHBOARD_COPY } from '@/lib/dashboard-copy';

export default function Navbar() {
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [lang, setLang] = useState<SupportedLanguage>('en');

  useEffect(() => {
    const handleAuthChange = () => {
      void fetch('/api/auth/session')
        .then((response) => response.json())
        .then((profile) => setUser(profile.user))
        .catch(() => setUser(null));
    };
    handleAuthChange();
    setLang(getClientLanguage());

    const handleLangChange = (e: Event) => {
      const customEvent = e as CustomEvent<SupportedLanguage>;
      if (customEvent.detail) setLang(customEvent.detail);
    };

    window.addEventListener('auth-state-changed', handleAuthChange);
    window.addEventListener('language-change', handleLangChange);
    return () => {
      window.removeEventListener('auth-state-changed', handleAuthChange);
      window.removeEventListener('language-change', handleLangChange);
    };
  }, []);

  const handleLogout = () => {
    clearStoredUser();
  };

  const isAdmin = isPlatformAdmin(user);
  const isRtl = lang === 'ar';
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const d = DASHBOARD_COPY[lang] || DASHBOARD_COPY.en;

  return (
    <>
      <header
        dir={isRtl ? 'rtl' : 'ltr'}
        className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs"
      >
        {/* Consistent Primary Bar (Mobile & Desktop) */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
          {/* Logo - Always visible on mobile and desktop */}
          <Link href="/" className="flex items-center gap-2 group shrink-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <MessageCircle className="w-4 h-4 sm:w-6 sm:h-6 fill-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-slate-900 text-sm sm:text-lg tracking-tight">
                  Kada<span className="text-emerald-600">Link</span>
                </span>
              </div>
              <p className="text-[10px] text-slate-500 -mt-0.5 hidden sm:block">{t.tagline}</p>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <Link href="/#demo-stores" className="hover:text-emerald-600 transition-colors whitespace-nowrap">
              {t.demoStoresTitle}
            </Link>
            <Link href="/#how-it-works" className="hover:text-emerald-600 transition-colors whitespace-nowrap">
              {t.howItWorks}
            </Link>
            <Link href="/#templates" className="hover:text-emerald-600 transition-colors whitespace-nowrap">
              {t.templates}
            </Link>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-2.5 shrink-0">
            {/* Self-explanatory Language Switcher (always visible with label + cycling script hints) */}
            <LanguageSwitcher />

            {user ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-bold rounded-xl transition-all"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Admin</span>
                  </Link>
                )}

                <Link
                  href="/onboarding"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl border border-emerald-200 transition-all whitespace-nowrap"
                >
                  <span>{d.newStoreBtn}</span>
                </Link>

                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-[11px] sm:text-xs font-bold rounded-xl shadow-xs transition-all whitespace-nowrap"
                >
                  <Store className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="sm:hidden max-w-[78px] truncate">{t.myStores}</span>
                  <span className="hidden sm:inline">{t.seeYourStores}</span>
                </Link>

                <div className="hidden sm:flex items-center gap-1.5 ps-2 border-s border-slate-200">
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-8 h-8 rounded-full border border-slate-200 object-cover"
                  />
                  <button
                    onClick={handleLogout}
                    aria-label={d.signOut}
                    title={d.signOut}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center px-2.5 sm:px-3.5 py-2 text-slate-700 hover:text-emerald-700 bg-slate-100 sm:bg-transparent hover:bg-slate-100 text-[11px] sm:text-xs font-bold rounded-xl transition-all whitespace-nowrap"
                >
                  {t.sellerLogin}
                </Link>
                <Link
                  href="/signup"
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs shadow-emerald-600/20 transition-all whitespace-nowrap"
                >
                  <span>{t.createStoreCta}</span>
                  <ArrowRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Quick Action & Navigation Bar - Keeps every CTA & link visible & consistent on mobile */}
        <div className="flex md:hidden items-center gap-2 overflow-x-auto no-scrollbar px-3 py-2 border-t border-slate-100 bg-slate-50/90 text-[11px] font-bold text-slate-700">
          {user ? (
            <>
              <Link
                href="/onboarding"
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-extrabold shadow-2xs whitespace-nowrap"
              >
                <span>{d.newStoreBtn}</span>
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap"
                >
                  <Shield className="w-3 h-3" />
                  <span>Admin</span>
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                <span>{d.signOut}</span>
              </button>
            </>
          ) : (
            <Link
              href="/signup"
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-extrabold shadow-2xs whitespace-nowrap"
            >
              <span>{t.createStoreCta}</span>
              <ArrowRight className={`w-3 h-3 ${isRtl ? 'rotate-180' : ''}`} />
            </Link>
          )}

          <span className="text-slate-300 shrink-0">|</span>
          <Link href="/#demo-stores" className="shrink-0 px-2 py-1 rounded-lg hover:bg-slate-200/60 whitespace-nowrap">
            {t.demoStoresTitle}
          </Link>
          <Link href="/#how-it-works" className="shrink-0 px-2 py-1 rounded-lg hover:bg-slate-200/60 whitespace-nowrap">
            {t.howItWorks}
          </Link>
          <Link href="/#templates" className="shrink-0 px-2 py-1 rounded-lg hover:bg-slate-200/60 whitespace-nowrap">
            {t.templates}
          </Link>
        </div>
      </header>

      <GoogleSignInModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </>
  );
}
