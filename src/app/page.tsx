'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import GoogleSignInModal from '@/components/GoogleSignInModal';
import ThemeDemoSlideshow from '@/components/ThemeDemoSlideshow';
import {
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Store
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
    <div className={`min-h-screen bg-slate-50 flex flex-col ${isRtl ? 'rtl' : 'ltr'}`} dir={isRtl ? 'rtl' : 'ltr'}>
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-7 pb-12 sm:pt-16 sm:pb-20 border-b border-slate-200 bg-gradient-to-b from-emerald-50/50 via-white to-white">
        {/* Full-width seamless green shade on desktop & mobile */}
        <div className="absolute inset-x-0 top-0 w-full h-[540px] bg-gradient-to-b from-emerald-100/60 via-emerald-50/40 to-transparent pointer-events-none" />

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4 sm:space-y-5">
          {/* Badge: Built for home entrepreneurs */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/90 text-emerald-800 text-[11px] sm:text-xs font-bold animate-fadeIn">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
            <span>{t.builtFor}</span>
          </div>

          {/* Exact Headline Required */}
          <h1 className="text-[1.75rem] leading-[1.22] sm:text-5xl md:text-6xl font-black text-slate-900 tracking-tight sm:leading-[1.15]">
            {t.heroTitlePrefix}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-green-600 to-teal-500">
              {t.heroTitleHighlight}
            </span>
          </h1>

          {/* Highlight: Start your store at zero cost */}
          <div className="flex justify-center">
            <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3.5 sm:px-4 py-2 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-amber-50 border border-emerald-300/90 shadow-sm text-emerald-950 max-w-full">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] sm:text-[11px] font-black uppercase tracking-wider shadow-2xs shrink-0">
                {t.zeroCostBadge}
              </span>
              <span className="text-xs sm:text-sm font-extrabold tracking-tight">
                {t.zeroCostHighlight}
              </span>
            </div>
          </div>

          <p className="max-w-2xl mx-auto text-sm sm:text-base md:text-lg text-slate-600 leading-relaxed font-normal">
            {t.heroSubtitle}
          </p>

          {/* How KadaLink works in 3 simple steps (Compact, Visible, Low-Vertical-Space) */}
          <div id="how-it-works" className="pt-2 pb-1 scroll-mt-24">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100/90 border border-slate-200 text-slate-700 text-[11px] font-bold mb-3">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{t.how3Steps || `${t.howItWorks}: 3 Simple Steps`}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-w-3xl mx-auto text-start">
              {/* Step 1 */}
              <div className="bg-slate-50/90 hover:bg-emerald-50/60 border border-slate-200/90 hover:border-emerald-300 rounded-2xl p-3 sm:p-3.5 transition-all shadow-2xs">
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
                    1
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-slate-900 text-xs sm:text-sm tracking-tight leading-snug">
                      {t.howStep1Title}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-500 leading-tight mt-0.5">
                      {t.howStep1Desc}
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 2 */}
              <div className="bg-slate-50/90 hover:bg-emerald-50/60 border border-slate-200/90 hover:border-emerald-300 rounded-2xl p-3 sm:p-3.5 transition-all shadow-2xs">
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
                    2
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-slate-900 text-xs sm:text-sm tracking-tight leading-snug">
                      {t.howStep2Title}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-500 leading-tight mt-0.5">
                      {t.howStep2Desc}
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 3 */}
              <div className="bg-slate-50/90 hover:bg-emerald-50/60 border border-slate-200/90 hover:border-emerald-300 rounded-2xl p-3 sm:p-3.5 transition-all shadow-2xs">
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
                    3
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-slate-900 text-xs sm:text-sm tracking-tight leading-snug">
                      {t.howStep3Title}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-500 leading-tight mt-0.5">
                      {t.howStep3Desc}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile-First Optimized Action CTAs */}
          <div className="pt-2 max-w-md mx-auto space-y-2.5">
            {/* Primary Action Button */}
            <Link
              href="/signup"
              className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white rounded-2xl font-black text-sm shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 group cursor-pointer"
            >
              <Store className="w-4 h-4" />
              <span>{t.createStoreCta}</span>
              <ArrowRight className={`w-4 h-4 transition-transform ${isRtl ? 'group-hover:-translate-x-1 rotate-180' : 'group-hover:translate-x-1'}`} />
            </Link>

            {/* Mobile Secondary Action & Demo Stores link */}
            <div className="flex items-center justify-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5 text-[11px]">
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
                <span>{s.googleOneClick}</span>
              </span>
              <span className="text-slate-300">•</span>
              <a
                href="#demo-stores"
                className="text-emerald-700 hover:text-emerald-800 font-bold hover:underline flex items-center gap-0.5 text-[11px]"
              >
                <span>{t.exploreDemos}</span>
                <span>↓</span>
              </a>
            </div>
          </div>

          {/* Trust points */}
          <div className="pt-6 border-t border-slate-100/80 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-600">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{t.zeroCustomerLogin}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{t.directWhatsAppOrders}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{t.permanentLinkFeature}</span>
            </span>
          </div>
        </div>
      </section>

      {/* UNIFIED THEME & LIVE DEMO SLIDESHOW SHOWCASE */}
      <ThemeDemoSlideshow />

      {/* Footer */}
      <footer className="mt-auto py-10 border-t border-slate-200 bg-slate-100 text-slate-600 text-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-start">
          <div className="space-y-1">
            <div className="font-extrabold text-slate-900 text-sm flex items-center justify-center sm:justify-start gap-1.5">
              <span>Kada<span className="text-emerald-600">Link</span></span>
              <span className="text-[10px] text-slate-400 font-normal">• {t.builtFor}</span>
            </div>
            <p className="text-[11px] text-slate-500">
              {s.footerDesc}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-4 text-xs font-semibold">
            <a href="#how-it-works" className="hover:text-emerald-700 transition-colors">
              {t.howItWorks}
            </a>
            <a href="#demo-stores" className="hover:text-emerald-700 transition-colors">
              {t.exploreDemos}
            </a>
            <a href="#templates" className="hover:text-emerald-700 transition-colors">
              {t.templates}
            </a>
            <Link href="/login" className="hover:text-emerald-700 transition-colors">
              {t.sellerLogin}
            </Link>
            <Link href="/signup" className="text-emerald-700 font-bold hover:underline">
              {t.createStoreCta}
            </Link>
          </div>
        </div>
      </footer>

      <GoogleSignInModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </div>
  );
}
