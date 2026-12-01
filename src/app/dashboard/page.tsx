'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { clearStoredUser, isPlatformAdmin } from '@/lib/auth';
import { GoogleUser, Store, Product, TemplateId } from '@/types';
import { TEMPLATES } from '@/lib/templates';
import GoogleSignInModal from '@/components/GoogleSignInModal';
import ShareStoreModal from '@/components/ShareStoreModal';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { formatPrice } from '@/lib/commerce';
import { useLanguage } from '@/lib/i18n';
import { DASHBOARD_COPY } from '@/lib/dashboard-copy';
import { COUNTRIES, getCurrencyForCountry, getCountryByCallingCode, splitPhoneNumber } from '@/lib/countries';
import { uploadProductImage } from '@/lib/image-upload';
import {
  Store as StoreIcon,
  Palette,
  Package,
  Settings,
  Share2,
  ExternalLink,
  Plus,
  Trash2,
  Edit,
  Check,
  Save,
  LogOut,
  Phone,
  CheckCircle2,
  Copy,
  Upload,
  Camera,
  MessageCircle,
  Shield,
  X
} from 'lucide-react';
import Link from 'next/link';

const PRODUCT_IMAGE_PRESETS = [
  {
    name: 'Mango Pickle',
    url: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=600&auto=format&fit=crop&q=80',
    category: 'Pickles'
  },
  {
    name: 'Fish Pickle',
    url: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
    category: 'Pickles'
  },
  {
    name: 'Banana Chips',
    url: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=600&auto=format&fit=crop&q=80',
    category: 'Snacks'
  },
  {
    name: 'Wild Honey',
    url: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=600&auto=format&fit=crop&q=80',
    category: 'Honey'
  },
  {
    name: 'Chocolate Cake',
    url: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&auto=format&fit=crop&q=80',
    category: 'Cakes'
  },
  {
    name: 'Artisan Brownies',
    url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&auto=format&fit=crop&q=80',
    category: 'Brownies'
  },
  {
    name: 'Cheesecake Jar',
    url: 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=600&auto=format&fit=crop&q=80',
    category: 'Desserts'
  },
  {
    name: 'Kerala Saree',
    url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600&auto=format&fit=crop&q=80',
    category: 'Clothing'
  }
];

export default function DashboardPage() {
  const router = useRouter();
  const { lang, isRTL } = useLanguage();
  const d = DASHBOARD_COPY[lang] || DASHBOARD_COPY.en;
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'products' | 'settings' | 'template'>('products');

  const [userStores, setUserStores] = useState<Store[]>([]);
  const [currentStore, setCurrentStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Product modal state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: 150,
    unit: '500 gm',
    imageUrl: PRODUCT_IMAGE_PRESETS[0].url,
    category: 'General',
    inStock: true
  });

  // Fetch stores for logged in user
  const loadUserStores = async (email: string) => {
    try {
      const res = await fetch(`/api/stores?ownerEmail=${encodeURIComponent(email)}`);
      if (!res.ok) throw new Error('Could not load stores');
      const stores: Store[] = await res.json();
      setUserStores(stores);
    } catch (err) {
      console.error('Failed to load stores:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function load() {
      try {
        const profile = await fetch('/api/auth/session').then(response=>response.json());
        setUser(profile.user);
        if (!profile.user) {setLoading(false);return;}
        await loadUserStores(profile.user.email);
      } catch { setLoading(false); }
    }
    void load();
  }, []);

  // Save current store changes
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

  const handleTemplateChange = (templateId: TemplateId) => {
    if (!currentStore) return;
    const updated = { ...currentStore, templateId };
    setCurrentStore(updated);
    handleSaveStore(updated);
  };

  // Image file upload handler (with automatic client-side compression)
  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const url = await uploadProductImage(file);
      setProductForm((prev) => ({ ...prev, imageUrl: url }));
    } catch (err) {
      console.error(err);
      alert('Could not upload image. Please try again or continue without a photo.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setProductForm({
      name: '',
      description: '',
      price: 150,
      unit: '',
      imageUrl: '',
      category: '',
      inStock: true
    });
    setIsProductModalOpen(true);
  };

  const handleOpenEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    setProductForm({
      name: prod.name,
      description: prod.description,
      price: prod.price,
      unit: prod.unit,
      imageUrl: prod.imageUrl,
      category: prod.category || 'General',
      inStock: prod.inStock
    });
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStore) return;

    let updatedProducts = [...currentStore.products];

    if (editingProduct) {
      updatedProducts = updatedProducts.map((p) =>
        p.id === editingProduct.id
          ? { ...p, ...productForm, price: Number(productForm.price) }
          : p
      );
    } else {
      const newProduct: Product = {
        id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...productForm,
        price: Number(productForm.price)
      };
      updatedProducts.push(newProduct);
    }

    const updatedStore = { ...currentStore, products: updatedProducts };
    setCurrentStore(updatedStore);
    handleSaveStore(updatedStore);
    setIsProductModalOpen(false);
  };

  const handleDeleteProduct = (productId: string) => {
    if (!currentStore) return;
    if (!confirm('Are you sure you want to remove this product?')) return;

    const updatedStore = {
      ...currentStore,
      products: currentStore.products.filter((p) => p.id !== productId)
    };
    setCurrentStore(updatedStore);
    handleSaveStore(updatedStore);
  };

  const handleToggleStock = (productId: string) => {
    if (!currentStore) return;
    const updatedProducts = currentStore.products.map((p) =>
      p.id === productId ? { ...p, inStock: !p.inStock } : p
    );
    const updatedStore = { ...currentStore, products: updatedProducts };
    setCurrentStore(updatedStore);
    handleSaveStore(updatedStore);
  };

  const handleCopyLink = () => {
    if (!currentStore || typeof window === 'undefined') return;
    const url = `${window.location.origin}/store/${currentStore.slug}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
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
          nextPath="/dashboard"
          onSuccess={(u) => {
            setUser(u);
            loadUserStores(u.email);
          }}
        />
      </div>
    );
  }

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
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 text-rose-700 rounded-xl border border-rose-200 text-xs font-bold"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </Link>
              )}
              <button
                type="button"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer whitespace-nowrap"
                onClick={async () => {
                  await clearStoredUser();
                  router.push('/');
                }}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{d.signOut}</span>
              </button>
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
                      onClick={() => {
                        setCurrentStore(store);
                        setActiveTab('products');
                      }}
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
        </div>
      </main>
    );
  }

  const storeShareableUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/store/${currentStore.slug}`
      : `/store/${currentStore.slug}`;

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Header */}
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

          {/* Right actions */}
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

            <div className="hidden sm:flex ps-2 border-s border-slate-200 items-center gap-2">
              <img
                src={user.avatar}
                alt={user.name}
                className="w-8 h-8 rounded-full object-cover border border-slate-200"
              />
              <button
                onClick={() => {
                  void clearStoredUser().then(() => router.push('/'));
                }}
                title={d.signOut}
                aria-label={d.signOut}
                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Consistent Breadcrumb & Quick Actions Bar */}
        <div className="flex md:hidden items-center justify-between gap-2 overflow-x-auto no-scrollbar px-3 py-2 border-t border-slate-100 bg-slate-50/90 text-[11px] font-bold">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCurrentStore(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer whitespace-nowrap"
            >
              <span>← {d.seeYourStores}</span>
            </button>
            <span className="text-slate-600 font-semibold truncate max-w-[140px]">
              {currentStore.name}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isPlatformAdmin(user) && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 px-2 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg whitespace-nowrap"
              >
                <Shield className="w-3 h-3" />
                <span>Admin</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                void clearStoredUser().then(() => router.push('/'));
              }}
              className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-slate-200 text-slate-600 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3 h-3" />
              <span>{d.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 space-y-6">
        {saveSuccess && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{d.changesSaved}</p>}
        {saveError && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{saveError}</p>}
        {/* CUSTOM SHAREABLE LINK HERO CARD */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-700 to-slate-900 text-white rounded-3xl p-6 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0 w-full flex-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-emerald-400/20 text-emerald-200 text-[10px] font-extrabold uppercase tracking-wider border border-emerald-400/30">
                {d.permLinkLabel}
              </span>
              <span className="text-xs text-emerald-200">{d.reservedForYou}</span>
            </div>
            <h2 className="break-words text-xl font-black text-white">{currentStore.name}</h2>

            <div className="flex items-center gap-2 pt-1 max-w-xl">
              <div dir="ltr" className="flex-1 min-w-0 bg-black/30 border border-white/20 rounded-xl px-3 py-2 text-xs font-mono text-emerald-100 truncate">
                {storeShareableUrl}
              </div>
              <button
                onClick={handleCopyLink}
                className="px-3.5 py-2 bg-white text-slate-900 hover:bg-emerald-50 rounded-xl text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{d.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{d.copyLink}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <button
              onClick={() => setIsShareModalOpen(true)}
              className="flex-1 md:flex-initial px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-extrabold shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>{d.shareStoreLink}</span>
            </button>
            <a
              href={`/store/${currentStore.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 md:flex-initial px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold border border-white/20 transition-all flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{d.viewStorefront}</span>
            </a>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab('products')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'products'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>{d.tabProducts} ({currentStore.products.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>{d.tabSettings}</span>
          </button>

          <button
            onClick={() => setActiveTab('template')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'template'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>{d.tabThemes} ({TEMPLATES[currentStore.templateId]?.name || ''})</span>
          </button>
        </div>

        {/* TAB 1: PRODUCTS CATALOG */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-800">{d.productsFor} {currentStore.name}</h3>
                <p className="text-xs text-slate-500">{d.productsSub}</p>
              </div>
              <button
                onClick={handleOpenAddProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{d.uploadNewProduct}</span>
              </button>
            </div>

            {currentStore.products.length === 0 ? (
              <div className="p-12 bg-white rounded-3xl border border-slate-200 text-center space-y-3">
                <Package className="w-10 h-10 text-slate-300 mx-auto" />
                <h4 className="font-bold text-slate-700 text-sm">{d.noProductsYet}</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">{d.noProductsSub}</p>
                <button
                  onClick={handleOpenAddProduct}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  {d.uploadFirstProduct}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {currentStore.products.map((product) => (
                  <div
                    key={product.id}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden flex items-center justify-center">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-1 text-slate-400">
                            <Package className="w-8 h-8" />
                            <span className="text-[11px] font-medium">{d.noPhoto}</span>
                          </div>
                        )}
                        {product.unit && (
                          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/65 text-white">
                            {product.unit}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleStock(product.id)}
                          className={`absolute top-2 right-2 px-2.5 py-1 rounded-full text-[10px] font-extrabold shadow-sm transition-all cursor-pointer ${
                            product.inStock ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                          }`}
                        >
                          {product.inStock ? d.inStock : d.soldOut}
                        </button>
                      </div>

                      <div className="p-4 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-extrabold text-slate-900 text-sm leading-snug">{product.name}</h4>
                          <span className="font-black text-emerald-800 text-sm shrink-0">
                            <bdi>{formatPrice(product.price, currentStore)}</bdi>
                          </span>
                        </div>
                        {product.description && (
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {product.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="p-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleStock(product.id)}
                        className="text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        {product.inStock ? d.markSoldOut : d.markAvailable}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditProduct(product)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:text-emerald-800 rounded-lg bg-white border border-slate-200 hover:border-emerald-300 transition-colors cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>{d.edit}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(product.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 rounded-lg bg-white border border-slate-200 hover:border-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{d.delete}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: STORE SETTINGS */}
        {activeTab === 'settings' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveStore();
            }}
            className="space-y-6 bg-white p-5 sm:p-8 rounded-3xl border border-slate-200 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">{d.settingsTitle}</h3>
                <p className="text-xs text-slate-500">{d.settingsSub}</p>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-11 items-center gap-1.5 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? d.saving : d.saveSettings}</span>
              </button>
            </div>

            {/* Section 1: Store Identity */}
            <div className="space-y-4">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">{d.basicDetails}</h4>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                  <span>{d.storeName}</span>
                  <input
                    required
                    maxLength={100}
                    className="min-w-0 rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-semibold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                    value={currentStore.name}
                    onChange={(e) => setCurrentStore({ ...currentStore, name: e.target.value })}
                  />
                </label>

                <div className="grid gap-1.5 text-sm">
                  <strong className="text-slate-800">{d.websiteLink}</strong>
                  <bdi dir="ltr" className="break-all rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 font-mono text-xs text-slate-700">
                    {storeShareableUrl}
                  </bdi>
                </div>

                <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                  <span>{d.storeLang}</span>
                  <select
                    className="min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm font-semibold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                    value={currentStore.locale || 'en'}
                    onChange={(e) => setCurrentStore({ ...currentStore, locale: e.target.value as Store['locale'] })}
                  >
                    <option value="en">English</option>
                    <option value="ml">മലയാളം</option>
                    <option value="hi">हिन्दी</option>
                    <option value="ar">العربية</option>
                  </select>
                </label>

                <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                  <span>{d.shortTagline}</span>
                  <input
                    type="text"
                    value={currentStore.tagline}
                    onChange={(e) => setCurrentStore({ ...currentStore, tagline: e.target.value })}
                    className="min-w-0 rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  />
                </label>
              </div>

              <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                <span>{d.aboutStore}</span>
                <textarea
                  rows={2}
                  value={currentStore.description}
                  onChange={(e) => setCurrentStore({ ...currentStore, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-emerald-600 focus:outline-none leading-relaxed"
                />
              </label>
            </div>

            {/* Section 2: WhatsApp & Currency */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">{d.whatsappCurrency}</h4>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1.5">{d.bizWhatsapp}</label>
                  <div className="flex gap-2" dir="ltr">
                    <select
                      value={splitPhoneNumber(currentStore.whatsappNumber).callingCode}
                      onChange={(e) => {
                        const newCode = e.target.value;
                        const national = splitPhoneNumber(currentStore.whatsappNumber).nationalNumber;
                        const matched = getCountryByCallingCode(newCode);
                        setCurrentStore({
                          ...currentStore,
                          whatsappNumber: newCode + national,
                          ...(matched ? { currency: matched.currency } : {})
                        });
                      }}
                      className="px-2.5 py-2.5 text-xs font-bold border border-slate-300 rounded-xl bg-slate-50 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.callingCode}>
                          {c.flag} {c.callingCode}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1">
                      <Phone className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        placeholder="9876543210"
                        value={splitPhoneNumber(currentStore.whatsappNumber).nationalNumber}
                        onChange={(e) => {
                          const code = splitPhoneNumber(currentStore.whatsappNumber).callingCode;
                          const rawDigits = e.target.value.replace(/[^0-9]/g, '');
                          setCurrentStore({
                            ...currentStore,
                            whatsappNumber: code + rawDigits
                          });
                        }}
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono font-bold"
                      />
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{d.whatsappHint}</p>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-1.5">{d.countryCurrency}</label>
                  <select
                    value={
                      COUNTRIES.find((c) => c.currency === currentStore.currency)?.code ||
                      (currentStore.whatsappNumber.startsWith('971') || currentStore.whatsappNumber.startsWith('+971') ? 'AE' : 'IN')
                    }
                    onChange={(e) => {
                      const countryCode = e.target.value;
                      const presetCurrency = getCurrencyForCountry(countryCode);
                      setCurrentStore({
                        ...currentStore,
                        country: countryCode,
                        currency: presetCurrency
                      });
                    }}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 focus:outline-none bg-white font-semibold"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name} — {c.symbol} ({c.currency})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Section 3: Simplified Delivery Coordination */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 flex items-start gap-3">
              <MessageCircle className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-slate-900">{d.deliveryTitle}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{d.deliveryDesc}</p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-11 items-center gap-2 px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-bold shadow-sm transition-all cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? d.saving : d.saveSettings}</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: THEME TEMPLATE */}
        {activeTab === 'template' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">{d.themesTitle}</h3>
                <p className="text-xs text-slate-500">{d.themesSub}</p>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full w-fit">
                {d.activePrefix} {TEMPLATES[currentStore.templateId]?.name || currentStore.templateId}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(Object.keys(TEMPLATES) as TemplateId[]).map((tId) => {
                const tmpl = TEMPLATES[tId];
                const isSelected = currentStore.templateId === tId;

                return (
                  <button
                    type="button"
                    key={tId}
                    onClick={() => handleTemplateChange(tId)}
                    className={`rounded-2xl border-2 p-5 transition-all text-start bg-white flex flex-col justify-between space-y-4 cursor-pointer ${
                      isSelected
                        ? 'border-emerald-600 ring-2 ring-emerald-500/20 shadow-md'
                        : 'border-slate-200 hover:border-emerald-400 hover:shadow-xs'
                    }`}
                  >
                    <div className="w-full">
                      <div className="flex items-center justify-between mb-2">
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${tmpl.badgeClass}`}>
                          {tmpl.badge}
                        </span>
                        {isSelected && (
                          <span className="flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {d.activeBadge}
                          </span>
                        )}
                      </div>

                      <h4 className="font-extrabold text-slate-900 text-base">{tmpl.name}</h4>
                      <p className="text-xs text-slate-500 font-medium mt-0.5">{tmpl.tagline}</p>
                    </div>

                    <div className="w-full rounded-xl border border-slate-200 overflow-hidden bg-slate-50 p-3 space-y-2">
                      <div className={`px-3 py-1.5 rounded-lg text-xs font-bold ${tmpl.headerBg}`}>
                        {currentStore.name}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2">
                          <div className={`w-7 h-7 rounded-lg ${tmpl.previewBg}`} />
                          <span className="text-xs font-bold text-slate-700">{d.sampleItem}</span>
                        </div>
                        <span className={`text-[10px] px-2.5 py-1 rounded-lg font-bold ${tmpl.primaryButtonClass}`}>
                          {d.addPlus}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Product Add / Edit Modal */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-lg w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-slate-800 text-sm">
                {editingProduct ? d.editProduct : d.addProductTitle}
              </h3>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {/* 1. Image Upload First (Optional, Camera + Gallery) */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800">{d.photoOptional}</label>

                <div className="flex items-center gap-3">
                  <div className="flex-1 grid grid-cols-2 gap-2">
                    <label className={`flex items-center justify-center gap-2 border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 rounded-xl p-2.5 text-center cursor-pointer transition-colors ${uploadingImage ? 'opacity-50 pointer-events-none' : ''}`}>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleProductImageUpload}
                        className="hidden"
                        disabled={uploadingImage}
                      />
                      <Camera className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span className="text-xs font-bold text-emerald-800">
                        {uploadingImage ? d.uploading : d.takePhoto}
                      </span>
                    </label>

                    <label className={`flex items-center justify-center gap-2 border border-slate-300 bg-white hover:bg-slate-50 rounded-xl p-2.5 text-center cursor-pointer transition-colors ${uploadingImage ? 'opacity-50 pointer-events-none' : ''}`}>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProductImageUpload}
                        className="hidden"
                        disabled={uploadingImage}
                      />
                      <Upload className="w-4 h-4 text-slate-600 shrink-0" />
                      <span className="text-xs font-bold text-slate-700">
                        {uploadingImage ? d.uploading : d.uploadFile}
                      </span>
                    </label>
                  </div>

                  {productForm.imageUrl && (
                    <div className="relative shrink-0">
                      <img
                        src={productForm.imageUrl}
                        alt="Preview"
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200"
                      />
                      <button
                        type="button"
                        onClick={() => setProductForm({ ...productForm, imageUrl: '' })}
                        aria-label="Remove photo"
                        className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-xs cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Preset image buttons cleanly collapsed */}
                <details className="text-xs">
                  <summary className="cursor-pointer font-semibold text-slate-500 hover:text-emerald-700 py-1">
                    {d.pickSamplePhoto}
                  </summary>
                  <div className="grid grid-cols-4 gap-2 pt-2">
                    {PRODUCT_IMAGE_PRESETS.map((preset) => (
                      <button
                        type="button"
                        key={preset.name}
                        onClick={() => setProductForm({ ...productForm, imageUrl: preset.url })}
                        className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                          productForm.imageUrl === preset.url
                            ? 'border-emerald-600 ring-2 ring-emerald-500/20'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <img src={preset.url} alt={preset.name} className="w-full h-full object-cover" />
                        <span className="absolute inset-x-0 bottom-0 bg-black/70 text-[9px] text-white py-0.5 truncate px-1 text-center">
                          {preset.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </details>
              </div>

              {/* 2. Product Name */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">{d.productName}</label>
                <input
                  type="text"
                  required
                  placeholder={d.productNamePlaceholder}
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                />
              </div>

              {/* 3. Price */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  {d.priceLabel} ({currentStore.currency || 'INR'}) *
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={productForm.price}
                  onChange={(e) => setProductForm({ ...productForm, price: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 text-sm font-bold border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                />
              </div>

              {/* Optional Details Collapsible */}
              <details className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
                <summary className="cursor-pointer text-xs font-bold text-slate-700">{d.moreDetails}</summary>
                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">{d.unitSize}</label>
                      <input
                        type="text"
                        placeholder="500 gm / 1 Kg"
                        value={productForm.unit}
                        onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">{d.category}</label>
                      <input
                        type="text"
                        value={productForm.category}
                        onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">{d.description}</label>
                    <textarea
                      rows={2}
                      value={productForm.description}
                      onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              </details>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="instock-check"
                  checked={productForm.inStock}
                  onChange={(e) => setProductForm({ ...productForm, inStock: e.target.checked })}
                  className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                />
                <label htmlFor="instock-check" className="text-xs font-semibold text-slate-700">
                  {d.availableOrder}
                </label>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  {d.cancel}
                </button>
                <button
                  type="submit"
                  disabled={uploadingImage}
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {editingProduct ? d.saveChanges : d.addToStore}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Share Store Modal */}
      {currentStore && (
        <ShareStoreModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          store={currentStore}
        />
      )}
    </div>
  );
}
