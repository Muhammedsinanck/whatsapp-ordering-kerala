'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import PublicInfoLinks from '@/components/PublicInfoLinks';
import GoogleSignInModal from '@/components/GoogleSignInModal';
import ThemeDemoSlideshow from '@/components/ThemeDemoSlideshow';
import HowItWorksAnimated from '@/components/HowItWorksAnimated';
import { emitTourContext } from '@/lib/guided-tour';
import { subscribeStoresChanged } from '@/lib/store-sync';
import { buildShareCaption, storePublicUrl } from '@/lib/share-store';
import { DASHBOARD_COPY } from '@/lib/dashboard-copy';
import { formatCopy, useLanguage } from '@/lib/i18n';
import { HOME_EXTRA_COPY } from '@/lib/v1-copy';
import { SHOWCASE_COPY } from '@/lib/showcase-copy';
import type { GoogleUser, Store } from '@/types';
import {
  Sparkles,
  ArrowRight,
  ClipboardList,
  Copy,
  Check,
  MessageCircle,
  Edit,
  Plus,
  ExternalLink
} from 'lucide-react';

export interface HomeClientProps {
  initialUser: GoogleUser | null;
  initialStores: Store[];
  initialPendingOrders: number;
}

export default function HomeClient({
  initialUser,
  initialStores,
  initialPendingOrders
}: HomeClientProps) {
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const { lang, t, isRTL: isRtl } = useLanguage();
  const [user, setUser] = useState<GoogleUser | null>(initialUser);
  const [userStores, setUserStores] = useState<Store[]>(initialStores);
  const [pendingOrders, setPendingOrders] = useState(initialPendingOrders);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  useEffect(() => {
    setUser(initialUser);
    setUserStores(initialStores);
    setPendingOrders(initialPendingOrders);
  }, [initialUser, initialStores, initialPendingOrders]);

  useEffect(() => {
    emitTourContext({
      isSignedIn: Boolean(user),
      hasStores: userStores.length > 0
    });
  }, [user, userStores.length]);

  const loadAccountState = useCallback(async () => {
    try {
      const sessionRes = await fetch('/api/auth/session', { cache: 'no-store' });
      const profile = (await sessionRes.json()) as { user?: GoogleUser | null };
      const currentUser = profile.user || null;
      setUser(currentUser);

      if (!currentUser) {
        setUserStores([]);
        setPendingOrders(0);
        return;
      }

      const [storesRes, ordersRes] = await Promise.all([
        fetch(`/api/stores?ownerEmail=${encodeURIComponent(currentUser.email)}`, { cache: 'no-store' }),
        fetch('/api/orders', { cache: 'no-store' })
      ]);

      const stores: Store[] = storesRes.ok ? await storesRes.json() : [];
      const ordersData = ordersRes.ok ? await ordersRes.json() : null;
      setUserStores(Array.isArray(stores) ? stores : []);
      setPendingOrders(Number(ordersData?.summary?.pending) || 0);
    } catch {
      // Keep public home page responsive even if session check fails
    }
  }, []);

  useEffect(() => {
    const onAuthChanged = () => void loadAccountState();
    window.addEventListener('auth-state-changed', onAuthChanged);
    const unsubStores = subscribeStoresChanged(() => void loadAccountState());

    return () => {
      window.removeEventListener('auth-state-changed', onAuthChanged);
      unsubStores();
    };
  }, [loadAccountState]);

  const d = DASHBOARD_COPY[lang] || DASHBOARD_COPY.en;
  const s = SHOWCASE_COPY[lang] || SHOWCASE_COPY.en;
  const homeExtra = HOME_EXTRA_COPY[lang] || HOME_EXTRA_COPY.en;
  const isReturningSeller = Boolean(user && userStores.length > 0);

  return (
    <div
      className={`min-h-screen bg-white flex flex-col overflow-x-clip ${isRtl ? 'rtl' : 'ltr'}`}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <Navbar initialUser={user} />

      {/* 1. CLEAN MINIMAL HERO */}
      <section
        data-ai-target="page-home"
        className="relative overflow-hidden pt-10 pb-12 sm:pt-16 sm:pb-16 bg-gradient-to-b from-emerald-50/70 via-white to-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[min(560px,100vw)] h-[320px] rounded-full bg-emerald-200/35 blur-3xl animate-float-gentle"
        />

        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-6">
          {/* Status Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-emerald-200 text-emerald-800 text-xs font-bold shadow-2xs animate-card-up">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              {isReturningSeller
                ? formatCopy(
                    userStores.length === 1 ? homeExtra.liveStoreReady : homeExtra.liveStoresReady,
                    { count: userStores.length }
                  )
                : t.builtFor}
            </span>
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

          {/* Plain-English Sentence */}
          <p
            style={{ animationDelay: '130ms' }}
            className="animate-card-up max-w-xl mx-auto text-sm sm:text-lg text-slate-600 leading-relaxed"
          >
            {t.heroSubtitle}
          </p>

          {/* Primary Actions: Returning Seller vs New Seller */}
          {isReturningSeller ? (
            <div style={{ animationDelay: '190ms' }} className="animate-card-up space-y-4 pt-1">
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href="/dashboard"
                  data-ai-target="cta-returning-dashboard"
                  data-ai-action="Open your stores dashboard to share or edit your website"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white rounded-2xl font-black text-sm shadow-lg shadow-emerald-600/25 transition-all group cursor-pointer"
                >
                  <Edit className="w-4 h-4 shrink-0" />
                  <span>{d.shareOrEditWebsite}</span>
                  <ArrowRight
                    className={`w-4 h-4 transition-transform ${
                      isRtl ? 'group-hover:-translate-x-1 rotate-180' : 'group-hover:translate-x-1'
                    }`}
                  />
                </Link>

                <Link
                  href="/dashboard?view=orders"
                  data-ai-target="cta-home-orders"
                  data-ai-action="Open Unified Orders Dashboard across all stores"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 rounded-2xl font-extrabold text-sm shadow-xs transition-all cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{d.ordersDashboard}</span>
                  {pendingOrders > 0 && (
                    <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-black text-slate-950">
                      {pendingOrders}
                    </span>
                  )}
                </Link>
              </div>

              <div>
                <Link
                  href="/onboarding"
                  data-ai-target="cta-create-store"
                  data-ai-action="Start creating a new WhatsApp ordering website"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{d.createNewStore}</span>
                </Link>
              </div>

              {/* Quick Store List Strip on Front Page */}
              <div className="max-w-2xl mx-auto pt-2 text-start space-y-2">
                {userStores.slice(0, 3).map((store) => {
                  const url = storePublicUrl(store);
                  const waHref = `https://wa.me/?text=${encodeURIComponent(buildShareCaption(store, url))}`;
                  const isCopied = copiedSlug === store.slug;
                  return (
                    <div
                      key={store.id}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                          <span className="font-extrabold text-sm text-slate-900 truncate">{store.name}</span>
                        </div>
                        <p dir="ltr" className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                          /store/{store.slug}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-ai-target={`home-copy-${store.slug}`}
                          data-ai-action={`Copy public store link for ${store.name}`}
                          onClick={() => {
                            void navigator.clipboard.writeText(url).then(() => {
                              setCopiedSlug(store.slug);
                              setTimeout(() => setCopiedSlug(null), 2000);
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{isCopied ? d.copied : d.copyLink}</span>
                        </button>

                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-ai-target={`home-wa-${store.slug}`}
                          data-ai-action={`Share ${store.name} on WhatsApp`}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/30 px-3 py-2 text-xs font-bold text-emerald-900"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#1fb958]" />
                          <span>{d.shareWhatsapp}</span>
                        </a>

                        <Link
                          href={`/dashboard?store=${encodeURIComponent(store.slug)}`}
                          data-ai-target={`home-edit-${store.slug}`}
                          data-ai-action={`Open editor for ${store.name}`}
                          className="inline-flex items-center gap-1 rounded-xl bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-bold text-white"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>{d.edit}</span>
                        </Link>

                        <Link
                          href={`/store/${store.slug}`}
                          target="_blank"
                          data-ai-target={`home-open-${store.slug}`}
                          data-ai-action={`Open live storefront for ${store.name}`}
                          aria-label={d.openStore}
                          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-50 p-2 text-slate-700"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              <div style={{ animationDelay: '190ms' }} className="animate-card-up flex justify-center pt-1">
                <Link
                  href="/onboarding"
                  data-ai-target="cta-create-store"
                  data-ai-action="Start creating a new WhatsApp ordering website"
                  className="w-full max-w-xs sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white rounded-2xl font-black text-sm shadow-lg shadow-emerald-600/25 transition-all group cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{t.createStoreCta}</span>
                  <ArrowRight
                    className={`w-4 h-4 transition-transform ${
                      isRtl ? 'group-hover:-translate-x-1 rotate-180' : 'group-hover:translate-x-1'
                    }`}
                  />
                </Link>
              </div>

              <p
                style={{ animationDelay: '240ms' }}
                className="animate-card-up inline-flex items-center justify-center gap-2 text-xs text-slate-500 font-medium"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                <span>
                  {s.googleOneClick} · {t.zeroCostHighlight}
                </span>
              </p>
            </>
          )}
        </div>
      </section>

      {/* 2. ANIMATED 3-STEP FLOW */}
      <HowItWorksAnimated lang={lang} />

      {/* 3. VISUAL STORE THEMES + LIVE CUSTOMER ORDER ANIMATION */}
      <ThemeDemoSlideshow />

      {/* Minimal Non-Repetitive Footer */}
      <footer className="mt-auto pt-5 pb-24 sm:pb-5 border-t border-slate-200 bg-slate-50 text-slate-600 text-xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
          <span className="font-extrabold text-slate-900 text-xs">
            Kada<span className="text-emerald-600">Link</span>
          </span>
          <PublicInfoLinks />
          <Link
            href="/login"
            data-ai-target="nav-footer-login"
            data-ai-action="Open Seller Login page"
            className="text-[11px] font-semibold hover:text-emerald-700 transition-colors"
          >
            {t.sellerLogin}
          </Link>
        </div>
      </footer>

      <GoogleSignInModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
    </div>
  );
}
