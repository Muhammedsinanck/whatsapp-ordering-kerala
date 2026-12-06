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
import AiTokenUsagePanel from '@/components/AiTokenUsagePanel';
import AdminUsersPanel from '@/components/AdminUsersPanel';
import { useLanguage } from '@/lib/i18n';
import { DASHBOARD_COPY } from '@/lib/dashboard-copy';
import {
  Store as StoreIcon,
  ExternalLink,
  Plus,
  Edit,
  Check,
  Copy,
  MessageCircle,
  Shield
} from 'lucide-react';

export default function DashboardPage() {
  const router = useRouter();
  const { lang, isRTL } = useLanguage();
  const d = DASHBOARD_COPY[lang] || DASHBOARD_COPY.en;

  const [user, setUser] = useState<GoogleUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [requestedSlug, setRequestedSlug] = useState('');
  const [requestedTab, setRequestedTab] = useState<'products' | 'settings' | 'template' | 'ai-usage'>('products');

  const [userStores, setUserStores] = useState<Store[]>([]);
  const [currentStore, setCurrentStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [saveError, setSaveError] = useState('');

  const loadUserStores = async (email: string, slugHint?: string, allowAdminFallback = false) => {
    try {
      const res = await fetch(`/api/stores?ownerEmail=${encodeURIComponent(email)}`);
      if (!res.ok) throw new Error('Could not load stores');
      const stores: Store[] = await res.json();
      setUserStores(stores);

      if (slugHint) {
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
      if (targetSlug) setRequestedSlug(targetSlug);
      if (targetTab === 'products' || targetTab === 'settings' || targetTab === 'template' || targetTab === 'ai-usage') {
        setRequestedTab(targetTab);
      }

      try {
        const profile = await fetch('/api/auth/session').then((response) => response.json());
        setUser(profile.user);
        if (!profile.user) {
          setLoading(false);
          return;
        }
        await loadUserStores(profile.user.email, targetSlug, isPlatformAdmin(profile.user));

        const rawPending = typeof window !== 'undefined' ? sessionStorage.getItem('kadalink_pending_voice_command') : null;
        if (rawPending) {
          sessionStorage.removeItem('kadalink_pending_voice_command');
          try {
            const pending = JSON.parse(rawPending) as {
              storeSlug?: string;
              tab?: 'products' | 'settings' | 'template' | 'ai-usage';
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
          tab?: 'products' | 'settings' | 'template' | 'ai-usage';
          openAddProductModal?: boolean;
          prefillProduct?: { name?: string; price?: number; unit?: string; category?: string };
        }>
      ).detail;
      if (!detail) return;
      if (detail.type === 'clear_store') {
        setCurrentStore(null);
        return;
      }
      if (detail.type === 'open_store' && detail.storeSlug) {
        const nextTab = detail.tab || 'products';
        setRequestedSlug(detail.storeSlug);
        setRequestedTab(nextTab);
        const found = userStores.find((s) => s.slug === detail.storeSlug);
        if (found) {
          setCurrentStore(found);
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
  }, [user, userStores]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('kadalink-active-store', { detail: { slug: currentStore?.slug } })
    );
  }, [currentStore?.slug]);

  useEffect(() => {
    const refresh = () => {
      if (!user) return;
      void fetch(`/api/stores?ownerEmail=${encodeURIComponent(user.email)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((stores: Store[] | null) => {
          if (!stores) return;
          setUserStores(stores);
          if (currentStore) {
            const refreshed = stores.find((s) => s.id === currentStore.id);
            setCurrentStore(refreshed || null);
          }
        })
        .catch(() => {});
    };
    window.addEventListener('kadalink-stores-changed', refresh);
    return () => window.removeEventListener('kadalink-stores-changed', refresh);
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
            <Link href="/" className="flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
                <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
              </div>
              <span className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight">
                Kada<span className="text-emerald-600">Link</span>
              </span>
            </Link>
            <LanguageSwitcher />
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
      <main dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50">
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 sm:px-6 h-14 sm:h-16">
            <Link href="/" className="flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
                <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
              </div>
              <span className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight">
                Kada<span className="text-emerald-600">Link</span>
              </span>
            </Link>
            <div className="flex items-center gap-2 text-xs sm:text-sm shrink-0">
              <LanguageSwitcher />
              {isPlatformAdmin(user) && (
                <Link
                  href="/admin"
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

        <div className="mx-auto max-w-4xl space-y-5 p-4 sm:py-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">{d.yourStoresTitle}</h1>
              <p className="text-xs text-slate-500">{d.yourStoresSub}</p>
            </div>
            <Link
              href="/onboarding"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 font-bold shadow-xs transition-all"
            >
              <Plus size={18} />
              <span>{d.createNewStore}</span>
            </Link>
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
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-6 py-2.5 font-bold shadow-xs transition-all"
              >
                <Plus size={18} />
                <span>{d.createNewStore}</span>
              </Link>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            {userStores.map((store) => {
              const storeUrl =
                typeof window !== 'undefined' ? `${window.location.origin}/store/${store.slug}` : `/store/${store.slug}`;
              const shareText = encodeURIComponent(`Browse ${store.name} & order on WhatsApp: ${storeUrl}`);
              const theme = TEMPLATES[store.templateId] || TEMPLATES['modern-minimal'];
              return (
                <article
                  key={store.id}
                  className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs hover:shadow-md transition-all space-y-4"
                >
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

                    <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                      <span className="rounded-xl bg-slate-100 px-2.5 py-1">
                        {store.products.length} {store.products.length === 1 ? d.productSingle : d.productPlural}
                      </span>
                      <span className="rounded-xl bg-slate-100 px-2.5 py-1">{theme.name}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2 text-xs font-bold text-white shadow-xs transition-all cursor-pointer"
                      onClick={() => setCurrentStore(store)}
                    >
                      <Edit className="w-3.5 h-3.5" />
                      <span>{d.manageStore}</span>
                    </button>

                    <Link
                      href={`/store/${store.slug}`}
                      target="_blank"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{d.openStore}</span>
                    </Link>

                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800 transition-colors cursor-pointer"
                      onClick={() =>
                        navigator.clipboard.writeText(storeUrl).then(() => {
                          setCopiedLink(true);
                          setTimeout(() => setCopiedLink(false), 2000);
                        })
                      }
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? d.copied : d.copyLink}</span>
                    </button>

                    <a
                      href={`https://wa.me/?text=${shareText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/30 px-4 py-2 text-xs font-bold text-emerald-900 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#1fb958]" />
                      <span>{d.shareWhatsapp}</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>

          {userStores.length > 0 && (
            <div className="pt-2">
              <Link
                href="/onboarding"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-600 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 px-4 py-2 font-bold transition-colors"
              >
                <Plus size={18} />
                <span>{d.newStoreBtn}</span>
              </Link>
            </div>
          )}

          {/* AI Token Usage Analysis */}
          <div className="pt-2">
            <AiTokenUsagePanel
              defaultScope="mine"
              allowScopeToggle={isPlatformAdmin(user)}
            />
          </div>

          {/* Admin-only Login Users Directory & Deletion */}
          {isPlatformAdmin(user) && (
            <div className="pt-2">
              <AdminUsersPanel theme="light" />
            </div>
          )}
        </div>
      </main>
    );
  }

  // Active store editor view
  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link href="/" className="flex items-center gap-2 shrink-0">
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
                className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded-xl text-xs font-bold transition-all"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Admin</span>
              </Link>
            )}

            <a
              href={`/store/${currentStore.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[11px] sm:text-xs font-bold shadow-xs transition-colors whitespace-nowrap"
            >
              <span className="max-w-[78px] sm:max-w-none truncate">{d.liveStore}</span>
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
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCurrentStore(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer whitespace-nowrap"
            >
              <span>← {d.seeYourStores}</span>
            </button>
            <span className="text-slate-600 font-semibold truncate max-w-[160px]">
              {currentStore.name}
            </span>
          </div>
        </div>
      </header>

      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1">
        <SellerStoreEditor
          store={currentStore}
          onChangeStore={setCurrentStore}
          onSaveStore={handleSaveStore}
          saving={saving}
          saveSuccess={saveSuccess}
          saveError={saveError}
          initialTab={requestedTab}
        />
      </div>
    </div>
  );
}
