'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import GoogleSignInModal from '@/components/GoogleSignInModal';
import ThemeDemoSlideshow from '@/components/ThemeDemoSlideshow';
import HowItWorksAnimated from '@/components/HowItWorksAnimated';
import {
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { getClientLanguage, TRANSLATIONS, SupportedLanguage } from '@/lib/i18n';
import { SHOWCASE_COPY } from '@/lib/showcase-copy';

export default function HomePage() {
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [lang, setLang] = useState<SupportedLanguage>('en');

  useEffect(() => {
    setLang(getClientLanguage());
    const handleLangChange = (e: Event) => {
      const customEvent = e as CustomEvent<SupportedLanguage>;
      if (customEvent.detail) setLang(customEvent.detail);
    };
    window.addEventListener('language-change', handleLangChange);
    return () => window.removeEventListener('language-change', handleLangChange);
  }, []);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const s = SHOWCASE_COPY[lang] || SHOWCASE_COPY.en;
  const isRtl = lang === 'ar';

  return (
    <div className={`min-h-screen bg-white flex flex-col ${isRtl ? 'rtl' : 'ltr'}`} dir={isRtl ? 'rtl' : 'ltr'}>
      <Navbar />

      {/* 1. CLEAN MINIMAL HERO */}
      <section className="relative overflow-hidden pt-10 pb-12 sm:pt-20 sm:pb-20 bg-gradient-to-b from-emerald-50/70 via-white to-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[min(560px,100vw)] h-[320px] rounded-full bg-emerald-200/35 blur-3xl animate-float-gentle"
        />

        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-6">
          {/* Single Reassuring Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-emerald-200 text-emerald-800 text-xs font-bold shadow-2xs animate-card-up">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{t.builtFor}</span>
          </div>

          {/* Crisp Headline */}
          <h1
            style={{ animationDelay: '70ms' }}
            className="animate-card-up text-[2rem] leading-[1.18] sm:text-5xl md:text-[3.4rem] font-black text-slate-900 tracking-tight"
          >
            {t.heroTitlePrefix}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500">
              {t.heroTitleHighlight}
            </span>
          </h1>

          {/* Single Plain-English Sentence */}
          <p
            style={{ animationDelay: '130ms' }}
            className="animate-card-up max-w-xl mx-auto text-sm sm:text-lg text-slate-600 leading-relaxed"
          >
            {t.heroSubtitle}
          </p>

          {/* Single Unmistakable Primary Action */}
          <div
            style={{ animationDelay: '190ms' }}
            className="animate-card-up flex justify-center pt-1"
          >
            <Link
              href="/signup"
              className="w-full max-w-xs sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white rounded-2xl font-black text-sm shadow-lg shadow-emerald-600/25 transition-all group cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{t.createStoreCta}</span>
              <ArrowRight className={`w-4 h-4 transition-transform ${isRtl ? 'group-hover:-translate-x-1 rotate-180' : 'group-hover:translate-x-1'}`} />
            </Link>
          </div>

          <p
            style={{ animationDelay: '240ms' }}
            className="animate-card-up inline-flex items-center justify-center gap-2 text-xs text-slate-500 font-medium"
          >
            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            <span>{s.googleOneClick} · {t.zeroCostHighlight}</span>
          </p>
        </div>
      </section>

      {/* 2. ANIMATED 3-STEP FLOW */}
      <HowItWorksAnimated lang={lang} />

      {/* 3. VISUAL STORE THEMES + LIVE CUSTOMER ORDER ANIMATION */}
      <ThemeDemoSlideshow />

      {/* Minimal Non-Repetitive Footer */}
      <footer className="mt-auto py-5 border-t border-slate-200 bg-slate-50 text-slate-600 text-xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-2">
          <span className="font-extrabold text-slate-900 text-xs">
            Kada<span className="text-emerald-600">Link</span>
          </span>
          <Link href="/login" className="text-[11px] font-semibold hover:text-emerald-700 transition-colors">
            {t.sellerLogin}
          </Link>
        </div>
      </footer>

      <GoogleSignInModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </div>
  );
}
