'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import GoogleSignInModal from '@/components/GoogleSignInModal';
import { TEMPLATES } from '@/lib/templates';
import {
  Sparkles,
  ArrowRight,
  MessageCircle,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  Store,
  Layers,
  ShoppingBag,
  Truck,
  HeartHandshake,
  Check
} from 'lucide-react';
import { getClientLanguage, TRANSLATIONS, SupportedLanguage } from '@/lib/i18n';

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
  const isRtl = lang === 'ar';

  return (
    <div className={`min-h-screen bg-slate-50 flex flex-col ${isRtl ? 'rtl' : 'ltr'}`} dir={isRtl ? 'rtl' : 'ltr'}>
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-10 pb-16 sm:pt-20 sm:pb-24 border-b border-slate-200 bg-gradient-to-b from-emerald-50/50 via-white to-white">
        {/* Full-width seamless green shade on desktop & mobile */}
        <div className="absolute inset-x-0 top-0 w-full h-[540px] bg-gradient-to-b from-emerald-100/60 via-emerald-50/40 to-transparent pointer-events-none" />

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
          {/* Badge: Built for home entrepreneurs */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/90 text-emerald-800 text-xs font-bold animate-fadeIn">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
            <span>{t.builtFor}</span>
          </div>

          {/* Exact Headline Required */}
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black text-slate-900 tracking-tight leading-[1.18] sm:leading-[1.15]">
            {t.heroTitlePrefix}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-green-600 to-teal-500">
              {t.heroTitleHighlight}
            </span>
          </h1>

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
                <span>Google 1-Click Login</span>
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

      {/* EXPLORE OUR DEMO STORES SECTION */}
      <section id="demo-stores" className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full space-y-8">
        <div className="text-center space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Live Showcase
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {t.demoStoresTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto">
            {t.demoStoresSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Demo 1: Jumping Cliff Bags */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-200">
                  Slings & Totes
                </span>
                <span className="text-[11px] text-slate-400 font-mono">/store/jumping-cliff</span>
              </div>

              <div className="flex items-center gap-3">
                <img
                  src="/images/jumping-cliff/brand-logo.jpg"
                  alt="Jumping Cliff"
                  className="w-12 h-12 rounded-xl object-cover border border-slate-200 shadow-xs"
                />
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Jumping Cliff</h3>
                  <p className="text-[11px] text-slate-500">Everyday Movement Bags (AED)</p>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Minimalist lightweight slings, crossbody bags, and totes with instant WhatsApp checkout.
              </p>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">
                  Stride Tote (AED 179)
                </span>
                <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">
                  Go Pop Sling (AED 149)
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <Link
                href="/store/jumping-cliff?demo=1"
                target="_blank"
                className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>View Store</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Demo 2: Flawless Organics Skincare */}
          <div className="bg-white rounded-3xl border border-rose-200/80 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
                  Organic Skincare
                </span>
                <span className="text-[11px] text-slate-400 font-mono">/store/flawless-organics</span>
              </div>

              <div className="flex items-center gap-3">
                <img
                  src="/images/flawless-organics/brand-logo.jpg"
                  alt="Flawless Organics"
                  className="w-12 h-12 rounded-xl object-cover border border-rose-200 shadow-xs"
                />
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Flawless Organics</h3>
                  <p className="text-[11px] text-slate-500">Whipped Butters & Growth Serums</p>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Artisanal whipped shea body butters and cold-pressed botanical lash & brow growth serums.
              </p>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[10px] bg-rose-50 text-rose-800 px-2 py-0.5 rounded font-medium">
                  Lash Serum (₹349)
                </span>
                <span className="text-[10px] bg-rose-50 text-rose-800 px-2 py-0.5 rounded font-medium">
                  Body Butter (₹449)
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <Link
                href="/store/flawless-organics?demo=1"
                target="_blank"
                className="w-full py-2 px-3 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>View Store</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Demo 3: Malabar Taste Homemade */}
          <div className="bg-white rounded-3xl border border-amber-200/80 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
                  Homemade Food
                </span>
                <span className="text-[11px] text-slate-400 font-mono">/store/malabar-taste</span>
              </div>

              <div className="flex items-center gap-3">
                <img
                  src="https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=120&auto=format&fit=crop&q=80"
                  alt="Malabar Taste"
                  className="w-12 h-12 rounded-xl object-cover border border-amber-200 shadow-xs"
                />
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Malabar Taste</h3>
                  <p className="text-[11px] text-slate-500">Pickles & Coconut Oil Chips</p>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Handcrafted cut mango pickles, crispy coconut oil banana chips, and raw forest honey.
              </p>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[10px] bg-amber-50 text-amber-900 px-2 py-0.5 rounded font-medium">
                  Cut Mango (₹180)
                </span>
                <span className="text-[10px] bg-amber-50 text-amber-900 px-2 py-0.5 rounded font-medium">
                  Banana Chips (₹190)
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <Link
                href="/store/malabar-taste?demo=1"
                target="_blank"
                className="w-full py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>View Store</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* THEMES & TEMPLATES SHOWCASE */}
      <section id="templates" className="py-14 sm:py-20 bg-slate-100/70 border-t border-slate-200 scroll-mt-16">
        <div id="themes" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              Personalized Store Design
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Crafted Themes for Every Specialty
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto">
              Every business has its own personality. Choose a theme that highlights your products, matches your brand, and makes ordering effortless.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Theme 1: Modern Minimal */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm hover:shadow-lg hover:border-emerald-500 transition-all flex flex-col justify-between group">
              <div className="space-y-4">
                {/* Mini Preview Mockup */}
                <div className="h-32 rounded-2xl bg-slate-900 p-3 flex flex-col justify-between overflow-hidden relative border border-slate-800 shadow-inner">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="w-16 h-2 rounded-full bg-emerald-500/80" />
                    <div className="w-4 h-4 rounded-full bg-emerald-500/20 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-emerald-400" />
                    </div>
                  </div>
                  <div className="bg-slate-800/80 rounded-xl p-2.5 flex items-center justify-between">
                    <div className="space-y-1">
                      <div className="w-14 h-2 rounded bg-slate-600" />
                      <div className="w-8 h-1.5 rounded bg-emerald-400" />
                    </div>
                    <div className="w-12 h-5 rounded-lg bg-emerald-600 flex items-center justify-center text-[8px] text-white font-bold">
                      Add +
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-extrabold text-slate-900 text-base">Kerala Modern</h3>
                    <span className="w-3 h-3 rounded-full bg-emerald-600" title="Emerald Accent" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    General Retail & Bags
                  </span>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    High contrast, bold typography, and fast-scrolling product cards. Perfect for everyday retail and multi-category catalogs.
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-2 border-t border-slate-100 flex items-center justify-between">
                <Link
                  href="/store/jumping-cliff?demo=1"
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                >
                  <span>See in Jumping Cliff</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Theme 2: Boutique Elegance */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm hover:shadow-lg hover:border-rose-400 transition-all flex flex-col justify-between group">
              <div className="space-y-4">
                {/* Mini Preview Mockup */}
                <div className="h-32 rounded-2xl bg-stone-950 p-3 flex flex-col justify-between overflow-hidden relative border border-stone-900 shadow-inner">
                  <div className="flex items-center justify-between border-b border-rose-900/50 pb-2">
                    <div className="w-16 h-2 rounded-full bg-rose-400" />
                    <div className="w-4 h-4 rounded-full bg-rose-500/20 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-rose-400" />
                    </div>
                  </div>
                  <div className="bg-stone-900/90 rounded-xl p-2.5 flex items-center justify-between border border-rose-900/40">
                    <div className="space-y-1">
                      <div className="w-14 h-2 rounded bg-stone-600" />
                      <div className="w-8 h-1.5 rounded bg-rose-300" />
                    </div>
                    <div className="w-12 h-5 rounded-lg bg-rose-700 flex items-center justify-center text-[8px] text-white font-bold">
                      Add +
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-extrabold text-slate-900 text-base">Boutique Elegance</h3>
                    <span className="w-3 h-3 rounded-full bg-rose-700" title="Rose Accent" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
                    Sarees, Kurtis & Skincare
                  </span>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Rose gold accents, champagne tones, and editorial luxury styling that enhances artisanal craft and fashion lines.
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-2 border-t border-slate-100 flex items-center justify-between">
                <Link
                  href="/store/flawless-organics?demo=1"
                  className="text-xs font-bold text-rose-700 hover:text-rose-800 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                >
                  <span>See in Flawless Organics</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Theme 3: Malabar Heritage */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm hover:shadow-lg hover:border-amber-500 transition-all flex flex-col justify-between group">
              <div className="space-y-4">
                {/* Mini Preview Mockup */}
                <div className="h-32 rounded-2xl bg-[#29221b] p-3 flex flex-col justify-between overflow-hidden relative border border-amber-950 shadow-inner">
                  <div className="flex items-center justify-between border-b border-amber-800/60 pb-2">
                    <div className="w-16 h-2 rounded-full bg-amber-500" />
                    <div className="w-4 h-4 rounded-full bg-amber-500/20 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-amber-400" />
                    </div>
                  </div>
                  <div className="bg-[#3a3026] rounded-xl p-2.5 flex items-center justify-between border border-amber-800/40">
                    <div className="space-y-1">
                      <div className="w-14 h-2 rounded bg-amber-200/50" />
                      <div className="w-8 h-1.5 rounded bg-amber-400" />
                    </div>
                    <div className="w-12 h-5 rounded-lg bg-amber-600 flex items-center justify-center text-[8px] text-white font-bold">
                      Add +
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-extrabold text-slate-900 text-base">Malabar Heritage</h3>
                    <span className="w-3 h-3 rounded-full bg-amber-600" title="Amber Accent" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
                    Pickles, Chips & Spices
                  </span>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Warm terracotta, brass highlights, and serif typography celebrating Kerala tradition and homemade culinary goodness.
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-2 border-t border-slate-100 flex items-center justify-between">
                <Link
                  href="/store/malabar-taste?demo=1"
                  className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                >
                  <span>See in Malabar Taste</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Theme 4: Sweet Tooth Studio */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm hover:shadow-lg hover:border-pink-400 transition-all flex flex-col justify-between group">
              <div className="space-y-4">
                {/* Mini Preview Mockup */}
                <div className="h-32 rounded-2xl bg-stone-900 p-3 flex flex-col justify-between overflow-hidden relative border border-pink-950 shadow-inner">
                  <div className="flex items-center justify-between border-b border-pink-900/60 pb-2">
                    <div className="w-16 h-2 rounded-full bg-pink-400" />
                    <div className="w-4 h-4 rounded-full bg-pink-500/20 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-pink-400" />
                    </div>
                  </div>
                  <div className="bg-stone-800/90 rounded-2xl p-2.5 flex items-center justify-between border border-pink-900/30">
                    <div className="space-y-1">
                      <div className="w-14 h-2 rounded-full bg-stone-600" />
                      <div className="w-8 h-1.5 rounded-full bg-pink-400" />
                    </div>
                    <div className="w-12 h-5 rounded-full bg-pink-600 flex items-center justify-center text-[8px] text-white font-bold">
                      Add +
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-extrabold text-slate-900 text-base">Sweet Tooth Studio</h3>
                    <span className="w-3 h-3 rounded-full bg-pink-600" title="Pink Accent" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-pink-50 text-pink-900 border border-pink-200">
                    Home Bakers & Desserts
                  </span>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Soft rounded shapes, warm peach and strawberry tones, designed to make custom cakes, brownies, and pastries look irresistible.
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-2 border-t border-slate-100 flex items-center justify-between">
                <Link
                  href="/signup"
                  className="text-xs font-bold text-pink-600 hover:text-pink-700 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                >
                  <span>Select in Store Setup</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto py-10 border-t border-slate-200 bg-slate-100 text-slate-600 text-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-1">
            <div className="font-extrabold text-slate-900 text-sm flex items-center justify-center sm:justify-start gap-1.5">
              <span>Kada<span className="text-emerald-600">Link</span></span>
              <span className="text-[10px] text-slate-400 font-normal">• {t.builtFor}</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Instant WhatsApp Stores for Home Bakers, Boutiques & Local Makers.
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
