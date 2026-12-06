'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  ImagePlus,
  Lock,
  MessageCircle,
  Monitor,
  Package,
  Pencil,
  Plus,
  Rocket,
  Smartphone,
  Sparkles,
  Trash2
} from 'lucide-react';
import { availableStoreSlug, normalizePhone } from '@/lib/commerce';
import {
  COUNTRIES,
  getCallingCodeForCountry,
  getCountryByCallingCode,
  getCurrencyForCountry
} from '@/lib/countries';
import { TRANSLATIONS, getClientLanguage, setClientLanguage, type SupportedLanguage } from '@/lib/i18n';
import { uploadProductImage } from '@/lib/image-upload';
import { SETUP_COPY } from '@/lib/setup-copy';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import StorefrontView from '@/components/StorefrontView';
import type { CartItem, OnboardingDraft, OnboardingStep, Product, Store } from '@/types';

const POPULAR_CURRENCIES = ['INR', 'AED', 'SAR', 'OMR', 'QAR', 'KWD', 'BHD', 'USD', 'GBP', 'EUR', 'SGD', 'MYR', 'AUD'];
const ALL_CURRENCIES =
  typeof Intl.supportedValuesOf === 'function'
    ? Array.from(new Set([...POPULAR_CURRENCIES, ...Intl.supportedValuesOf('currency')]))
    : POPULAR_CURRENCIES;

const CURRENCY_LABELS: Record<string, string> = {
  INR: '₹ INR (Rupees)',
  AED: 'AED',
  SAR: 'SAR',
  OMR: 'OMR',
  QAR: 'QAR',
  KWD: 'KWD',
  BHD: 'BHD',
  USD: '$ USD',
  GBP: '£ GBP',
  EUR: '€ EUR',
  SGD: 'S$ SGD',
  MYR: 'RM MYR',
  AUD: 'A$ AUD'
};

const inputClass =
  'min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base text-slate-900 focus:border-emerald-700 focus:outline-2 focus:outline-emerald-700';
const primaryBtn =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-center text-sm font-bold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-55 transition-all cursor-pointer';
const secondaryBtn =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-55 transition-all cursor-pointer';

function newDraft(locale: SupportedLanguage): OnboardingDraft {
  return {
    id: 'store-' + crypto.randomUUID(),
    step: 'account',
    locale,
    whatsappNumber: '',
    name: '',
    tagline: '',
    description: '',
    country: 'IN',
    currency: 'INR',
    method: 'both',
    feeMode: 'chat',
    fee: '',
    products: [],
    productName: '',
    productPrice: '',
    productPhoto: ''
  };
}

export default function StoreSetup() {
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState('');
  const [published, setPublished] = useState<Store | null>(null);
  const [copied, setCopied] = useState(false);
  const [callingCode, setCallingCode] = useState('+91');
  const [nationalPhone, setNationalPhone] = useState('');
  const [suggestedSlug, setSuggestedSlug] = useState('');

  // Preview Buyer View interactive state
  const [previewCart, setPreviewCart] = useState<CartItem[]>([]);
  const [isPreviewCartOpen, setIsPreviewCartOpen] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [previewFrame, setPreviewFrame] = useState<'mobile' | 'desktop'>('desktop');

  const headingRef = useRef<HTMLHeadingElement>(null);
  const locale = draft?.locale || 'en';
  const copy = SETUP_COPY[locale] || SETUP_COPY.en;
  const t = TRANSLATIONS[locale] || TRANSLATIONS.en;

  useEffect(() => {
    let active = true;
    async function loadSetup() {
      const clientLang = getClientLanguage();
      const fresh = newDraft(clientLang);
      try {
        const response = await fetch('/api/onboarding', { cache: 'no-store' });
        if (!active) return;
        if (response.status === 401) {
          setDraft({ ...fresh, step: 'account' });
          return;
        }
        if (!response.ok) throw new Error('Could not load setup');
        const result = await response.json();
        if (!active) return;

        setSignedIn(true);
        setCallingCode('+91');
        setNationalPhone('');

        setDraft({
          ...fresh,
          id: 'store-' + crypto.randomUUID(),
          step: 'country',
          country: 'IN',
          currency: 'INR',
          whatsappNumber: ''
        });
      } catch {
        if (active) {
          setDraft({ ...fresh, step: 'account' });
          setError(SETUP_COPY[fresh.locale].error);
        }
      }
    }
    void loadSetup();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [draft?.step, published]);

  function switchLanguage(nextLocale: SupportedLanguage) {
    setClientLanguage(nextLocale);
    setDraft((prev) => (prev ? { ...prev, locale: nextLocale } : prev));
  }

  async function persist(next: OnboardingDraft) {
    if (!signedIn) return;
    const response = await fetch('/api/onboarding', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next)
    });
    if (!response.ok) throw new Error('Could not save setup');
    const json = await response.json();
    if (json?.suggestedSlug) setSuggestedSlug(json.suggestedSlug);
  }

  async function go(step: OnboardingStep, changes: Partial<OnboardingDraft> = {}) {
    if (!draft || busy) return;
    setError('');
    const next: OnboardingDraft = {
      ...draft,
      ...changes,
      step,
      method: 'both',
      feeMode: 'chat'
    };

    if (!signedIn) {
      setDraft(next);
      return;
    }

    setBusy(true);
    try {
      await persist(next);
      setDraft(next);
    } catch {
      setError(copy.error);
    } finally {
      setBusy(false);
    }
  }

  function patch(changes: Partial<OnboardingDraft>) {
    setDraft((previous) => (previous ? { ...previous, ...changes } : previous));
  }

  async function handlePhotoUpload(file?: File) {
    if (!file || !draft || uploadingPhoto) return;
    setUploadingPhoto(true);
    setError('');
    try {
      const url = await uploadProductImage(file);
      const next = { ...draft, productPhoto: url };
      setDraft(next);
      if (signedIn) {
        await persist(next);
      }
    } catch {
      setError(copy.photoError);
    } finally {
      setUploadingPhoto(false);
    }
  }

  function validateCurrentProduct(): Product | null {
    if (!draft) return null;
    const cleanName = draft.productName.trim();
    const numericPrice = Number(draft.productPrice);
    if (!cleanName || !Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError(copy.invalid);
      return null;
    }
    return {
      id: 'prod-' + crypto.randomUUID().slice(0, 8),
      name: cleanName,
      price: numericPrice,
      imageUrl: draft.productPhoto || '',
      inStock: true,
      description: '',
      unit: ''
    };
  }

  async function handleSaveProductAndNext(goToPreviewDirectly = false) {
    if (!draft || busy) return;
    const product = validateCurrentProduct();
    if (!product) return;

    const updatedProducts = [...draft.products, product];
    const shouldPreview = goToPreviewDirectly || updatedProducts.length >= 3;
    if (shouldPreview) {
      setPreviewCart((prev) => (prev.length > 0 ? prev : [{ product: updatedProducts[0], quantity: 1 }]));
    }
    await go(shouldPreview ? 'review' : 'products', {
      products: updatedProducts,
      productName: '',
      productPrice: '',
      productPhoto: ''
    });
  }

  async function handleRemoveProduct(productId: string) {
    if (!draft || busy) return;
    const updatedProducts = draft.products.filter((p) => p.id !== productId);
    const nextStep: OnboardingStep = updatedProducts.length === 0 && draft.step === 'review' ? 'products' : draft.step;
    await go(nextStep, { products: updatedProducts });
  }

  async function handlePublishStore(e?: FormEvent) {
    if (e) e.preventDefault();
    if (!draft || busy || !draft.products.length) return;

    const digits = nationalPhone.replace(/[^0-9]/g, '');
    const fullPhone = digits ? normalizePhone((callingCode || '+91') + digits) : '';
    if (!fullPhone || digits.length < 5) {
      setError(copy.invalidPhone);
      return;
    }
    if (!draft.name.trim()) {
      setError(copy.invalidName);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const finalDraft: OnboardingDraft = {
        ...draft,
        whatsappNumber: fullPhone,
        country: draft.country || 'IN',
        currency: draft.currency || 'INR',
        method: 'both',
        feeMode: 'chat'
      };
      await persist(finalDraft);
      const res = await fetch('/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draftId: finalDraft.id })
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.error || 'Could not publish');
      }
      const created = (await res.json()) as Store;
      setPublished(created);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : copy.error);
    } finally {
      setBusy(false);
    }
  }

  const previewStore: Store | null = useMemo(() => {
    if (!draft) return null;
    return {
      id: draft.id,
      slug: suggestedSlug || availableStoreSlug(draft.name || 'my-store', draft.id, []),
      name: draft.name || 'Your Store',
      tagline: draft.tagline || '',
      description: draft.description || '',
      whatsappNumber: normalizePhone((callingCode || '+91') + nationalPhone) || draft.whatsappNumber || '',
      ownerEmail: '',
      ownerName: '',
      templateId: 'modern-minimal',
      currency: draft.currency || 'INR',
      locale: draft.locale || 'en',
      country: draft.country || 'IN',
      deliverySettings: {
        method: 'both',
        feeMode: 'chat',
        flatFee: 0,
        freeAboveThreshold: 0,
        paymentMethods: ['chat']
      },
      products: draft.products,
      createdAt: '',
      updatedAt: ''
    };
  }, [draft, suggestedSlug, callingCode, nationalPhone]);

  if (!draft) {
    return (
      <main className="mx-auto max-w-md p-8 text-center text-sm font-semibold text-slate-600" role="status">
        {copy.starting}
      </main>
    );
  }

  const regions = new Intl.DisplayNames([locale], { type: 'region' });
  const selectedCurrency = draft.currency || getCurrencyForCountry(draft.country || 'IN') || 'INR';
  const currencySymbol = COUNTRIES.find((c) => c.currency === selectedCurrency)?.symbol || selectedCurrency;
  const activeStepNumber =
    draft.step === 'account' ? 1 : draft.step === 'country' || draft.step === 'name' ? 2 : draft.step === 'review' ? 4 : 3;

  // Live Success Celebration Screen
  if (published) {
    const path = '/store/' + published.slug;
    const liveUrl = typeof window !== 'undefined' ? window.location.origin + path : path;
    const shareMessage = encodeURIComponent(
      `Check out ${published.name} online! Browse items & order directly on WhatsApp: ${liveUrl}`
    );

    return (
      <main lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50">
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-xs">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 sm:px-6 h-14 sm:h-16">
            <Link href="/" className="flex items-center gap-2 font-extrabold text-slate-900 shrink-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
                <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
              </div>
              <span className="text-sm sm:text-base tracking-tight">
                Kada<span className="text-emerald-600">Link</span>
              </span>
            </Link>
            <div className="flex items-center gap-2 shrink-0">
              <LanguageSwitcher value={locale} onChange={switchLanguage} />
              <Link href="/dashboard" className="text-xs sm:text-sm font-bold text-emerald-800 hover:underline whitespace-nowrap">
                {t.seeYourStores}
              </Link>
            </div>
          </div>
        </header>

        <section className="mx-auto max-w-lg p-4 sm:py-12">
          <div className="grid gap-5 rounded-3xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-black text-slate-900">
                  {copy.live}
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">{copy.liveSub}</p>
              </div>
            </div>

            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">{copy.address}</span>
              <bdi dir="ltr" className="block break-all font-mono text-sm font-bold text-slate-900">
                {liveUrl}
              </bdi>
            </div>

            <div className="grid gap-2.5">
              <a
                href={`https://wa.me/?text=${shareMessage}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb958] px-4 py-3 text-sm font-extrabold text-white shadow-md transition-all"
              >
                <MessageCircle className="h-5 w-5" />
                <span>{copy.shareWhatsapp}</span>
              </a>

              <button
                type="button"
                className={primaryBtn}
                onClick={() => {
                  navigator.clipboard
                    .writeText(liveUrl)
                    .then(() => setCopied(true), () => setError(copy.error));
                }}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? copy.copied : copy.copy}</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Link className={secondaryBtn} href={path}>
                  <ExternalLink className="h-4 w-4" />
                  <span>{copy.open}</span>
                </Link>
                <Link className={secondaryBtn} href={path + '?test=1'}>
                  <span>{copy.test}</span>
                </Link>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 text-center">
              <Link className="text-sm font-bold text-emerald-800 hover:underline" href="/dashboard">
                {t.seeYourStores} →
              </Link>
            </div>
          </div>
        </section>
      </main>
    );
  }

  // Review step gets a wider container so Buyer Preview feels authentic
  const isReviewStep = draft.step === 'review';

  // Helper flags for photo-uploaded nudge inside Product Card
  const hasPhotoUploaded = Boolean(draft.productPhoto);
  const currentPriceValid = Number.isFinite(Number(draft.productPrice)) && Number(draft.productPrice) > 0;
  const currentNameValid = Boolean(draft.productName.trim());
  const needsRemainingDetailsNudge = hasPhotoUploaded && (!currentNameValid || !currentPriceValid);
  const readyToHighlightAction = hasPhotoUploaded && currentNameValid && currentPriceValid;
  const hasPendingProductInput = Boolean(
    draft.productName.trim() || draft.productPrice.trim() || draft.productPhoto
  );

  const openStorePreview = () => {
    if (!draft.products.length) return;
    setPreviewCart((prev) => (prev.length > 0 ? prev : [{ product: draft.products[0], quantity: 1 }]));
    void go('review');
  };

  return (
    <main lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 pb-12">
      {/* Unified Sticky Header with Multi-Script Language Switcher */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 sm:px-6 h-14 sm:h-16">
          <Link href="/" className="flex items-center gap-2 font-extrabold text-slate-900 shrink-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
              <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
            </div>
            <span className="text-sm sm:text-base tracking-tight">
              Kada<span className="text-emerald-600">Link</span>
            </span>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher value={locale} onChange={switchLanguage} />
          </div>
        </div>
      </header>

      <section className={`mx-auto px-4 pt-5 sm:pt-8 ${isReviewStep ? 'max-w-4xl' : 'max-w-xl'}`}>
        <div className="grid min-w-0 gap-5 rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
          {/* Top Bar: Back + Clean Step Indicator */}
          <div className="flex items-center justify-between gap-3">
            {draft.step === 'products' ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void go('country')}
                className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-emerald-800 hover:text-emerald-950 cursor-pointer"
              >
                <ArrowLeft className={`h-4 w-4 ${locale === 'ar' ? 'rotate-180' : ''}`} />
                <span>{t.back}</span>
              </button>
            ) : draft.step === 'review' ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void go('products')}
                className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-emerald-800 hover:text-emerald-950 cursor-pointer"
              >
                <ArrowLeft className={`h-4 w-4 ${locale === 'ar' ? 'rotate-180' : ''}`} />
                <span>{t.back}</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-1.5" aria-label={`Step ${activeStepNumber} of 4`}>
              {[1, 2, 3, 4].map((num) => (
                <span
                  key={num}
                  className={`h-2 rounded-full transition-all ${
                    num === activeStepNumber
                      ? 'w-7 bg-emerald-700'
                      : num < activeStepNumber
                      ? 'w-3 bg-emerald-400'
                      : 'w-3 bg-slate-200'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* STEP 1: GOOGLE SIGN IN (IF NOT LOGGED IN) */}
          {(draft.step === 'account' || !signedIn) && (
            <div className="grid gap-4">
              <div className="space-y-1.5">
                <h1 ref={headingRef} tabIndex={-1} className="text-2xl sm:text-3xl font-black text-slate-900">
                  {copy.account}
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">{copy.accountHelp}</p>
              </div>

              <a
                className="flex items-center justify-center gap-3 min-h-13 w-full rounded-2xl bg-white border-2 border-slate-300 hover:border-emerald-600 px-4 py-3.5 text-center font-extrabold text-slate-900 shadow-sm hover:shadow-md hover:bg-slate-50 transition-all cursor-pointer"
                href="/api/auth/google?next=/onboarding"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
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
                <span>{copy.google}</span>
              </a>

              <div className="pt-1 text-center">
                <Link href="/login" className="text-xs font-bold text-emerald-800 hover:underline">
                  {t.sellerLogin}
                </Link>
              </div>
            </div>
          )}

          {/* STEP 2: COUNTRY (DEFAULT INDIA) & STORE NAME BEFORE ADDING PRODUCTS */}
          {signedIn && (draft.step === 'country' || draft.step === 'name') && (
            <form
              className="grid gap-5"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                if (!draft.name.trim()) {
                  setError(copy.invalidName);
                  return;
                }
                const country = draft.country || 'IN';
                const currency = draft.currency || getCurrencyForCountry(country);
                const code = getCallingCodeForCountry(country);
                if (!nationalPhone) setCallingCode(code);
                void go('products', {
                  name: draft.name.trim(),
                  country,
                  currency
                });
              }}
            >
              <h1 ref={headingRef} tabIndex={-1} className="text-2xl sm:text-3xl font-black text-slate-900">
                {copy.country}
              </h1>

              <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                <span>{copy.countryLabel}</span>
                <select
                  className={inputClass}
                  value={draft.country || 'IN'}
                  onChange={(e) => {
                    const nextCountry = e.target.value || 'IN';
                    const nextCurrency = getCurrencyForCountry(nextCountry);
                    const nextCode = getCallingCodeForCountry(nextCountry);
                    if (!nationalPhone) setCallingCode(nextCode);
                    patch({ country: nextCountry, currency: nextCurrency });
                  }}
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {regions.of(c.code) || c.name} ({c.symbol} {c.currency})
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                <span>{copy.storeNameLabel}</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder={copy.storeNamePlaceholder}
                  value={draft.name}
                  onChange={(e) => patch({ name: e.target.value })}
                  className={inputClass}
                />
                {draft.name.trim() && (
                  <span className="text-xs font-medium text-emerald-800" dir="ltr">
                    🔗 /store/{availableStoreSlug(draft.name, draft.id, [])}
                  </span>
                )}
              </label>

              <button type="submit" disabled={busy} className={primaryBtn}>
                {busy ? t.saving : `${t.next} →`}
              </button>
            </form>
          )}

          {/* STEP 3: SINGLE-SCREEN PRODUCT ENTRY (PHOTO + NAME + PRICE) FOR PRODUCT 1, 2, 3 */}
          {signedIn &&
            (draft.step === 'products' ||
              draft.step === 'productName' ||
              draft.step === 'productPrice' ||
              draft.step === 'productPhoto') && (
              <div className="grid gap-5">
                <div className="space-y-1">
                  <h1 ref={headingRef} tabIndex={-1} className="text-2xl sm:text-3xl font-black text-slate-900">
                    {copy.products}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600">{copy.productIntro}</p>
                </div>

                {/* Product 1 / 2 / 3 Visual Tracker */}
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((idx) => {
                    const added = draft.products[idx];
                    const isCurrent = idx === draft.products.length;
                    return (
                      <div
                        key={idx}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold ${
                          added
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : isCurrent
                            ? 'border-emerald-600 bg-white text-slate-900 ring-2 ring-emerald-600/20'
                            : 'border-slate-200 bg-slate-50 text-slate-400'
                        }`}
                      >
                        {added ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> : null}
                        <span>
                          {copy.product} {idx + 1}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Previously Added Items Compact Strip */}
                {draft.products.length > 0 && (
                  <ul className="grid gap-2">
                    {draft.products.map((prod, idx) => (
                      <li
                        key={prod.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {prod.imageUrl ? (
                            <img src={prod.imageUrl} alt={prod.name} className="h-11 w-11 rounded-lg object-cover shrink-0" />
                          ) : (
                            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 shrink-0">
                              <Package className="h-5 w-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">
                              {idx + 1}. {prod.name}
                            </p>
                            <p className="text-xs font-semibold text-emerald-800">
                              {currencySymbol} {prod.price}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRemoveProduct(prod.id)}
                          aria-label={`Remove ${prod.name}`}
                          className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Unified Single-Card Form: Photo + Name + Price */}
                <form
                  className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-4"
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void handleSaveProductAndNext(false);
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                      {copy.product} {Math.min(draft.products.length + 1, 10)}
                    </span>
                  </div>

                  {/* 1. Image Upload First (Optional, Camera + File) */}
                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-slate-800">{copy.productPhotoLabel}</label>
                    {draft.productPhoto ? (
                      <div className="relative overflow-hidden rounded-2xl border border-emerald-200 bg-white p-2 flex items-center gap-3">
                        <img
                          src={draft.productPhoto}
                          alt="Product preview"
                          className="h-20 w-20 rounded-xl object-cover shrink-0 border border-slate-200"
                        />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                            <Check className="h-3 w-3" /> {copy.saved}
                          </span>
                          <div>
                            <button
                              type="button"
                              onClick={() => patch({ productPhoto: '' })}
                              className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                            >
                              {copy.removePhoto}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        <label
                          className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-emerald-600/40 bg-emerald-50 px-3 py-2.5 text-xs sm:text-sm font-bold text-emerald-900 hover:bg-emerald-100 cursor-pointer transition-colors ${
                            uploadingPhoto ? 'opacity-50 pointer-events-none' : ''
                          }`}
                        >
                          <Camera className="h-4 w-4 text-emerald-700 shrink-0" />
                          <span>{uploadingPhoto ? copy.uploadingPhoto : copy.takePhoto}</span>
                          <input
                            className="sr-only"
                            type="file"
                            accept="image/*"
                            capture="environment"
                            disabled={uploadingPhoto || busy}
                            onChange={(event) => {
                              void handlePhotoUpload(event.currentTarget.files?.[0]);
                              event.currentTarget.value = '';
                            }}
                          />
                        </label>

                        <label
                          className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors ${
                            uploadingPhoto ? 'opacity-50 pointer-events-none' : ''
                          }`}
                        >
                          <ImagePlus className="h-4 w-4 text-slate-600 shrink-0" />
                          <span>{uploadingPhoto ? copy.uploadingPhoto : copy.chooseGallery}</span>
                          <input
                            className="sr-only"
                            type="file"
                            accept="image/*"
                            disabled={uploadingPhoto || busy}
                            onChange={(event) => {
                              void handlePhotoUpload(event.currentTarget.files?.[0]);
                              event.currentTarget.value = '';
                            }}
                          />
                        </label>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-500">{copy.photoHelp}</p>
                  </div>

                  {/* Gentle Highlight Cue Once Photo Is Uploaded */}
                  {needsRemainingDetailsNudge && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-950 animate-pulse"
                    >
                      <Sparkles className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{copy.remainingDetailsNudge}</span>
                    </div>
                  )}

                  {/* 2. Product Name */}
                  <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                    <span>{copy.productNameLabel} *</span>
                    <input
                      type="text"
                      required={draft.products.length === 0 || hasPendingProductInput}
                      maxLength={100}
                      placeholder={copy.productNamePlaceholder}
                      value={draft.productName}
                      onChange={(e) => patch({ productName: e.target.value })}
                      className={`${inputClass} ${
                        hasPhotoUploaded && !currentNameValid ? 'border-amber-400 ring-2 ring-amber-400/30' : ''
                      }`}
                    />
                  </label>

                  {/* 3. Price + Editable Currency (Default ₹ INR) */}
                  <div className="grid gap-1.5">
                    <label className="text-sm font-bold text-slate-800">{copy.productPriceLabel} *</label>
                    <div className="flex gap-2">
                      <select
                        aria-label={copy.changeCurrency}
                        value={selectedCurrency}
                        onChange={(e) => patch({ currency: e.target.value })}
                        className="min-h-12 w-32 sm:w-36 shrink-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs sm:text-sm font-bold text-slate-800 focus:border-emerald-700 focus:outline-2 focus:outline-emerald-700"
                      >
                        {ALL_CURRENCIES.map((cur) => (
                          <option key={cur} value={cur}>
                            {CURRENCY_LABELS[cur] || cur}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0.01"
                        max={100000000}
                        required={draft.products.length === 0 || hasPendingProductInput}
                        placeholder="250"
                        value={draft.productPrice}
                        onChange={(e) => patch({ productPrice: e.target.value })}
                        className={`${inputClass} flex-1 font-bold ${
                          hasPhotoUploaded && !currentPriceValid ? 'border-amber-400 ring-2 ring-amber-400/30' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {/* Single Clear Primary Action (Never Two Preview Buttons) */}
                  <div className="grid gap-2 pt-1">
                    {draft.products.length >= 1 && !hasPendingProductInput ? (
                      <button
                        type="button"
                        disabled={busy || uploadingPhoto}
                        onClick={openStorePreview}
                        className={primaryBtn}
                      >
                        <Rocket className="h-4 w-4" />
                        <span>
                          {copy.previewNow} ({draft.products.length}) →
                        </span>
                      </button>
                    ) : draft.products.length >= 2 ? (
                      <button
                        type="submit"
                        disabled={busy || uploadingPhoto}
                        className={`${primaryBtn} ${
                          readyToHighlightAction ? 'ring-4 ring-emerald-500/30 shadow-lg' : ''
                        }`}
                      >
                        <Rocket className="h-4 w-4" />
                        <span>{busy ? t.saving : copy.saveAndPreview}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="submit"
                          disabled={busy || uploadingPhoto}
                          className={`${primaryBtn} ${
                            readyToHighlightAction ? 'ring-4 ring-emerald-500/30 shadow-lg' : ''
                          }`}
                        >
                          <Plus className="h-4 w-4" />
                          <span>{busy ? t.saving : copy.saveAndNext}</span>
                        </button>

                        <button
                          type="button"
                          disabled={busy || uploadingPhoto}
                          onClick={() => void handleSaveProductAndNext(true)}
                          className={secondaryBtn}
                        >
                          <span>{copy.saveAndPreview} →</span>
                        </button>
                      </>
                    )}
                  </div>
                </form>
              </div>
            )}

          {/* STEP 4: DIRECT BUYER VIEW PREVIEW & WHATSAPP LAUNCH */}
          {signedIn && draft.step === 'review' && previewStore && (
            <div className="grid gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 ref={headingRef} tabIndex={-1} className="text-2xl sm:text-3xl font-black text-slate-900">
                    {copy.previewTitle}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{copy.previewSub}</p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowMoreDetails(!showMoreDetails)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 shadow-2xs shrink-0 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-emerald-700" />
                  <span>{showMoreDetails ? copy.hideMoreDetails : copy.addMoreDetails}</span>
                </button>
              </div>

              {/* Optional Quick Editor ("Add More Details") */}
              {showMoreDetails && (
                <div className="grid gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1 text-xs font-bold text-slate-800">
                      <span>{copy.name}</span>
                      <input
                        type="text"
                        maxLength={100}
                        value={draft.name}
                        onChange={(e) => patch({ name: e.target.value })}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold"
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-bold text-slate-800">
                      <span>{copy.taglineLabel}</span>
                      <input
                        type="text"
                        maxLength={140}
                        placeholder={copy.taglinePlaceholder}
                        value={draft.tagline || ''}
                        onChange={(e) => patch({ tagline: e.target.value })}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                      />
                    </label>
                  </div>

                  <label className="grid gap-1 text-xs font-bold text-slate-800">
                    <span>{copy.descriptionLabel}</span>
                    <textarea
                      rows={2}
                      maxLength={500}
                      placeholder={copy.descriptionPlaceholder}
                      value={draft.description || ''}
                      onChange={(e) => patch({ description: e.target.value })}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-semibold text-slate-600">
                      {draft.products.length} {copy.product.toLowerCase()}
                      {draft.products.length > 1 ? 's' : ''} added
                    </span>
                    <button
                      type="button"
                      onClick={() => void go('products')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-emerald-600 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{copy.products}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* REAL WEBSITE FRAME CHROME */}
              <div className="space-y-2.5">
                <div
                  className={`mx-auto transition-all duration-300 rounded-[1.75rem] border border-slate-300/90 bg-slate-900 shadow-2xl overflow-hidden ${
                    previewFrame === 'mobile' ? 'max-w-[390px]' : 'w-full'
                  }`}
                >
                  {/* Realistic Browser Top Bar */}
                  <div className="bg-slate-900 px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 text-white border-b border-slate-800">
                    <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                    </div>

                    <div
                      dir="ltr"
                      className="flex-1 min-w-0 max-w-md mx-auto rounded-full bg-slate-800/90 border border-slate-700 px-3 py-1 flex items-center gap-1.5 text-[11px] font-mono text-emerald-300"
                    >
                      <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span className="truncate">
                        https://kadalink.vercel.app/store/{previewStore.slug}
                      </span>
                    </div>

                    <div className="hidden md:flex items-center gap-1 rounded-lg bg-slate-800 p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewFrame('desktop')}
                        aria-label="Desktop website view"
                        className={`p-1 rounded-md transition-colors cursor-pointer ${
                          previewFrame === 'desktop'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Monitor className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewFrame('mobile')}
                        aria-label="Mobile website view"
                        className={`p-1 rounded-md transition-colors cursor-pointer ${
                          previewFrame === 'mobile'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Interactive Real Storefront Inside Browser Frame */}
                  <div className="bg-white">
                    <StorefrontView
                      store={previewStore}
                      locale={locale}
                      onLocaleChange={switchLanguage}
                      cart={previewCart}
                      onAddToCart={(product) => {
                        setPreviewCart((prev) => {
                          const existing = prev.find((item) => item.product.id === product.id);
                          return existing
                            ? prev.map((item) =>
                                item.product.id === product.id ? { ...item, quantity: Math.min(99, item.quantity + 1) } : item
                              )
                            : [...prev, { product, quantity: 1 }];
                        });
                      }}
                      onUpdateQuantity={(productId, qty) => {
                        setPreviewCart((prev) =>
                          qty <= 0
                            ? prev.filter((item) => item.product.id !== productId)
                            : prev.map((item) => (item.product.id === productId ? { ...item, quantity: qty } : item))
                        );
                      }}
                      onOpenCart={() => setIsPreviewCartOpen(true)}
                      isCartOpen={isPreviewCartOpen}
                      onCloseCart={() => setIsPreviewCartOpen(false)}
                      previewMode
                    />
                  </div>
                </div>
              </div>

              {/* COMPACT BOTTOM WHATSAPP LAUNCH DOCK */}
              <form
                onSubmit={(e) => void handlePublishStore(e)}
                className="rounded-2xl border border-slate-200 bg-slate-50/95 p-3 sm:p-4 shadow-sm space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5 shrink-0">
                    <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" />
                    <span>{copy.whatsappSectionTitle}</span>
                  </label>

                  <div className="flex items-center gap-1.5 sm:max-w-xs w-full">
                    <select
                      aria-label="Country calling code"
                      className="min-h-10 w-24 sm:w-28 shrink-0 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-900 focus:border-emerald-700 focus:outline-2 focus:outline-emerald-700"
                      dir="ltr"
                      value={callingCode}
                      onChange={(e) => {
                        const code = e.target.value;
                        setCallingCode(code);
                        const matched = getCountryByCallingCode(code);
                        if (matched) patch({ whatsappNumber: code + nationalPhone });
                      }}
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.callingCode}>
                          {c.flag} {c.callingCode}
                        </option>
                      ))}
                    </select>

                    <input
                      type="tel"
                      data-clarity-mask="true"
                      autoComplete="tel"
                      dir="ltr"
                      required
                      maxLength={15}
                      placeholder="9000012345"
                      value={nationalPhone}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^0-9]/g, '');
                        setNationalPhone(digits);
                        patch({ whatsappNumber: callingCode + digits });
                      }}
                      className="min-h-10 w-full min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:border-emerald-700 focus:outline-2 focus:outline-emerald-700"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy || !draft.products.length || nationalPhone.replace(/[^0-9]/g, '').length < 5}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] px-4 py-3 text-sm sm:text-base font-black text-white shadow-md shadow-emerald-600/20 transition-all cursor-pointer disabled:bg-slate-300 disabled:text-slate-600 disabled:shadow-none disabled:cursor-not-allowed"
                >
                  <Rocket className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                  <span>{busy ? t.saving : copy.publishBtn}</span>
                </button>
              </form>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-700">
              {error}
            </p>
          )}

          {signedIn && (
            <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-sm">
              <Link href="/dashboard" className="font-bold text-emerald-800 hover:underline">
                ← {t.seeYourStores}
              </Link>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
