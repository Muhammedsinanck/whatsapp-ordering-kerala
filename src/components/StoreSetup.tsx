'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  ImagePlus,
  Loader2,
  Lock,
  MessageCircle,
  Mic,
  Monitor,
  Package,
  Pencil,
  Plus,
  Rocket,
  Smartphone,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { clearStoredUser } from '@/lib/auth';
import { availableStoreSlug, normalizePhone } from '@/lib/commerce';
import {
  COUNTRIES,
  getCallingCodeForCountry,
  getCountryByCallingCode,
  getCurrencyForCountry
} from '@/lib/countries';
import { formatCopy, getClientLanguage, getSavedClientLanguage, TRANSLATIONS, useLanguage, type SupportedLanguage } from '@/lib/i18n';
import { uploadProductImage } from '@/lib/image-upload';
import { getClientCustomApiKey } from '@/lib/client-ai-key';
import { isAiImageGeneratorEnabled, isVoiceAssistantEnabled } from '@/lib/feature-flags';
import {
  type ActiveImageGenItem,
  emitImageGeneratingEnd,
  emitImageGeneratingStart,
  isProductGeneratingImage,
  subscribeImageGenerating
} from '@/lib/image-generation-state';
import { SETUP_COPY } from '@/lib/setup-copy';
import { DRAFT_BANNER_COPY, ONBOARDING_EXTRA_COPY } from '@/lib/v1-copy';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import UserProfileMenu from '@/components/UserProfileMenu';
import StorefrontView from '@/components/StorefrontView';
import AssistantSharePanel from '@/components/AssistantSharePanel';
import { emitTourContext } from '@/lib/guided-tour';
import { aiTarget, playAiCursor } from '@/lib/ai-cursor';
import { emitStoresChanged } from '@/lib/store-sync';
import { buildShareCaption, storePublicUrl } from '@/lib/share-store';
import { analyzeStoreImprovements, getStoreImageGenerationTips } from '@/lib/store-tips';
import {
  STORE_BUILD_STATUS_EVENT,
  getStoredStoreBuildStatus,
  type StoreBuildStatusState
} from '@/lib/voice-preview';
import type { OnboardingVoiceOps } from '@/lib/onboarding-voice';
import { planOnboardingVoice } from '@/lib/onboarding-voice-plan';
import type { CartItem, GoogleUser, OnboardingDraft, OnboardingStep, Product, Store } from '@/types';

const STEP_LABELS: Record<SupportedLanguage, { step: string; labels: [string, string, string, string] }> = {
  en: { step: 'Step', labels: ['Sign in', 'Your shop', 'Products', 'Preview & launch'] },
  ml: { step: 'ഘട്ടം', labels: ['സൈൻ ഇൻ', 'നിങ്ങളുടെ കട', 'ഉൽപ്പന്നങ്ങൾ', 'പ്രിവ്യൂ & ലോഞ്ച്'] },
  hi: { step: 'चरण', labels: ['साइन इन', 'आपकी दुकान', 'उत्पाद', 'प्रिव्यू और लॉन्च'] },
  ar: { step: 'الخطوة', labels: ['تسجيل الدخول', 'متجرك', 'المنتجات', 'المعاينة والإطلاق'] }
};
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const regionsFor = (locale: string) => new Intl.DisplayNames([locale], { type: 'region' });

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
  'min-h-12 w-full min-w-0 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base text-slate-900 shadow-sm placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15';
const primaryBtn =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-center text-sm font-bold text-white shadow-lg shadow-emerald-600/25 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.99] disabled:opacity-55 transition-all cursor-pointer';
const secondaryBtn =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-semibold text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-55 transition-all cursor-pointer';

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
  const router = useRouter();
  const [sessionUser, setSessionUser] = useState<GoogleUser | null>(null);
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState('');
  const [published, setPublished] = useState<Store | null>(null);
  const [statusShareOpen, setStatusShareOpen] = useState(false);
  const [publishPhoneModalOpen, setPublishPhoneModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [callingCode, setCallingCode] = useState('+91');
  const [nationalPhone, setNationalPhone] = useState('');
  const [suggestedSlug, setSuggestedSlug] = useState('');
  const [resumedDraft, setResumedDraft] = useState(false);

  // Preview Buyer View interactive state
  const [previewCart, setPreviewCart] = useState<CartItem[]>([]);
  const [isPreviewCartOpen, setIsPreviewCartOpen] = useState(false);
  const [activeImageGens, setActiveImageGens] = useState<ActiveImageGenItem[]>([]);

  useEffect(() => subscribeImageGenerating(setActiveImageGens), []);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [previewFrame, setPreviewFrame] = useState<'mobile' | 'desktop'>('desktop');

  const [stepperOpen, setStepperOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const [buildStatus, setBuildStatus] = useState<StoreBuildStatusState | null>(null);
  const previewSectionRef = useRef<HTMLDivElement>(null);

  // Latest closures for the voice bridge (it fires from outside React, so it must never see stale state)
  const draftRef = useRef<OnboardingDraft | null>(null);
  const busyRef = useRef(false);
  const callingCodeRef = useRef('+91');
  const nationalPhoneRef = useRef('');

  busyRef.current = busy;
  callingCodeRef.current = callingCode;
  nationalPhoneRef.current = nationalPhone;

  const headingRef = useRef<HTMLHeadingElement>(null);
  const { lang: locale, setLanguage: setAppLanguage } = useLanguage();
  const copy = SETUP_COPY[locale] || SETUP_COPY.en;
  const t = TRANSLATIONS[locale] || TRANSLATIONS.en;
  const draftBanner = DRAFT_BANNER_COPY[locale] || DRAFT_BANNER_COPY.en;
  const onbExtra = ONBOARDING_EXTRA_COPY[locale] || ONBOARDING_EXTRA_COPY.en;

  useEffect(() => {
    let active = true;
    const clientLang = getClientLanguage();
    const fresh = newDraft(clientLang);

    /** Builds the on-screen draft from what Asha already collected by voice (sessionStorage bridge). */
    const buildSignedInDraft = (): { draft: OnboardingDraft; hadVoiceDraft: boolean } => {
        // If the seller started building a store via voice from Home or Dashboard, hydrate it right onto screen!
        let syncedVoiceDraft: {
          name?: string;
          whatsappNumber?: string;
          tagline?: string;
          description?: string;
          country?: string;
          currency?: string;
          locale?: SupportedLanguage;
          products?: Array<{ id?: string; name: string; price: number; unit?: string; category?: string; description?: string; imageUrl?: string }>;
        } | null = null;
        try {
          const raw = sessionStorage.getItem('kadalink_voice_draft_sync');
          if (raw) syncedVoiceDraft = JSON.parse(raw);
        } catch {
          // ignore
        }

        const syncedCountry = syncedVoiceDraft?.country || 'IN';
        const syncedCode = getCallingCodeForCountry(syncedCountry);
        const syncedDigits = (syncedVoiceDraft?.whatsappNumber || '').replace(/\D/g, '');
        const codeNum = syncedCode.replace('+', '');
        const syncedNational =
          syncedDigits.startsWith(codeNum) && syncedDigits.length >= codeNum.length + 6
            ? syncedDigits.slice(codeNum.length)
            : syncedDigits;

        setCallingCode(syncedCode);
        setNationalPhone(syncedNational);

        const syncedProducts: Product[] = Array.isArray(syncedVoiceDraft?.products)
          ? syncedVoiceDraft!.products
              .filter((p) => p?.name && Number(p.price) > 0)
              .map((p) => ({
                id: p.id || 'prod-' + crypto.randomUUID().slice(0, 8),
                name: p.name,
                price: Number(p.price),
                imageUrl: p.imageUrl || '',
                inStock: true,
                description: p.description || '',
                unit: p.unit || '',
                category: p.category || 'General'
              }))
          : [];

        const initialStep: OnboardingStep =
          syncedProducts.length > 0 ? 'review' : syncedVoiceDraft?.name ? 'products' : 'country';
        if (syncedProducts.length > 0) {
          setPreviewCart([{ product: syncedProducts[0], quantity: 1 }]);
        }

        return {
          hadVoiceDraft: Boolean(syncedVoiceDraft?.name || syncedProducts.length),
          draft: {
            ...fresh,
            id: 'store-' + crypto.randomUUID(),
            step: initialStep,
            name: syncedVoiceDraft?.name || '',
            tagline: syncedVoiceDraft?.tagline || '',
            description: syncedVoiceDraft?.description || '',
            country: syncedCountry,
            currency: syncedVoiceDraft?.currency || getCurrencyForCountry(syncedCountry),
            locale: getSavedClientLanguage() || syncedVoiceDraft?.locale || fresh.locale,
            whatsappNumber: syncedDigits,
            products: syncedProducts
          }
        };
    };

    // Optimistic paint: when Asha hands over a voice draft, the seller is already signed in (the assistant
    // requires a session), so show their store immediately instead of a blank screen while auth is confirmed.
    let optimistic = false;
    const initial = buildSignedInDraft();
    if (initial.hadVoiceDraft) {
      optimistic = true;
      draftRef.current = initial.draft;
      setDraft(initial.draft);
      setSignedIn(true);
    }

    async function confirmSession() {
      try {
        const [response, sessionRes] = await Promise.all([
          fetch('/api/onboarding', { cache: 'no-store', signal: AbortSignal.timeout(10_000) }),
          fetch('/api/auth/session', { cache: 'no-store' }).catch(() => null)
        ]);
        if (!active) return;
        if (sessionRes && sessionRes.ok) {
          const sessionJson = (await sessionRes.json().catch(() => null)) as { user?: GoogleUser | null } | null;
          if (active && sessionJson?.user) {
            setSessionUser(sessionJson.user);
          }
        }
        if (response.status === 401) {
          setSignedIn(false);
          setSessionUser(null);
          setResumedDraft(false);
          setDraft({ ...fresh, step: 'account' });
          return;
        }
        if (!response.ok) throw new Error('Could not load setup');
        const serverData = (await response.json().catch(() => null)) as {
          draft?: OnboardingDraft | null;
        } | null;
        if (!active) return;
        setSignedIn(true);
        if (!optimistic) {
          const sd = serverData?.draft;
          if (sd && (sd.name?.trim() || (sd.products && sd.products.length > 0))) {
            const c = sd.country || 'IN';
            const code = getCallingCodeForCountry(c);
            const digits = (sd.whatsappNumber || '').replace(/\D/g, '');
            const codeNum = code.replace('+', '');
            const nat =
              digits.startsWith(codeNum) && digits.length >= codeNum.length + 6
                ? digits.slice(codeNum.length)
                : digits;
            setCallingCode(code);
            setNationalPhone(nat);
            if (sd.products?.length) {
              setPreviewCart([{ product: sd.products[0], quantity: 1 }]);
            }
            const mergedSd: OnboardingDraft = {
              ...sd,
              locale: getSavedClientLanguage() || sd.locale || 'en'
            };
            draftRef.current = mergedSd;
            setResumedDraft(true);
            setDraft(mergedSd);
          } else {
            const localBuilt = buildSignedInDraft().draft;
            draftRef.current = localBuilt;
            setResumedDraft(false);
            setDraft(localBuilt);
          }
        }
      } catch {
        if (!active) return;
        // Never wipe a draft the seller is already looking at because of a slow / flaky network
        if (optimistic) return;
        setDraft({ ...fresh, step: 'account' });
        setError(SETUP_COPY[fresh.locale].error);
      }
    }
    void confirmSession();
    return () => {
      active = false;
    };
  }, []);

  // Announce personalized improvement tips right after a store goes live on /onboarding
  const announcedPublishedIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!published || announcedPublishedIdRef.current === published.id) return;
    announcedPublishedIdRef.current = published.id;
    const plan = analyzeStoreImprovements(published, locale);
    window.dispatchEvent(
      new CustomEvent('kadalink-assistant-say', {
        detail: {
          text: `Woohoo! ${published.name} is live! ${plan.spokenSummary}`
        }
      })
    );
  }, [published, locale]);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [draft?.step, published]);

  useEffect(() => {
    emitTourContext({
      isSignedIn: signedIn,
      onboardingStep: draft?.step,
      onboardingPublished: Boolean(published),
      publishPhoneModalOpen
    });
  }, [signedIn, draft?.step, published, publishPhoneModalOpen]);

  // ---- Voice bridge: the global assistant (mic) sends what the seller said; this page fills + navigates ----
  const applyVoiceRef = useRef<(ops: OnboardingVoiceOps) => Promise<void>>(async () => {});

  useEffect(() => {
    const onApply = (e: Event) => {
      const detail = (e as CustomEvent<{ ops?: OnboardingVoiceOps; reply?: string }>).detail;
      if (!detail?.ops) return;
      if (detail.reply) setVoiceNote(detail.reply);
      void applyVoiceRef.current(detail.ops);
    };
    const normProductName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

    const persistMergedDraft = (merged: OnboardingDraft) => {
      try {
        sessionStorage.setItem('kadalink_voice_draft_sync', JSON.stringify(merged));
      } catch {
        // ignore storage errors
      }
      void fetch('/api/onboarding', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(merged)
      }).catch(() => {});
    };

    const onDraftSync = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          name?: string;
          whatsappNumber?: string;
          tagline?: string;
          description?: string;
          country?: string;
          currency?: string;
          products?: Array<{ id?: string; name: string; price: number; unit?: string; category?: string; description?: string; imageUrl?: string }>;
        } | null>
      ).detail;
      if (!detail) return;
      const prev = draftRef.current;
      if (!prev) return;
      const products: Product[] = Array.isArray(detail.products)
        ? detail.products
            .filter((p) => p?.name && Number(p.price) > 0)
            .map((p) => {
              const pNorm = normProductName(p.name);
              const existing = prev.products.find(
                (ep) =>
                  (p.id && ep.id === p.id) ||
                  ep.name.toLowerCase() === p.name.toLowerCase() ||
                  normProductName(ep.name) === pNorm
              );
              return {
                id: existing?.id || p.id || 'prod-' + crypto.randomUUID().slice(0, 8),
                name: p.name,
                price: Number(p.price),
                imageUrl: p.imageUrl || existing?.imageUrl || '',
                inStock: true,
                description: p.description || existing?.description || '',
                unit: p.unit || existing?.unit || '',
                category: p.category || existing?.category || 'General'
              };
            })
        : prev.products;
      const nextStep: OnboardingStep =
        products.length > 0 ? 'review' : detail.name || prev.name ? 'products' : prev.step;
      if (detail.whatsappNumber) {
        const c = detail.country || prev.country || 'IN';
        const code = getCallingCodeForCountry(c);
        const digits = detail.whatsappNumber.replace(/\D/g, '');
        const codeNum = code.replace('+', '');
        const nat =
          digits.startsWith(codeNum) && digits.length >= codeNum.length + 6
            ? digits.slice(codeNum.length)
            : digits;
        setCallingCode(code);
        setNationalPhone(nat);
      }
      const merged: OnboardingDraft = {
        ...prev,
        name: detail.name || prev.name,
        tagline: detail.tagline ?? prev.tagline,
        description: detail.description ?? prev.description,
        country: detail.country || prev.country,
        currency: detail.currency || prev.currency,
        whatsappNumber: detail.whatsappNumber || prev.whatsappNumber,
        products,
        step: nextStep
      };
      draftRef.current = merged;
      setDraft(merged);
      if (products.length > 0) {
        setPreviewCart((cartPrev) =>
          cartPrev.length === 0
            ? [{ product: products[0], quantity: 1 }]
            : cartPrev.map((ci) => {
                const updatedProd = products.find((p) => p.id === ci.product.id || p.name === ci.product.name);
                return updatedProd ? { ...ci, product: updatedProd } : ci;
              })
        );
      }
      if (products.some((p) => Boolean(p.imageUrl))) {
        persistMergedDraft(merged);
      }
      setTimeout(() => {
        previewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 150);
    };

    const onDraftPhotoReady = (e: Event) => {
      const detail = (e as CustomEvent<{ productId?: string; productName?: string; imageUrl?: string }>).detail;
      if (!detail?.imageUrl || !draftRef.current) return;
      const prev = draftRef.current;
      const targetNorm = normProductName(detail.productName || '');
      let changed = false;
      const nextProducts = prev.products.map((p) => {
        const idHit = Boolean(detail.productId) && p.id === detail.productId;
        const nameHit = Boolean(targetNorm) && normProductName(p.name) === targetNorm;
        const fuzzyHit =
          !idHit &&
          !nameHit &&
          targetNorm.length >= 4 &&
          (normProductName(p.name).includes(targetNorm) || targetNorm.includes(normProductName(p.name)));
        if (idHit || nameHit || fuzzyHit) {
          changed = true;
          return { ...p, imageUrl: detail.imageUrl! };
        }
        return p;
      });
      if (!changed) return;
      const merged: OnboardingDraft = { ...prev, products: nextProducts };
      draftRef.current = merged;
      setDraft(merged);
      setPreviewCart((cartPrev) =>
        cartPrev.map((ci) => {
          const updatedProd = nextProducts.find((p) => p.id === ci.product.id || p.name === ci.product.name);
          return updatedProd ? { ...ci, product: updatedProd } : ci;
        })
      );
      persistMergedDraft(merged);
    };

    const onBuildStatus = (e: Event) => {
      const detail = (e as CustomEvent<StoreBuildStatusState | null>).detail;
      setBuildStatus(detail?.active ? detail : null);
    };
    const storedBuild = getStoredStoreBuildStatus();
    if (storedBuild?.active) setBuildStatus(storedBuild);

    window.addEventListener('kadalink-onboarding-apply', onApply);
    window.addEventListener('kadalink-voice-draft-sync', onDraftSync);
    window.addEventListener('kadalink-draft-photo-ready', onDraftPhotoReady);
    window.addEventListener(STORE_BUILD_STATUS_EVENT, onBuildStatus);
    return () => {
      window.removeEventListener('kadalink-onboarding-apply', onApply);
      window.removeEventListener('kadalink-voice-draft-sync', onDraftSync);
      window.removeEventListener('kadalink-draft-photo-ready', onDraftPhotoReady);
      window.removeEventListener(STORE_BUILD_STATUS_EVENT, onBuildStatus);
    };
  }, []);

  useEffect(() => {
    if (!voiceNote) return;
    const timer = setTimeout(() => setVoiceNote(''), 9000);
    return () => clearTimeout(timer);
  }, [voiceNote]);

  // Tell the assistant where the seller is, so "250" on the product screen means the price
  useEffect(() => {
    if (!draft) return;
    const cleanNational = nationalPhone.replace(/\D/g, '');
    const fullNumber = cleanNational
      ? `${(callingCode || '+91').replace(/\D/g, '')}${cleanNational}`
      : draft.whatsappNumber || '';
    window.dispatchEvent(
      new CustomEvent('kadalink-onboarding-state', {
        detail: {
          step: draft.step,
          signedIn,
          name: draft.name,
          country: draft.country,
          currency: draft.currency,
          locale: draft.locale,
          tagline: draft.tagline,
          description: draft.description,
          whatsappNumber: fullNumber,
          productsCount: draft.products.length,
          productName: draft.productName,
          productPrice: draft.productPrice,
          hasPhone: cleanNational.length >= 5,
          published: Boolean(published),
          products: draft.products.map((p) => ({
            id: p.id,
            name: p.name,
            price: p.price,
            unit: p.unit,
            category: p.category,
            description: p.description,
            imageUrl: p.imageUrl
          }))
        }
      })
    );
  }, [draft, signedIn, callingCode, nationalPhone, published]);

  useEffect(
    () => () => {
      window.dispatchEvent(new CustomEvent('kadalink-onboarding-state', { detail: null }));
    },
    []
  );

  function switchLanguage(nextLocale: SupportedLanguage) {
    setAppLanguage(nextLocale);
    setDraft((prev) => (prev ? { ...prev, locale: nextLocale } : prev));
  }

  async function handleDiscardDraft() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fetch('/api/onboarding', { method: 'DELETE' }).catch(() => null);
      try {
        sessionStorage.removeItem('kadalink_voice_draft_sync');
      } catch {}
      const clean: OnboardingDraft = {
        ...newDraft(locale),
        id: 'store-' + crypto.randomUUID(),
        step: signedIn ? 'country' : 'account'
      };
      draftRef.current = clean;
      setCallingCode('+91');
      setNationalPhone('');
      setPreviewCart([]);
      setSuggestedSlug('');
      setPublishPhoneModalOpen(false);
      setResumedDraft(false);
      setDraft(clean);
    } finally {
      setBusy(false);
    }
  }

  async function persist(next: OnboardingDraft) {
    if (!signedIn) return;
    const response = await fetch('/api/onboarding', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...next, locale: getClientLanguage() })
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
        locale: getClientLanguage(),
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
      try {
        sessionStorage.removeItem('kadalink_voice_draft_sync');
      } catch {}
      emitStoresChanged({ updatedStores: [created] });
      setPublishPhoneModalOpen(false);
      setResumedDraft(false);
      setPublished(created);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : copy.error);
    } finally {
      setBusy(false);
    }
  }

  /**
   * Executes the plan produced by planOnboardingVoice using a single local `working` snapshot
   * so rapid multi-step voice utterances (fill -> next -> save -> preview -> publish) never hit
   * stale React closures or collide with slow PUT /api/onboarding saves.
   */
  async function applyVoiceOps(ops: OnboardingVoiceOps) {
    const current = draftRef.current;
    if (!current) return;

    const deadline = Date.now() + 8000;
    while (busyRef.current && Date.now() < deadline) await sleep(80);

    const point = (target: string, label: string) =>
      playAiCursor({ selector: aiTarget(target), label, kind: 'busy', holdMs: 650, waitMs: 1200 });
    const tellChat = (text: string) =>
      window.dispatchEvent(new CustomEvent('kadalink-assistant-say', { detail: { text } }));

    let working: OnboardingDraft = { ...current, products: [...current.products] };
    let workingCode = callingCodeRef.current || '+91';
    let workingPhone = nationalPhoneRef.current || '';

    const commitDraft = async (next: OnboardingDraft, shouldPersist: boolean) => {
      working = next;
      draftRef.current = next;
      setDraft(next);
      if (shouldPersist && signedIn) {
        setBusy(true);
        busyRef.current = true;
        try {
          await persist(next);
        } catch {
          setError(copy.error);
        } finally {
          setBusy(false);
          busyRef.current = false;
        }
      }
    };

    const plan = planOnboardingVoice(ops, {
      step: working.step,
      name: working.name,
      country: working.country || 'IN',
      productName: working.productName,
      productPrice: working.productPrice,
      productsCount: working.products.length,
      hasPhone: workingPhone.replace(/\D/g, '').length >= 5
    });

    setError('');
    for (const step of plan) {
      switch (step.type) {
        case 'switch_language': {
          switchLanguage(step.locale);
          working = { ...working, locale: step.locale };
          draftRef.current = working;
          break;
        }
        case 'set_fields': {
          const { callingCode: nextCode, ...draftChanges } = step.changes;
          if (nextCode && !workingPhone) {
            workingCode = nextCode;
            callingCodeRef.current = nextCode;
            setCallingCode(nextCode);
          }
          if (draftChanges.country) {
            void point('onb-country', `Country: ${regionsFor(working.locale || locale).of(draftChanges.country) || draftChanges.country}`);
          }
          if (draftChanges.name) void point('onb-name', `Shop name: ${draftChanges.name}`);
          await commitDraft({ ...working, ...draftChanges }, false);
          if (draftChanges.productName) void point('onb-product-name', `Product: ${draftChanges.productName}`);
          if (draftChanges.productPrice) void point('onb-product-price', `Price: ${draftChanges.productPrice}`);
          break;
        }
        case 'set_phone': {
          if (step.callingCode) {
            workingCode = step.callingCode;
            callingCodeRef.current = step.callingCode;
            setCallingCode(step.callingCode);
          }
          workingPhone = step.national;
          nationalPhoneRef.current = step.national;
          setNationalPhone(step.national);
          void point('onb-phone', 'Entering your WhatsApp number');
          break;
        }
        case 'add_products': {
          const added: Product[] = step.products.map((p) => ({
            id: 'prod-' + crypto.randomUUID().slice(0, 8),
            name: p.name,
            price: p.price,
            imageUrl: '',
            inStock: true,
            description: '',
            unit: ''
          }));
          const updatedProducts = [...working.products, ...added].slice(0, 20);
          await commitDraft({ ...working, products: updatedProducts }, true);
          break;
        }
        case 'generate_photo': {
          if (!isAiImageGeneratorEnabled()) {
            tellChat('AI photo generation is currently turned off. Please use Take Photo or Choose from Gallery!');
            break;
          }
          const targetOnScreen = working.productName.trim();
          const lastSavedWithoutPhoto = [...working.products].reverse().find((p) => !p.imageUrl);
          const photoTargetName =
            step.productName?.trim() || targetOnScreen || lastSavedWithoutPhoto?.name || working.products.at(-1)?.name;
          if (!photoTargetName) {
            tellChat('Tell me the product name first, then I will generate a studio photo for it.');
            break;
          }
          setUploadingPhoto(true);
          const tips = getStoreImageGenerationTips({
            storeName: working.name,
            productNames: [photoTargetName, ...working.products.map((p) => p.name)],
            locale: working.locale || locale
          });
          if (tips[0]) {
            tellChat(`Generating a studio photo for "${photoTargetName}" now. ${tips[0]}`);
          }
          const genKey = emitImageGeneratingStart({ productName: photoTargetName });
          try {
            const res = await fetch('/api/ai/generate-image', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                productName: photoTargetName,
                storeName: working.name || 'My Store',
                customApiKey: getClientCustomApiKey() || undefined,
                allowPlaceholder: true
              })
            });
            const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
            const phoneHint =
              workingPhone.replace(/\D/g, '').length < 5
                ? ' Next, tell me your WhatsApp number with country code to publish your store!'
                : '';
            if (!res.ok || !data.url) {
              setError(data.error || copy.photoError);
              tellChat(`I could not generate a photo for "${photoTargetName}" right now. You can upload one or try again.`);
            } else if (targetOnScreen && targetOnScreen.toLowerCase() === photoTargetName.toLowerCase()) {
              await commitDraft({ ...working, productPhoto: data.url }, true);
              tellChat(`AI photo added for "${photoTargetName}"!${phoneHint}`);
            } else {
              const targetIdx = working.products.findIndex(
                (p) => p.name.toLowerCase() === photoTargetName.toLowerCase()
              );
              if (targetIdx >= 0) {
                const updated = working.products.map((p, i) => (i === targetIdx ? { ...p, imageUrl: data.url! } : p));
                await commitDraft({ ...working, products: updated }, true);
                tellChat(`AI photo added for "${photoTargetName}"!${phoneHint}`);
              } else {
                await commitDraft({ ...working, productPhoto: data.url }, true);
                tellChat(`AI photo added for "${photoTargetName}"!${phoneHint}`);
              }
            }
          } catch {
            setError(copy.photoError);
          } finally {
            emitImageGeneratingEnd({ key: genKey, productName: photoTargetName });
            setUploadingPhoto(false);
          }
          break;
        }
        case 'go': {
          void point(
            step.step === 'products' ? 'onb-next' : 'onb-name',
            step.step === 'products' ? 'Going to products' : 'Going back'
          );
          await commitDraft(
            {
              ...working,
              step: step.step,
              name: working.name.trim(),
              country: working.country || 'IN',
              method: 'both',
              feeMode: 'chat'
            },
            true
          );
          break;
        }
        case 'save_product': {
          const cleanName = working.productName.trim();
          const numericPrice = Number(working.productPrice);
          if (!cleanName || !Number.isFinite(numericPrice) || numericPrice <= 0) {
            setError(copy.invalid);
            break;
          }
          void point('onb-next', 'Saving this product');
          const product: Product = {
            id: 'prod-' + crypto.randomUUID().slice(0, 8),
            name: cleanName,
            price: numericPrice,
            imageUrl: working.productPhoto || '',
            inStock: true,
            description: '',
            unit: ''
          };
          const updatedProducts = [...working.products, product];
          const shouldPreview = step.thenPreview || updatedProducts.length >= 3;
          if (shouldPreview) {
            setPreviewCart((prev) => (prev.length > 0 ? prev : [{ product: updatedProducts[0], quantity: 1 }]));
          }
          await commitDraft(
            {
              ...working,
              step: shouldPreview ? 'review' : 'products',
              products: updatedProducts,
              productName: '',
              productPrice: '',
              productPhoto: '',
              method: 'both',
              feeMode: 'chat'
            },
            true
          );
          break;
        }
        case 'preview': {
          if (!working.products.length) break;
          void point('onb-preview', 'Opening your store preview');
          setPreviewCart((prev) => (prev.length > 0 ? prev : [{ product: working.products[0], quantity: 1 }]));
          await commitDraft({ ...working, step: 'review', method: 'both', feeMode: 'chat' }, true);
          break;
        }
        case 'publish': {
          const digits = workingPhone.replace(/[^0-9]/g, '');
          const fullPhone = digits ? normalizePhone((workingCode || '+91') + digits) : '';
          if (!fullPhone || digits.length < 5) {
            setError(copy.invalidPhone);
            setPublishPhoneModalOpen(true);
            void point('onb-phone', 'Enter your WhatsApp number here');
            tellChat('Please tell me your WhatsApp number with country code (for example 91 98765 43210) so I can publish your store.');
            break;
          }
          if (!working.name.trim()) {
            setError(copy.invalidName);
            tellChat('Please tell me your shop name first so I can publish your store.');
            break;
          }
          if (!working.products.length) {
            tellChat('Please add at least one product with a price before publishing your store.');
            break;
          }

          void point('onb-publish', 'Publishing your store');
          setBusy(true);
          busyRef.current = true;
          try {
            const finalDraft: OnboardingDraft = {
              ...working,
              locale: getClientLanguage(),
              whatsappNumber: fullPhone,
              country: working.country || 'IN',
              currency: working.currency || 'INR',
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
            try {
              sessionStorage.removeItem('kadalink_voice_draft_sync');
            } catch {}
            emitStoresChanged({ updatedStores: [created] });
            setResumedDraft(false);
            setPublished(created);
          } catch (err) {
            setError(err instanceof Error && err.message ? err.message : copy.error);
          } finally {
            setBusy(false);
            busyRef.current = false;
          }
          break;
        }
        case 'toggle_details':
          setShowMoreDetails((v) => !v);
          break;
        case 'say':
          if (step.error) setError(step.message);
          else setVoiceNote(step.message);
          tellChat(step.message);
          break;
      }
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
    // Skeleton instead of a bare line of text, so navigating here mid-conversation never looks like a blank page
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10" role="status" aria-live="polite" aria-busy="true">
        <div className="mb-6 flex items-center gap-3">
          <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-emerald-600 border-t-transparent" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">{copy.starting}</p>
        </div>
        <div className="mb-6 flex gap-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-2 flex-1 animate-pulse rounded-full bg-slate-200" />
          ))}
        </div>
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8" aria-hidden="true">
          <div className="h-6 w-1/2 animate-pulse rounded-lg bg-slate-200" />
          <div className="h-4 w-3/4 animate-pulse rounded-lg bg-slate-100" />
          <div className="grid gap-4 pt-2 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="space-y-3 rounded-2xl border border-slate-100 p-4">
                <div className="h-28 animate-pulse rounded-xl bg-slate-100" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-1/3 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
          <div className="h-11 w-full animate-pulse rounded-xl bg-emerald-100" />
        </div>
      </main>
    );
  }

  const regions = new Intl.DisplayNames([locale], { type: 'region' });
  const selectedCurrency = draft.currency || getCurrencyForCountry(draft.country || 'IN') || 'INR';
  const currencySymbol = COUNTRIES.find((c) => c.currency === selectedCurrency)?.symbol || selectedCurrency;
  const stepText = STEP_LABELS[locale] || STEP_LABELS.en;
  const activeStepNumber =
    draft.step === 'account' ? 1 : draft.step === 'country' || draft.step === 'name' ? 2 : draft.step === 'review' ? 4 : 3;

  // Live Success Celebration Screen
  if (published) {
    const path = '/store/' + published.slug;
    const liveUrl = storePublicUrl(published);
    const shareMessage = encodeURIComponent(buildShareCaption(published, liveUrl));
    const improvementPlan = analyzeStoreImprovements(published, locale);

    return (
      <main lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50">
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-xs">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 sm:px-6 h-14 sm:h-16">
            <Link href="/" data-ai-target="nav-onb-done-home" data-ai-action="Go to KadaLink Home page" className="flex items-center gap-2 font-extrabold text-slate-900 shrink-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
                <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
              </div>
              <span className="text-sm sm:text-base tracking-tight">
                Kada<span className="text-emerald-600">Link</span>
              </span>
            </Link>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <LanguageSwitcher value={locale} onChange={switchLanguage} />
              {sessionUser ? (
                <UserProfileMenu
                  user={sessionUser}
                  lang={locale}
                  onLogout={async () => {
                    await clearStoredUser();
                    router.push('/');
                  }}
                />
              ) : (
                <Link href="/dashboard" data-ai-target="nav-onb-done-dashboard-top" data-ai-action="Go to My Stores dashboard" className="text-xs sm:text-sm font-bold text-emerald-800 hover:underline whitespace-nowrap">
                  {t.seeYourStores}
                </Link>
              )}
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
                data-ai-target="published-share-whatsapp"
                data-ai-action="Share the new store link with friends on WhatsApp"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb958] px-4 py-3 text-sm font-extrabold text-white shadow-md transition-all"
              >
                <MessageCircle className="h-5 w-5" />
                <span>{copy.shareWhatsapp}</span>
              </a>

              <button
                type="button"
                data-ai-target="published-share-status"
                data-ai-action="Put this website link as a ready-made WhatsApp Status"
                onClick={() => setStatusShareOpen(true)}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-3 text-sm font-extrabold text-white shadow-md transition-all cursor-pointer"
              >
                <Sparkles className="h-5 w-5 text-emerald-400" />
                <span>{onbExtra.putAsWhatsAppStatus}</span>
              </button>

              <button
                type="button"
                data-ai-target="btn-onb-copy-link"
                data-ai-action="Copy newly published store link to clipboard"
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

              <Link className={secondaryBtn} data-ai-target="link-onb-open-store" data-ai-action="Open newly published live store" href={path}>
                <ExternalLink className="h-4 w-4" />
                <span>{copy.open}</span>
              </Link>
            </div>

            {improvementPlan.tips.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                  <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
                  <span>{improvementPlan.headline}</span>
                </div>
                <ul className="space-y-1.5 text-xs font-medium text-slate-700 list-disc pl-4">
                  {improvementPlan.tips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="border-t border-slate-100 pt-3 text-center">
              <Link className="text-sm font-bold text-emerald-800 hover:underline" data-ai-target="link-onb-done-dashboard" data-ai-action="Open My Stores dashboard" href="/dashboard">
                {t.seeYourStores} →
              </Link>
            </div>
          </div>
        </section>

        {statusShareOpen && (
          <AssistantSharePanel
            store={published}
            channel="whatsapp_status"
            autoTrigger={false}
            onClose={() => setStatusShareOpen(false)}
          />
        )}
      </main>
    );
  }

  // Full-Screen Store Preview (Step 4)
  if (signedIn && draft.step === 'review' && previewStore) {
    draftRef.current = draft;
    applyVoiceRef.current = applyVoiceOps;
    const hasValidPhone = nationalPhone.replace(/[^0-9]/g, '').length >= 5;

    return (
      <main
        lang={locale}
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        data-ai-target="page-onboarding"
        className="min-h-screen w-full max-w-full bg-slate-100 flex flex-col overflow-x-clip pb-28"
      >
        <header className="sticky top-0 z-40 bg-slate-950 text-white border-b border-slate-800 shadow-sm">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                data-ai-target="btn-onb-back-products"
                data-ai-action="Go back to edit or add products"
                disabled={busy}
                onClick={() => void go('products')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold text-white cursor-pointer shrink-0"
              >
                <ArrowLeft className={`h-3.5 w-3.5 ${locale === 'ar' ? 'rotate-180' : ''}`} />
                <span>{t.back}</span>
              </button>
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300 truncate">
                {copy.previewTitle}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                data-ai-target="btn-onb-more-details"
                data-ai-action="Toggle extra store name, tagline, and description editor"
                onClick={() => setShowMoreDetails((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold text-white cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">
                  {showMoreDetails ? copy.hideMoreDetails : copy.addMoreDetails}
                </span>
                <span className="sm:hidden">{showMoreDetails ? t.back : onbExtra.editBtn}</span>
              </button>

              <div className="hidden md:flex items-center gap-1 rounded-lg bg-slate-800 p-0.5 shrink-0">
                <button
                  type="button"
                  data-ai-target="btn-onb-frame-desktop"
                  data-ai-action="Switch store preview frame to Desktop view"
                  onClick={() => setPreviewFrame('desktop')}
                  aria-label="Desktop website view"
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    previewFrame === 'desktop' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  data-ai-target="btn-onb-frame-mobile"
                  data-ai-action="Switch store preview frame to Mobile view"
                  onClick={() => setPreviewFrame('mobile')}
                  aria-label="Mobile website view"
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    previewFrame === 'mobile' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>

              <LanguageSwitcher value={locale} onChange={switchLanguage} />
              {sessionUser && (
                <UserProfileMenu
                  user={sessionUser}
                  lang={locale}
                  onLogout={async () => {
                    await clearStoredUser();
                    router.push('/');
                  }}
                />
              )}
            </div>
          </div>
        </header>

        {resumedDraft && (
          <div className="bg-amber-50 border-b border-amber-200 px-3 sm:px-6 py-2">
            <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-amber-950">{draftBanner.resuming}</span>
              <button
                type="button"
                data-ai-target="btn-onb-discard-draft"
                data-ai-action="Discard saved unfinished store draft and start fresh"
                disabled={busy}
                onClick={() => void handleDiscardDraft()}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-950 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                <span>{draftBanner.startFresh}</span>
              </button>
            </div>
          </div>
        )}

        {showMoreDetails && (
          <section className="bg-white border-b border-emerald-200 px-3 sm:px-6 py-4 shadow-sm">
            <div className="max-w-4xl mx-auto grid gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-bold text-slate-800">
                  <span>{copy.name}</span>
                  <input
                    type="text"
                    maxLength={100}
                    value={draft.name}
                    onChange={(e) => patch({ name: e.target.value })}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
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
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  {formatCopy(onbExtra.productsAdded, { count: draft.products.length })}
                </span>
                <button
                  type="button"
                  data-ai-target="btn-onb-manage-products"
                  data-ai-action="Switch back to products list to add more products"
                  onClick={() => void go('products')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-600 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.products}</span>
                </button>
              </div>
            </div>
          </section>
        )}

        <div
          ref={previewSectionRef}
          className={`flex-1 w-full mx-auto transition-all duration-300 ${
            previewFrame === 'mobile'
              ? 'max-w-[400px] my-4 rounded-3xl overflow-hidden shadow-2xl border border-slate-300 bg-white'
              : 'bg-white'
          }`}
        >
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
            generatingProductNames={[
              ...(buildStatus?.generatingProducts || []),
              ...activeImageGens.map((g) => g.productName)
            ]}
          />
        </div>

        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-emerald-200 bg-white/95 backdrop-blur-md px-3 sm:px-6 py-3 shadow-[0_-10px_30px_-10px_rgba(15,23,42,0.18)]">
          <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5">
            <div className="hidden sm:block min-w-0">
              <p className="text-xs font-extrabold text-slate-900 truncate">{previewStore.name}</p>
              <p className="text-[11px] text-slate-500 truncate">{copy.previewSub}</p>
            </div>
            <button
              type="button"
              data-ai-target="onb-publish"
              data-ai-action="Open WhatsApp number step and publish store live"
              disabled={busy || !draft.products.length}
              onClick={() => {
                setError('');
                setPublishPhoneModalOpen(true);
              }}
              className="inline-flex min-h-12 w-full sm:w-auto sm:min-w-[260px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] px-6 py-3 text-sm sm:text-base font-black text-white shadow-lg shadow-emerald-600/25 transition-all cursor-pointer disabled:opacity-50"
            >
              <Rocket className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <span>{t.publishBtn}</span>
            </button>
          </div>
        </div>

        {publishPhoneModalOpen && (
          <div className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3">
            <div
              role="dialog"
              aria-modal="true"
              aria-label={copy.whatsappSectionTitle}
              className="w-full max-w-md rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 animate-scaleUp"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#25D366]/15 text-[#1fb958]">
                    <MessageCircle className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-base font-black text-slate-900">{copy.number}</h2>
                    <p className="text-xs text-slate-500">{copy.numberHelp}</p>
                  </div>
                </div>
                <button
                  type="button"
                  data-ai-target="btn-onb-close-phone-modal"
                  data-ai-action="Close WhatsApp phone number modal"
                  onClick={() => setPublishPhoneModalOpen(false)}
                  aria-label="Close"
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={(e) => void handlePublishStore(e)} className="space-y-4">
                <div className="flex min-w-0 items-center gap-2" dir="ltr">
                  <select
                    aria-label="Country calling code"
                    className="min-h-12 w-24 shrink-0 rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-900 focus:border-emerald-700 focus:outline-2 focus:outline-emerald-700"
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
                    data-ai-target="onb-phone"
                    data-clarity-mask="true"
                    autoComplete="tel"
                    autoFocus
                    dir="ltr"
                    required
                    maxLength={15}
                    placeholder="9876543210"
                    value={nationalPhone}
                    onChange={(e) => {
                      setError('');
                      const digits = e.target.value.replace(/[^0-9]/g, '');
                      setNationalPhone(digits);
                      patch({ whatsappNumber: callingCode + digits });
                    }}
                    className="min-h-12 w-full min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base font-mono font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:border-emerald-700 focus:outline-2 focus:outline-emerald-700"
                  />
                </div>

                {error && (
                  <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  data-ai-target="btn-onb-confirm-publish"
                  data-ai-action="Publish store live and open share options"
                  data-ai-confirm="true"
                  disabled={busy || !hasValidPhone}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-4 py-3 text-sm font-black text-white shadow-lg shadow-emerald-600/25 transition-all cursor-pointer disabled:bg-slate-300 disabled:text-slate-600 disabled:shadow-none disabled:cursor-not-allowed"
                >
                  <Rocket className="h-4 w-4 shrink-0" />
                  <span>{busy ? t.saving : copy.publishBtn}</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    );
  }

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

  draftRef.current = draft;
  applyVoiceRef.current = applyVoiceOps;

  return (
    <main lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen w-full max-w-full bg-gradient-to-b from-emerald-50/70 via-white to-slate-50 pb-32 sm:pb-14 overflow-x-clip">
      {/* Unified Sticky Header with Multi-Script Language Switcher */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 sm:px-6 h-14 sm:h-16">
          <Link href="/" data-ai-target="nav-onb-home" data-ai-action="Go to KadaLink Home page" className="flex items-center gap-2 font-extrabold text-slate-900 shrink-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
              <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
            </div>
            <span className="text-sm sm:text-base tracking-tight">
              Kada<span className="text-emerald-600">Link</span>
            </span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <LanguageSwitcher value={locale} onChange={switchLanguage} />
            {sessionUser ? (
              <UserProfileMenu
                user={sessionUser}
                lang={locale}
                onLogout={async () => {
                  await clearStoredUser();
                  router.push('/');
                }}
              />
            ) : (
              <Link
                href="/login"
                data-ai-target="nav-onb-login"
                data-ai-action="Open Seller Login page"
                className="inline-flex items-center px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] sm:text-xs font-bold whitespace-nowrap"
              >
                {t.sellerLogin}
              </Link>
            )}
          </div>
        </div>
      </header>

      <section data-ai-target="page-onboarding" className="mx-auto w-full px-2 sm:px-4 pt-3 sm:pt-8 max-w-xl">
        <div className="grid min-w-0 max-w-full gap-4 sm:gap-5 rounded-2xl sm:rounded-[2rem] border border-white bg-white/95 p-3.5 sm:p-8 shadow-[0_24px_70px_-28px_rgba(5,150,105,0.35)] ring-1 ring-slate-900/5 backdrop-blur overflow-x-clip">
          {resumedDraft && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs">
              <span className="font-bold text-amber-950">{draftBanner.resuming}</span>
              <button
                type="button"
                data-ai-target="btn-onb-discard-draft"
                data-ai-action="Discard saved unfinished store draft and start fresh"
                disabled={busy}
                onClick={() => void handleDiscardDraft()}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-950 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                <span>{draftBanner.startFresh}</span>
              </button>
            </div>
          )}

          {/* Top Bar: Back + Clean Step Indicator */}
          <div className="flex items-center justify-between gap-3">
            {draft.step === 'products' ? (
              <button
                type="button"
                data-ai-target="btn-onb-back-country"
                data-ai-action="Go back to shop name and country step"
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
                data-ai-target="btn-onb-back-products"
                data-ai-action="Go back to edit or add products"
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

            <button
              type="button"
              data-ai-target="btn-onb-stepper-toggle"
              data-ai-action="Toggle Store Setup steps list"
              aria-expanded={stepperOpen}
              aria-controls="setup-steps"
              onClick={() => setStepperOpen((open) => !open)}
              className="group inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50/80 px-3.5 py-1.5 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100 cursor-pointer"
            >
              <span className="font-black">
                {stepText.step} {activeStepNumber}/4
              </span>
              <span className="text-emerald-800/80">· {stepText.labels[activeStepNumber - 1]}</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${stepperOpen ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {/* Live AI Store Generation Progress Banner */}
          {buildStatus?.active && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50/80 to-emerald-50 p-3.5 sm:p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                    {buildStatus.stage === 'photos' || buildStatus.stage === 'publishing' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                      {onbExtra.buildingLive}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
                      {buildStatus.label}
                    </p>
                  </div>
                </div>
                {typeof buildStatus.totalPhotos === 'number' && buildStatus.totalPhotos > 0 && (
                  <span className="shrink-0 rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                    {formatCopy(onbExtra.photosCount, {
                      done: buildStatus.completedPhotos || 0,
                      total: buildStatus.totalPhotos
                    })}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-bold">
                {[
                  {
                    id: 'naming',
                    title: 'Shop Name',
                    done: Boolean(draft.name?.trim()),
                    active: buildStatus.stage === 'naming'
                  },
                  {
                    id: 'products',
                    title: draft.products.length > 0 ? `${draft.products.length} Product${draft.products.length === 1 ? '' : 's'}` : 'Products',
                    done: draft.products.length > 0,
                    active: buildStatus.stage === 'products'
                  },
                  ...(isAiImageGeneratorEnabled()
                    ? [
                        {
                          id: 'photos',
                          title: 'AI Photos',
                          done:
                            buildStatus.stage === 'preview' ||
                            buildStatus.stage === 'publishing' ||
                            (draft.products.length > 0 && draft.products.every((p) => Boolean(p.imageUrl))),
                          active: buildStatus.stage === 'photos'
                        }
                      ]
                    : []),
                  {
                    id: 'preview',
                    title: buildStatus.stage === 'publishing' ? 'Publishing…' : 'Live Preview',
                    done: Boolean(published),
                    active: buildStatus.stage === 'preview' || buildStatus.stage === 'publishing'
                  }
                ].map((milestone) => (
                  <div
                    key={milestone.id}
                    className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 border transition-all ${
                      milestone.active
                        ? 'border-emerald-400 bg-white text-emerald-900 shadow-2xs ring-1 ring-emerald-200'
                        : milestone.done
                        ? 'border-emerald-200/80 bg-emerald-100/60 text-emerald-900'
                        : 'border-slate-200/70 bg-white/60 text-slate-500'
                    }`}
                  >
                    {milestone.active ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-600" />
                    ) : milestone.done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-slate-300 shrink-0" />
                    )}
                    <span className="truncate">{milestone.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={activeStepNumber}>
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
              style={{ width: `${(activeStepNumber / 4) * 100}%` }}
            />
          </div>

          {stepperOpen && (
            <ol id="setup-steps" className="grid gap-1.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-2">
              {stepText.labels.map((label, i) => {
                const num = i + 1;
                const done = num < activeStepNumber;
                const current = num === activeStepNumber;
                const canJump =
                  signedIn && done && !busy && ((num === 2 && true) || (num === 3 && draft.name.trim().length > 0));
                return (
                  <li key={label}>
                    <button
                      type="button"
                      data-ai-target={`btn-onb-step-${num}`}
                      data-ai-action={`Jump to Store Setup step ${num}: ${label}`}
                      disabled={!canJump}
                      onClick={() => {
                        if (num === 2) void go('country');
                        else if (num === 3) void go('products');
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
                        current
                          ? 'bg-white text-emerald-900 shadow-sm ring-1 ring-emerald-200'
                          : done
                          ? 'text-slate-700 hover:bg-white'
                          : 'text-slate-400'
                      } ${canJump ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                          done ? 'bg-emerald-500 text-white' : current ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : num}
                      </span>
                      {label}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}

          {voiceNote && (
            <div role="status" className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm font-semibold text-emerald-900 animate-soft-pop">
              <Mic className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{voiceNote}</span>
            </div>
          )}

          {signedIn && draft.step !== 'account' && isVoiceAssistantEnabled() && (
            <button
              type="button"
              data-ai-target="btn-onb-talk-voice"
              data-ai-action="Open Asha voice assistant with microphone ready to fill this form"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent('open-seller-chatbot', {
                    detail: {
                      autoStartMic: true,
                      promptHint:
                        'I\u2019m listening! Just say things like: \u201CMy shop is Sweet Bakes, add chocolate cake 500, next\u201D. I\u2019ll fill the form and move to the next step for you.'
                    }
                  })
                )
              }
              className="group flex items-center gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 px-4 py-3 text-left transition hover:shadow-md cursor-pointer"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md shadow-emerald-600/30 transition group-hover:scale-105">
                <Mic className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-emerald-950">Talk instead of typing</span>
                <span className="block text-xs text-emerald-900/70">Tap and speak \u2014 I&rsquo;ll fill everything and go to the next step.</span>
              </span>
            </button>
          )}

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
                data-ai-target="link-onb-google-signin"
                data-ai-action="Sign in with Google account to continue Store Setup"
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
                <Link href="/login" data-ai-target="link-onb-seller-login" data-ai-action="Go to Seller Login page" className="text-xs font-bold text-emerald-800 hover:underline">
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
                  data-ai-target="onb-country"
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
                  data-ai-target="onb-name"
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

              <button
                type="submit"
                disabled={busy}
                data-ai-target="onb-next"
                data-ai-action="Continue from shop name & country to adding products"
                className={primaryBtn}
              >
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

                {/* Compact progress summary (expand for the per-product tracker) */}
                <div className="grid gap-2">
                  <button
                    type="button"
                    data-ai-target="btn-onb-tracker-toggle"
                    data-ai-action="Expand or collapse 3-product progress tracker"
                    aria-expanded={trackerOpen}
                    onClick={() => setTrackerOpen((open) => !open)}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex gap-1">
                        {[0, 1, 2].map((idx) => (
                          <span
                            key={idx}
                            className={`h-2 w-6 rounded-full ${draft.products[idx] ? 'bg-emerald-500' : idx === draft.products.length ? 'bg-emerald-300' : 'bg-slate-200'}`}
                          />
                        ))}
                      </span>
                      {Math.min(draft.products.length, 3)}/3 {copy.product.toLowerCase()}s
                    </span>
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${trackerOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {trackerOpen && (
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2 min-w-0">
                      {[0, 1, 2].map((idx) => {
                        const added = draft.products[idx];
                        const isCurrent = idx === draft.products.length;
                        return (
                          <div
                            key={idx}
                            className={`flex min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 sm:px-2 py-2 text-[11px] sm:text-xs font-bold ${
                              added
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : isCurrent
                                ? 'border-emerald-600 bg-white text-slate-900 ring-2 ring-emerald-600/20'
                                : 'border-slate-200 bg-slate-50 text-slate-400'
                            }`}
                          >
                            {added ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> : null}
                            <span className="truncate">
                              {copy.product} {idx + 1}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Previously Added Items Compact Strip */}
                {draft.products.length > 0 && (
                  <ul className="grid gap-2">
                    {draft.products.map((prod, idx) => {
                      const isGenPhoto = isProductGeneratingImage(activeImageGens, {
                        productId: prod.id,
                        productName: prod.name
                      });
                      return (
                      <li
                        key={prod.id}
                        data-ai-target={`product-card-${prod.id}`}
                        className={`flex items-center justify-between gap-3 rounded-xl p-2.5 transition-all ${
                          isGenPhoto
                            ? 'border-2 border-amber-400 bg-amber-50/70 ring-4 ring-amber-300/25 shadow-sm'
                            : 'border border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="relative h-11 w-11 rounded-lg overflow-hidden shrink-0">
                            {prod.imageUrl ? (
                              <img src={prod.imageUrl} alt={prod.name} className="h-11 w-11 rounded-lg object-cover" />
                            ) : (
                              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                                <Package className="h-5 w-5" />
                              </div>
                            )}
                            {isGenPhoto && (
                              <div className="absolute inset-0 flex items-center justify-center bg-amber-100/90 backdrop-blur-[1px] animate-pulse">
                                <Sparkles className="h-5 w-5 text-amber-700 animate-spin" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900">
                              {idx + 1}. {prod.name}
                            </p>
                            {isGenPhoto ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/90 px-2 py-0.5 text-[10px] font-black text-slate-950 animate-pulse mt-0.5">
                                <Sparkles className="h-2.5 w-2.5 animate-spin" />
                                Generating image…
                              </span>
                            ) : (
                              <p className="text-xs font-semibold text-emerald-800">
                                {currencySymbol} {prod.price}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-ai-target={`btn-onb-remove-${prod.id}`}
                          data-ai-action={`Remove draft product ${prod.name}`}
                          onClick={() => void handleRemoveProduct(prod.id)}
                          aria-label={`Remove ${prod.name}`}
                          className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                      );
                    })}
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
                  <div className="space-y-2" data-ai-target="onb-photo-slot">
                    <label className="block text-sm font-bold text-slate-800">{copy.productPhotoLabel}</label>
                    {isProductGeneratingImage(activeImageGens, { productName: draft.productName }) ? (
                      <div className="relative overflow-hidden rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-50 via-white to-emerald-50 p-3 ring-4 ring-amber-300/25 flex items-center gap-3 shadow-sm">
                        <div className="h-16 w-16 rounded-xl bg-gradient-to-br from-amber-200 via-amber-100 to-emerald-100 border border-amber-300 flex items-center justify-center shrink-0 animate-pulse">
                          <Sparkles className="h-6 w-6 text-amber-700 animate-spin" />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-slate-950 animate-pulse">
                            Generating AI Photo…
                          </span>
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {draft.productName || 'Product photo'}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Creating studio photo — it will appear here automatically.
                          </p>
                        </div>
                      </div>
                    ) : draft.productPhoto ? (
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
                              data-ai-target="btn-onb-remove-photo"
                              data-ai-action="Remove selected product photo from current item"
                              onClick={() => patch({ productPhoto: '' })}
                              className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                            >
                              {copy.removePhoto}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                        <label
                          data-ai-target="onb-photo-camera"
                          className={`flex min-w-0 min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-emerald-600/40 bg-emerald-50 px-3 py-2.5 text-xs sm:text-sm font-bold text-emerald-900 hover:bg-emerald-100 cursor-pointer transition-colors ${
                            uploadingPhoto ? 'opacity-50 pointer-events-none' : ''
                          }`}
                        >
                          <Camera className="h-4 w-4 text-emerald-700 shrink-0" />
                          <span className="truncate">{uploadingPhoto ? copy.uploadingPhoto : copy.takePhoto}</span>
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
                          data-ai-target="onb-photo-gallery"
                          className={`flex min-w-0 min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors ${
                            uploadingPhoto ? 'opacity-50 pointer-events-none' : ''
                          }`}
                        >
                          <ImagePlus className="h-4 w-4 text-slate-600 shrink-0" />
                          <span className="truncate">{uploadingPhoto ? copy.uploadingPhoto : copy.chooseGallery}</span>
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
                      data-ai-target="onb-product-name"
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
                  <div className="grid min-w-0 gap-1.5">
                    <label className="text-sm font-bold text-slate-800">{copy.productPriceLabel} *</label>
                    <div className="flex min-w-0 gap-2">
                      <select
                        aria-label={copy.changeCurrency}
                        value={selectedCurrency}
                        onChange={(e) => patch({ currency: e.target.value })}
                        className="min-h-12 w-28 sm:w-36 shrink-0 rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs sm:text-sm font-bold text-slate-800 focus:border-emerald-700 focus:outline-2 focus:outline-emerald-700"
                      >
                        {ALL_CURRENCIES.map((cur) => (
                          <option key={cur} value={cur}>
                            {CURRENCY_LABELS[cur] || cur}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        data-ai-target="onb-product-price"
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
                        data-ai-target="onb-preview"
                        data-ai-action="Open live preview of the store before publishing"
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
                        data-ai-target="btn-onb-save-preview"
                        data-ai-action="Save current product and open store preview"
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
                          data-ai-target="btn-onb-save-add-next"
                          data-ai-action="Save current product and add another item"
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
                          data-ai-target="btn-onb-save-go-preview"
                          data-ai-action="Save current product and jump straight to live preview"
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

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-700">
              {error}
            </p>
          )}

          {signedIn && (
            <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-sm">
              <Link href="/dashboard" data-ai-target="nav-onb-see-stores" data-ai-action="Leave onboarding and open My Stores dashboard" className="font-bold text-emerald-800 hover:underline">
                ← {t.seeYourStores}
              </Link>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
