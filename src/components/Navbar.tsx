'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { clearStoredUser } from '@/lib/auth';
import { GoogleUser } from '@/types';
import GoogleSignInModal from './GoogleSignInModal';
import LanguageSwitcher from './LanguageSwitcher';
import UserProfileMenu from './UserProfileMenu';
import { MessageCircle, UserCircle2 } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';

export default function Navbar({ initialUser }: { initialUser?: GoogleUser | null } = {}) {
  const [user, setUser] = useState<GoogleUser | null>(initialUser ?? null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const { lang, t, isRTL: isRtl } = useLanguage();

  useEffect(() => {
    if (initialUser !== undefined) {
      setUser(initialUser);
    }
  }, [initialUser]);

  useEffect(() => {
    const handleAuthChange = () => {
      void fetch('/api/auth/session', { cache: 'no-store' })
        .then((response) => response.json())
        .then((profile) => setUser(profile.user))
        .catch(() => setUser(null));
    };
    if (initialUser === undefined) {
      handleAuthChange();
    }

    window.addEventListener('auth-state-changed', handleAuthChange);
    return () => {
      window.removeEventListener('auth-state-changed', handleAuthChange);
    };
  }, [initialUser]);

  const handleLogout = async () => {
    await clearStoredUser();
  };

  return (
    <>
      <header
        dir={isRtl ? 'rtl' : 'ltr'}
        className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs"
      >
        {/* Consistent Primary Bar (Mobile & Desktop) */}
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Logo - Always visible on mobile and desktop */}
          <Link
            href="/"
            data-ai-target="nav-home"
            data-ai-action="Go to the KadaLink home page"
            className="flex items-center gap-1.5 sm:gap-2 group shrink-0"
          >
            <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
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
            <Link
              href="/#themes"
              data-ai-target="nav-themes"
              data-ai-action="View available store design themes on the home page"
              className="hover:text-emerald-600 transition-colors whitespace-nowrap"
            >
              {t.demoStoresTitle}
            </Link>
            <Link
              href="/#how-it-works"
              data-ai-target="nav-how-it-works"
              data-ai-action="Jump to the 3-step How It Works guide"
              className="hover:text-emerald-600 transition-colors whitespace-nowrap"
            >
              {t.howItWorks}
            </Link>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-2.5 min-w-0 shrink-0">
            <LanguageSwitcher />

            {user ? (
              <UserProfileMenu user={user} lang={lang} onLogout={handleLogout} />
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <Link
                  href="/login"
                  data-ai-target="nav-login-btn"
                  data-ai-action="Open Seller Login page"
                  aria-label={t.sellerLogin}
                  className="inline-flex items-center justify-center gap-1 px-2 sm:px-3.5 py-1.5 sm:py-2 text-slate-700 hover:text-emerald-700 bg-slate-100 sm:bg-transparent hover:bg-slate-100 text-[11px] sm:text-xs font-bold rounded-xl transition-all whitespace-nowrap max-w-[96px] sm:max-w-none"
                >
                  <UserCircle2 className="hidden sm:block w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="truncate">{t.sellerLogin}</span>
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Quick Navigation Bar */}
        <div className="flex md:hidden items-center justify-center gap-3 overflow-x-auto no-scrollbar px-3 py-2 border-t border-slate-100 bg-slate-50/90 text-[11px] font-bold text-slate-700">
          <Link href="/#themes" data-ai-target="nav-themes-mobile" data-ai-action="Scroll to website theme examples on mobile" className="shrink-0 px-2.5 py-1 rounded-lg hover:bg-slate-200/60 whitespace-nowrap">
            {t.demoStoresTitle}
          </Link>
          <span className="text-slate-300 shrink-0">·</span>
          <Link href="/#how-it-works" data-ai-target="nav-how-it-works-mobile" data-ai-action="Scroll to How it works section on mobile" className="shrink-0 px-2.5 py-1 rounded-lg hover:bg-slate-200/60 whitespace-nowrap">
            {t.howItWorks}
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
