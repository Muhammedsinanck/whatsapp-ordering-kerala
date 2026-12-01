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
      void fetch('/api/auth/session').then(response=>response.json()).then(profile=>setUser(profile.user)).catch(()=>setUser(null));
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
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const d = DASHBOARD_COPY[lang] || DASHBOARD_COPY.en;

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 min-h-16 py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group flex-shrink-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6 fill-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-slate-900 text-base sm:text-lg tracking-tight">
                  Kada<span className="text-emerald-600">Link</span>
                </span>
              </div>
              <p className="text-[10px] text-slate-500 -mt-0.5 hidden sm:block">{t.tagline}</p>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <Link href="/#demo-stores" className="hover:text-emerald-600 transition-colors">
              {t.demoStoresTitle}
            </Link>
            <Link href="/#how-it-works" className="hover:text-emerald-600 transition-colors">
              {t.howItWorks}
            </Link>
            <Link href="/#templates" className="hover:text-emerald-600 transition-colors">
              {t.templates}
            </Link>
          </nav>

          {/* Actions */}
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 sm:gap-3">
            {/* Language Switcher (Visible on both Mobile & Desktop) */}
            <LanguageSwitcher className="inline-block" />

            {user ? (
              <div className="flex min-w-0 flex-wrap items-center gap-1 sm:gap-2.5">
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-bold rounded-xl transition-all"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Admin</span>
                  </Link>
                )}

                <Link
                  href="/onboarding"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl border border-emerald-200 transition-all"
                >
                  <span>{d.newStoreBtn}</span>
                </Link>

                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-all"
                >
                  <Store className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t.seeYourStores}</span>
                </Link>

                <div className="flex items-center gap-1.5 pl-1.5 sm:pl-2 border-l border-slate-200">
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-slate-200 object-cover"
                  />
                  <button
                    onClick={handleLogout}
                    aria-label="Sign out" title="Sign out"
                    className="p-1 sm:p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-slate-700 hover:text-emerald-700 hover:bg-slate-100 text-xs font-bold rounded-xl transition-all"
                >
                  {t.sellerLogin}
                </Link>
                <Link
                  href="/signup"
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs shadow-emerald-600/20 transition-all"
                >
                  <span>{t.createStoreCta}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Navigation Quick Bar */}
        <div className="flex md:hidden items-center justify-around gap-1 px-4 py-1.5 border-t border-slate-100 bg-slate-50/80 text-[11px] font-bold text-slate-600">
          <Link href="/#how-it-works" className="px-2 py-0.5 rounded-lg hover:text-emerald-700 hover:bg-slate-200/50 transition-colors whitespace-nowrap">
            {t.howItWorks}
          </Link>
          <span className="text-slate-300">•</span>
          <Link href="/#demo-stores" className="px-2 py-0.5 rounded-lg hover:text-emerald-700 hover:bg-slate-200/50 transition-colors whitespace-nowrap">
            {t.demoStoresTitle}
          </Link>
          <span className="text-slate-300">•</span>
          <Link href="/#templates" className="px-2 py-0.5 rounded-lg hover:text-emerald-700 hover:bg-slate-200/50 transition-colors whitespace-nowrap">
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
