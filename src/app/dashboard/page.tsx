'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { clearStoredUser, isPlatformAdmin } from '@/lib/auth';
import { GoogleUser, Store } from '@/types';
import { TEMPLATES } from '@/lib/templates';
import GoogleSignInModal from '@/components/GoogleSignInModal';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import UserProfileMenu from '@/components/UserProfileMenu';
import SellerStoreEditor from '@/components/SellerStoreEditor';
import UnifiedOrdersPanel from '@/components/UnifiedOrdersPanel';
import AssistantSharePanel from '@/components/AssistantSharePanel';
import AiTokenUsagePanel from '@/components/AiTokenUsagePanel';
import AdminUsersPanel from '@/components/AdminUsersPanel';
import { emitTourContext } from '@/lib/guided-tour';
import { useLanguage } from '@/lib/i18n';
import { subscribeStoresChanged, emitStoresChanged } from '@/lib/store-sync';
import { buildShareCaption, storePublicUrl } from '@/lib/share-store';
import {
  VOICE_PREVIEW_EVENT,
  getStoredVoicePreview,
  type VoiceWorkspacePreviewState
} from '@/lib/voice-preview';
import { DASHBOARD_COPY } from '@/lib/dashboard-copy';
import {
  Store as StoreIcon,
  ExternalLink,
  Plus,
  Edit,
  Check,
  Copy,
  MessageCircle,
  Shield,
  Sparkles,
  ClipboardList,
  Trash2,
  AlertTriangle
} from 'lucide-react';

export default function DashboardPage() {
  const router = useRouter();
  const { lang, isRTL } = useLanguage();
  const d = DASHBOARD_COPY[lang] || DASHBOARD_COPY.en;

  const [user, setUser] = useState<GoogleUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [requestedSlug, setRequestedSlug] = useState('');
  const [requestedTab, setRequestedTab] = useState<'products' | 'share' | 'settings' | 'template' | 'ai-usage'>('products');
  const [dashboardView, setDashboardView] = useState<'stores' | 'orders'>('stores');
  const [ordersStoreFilter, setOrdersStoreFilter] = useState('');
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);

  const [userStores, setUserStores] = useState<Store[]>([]);
  const [currentStore, setCurrentStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [saveError, setSaveError] = useState('');
  const [voicePreview, setVoicePreview] = useState<VoiceWorkspacePreviewState | null>(null);
  const [statusShareStore, setStatusShareStore] = useState<Store | null>(null);
  const [deletingStore, setDeletingStore] = useState<Store | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const loadUserStores = async (
    email: string,
    slugHint?: string,
    allowAdminFallback = false,
    openEditor = true
  ) => {
    try {
      const [res, ordersRes] = await Promise.all([
        fetch(`/api/stores?ownerEmail=${encodeURIComponent(email)}`, { cache: 'no-store' }),
        fetch('/api/orders', { cache: 'no-store' }).catch(() => null)
      ]);
      if (!res.ok) throw new Error('Could not load stores');
      const stores: Store[] = await res.json();
      setUserStores(stores);

      if (ordersRes && ordersRes.ok) {
        const ordersData = (await ordersRes.json().catch(() => null)) as {
          summary?: { pending?: number };
        } | null;
        if (ordersData?.summary) {
          setPendingOrdersCount(Number(ordersData.summary.pending) || 0);
        }
      }

      if (slugHint && openEditor) {
        let matched = stores.find((s) => s.slug === slugHint);
        if (!matched && allowAdminFallback) {
          const adminRes = await fetch('/api/admin/stores', { credentials: 'include' });
          if (adminRes.ok) {
            const adminData = await adminRes.json();
            matched = (adminData.stores as Store[] | undefined)?.find((s) => s.slug === slugHint);
          }
        }
        if (matched) setCurrentStore(matched);
      }
    } catch (err) {
      console.error('Failed to load stores:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function load() {
      const params =
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const targetSlug = params?.get('store') || '';
      const targetTab = params?.get('tab') || '';
      const targetView = params?.get('view') || '';
      const isOrdersView = targetView === 'orders';
      if (isOrdersView) {
        setDashboardView('orders');
        if (targetSlug) setOrdersStoreFilter(targetSlug);
      }
      if (targetSlug && !isOrdersView) setRequestedSlug(targetSlug);
      if (
        targetTab === 'products' ||
        targetTab === 'share' ||
        targetTab === 'settings' ||
        targetTab === 'template' ||
        targetTab === 'ai-usage'
      ) {
        setRequestedTab(targetTab);
      }

      try {
        const profile = await fetch('/api/auth/session').then((response) => response.json());
        setUser(profile.user);
        if (!profile.user) {
          setLoading(false);
          return;
        }
        await loadUserStores(profile.user.email, targetSlug, isPlatformAdmin(profile.user), !isOrdersView);

        const rawPending = typeof window !== 'undefined' ? sessionStorage.getItem('kadalink_pending_voice_command') : null;
        if (rawPending) {
          sessionStorage.removeItem('kadalink_pending_voice_command');
          try {
            const pending = JSON.parse(rawPending) as {
              storeSlug?: string;
              tab?: 'products' | 'share' | 'settings' | 'template' | 'ai-usage';
              openAddProductModal?: boolean;
              prefillProduct?: { name?: string; price?: number; unit?: string; category?: string };
            };
            const effectiveSlug = pending.storeSlug || targetSlug;
            if (pending.tab) setRequestedTab(pending.tab);
            if (pending.openAddProductModal && (!pending.storeSlug || pending.storeSlug === effectiveSlug)) {
              setTimeout(() => {
                window.dispatchEvent(
                  new CustomEvent('kadalink-voice-command', {
                    detail: {
                      type: 'open_add_product',
                      tab: pending.tab || 'products',
                      prefill: pending.prefillProduct
                    }
                  })
                );
              }, 140);
            } else if (pending.tab) {
              setTimeout(() => {
                window.dispatchEvent(
                  new CustomEvent('kadalink-voice-command', {
                    detail: { type: 'switch_tab', tab: pending.tab }
                  })
                );
              }, 120);
            }
          } catch {
            // Ignore malformed session command
          }
        }
      } catch {
        setLoading(false);
      }
    }
    void load();
  }, []);

  useEffect(() => {
    const onVoiceCommand = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          type?: string;
          storeSlug?: string;
          tab?: 'products' | 'share' | 'settings' | 'template' | 'ai-usage';
          view?: 'stores' | 'orders';
          openAddProductModal?: boolean;
          prefillProduct?: { name?: string; price?: number; unit?: string; category?: string };
        }>
      ).detail;
      if (!detail) return;
      if (detail.type === 'open_orders') {
        setCurrentStore(null);
        setDashboardView('orders');
        if (detail.storeSlug) setOrdersStoreFilter(detail.storeSlug);
        return;
      }
      if (detail.type === 'clear_store') {
        setCurrentStore(null);
        setDashboardView('stores');
        return;
      }
      if (detail.type === 'open_store' && detail.storeSlug) {
        const nextTab = detail.tab || 'products';
        setRequestedSlug(detail.storeSlug);
        setRequestedTab(nextTab);
        const alreadyShowingStore = currentStore?.slug === detail.storeSlug;
        const found = alreadyShowingStore
          ? currentStore
          : userStores.find((s) => s.slug === detail.storeSlug);
        if (found) {
          if (!alreadyShowingStore) setCurrentStore(found);
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('kadalink-voice-command', {
                detail: { type: 'switch_tab', tab: nextTab }
              })
            );
            if (detail.openAddProductModal) {
              window.dispatchEvent(
                new CustomEvent('kadalink-voice-command', {
                  detail: { type: 'open_add_product', prefill: detail.prefillProduct }
                })
              );
            }
          }, 80);
        } else if (user) {
          void loadUserStores(user.email, detail.storeSlug, isPlatformAdmin(user)).then(() => {
            setTimeout(() => {
              window.dispatchEvent(
                new CustomEvent('kadalink-voice-command', {
                  detail: { type: 'switch_tab', tab: nextTab }
                })
              );
              if (detail.openAddProductModal) {
                window.dispatchEvent(
                  new CustomEvent('kadalink-voice-command', {
                    detail: { type: 'open_add_product', prefill: detail.prefillProduct }
                  })
                );
              }
            }, 120);
          });
        }
      }
    };
    window.addEventListener('kadalink-voice-command', onVoiceCommand);
    return () => window.removeEventListener('kadalink-voice-command', onVoiceCommand);
  }, [user, userStores, currentStore]);

  useEffect(() => {
    setVoicePreview(getStoredVoicePreview());
    const onPreview = (e: Event) => {
      const detail = (e as CustomEvent<VoiceWorkspacePreviewState>).detail;
      setVoicePreview(detail?.active ? detail : null);
    };
    window.addEventListener(VOICE_PREVIEW_EVENT, onPreview);
    return () => window.removeEventListener(VOICE_PREVIEW_EVENT, onPreview);
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('kadalink-active-store', { detail: { slug: currentStore?.slug } })
    );
  }, [currentStore?.slug]);

  useEffect(() => {
    emitTourContext({
      isSignedIn: Boolean(user),
      hasStores: userStores.length > 0,
      dashboardView: currentStore ? 'editor' : dashboardView,
      editorTab: requestedTab
    });
  }, [user, userStores.length, currentStore, dashboardView, requestedTab]);

  useEffect(() => {
    return subscribeStoresChanged(({ updatedStores, removedSlugs }) => {
      if (removedSlugs?.length) {
        const gone = new Set(removedSlugs);
        setUserStores((prev) => prev.filter((s) => !gone.has(s.slug)));
        if (currentStore && gone.has(currentStore.slug)) setCurrentStore(null);
      }

      if (Array.isArray(updatedStores) && updatedStores.length > 0) {
        const byId = new Map(updatedStores.map((s) => [s.id, s]));
        const bySlug = new Map(updatedStores.map((s) => [s.slug, s]));
        setUserStores((prev) => {
          const known = new Set(prev.map((s) => s.id));
          const additions = updatedStores.filter((s) => !known.has(s.id));
          return [...additions, ...prev.map((s) => byId.get(s.id) || bySlug.get(s.slug) || s)];
        });
        setCurrentStore((prev) => (prev ? byId.get(prev.id) || bySlug.get(prev.slug) || prev : prev));
        return;
      }
      if (removedSlugs?.length || !user) return;

      void fetch(`/api/stores?ownerEmail=${encodeURIComponent(user.email)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then(async (stores: Store[] | null) => {
          if (!stores) return;
          setUserStores(stores);
          if (currentStore) {
            let refreshed = stores.find((s) => s.id === currentStore.id);
            if (!refreshed && isPlatformAdmin(user)) {
              const adminRes = await fetch('/api/admin/stores', { credentials: 'include' });
              if (adminRes.ok) {
                const adminData = (await adminRes.json()) as { stores?: Store[] };
                refreshed = adminData.stores?.find((s) => s.id === currentStore.id);
              }
            }
            setCurrentStore(refreshed || null);
          }
        })
        .catch(() => {});
    });
  }, [user, currentStore]);

  const handleSaveStore = async (updatedStore?: Store) => {
    const target = updatedStore || currentStore;
    if (!target) return;

    setSaving(true);
    setSaveError('');
    try {
      const res = await fetch('/api/stores/' + encodeURIComponent(target.slug), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(target)
      });
      if (!res.ok) {
        const errData = await res.json();
        setSaveError(errData.error || 'Failed to save store');
        return;
      }
      const saved = await res.json();
      setCurrentStore(saved);
      setUserStores((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 5000);
    } catch (err) {
      console.error('Save error:', err);
      setSaveError('Could not save your changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStore = async (target: Store) => {
    setDeletingBusy(true);
    setDeleteError('');
    try {
      const res = await fetch('/api/stores/' + encodeURIComponent(target.slug), {
        method: 'DELETE'
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Could not delete store');
      }
      setUserStores((prev) => prev.filter((s) => s.id !== target.id && s.slug !== target.slug));
      if (currentStore?.id === target.id || currentStore?.slug === target.slug) {
        setCurrentStore(null);
      }
      setDeletingStore(null);
      emitStoresChanged({ removedSlugs: [target.slug] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not delete store. Please try again.';
      setDeleteError(msg);
      throw err;
    } finally {
      setDeletingBusy(false);
    }
  };

  if (loading) {
    return (
      <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-semibold text-slate-600">{d.loadingStores}</p>
        </div>
      </div>
    );
  }

  // Not logged in view
  if (!user) {
    return (
      <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 flex flex-col">
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
            <Link href="/" data-ai-target="nav-home" data-ai-action="Go to KadaLink Home page" className="flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
                <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
              </div>
              <span className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight">
                Kada<span className="text-emerald-600">Link</span>
              </span>
            </Link>
            <div className="flex items-center gap-2">
              <LanguageSwitcher />
              <button
                type="button"
                data-ai-target="nav-dash-login-btn"
                data-ai-action="Open Seller Login modal"
                onClick={() => setIsAuthModalOpen(true)}
                className="inline-flex items-center px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
              >
                {d.signInBtn}
              </button>
            </div>
          </div>
        </header>
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white p-8 rounded-3xl shadow-sm border border-slate-200 text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
              <StoreIcon className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900">{d.signInTitle}</h2>
            <p className="text-xs text-slate-600 leading-relaxed">{d.signInSub}</p>
            <button
              type="button"
              data-ai-target="btn-dashboard-signin"
              data-ai-action="Open Google sign-in modal to view your stores"
              onClick={() => setIsAuthModalOpen(true)}
              className="w-full py-3.5 px-4 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              {d.signInBtn}
            </button>
          </div>
        </div>
        <GoogleSignInModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          nextPath={requestedSlug ? `/dashboard?store=${encodeURIComponent(requestedSlug)}` : '/dashboard'}
          onSuccess={(u) => {
            setLoading(true);
            setUser(u);
            void loadUserStores(u.email, requestedSlug, isPlatformAdmin(u));
          }}
        />
      </div>
    );
  }

  // Store list view
  if (!currentStore) {
    return (
      <main dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen w-full max-w-full bg-slate-50 pb-32 sm:pb-10 overflow-x-clip">
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 sm:px-6 h-14 sm:h-16">
            <Link href="/" data-ai-target="nav-home" data-ai-action="Go to KadaLink Home page" className="flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
                <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
              </div>
              <span className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight">
                Kada<span className="text-emerald-600">Link</span>
              </span>
            </Link>
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm shrink-0">
              <LanguageSwitcher />
              {isPlatformAdmin(user) && (
                <Link
                  href="/admin"
                  data-ai-target="nav-admin"
                  data-ai-action="Open Admin console"
                  className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded-xl text-xs font-bold transition-all"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </Link>
              )}
              <UserProfileMenu
                user={user}
                lang={lang}
                onLogout={async () => {
                  await clearStoredUser();
                  router.push('/');
                }}
              />
            </div>
          </div>
        </header>

        <div data-ai-target="page-dashboard" className="mx-auto max-w-4xl space-y-5 p-4 sm:py-9">
          {/* Segmented Switcher: My Stores vs Unified Orders Dashboard */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 rounded-2xl bg-slate-200/70 p-1">
              <button
                type="button"
                data-ai-target="tab-dashboard-stores"
                data-ai-action="Switch to My Stores list view"
                onClick={() => setDashboardView('stores')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-all cursor-pointer ${
                  dashboardView === 'stores'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <StoreIcon className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  {d.yourStoresTab} ({userStores.length})
                </span>
              </button>
              <button
                type="button"
                data-ai-target="tab-dashboard-orders"
                data-ai-action="Switch to Unified Orders Dashboard across all stores"
                onClick={() => setDashboardView('orders')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-all cursor-pointer ${
                  dashboardView === 'orders'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5 text-emerald-700" />
                <span>{d.ordersTab}</span>
                {pendingOrdersCount > 0 && (
                  <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                    {pendingOrdersCount}
                  </span>
                )}
              </button>
            </div>

            {(userStores.length > 0 || dashboardView === 'orders') && (
              <Link
                href="/onboarding"
                data-ai-target="cta-new-store"
                data-ai-action="Open Store Setup wizard to create a new store"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-bold shadow-xs transition-all"
              >
                <Plus size={16} />
                <span>{d.createNewStore}</span>
              </Link>
            )}
          </div>

          {dashboardView === 'orders' ? (
            <UnifiedOrdersPanel
              stores={userStores}
              initialStoreSlug={ordersStoreFilter}
              onGoToStores={() => setDashboardView('stores')}
              onSummaryChange={(sum) => setPendingOrdersCount(sum.pending)}
            />
          ) : (
            <>
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900">{d.yourStoresTitle}</h1>
                <p className="text-xs text-slate-500">{d.yourStoresSub}</p>
              </div>

          {userStores.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <StoreIcon className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-extrabold text-slate-900 text-base">{d.noStoreYet}</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">{d.noStoreSub}</p>
              </div>
              <Link
                href="/onboarding"
                data-ai-target="cta-empty-new-store"
                data-ai-action="Start Store Setup to create your first WhatsApp store"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-6 py-2.5 font-bold shadow-xs transition-all"
              >
                <Plus size={18} />
                <span>{d.createNewStore}</span>
              </Link>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            {userStores.map((store) => {
              const storeUrl = storePublicUrl(store);
              const shareText = encodeURIComponent(buildShareCaption(store, storeUrl));
              const theme = TEMPLATES[store.templateId] || TEMPLATES['modern-minimal'];
              const stagedForStore = voicePreview?.stagedActions.filter(
                (a) => 'storeSlug' in a && a.storeSlug === store.slug
              );
              const pendingDelete = Boolean(stagedForStore?.some((a) => a.type === 'delete_store'));
              const pendingEdit = !pendingDelete && Boolean(stagedForStore?.length);
              return (
                <article
                  key={store.id}
                  id={`store-card-${store.slug}`}
                  aria-label={pendingDelete ? `${store.name} \u2013 pending deletion` : undefined}
                  className={`relative rounded-3xl border bg-white p-5 shadow-xs transition-all space-y-4 ${
                    pendingDelete
                      ? 'border-2 border-rose-500 bg-rose-50/50 ring-4 ring-rose-400/25 shadow-lg'
                      : pendingEdit
                      ? 'border-2 border-amber-400 bg-amber-50/40 ring-4 ring-amber-300/25 shadow-lg'
                      : 'border-slate-200 hover:shadow-md'
                  }`}
                >
                  {(pendingDelete || pendingEdit) && (
                    <span
                      className={`absolute -top-3 left-5 rounded-full px-3 py-1 text-[10px] font-black uppercase shadow ${
                        pendingDelete ? 'bg-rose-600 text-white' : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {pendingDelete ? 'Delete \u00B7 waiting for your OK' : 'AI changes pending'}
                    </span>
                  )}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="h-12 w-12 rounded-2xl flex items-center justify-center text-white font-black text-lg shrink-0 shadow-xs"
                        style={{ backgroundColor: theme.accentColor }}
                      >
                        {store.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="break-words text-lg font-extrabold text-slate-900">{store.name}</h2>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                            {d.liveBadge}
                          </span>
                        </div>
                        <p dir="ltr" className="break-all text-xs font-mono text-slate-500 mt-0.5">/store/{store.slug}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                      <span className="rounded-xl bg-slate-100 px-2.5 py-1">
                        {store.products.length} {store.products.length === 1 ? d.productSingle : d.productPlural}
                      </span>
                      <span className="rounded-xl bg-slate-100 px-2.5 py-1">{theme.name}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      data-ai-target={`btn-manage-${store.slug}`}
                      data-ai-action={`Open editor for ${store.name} to manage products, settings, and theme`}
                      className="col-span-2 sm:col-span-1 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 sm:px-4 py-2 text-xs font-bold text-white shadow-xs transition-all cursor-pointer"
                      onClick={() => setCurrentStore(store)}
                    >
                      <Edit className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{d.manageStore}</span>
                    </button>

                    <Link
                      href={`/store/${store.slug}`}
                      data-ai-target={`btn-view-live-${store.slug}`}
                      data-ai-action={`Open live customer website for ${store.name}`}
                      target="_blank"
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 sm:px-4 py-2 text-xs font-bold text-slate-800 transition-colors min-w-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{d.openStore}</span>
                    </Link>

                    <button
                      type="button"
                      data-ai-target={`btn-copy-store-${store.slug}`}
                      data-ai-action={`Copy public link for ${store.name}`}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 sm:px-4 py-2 text-xs font-bold text-slate-800 transition-colors cursor-pointer min-w-0"
                      onClick={() =>
                        navigator.clipboard.writeText(storeUrl).then(() => {
                          setCopiedSlug(store.slug);
                          setTimeout(() => setCopiedSlug(null), 2000);
                        })
                      }
                    >
                      {copiedSlug === store.slug ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">{copiedSlug === store.slug ? d.copied : d.copyLink}</span>
                    </button>

                    <a
                      href={`https://wa.me/?text=${shareText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-ai-target={`btn-share-whatsapp-${store.slug}`}
                      data-ai-action={`Share ${store.name} link with friends on WhatsApp`}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/30 px-3 sm:px-4 py-2 text-xs font-bold text-emerald-900 transition-colors min-w-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#1fb958] shrink-0" />
                      <span className="truncate">{d.shareWhatsapp}</span>
                    </a>

                    <button
                      type="button"
                      data-ai-target={`btn-share-status-${store.slug}`}
                      data-ai-action={`Put ${store.name} website link as WhatsApp Status`}
                      onClick={() => setStatusShareStore(store)}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-3 sm:px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer min-w-0"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">WhatsApp Status</span>
                    </button>

                    <button
                      type="button"
                      data-ai-target={`btn-delete-store-${store.slug}`}
                      data-ai-action={`Delete store ${store.name}`}
                      data-ai-confirm="true"
                      onClick={() => {
                        setDeleteError('');
                        setDeletingStore(store);
                      }}
                      aria-label={`${d.deleteStore}: ${store.name}`}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-2 text-xs font-bold text-rose-700 transition-colors cursor-pointer min-w-0"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{d.delete}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Admin-only Token Usage & Login Users Directory */}
          {isPlatformAdmin(user) && (
            <>
              <div className="pt-2">
                <AiTokenUsagePanel defaultScope="mine" allowScopeToggle />
              </div>
              <div className="pt-2">
                <AdminUsersPanel theme="light" />
              </div>
            </>
          )}
            </>
          )}
        </div>
        {statusShareStore && (
          <AssistantSharePanel
            store={statusShareStore}
            channel="whatsapp_status"
            onClose={() => setStatusShareStore(null)}
          />
        )}

        {deletingStore && (
          <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3">
            <div
              role="dialog"
              aria-modal="true"
              aria-label={d.deleteStoreTitle}
              className="w-full max-w-md rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-rose-200 space-y-4 animate-scaleUp"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-black text-slate-900">{d.deleteStoreTitle}</h2>
                  <p className="text-xs font-bold text-slate-800 mt-0.5 truncate">
                    {deletingStore.name} (/store/{deletingStore.slug})
                  </p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{d.deleteStoreDesc}</p>
                </div>
              </div>

              {deleteError && (
                <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                  {deleteError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  data-ai-target="btn-delete-store-cancel"
                  data-ai-action="Cancel deleting store and keep it"
                  disabled={deletingBusy}
                  onClick={() => {
                    setDeletingStore(null);
                    setDeleteError('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-50"
                >
                  {d.cancel}
                </button>
                <button
                  type="button"
                  data-ai-target="btn-delete-store-confirm"
                  data-ai-action={`Confirm permanently deleting ${deletingStore.name}`}
                  data-ai-confirm="true"
                  disabled={deletingBusy}
                  onClick={() => void handleDeleteStore(deletingStore).catch(() => {})}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingBusy ? d.deleting : d.deleteStoreConfirm}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    );
  }

  // Active store editor view
  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 flex flex-col overflow-x-clip">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link href="/" data-ai-target="nav-home" data-ai-action="Go to KadaLink Home page" className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
                <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
              </div>
              <span className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight">
                Kada<span className="text-emerald-600">Link</span>
              </span>
            </Link>
            <span className="text-slate-300 hidden md:inline">/</span>
            <button
              type="button"
              data-ai-target="btn-back-all-stores"
              data-ai-action="Return to the All Stores dashboard list"
              onClick={() => setCurrentStore(null)}
              className="hidden md:inline-flex items-center px-2.5 py-1.5 rounded-xl hover:bg-slate-100 font-bold text-emerald-800 text-xs sm:text-sm cursor-pointer whitespace-nowrap"
            >
              {d.seeYourStores}
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <LanguageSwitcher />
            {isPlatformAdmin(user) && (
              <Link
                href="/admin"
                data-ai-target="nav-admin"
                data-ai-action="Open Admin console"
                className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded-xl text-xs font-bold transition-all"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Admin</span>
              </Link>
            )}

            <a
              href={`/store/${currentStore.slug}`}
              data-ai-target={`btn-view-live-${currentStore.slug}`}
              data-ai-action={`Open live customer storefront for ${currentStore.name}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={d.liveStore}
              className="inline-flex items-center gap-1 px-2 sm:px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[11px] sm:text-xs font-bold shadow-xs transition-colors whitespace-nowrap"
            >
              <span className="hidden min-[420px]:inline max-w-[78px] sm:max-w-none truncate">{d.liveStore}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>

            <UserProfileMenu
              user={user}
              lang={lang}
              onOpenStores={() => setCurrentStore(null)}
              onLogout={async () => {
                await clearStoredUser();
                router.push('/');
              }}
            />
          </div>
        </div>

        <div className="flex md:hidden items-center justify-between gap-2 overflow-x-auto no-scrollbar px-3 py-2 border-t border-slate-100 bg-slate-50/90 text-[11px] font-bold">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              data-ai-target="btn-back-all-stores"
              data-ai-action="Return to the All Stores dashboard list"
              onClick={() => setCurrentStore(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>← {d.seeYourStores}</span>
            </button>
            <span className="text-slate-600 font-semibold truncate">
              {currentStore.name}
            </span>
          </div>
        </div>
      </header>

      <div className="max-w-6xl w-full min-w-0 mx-auto px-3 sm:px-6 lg:px-8 pt-4 pb-24 sm:py-6 flex-1">
        <SellerStoreEditor
          store={currentStore}
          onChangeStore={setCurrentStore}
          onSaveStore={handleSaveStore}
          onDeleteStore={handleDeleteStore}
          saving={saving}
          saveSuccess={saveSuccess}
          saveError={saveError}
          initialTab={requestedTab}
        />
      </div>
    </div>
  );
}
