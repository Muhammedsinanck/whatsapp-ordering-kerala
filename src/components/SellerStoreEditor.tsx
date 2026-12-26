'use client';

import React, { useState, useEffect } from 'react';
import { Store, Product, TemplateId } from '@/types';
import { TEMPLATES } from '@/lib/templates';
import AssistantSharePanel from '@/components/AssistantSharePanel';
import StoreShareTab from '@/components/StoreShareTab';
import AiTokenUsagePanel from '@/components/AiTokenUsagePanel';
import { emitTourContext } from '@/lib/guided-tour';
import { formatPrice } from '@/lib/commerce';
import { useLanguage } from '@/lib/i18n';
import { DASHBOARD_COPY } from '@/lib/dashboard-copy';
import { CUSTOM_STOREFRONT_COPY, PAYMENT_SETTINGS_COPY } from '@/lib/v1-copy';
import { pushCustomDesignRevision } from '@/lib/custom-storefront';
import { COUNTRIES, getCurrencyForCountry, getCountryByCallingCode, splitPhoneNumber } from '@/lib/countries';
import { uploadProductImage } from '@/lib/image-upload';
import { storePublicUrl } from '@/lib/share-store';
import { slugTarget } from '@/lib/ai-cursor';
import {
  VOICE_DECISION_EVENT,
  VOICE_PREVIEW_EVENT,
  getStoredVoicePreview,
  type VoiceWorkspacePreviewState
} from '@/lib/voice-preview';
import { registerOpenOverlay } from '@/lib/ui-window-manager';
import {
  type ActiveImageGenItem,
  isProductGeneratingImage,
  subscribeImageGenerating
} from '@/lib/image-generation-state';
import {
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
  Phone,
  CheckCircle2,
  Copy,
  Upload,
  Camera,
  MessageCircle,
  Shield,
  Cpu,
  Sparkles,
  RotateCcw,
  X,
  AlertTriangle
} from 'lucide-react';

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

interface SellerStoreEditorProps {
  store: Store;
  onChangeStore: (updated: Store) => void;
  onSaveStore: (target?: Store) => Promise<void>;
  onDeleteStore?: (target: Store) => Promise<void>;
  saving: boolean;
  saveSuccess: boolean;
  saveError: string;
  isAdminMode?: boolean;
  adminUsers?: Array<{ id: string; email: string; name: string }>;
  initialTab?: 'products' | 'share' | 'settings' | 'template' | 'ai-usage';
}

export default function SellerStoreEditor({
  store,
  onChangeStore,
  onSaveStore,
  onDeleteStore,
  saving,
  saveSuccess,
  saveError,
  isAdminMode = false,
  adminUsers = [],
  initialTab = 'products'
}: SellerStoreEditorProps) {
  const { lang, isRTL } = useLanguage();
  const d = DASHBOARD_COPY[lang] || DASHBOARD_COPY.en;
  const paymentCopy = PAYMENT_SETTINGS_COPY[lang] || PAYMENT_SETTINGS_COPY.en;
  const customCopy = CUSTOM_STOREFRONT_COPY[lang] || CUSTOM_STOREFRONT_COPY.en;

  const [activeTab, setActiveTab] = useState<'products' | 'share' | 'settings' | 'template' | 'ai-usage'>(initialTab);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingStore, setDeletingStore] = useState(false);
  const [deleteStoreError, setDeleteStoreError] = useState('');
  const [voicePreview, setVoicePreview] = useState<VoiceWorkspacePreviewState | null>(null);
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: 150,
    unit: '500 gm',
    imageUrl: PRODUCT_IMAGE_PRESETS[0].url,
    category: 'General',
    inStock: true
  });

  useEffect(() => {
    setActiveTab(initialTab);
  }, [store.id, initialTab]);

  const [activeImageGens, setActiveImageGens] = useState<ActiveImageGenItem[]>([]);
  useEffect(() => subscribeImageGenerating(setActiveImageGens), []);

  useEffect(() => {
    if (!isProductModalOpen) return;
    return registerOpenOverlay('add_product_modal', 'Add/Edit Product form', () => setIsProductModalOpen(false));
  }, [isProductModalOpen]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('kadalink-active-store', { detail: { slug: store.slug, tab: activeTab } })
    );
    emitTourContext({ dashboardView: 'editor', editorTab: activeTab });
  }, [store.slug, activeTab]);

  useEffect(() => {
    const syncStored = () => setVoicePreview(getStoredVoicePreview());
    syncStored();

    const onPreview = (e: Event) => {
      const detail = (e as CustomEvent<VoiceWorkspacePreviewState>).detail;
      setVoicePreview(detail?.active ? detail : null);
    };
    window.addEventListener(VOICE_PREVIEW_EVENT, onPreview);
    return () => window.removeEventListener(VOICE_PREVIEW_EVENT, onPreview);
  }, [store.slug]);

  useEffect(() => {
    if (!voicePreview?.active) return;
    const focusId =
      voicePreview.highlightProductId ||
      voicePreview.stagedActions.find(
        (a): a is Extract<typeof a, { type: 'update_product' }> =>
          a.type === 'update_product' && a.storeSlug === store.slug
      )?.productId;
    if (focusId && activeTab === 'products') {
      const timer = setTimeout(() => {
        const el = document.getElementById(`product-card-${focusId}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [voicePreview, store.slug, activeTab]);

  useEffect(() => {
    const onVoiceCommand = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          type?: string;
          tab?: 'products' | 'share' | 'settings' | 'template' | 'ai-usage';
          prefill?: { name?: string; price?: number; unit?: string; category?: string };
          imageUrl?: string;
        }>
      ).detail;
      if (!detail) return;
      if (detail.type === 'switch_tab' && detail.tab) {
        setActiveTab(detail.tab);
      } else if (detail.type === 'open_add_product') {
        setActiveTab('products');
        setEditingProduct(null);
        setProductForm({
          name: detail.prefill?.name || '',
          description: '',
          price: detail.prefill?.price || 150,
          unit: detail.prefill?.unit || '',
          imageUrl: '',
          category: detail.prefill?.category || '',
          inStock: true
        });
        setIsProductModalOpen(true);
      } else if (detail.type === 'set_product_photo' && detail.imageUrl) {
        setProductForm((prev) => ({ ...prev, imageUrl: detail.imageUrl! }));
      }
    };
    window.addEventListener('kadalink-voice-command', onVoiceCommand);
    return () => window.removeEventListener('kadalink-voice-command', onVoiceCommand);
  }, []);

  const storeShareableUrl = storePublicUrl(store);

  const handleCopyLink = () => {
    if (typeof window === 'undefined') return;
    navigator.clipboard.writeText(storePublicUrl(store));
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleTemplateChange = (templateId: TemplateId) => {
    const updated: Store = { ...store, templateId, storefrontMode: 'default' };
    onChangeStore(updated);
    void onSaveStore(updated);
  };

  const handleModeChange = (mode: 'default' | 'custom') => {
    if (mode === 'custom' && !store.customDesign) return;
    const updated: Store = { ...store, storefrontMode: mode };
    onChangeStore(updated);
    void onSaveStore(updated);
  };

  const handleRollbackCustomDesign = (revisionId: string) => {
    const history = store.customDesignHistory || [];
    const target = history.find((r) => r.id === revisionId);
    if (!target) return;
    const remaining = history.filter((r) => r.id !== revisionId);
    const nextHistory = pushCustomDesignRevision(remaining, store.customDesign);
    const updated: Store = {
      ...store,
      storefrontMode: 'custom',
      customDesign: { ...target.design, updatedAt: new Date().toISOString() },
      customDesignHistory: nextHistory
    };
    onChangeStore(updated);
    void onSaveStore(updated);
  };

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
    let updatedProducts = [...(store.products || [])];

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

    const updatedStore = { ...store, products: updatedProducts };
    onChangeStore(updatedStore);
    void onSaveStore(updatedStore);
    setIsProductModalOpen(false);
  };

  const handleDeleteProduct = (productId: string) => {
    if (!confirm(d.deleteConfirm)) return;

    const updatedStore = {
      ...store,
      products: (store.products || []).filter((p) => p.id !== productId)
    };
    onChangeStore(updatedStore);
    void onSaveStore(updatedStore);
  };

  const handleToggleStock = (productId: string) => {
    const updatedProducts = (store.products || []).map((p) =>
      p.id === productId ? { ...p, inStock: !p.inStock } : p
    );
    const updatedStore = { ...store, products: updatedProducts };
    onChangeStore(updatedStore);
    void onSaveStore(updatedStore);
  };

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="space-y-6 text-slate-900 min-w-0 w-full">
      {saveSuccess && (
        <p role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-semibold text-emerald-800">
          {d.changesSaved}
        </p>
      )}
      {saveError && (
        <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
          {saveError}
        </p>
      )}

      {/* CUSTOM SHAREABLE LINK HERO CARD */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-700 to-slate-900 text-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4 sm:gap-5 max-w-full overflow-hidden">
        <div className="space-y-1.5 min-w-0 w-full flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-emerald-400/20 text-emerald-200 text-[10px] font-extrabold uppercase tracking-wider border border-emerald-400/30">
              {d.permLinkLabel}
            </span>
            <span className="text-xs text-emerald-200">{d.reservedForYou}</span>
            {isAdminMode && (
              <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-200 text-[10px] font-extrabold border border-amber-300/30">
                Owner: {store.ownerEmail}
              </span>
            )}
          </div>
          <h2 className="break-words text-xl font-black text-white">{store.name}</h2>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1 max-w-xl w-full min-w-0">
            <div dir="ltr" className="w-full sm:flex-1 min-w-0 bg-black/30 border border-white/20 rounded-xl px-3 py-2 text-xs font-mono text-emerald-100 truncate">
              {storeShareableUrl}
            </div>
            <button
              type="button"
              data-ai-target="btn-editor-copy-link"
              data-ai-action={`Copy public store link for ${store.name}`}
              onClick={handleCopyLink}
              className="w-full sm:w-auto justify-center px-3.5 py-2.5 sm:py-2 bg-white text-slate-900 hover:bg-emerald-50 rounded-xl text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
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
            type="button"
            data-ai-target="btn-editor-share-modal"
            data-ai-action={`Open Share tab for ${store.name}`}
            onClick={() => setActiveTab('share')}
            className="flex-1 md:flex-initial px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-extrabold shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>{d.shareStoreLink}</span>
          </button>
          <a
            href={`/store/${store.slug}`}
            data-ai-target={`link-editor-view-storefront-${store.slug}`}
            data-ai-action={`Open live customer storefront for ${store.name} in new tab`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 md:flex-initial px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold border border-white/20 transition-all flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="w-4 h-4" />
            <span>{d.viewStorefront}</span>
          </a>
        </div>
      </div>

      {/* Live AI Voice Preview Banner (shows staged changes on this store right on screen!) */}
      {(() => {
        const storeActions = voicePreview?.active
          ? voicePreview.stagedActions.filter((a) => 'storeSlug' in a && a.storeSlug === store.slug)
          : [];
        if (storeActions.length === 0) return null;
        return (
          <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-950 text-white p-4 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ready to Save ({storeActions.length} update{storeActions.length === 1 ? '' : 's'})</span>
              </div>
              <p className="text-xs font-semibold text-slate-100 truncate">
                {voicePreview?.stepLabel || storeActions.map((a) => a.summary).join(' • ')}
              </p>
            </div>
            {voicePreview?.pendingConfirmMsgId && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-ai-target="btn-editor-voice-confirm"
                  data-ai-action="Confirm and save all staged voice changes for this store"
                  data-ai-confirm="true"
                  disabled={voicePreview.isBusy}
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent(VOICE_DECISION_EVENT, {
                        detail: { decision: 'confirm', msgId: voicePreview.pendingConfirmMsgId }
                      })
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{voicePreview.isBusy ? 'Saving…' : 'Confirm & Save'}</span>
                </button>
                <button
                  type="button"
                  data-ai-target="btn-editor-voice-cancel"
                  data-ai-action="Cancel staged voice changes without saving"
                  disabled={voicePreview.isBusy}
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent(VOICE_DECISION_EVENT, {
                        detail: { decision: 'cancel', msgId: voicePreview.pendingConfirmMsgId }
                      })
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          data-ai-target="tab-products"
          data-ai-action="Switch to Catalog tab to view, add, or edit products"
          onClick={() => setActiveTab('products')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'products'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>{d.tabProducts} ({(store.products || []).length})</span>
        </button>

        <button
          type="button"
          data-ai-target="tab-share"
          data-ai-action="Switch to Share tab for QR code, WhatsApp Status photo, and copy link"
          onClick={() => setActiveTab('share')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'share'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Share2 className="w-4 h-4" />
          <span>{d.tabShare}</span>
        </button>

        <button
          type="button"
          data-ai-target="tab-settings"
          data-ai-action="Switch to Settings tab to edit shop name, delivery charges, and payment options"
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
          type="button"
          data-ai-target="tab-template"
          data-ai-action="Switch to Website Themes tab to change store design"
          onClick={() => setActiveTab('template')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'template'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Palette className="w-4 h-4" />
          <span>{d.tabThemes} ({TEMPLATES[store.templateId]?.name || ''})</span>
        </button>

        {(isAdminMode || activeTab === 'ai-usage') && (
          <button
            type="button"
            data-ai-target="tab-ai-usage"
            data-ai-action="Switch to AI Usage tab to view assistant token usage and stats"
            onClick={() => setActiveTab('ai-usage')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'ai-usage'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Cpu className="w-4 h-4" />
            <span>{d.tabAiUsage}</span>
          </button>
        )}
      </div>

      {/* TAB: SHARE (QR + STATUS PHOTO + LINK) */}
      {activeTab === 'share' && <StoreShareTab store={store} />}

      {/* TAB 1: PRODUCTS CATALOG */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-800">{d.productsFor} {store.name}</h3>
              <p className="text-xs text-slate-500">{d.productsSub}</p>
            </div>
            <button
              type="button"
              data-ai-target="btn-add-product"
              data-ai-action="Open Add Product form to add a new item with name, price, and photo"
              onClick={handleOpenAddProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{d.uploadNewProduct}</span>
            </button>
          </div>

          {(() => {
            const storeScopedActions = voicePreview?.active
              ? voicePreview.stagedActions.filter((a) => 'storeSlug' in a && a.storeSlug === store.slug)
              : [];
            const stagedAdds = storeScopedActions.filter(
              (a): a is Extract<typeof a, { type: 'add_product' }> => a.type === 'add_product'
            );
            const hasAnyCards = (store.products || []).length > 0 || stagedAdds.length > 0;

            if (!hasAnyCards) {
              return (
                <div className="p-12 bg-white rounded-3xl border border-slate-200 text-center space-y-3">
                  <Package className="w-10 h-10 text-slate-300 mx-auto" />
                  <h4 className="font-bold text-slate-700 text-sm">{d.noProductsYet}</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">{d.noProductsSub}</p>
                  <button
                    type="button"
                    data-ai-target="btn-editor-add-first-product"
                    data-ai-action="Open Add Product form for this store"
                    onClick={handleOpenAddProduct}
                    className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    {d.uploadFirstProduct}
                  </button>
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {stagedAdds.map((addAct, idx) => (
                  <div
                    key={`staged-add-${idx}`}
                    data-ai-target={`staged-add-${slugTarget(addAct.product.name)}`}
                    className="rounded-2xl border-2 border-dashed border-emerald-500 bg-emerald-50/40 overflow-hidden shadow-md ring-4 ring-emerald-400/20 flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-[16/10] bg-emerald-100/60 overflow-hidden flex items-center justify-center">
                        {addAct.product.imageUrl ? (
                          <img
                            src={addAct.product.imageUrl}
                            alt={addAct.product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-1 text-emerald-700">
                            <Sparkles className="w-7 h-7" />
                            <span className="text-[11px] font-bold">New Item</span>
                          </div>
                        )}
                        <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-600 text-white shadow">
                          New · Tap Save
                        </span>
                      </div>
                      <div className="p-4 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-extrabold text-slate-900 text-sm">{addAct.product.name}</h4>
                          <span className="font-black text-emerald-800 text-sm shrink-0">
                            <bdi>{formatPrice(addAct.product.price, store)}</bdi>
                          </span>
                        </div>
                        <p className="text-[11px] text-emerald-800 font-semibold">
                          Say &ldquo;Yes&rdquo; or tap Confirm to add to your catalog
                        </p>
                      </div>
                    </div>
                  </div>
                ))}

                {(store.products || []).map((product) => {
                  const stagedUpdate = storeScopedActions.find(
                    (a): a is Extract<typeof a, { type: 'update_product' }> =>
                      a.type === 'update_product' && a.productId === product.id
                  );
                  const stagedDelete = storeScopedActions.find(
                    (a) => a.type === 'delete_product' && a.productId === product.id
                  );
                  const isGeneratingPhoto = isProductGeneratingImage(activeImageGens, {
                    productId: product.id,
                    productName: product.name,
                    storeSlug: store.slug
                  });
                  const isHighlighted =
                    isGeneratingPhoto ||
                    Boolean(stagedUpdate || stagedDelete) ||
                    voicePreview?.highlightProductId === product.id;

                  const previewName = stagedUpdate?.patch.name || product.name;
                  const previewPrice =
                    stagedUpdate?.patch.price !== undefined ? stagedUpdate.patch.price : product.price;
                  const previewImageUrl = stagedUpdate?.patch.imageUrl || product.imageUrl;
                  const previewInStock =
                    stagedUpdate?.patch.inStock !== undefined
                      ? stagedUpdate.patch.inStock
                      : product.inStock;

                  return (
                    <div
                      id={`product-card-${product.id}`}
                      data-ai-target={`product-card-${product.id}`}
                      key={product.id}
                      className={`rounded-2xl border overflow-hidden transition-all flex flex-col justify-between ${
                        stagedDelete
                          ? 'bg-rose-50/40 border-2 border-rose-500 ring-4 ring-rose-400/20 shadow-lg'
                          : isGeneratingPhoto
                          ? 'bg-amber-50/50 border-2 border-amber-400 ring-4 ring-amber-300/40 shadow-lg'
                          : isHighlighted
                          ? 'bg-amber-50/40 border-2 border-amber-400 ring-4 ring-amber-400/25 shadow-lg'
                          : 'bg-white border-slate-200 shadow-xs hover:shadow-md'
                      }`}
                    >
                      <div>
                        <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden flex items-center justify-center">
                          {previewImageUrl ? (
                            <img
                              src={previewImageUrl}
                              alt={previewName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-1 text-slate-400">
                              <Package className="w-8 h-8" />
                              <span className="text-[11px] font-medium">{d.noPhoto}</span>
                            </div>
                          )}
                          {isGeneratingPhoto && (
                            <div
                              role="status"
                              aria-live="polite"
                              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-amber-50/90 via-white/85 to-emerald-50/90 backdrop-blur-[2px] p-3 text-center animate-pulse"
                            >
                              <div className="w-10 h-10 rounded-full bg-white shadow-sm border border-amber-300 flex items-center justify-center text-amber-600">
                                <Sparkles className="w-5 h-5 animate-spin" />
                              </div>
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-slate-950 shadow-xs">
                                Generating AI Photo…
                              </span>
                            </div>
                          )}
                          {isHighlighted && !isGeneratingPhoto && (
                            <span
                              className={`absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase shadow ${
                                stagedDelete
                                  ? 'bg-rose-600 text-white'
                                  : stagedUpdate?.patch.imageUrl
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-amber-400 text-slate-950'
                              }`}
                            >
                              {stagedDelete
                                ? 'Remove · Pending'
                                : stagedUpdate?.patch.imageUrl
                                ? 'Photo Added ✓'
                                : 'Updated'}
                            </span>
                          )}
                          {product.unit && (
                            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/65 text-white">
                              {stagedUpdate?.patch.unit || product.unit}
                            </span>
                          )}
                          <button
                            type="button"
                            data-ai-target={`btn-prod-stock-badge-${product.id}`}
                            data-ai-action={`Toggle stock availability for ${product.name}`}
                            onClick={() => handleToggleStock(product.id)}
                            className={`absolute top-2 right-2 px-2.5 py-1 rounded-full text-[10px] font-extrabold shadow-sm transition-all cursor-pointer ${
                              previewInStock ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                            }`}
                          >
                            {previewInStock ? d.inStock : d.soldOut}
                          </button>
                        </div>

                        <div className="p-4 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="font-extrabold text-slate-900 text-sm leading-snug">
                                {previewName}
                              </h4>
                              {stagedUpdate?.patch.name && stagedUpdate.patch.name !== product.name && (
                                <div className="text-[11px] text-slate-400 line-through truncate">
                                  {product.name}
                                </div>
                              )}
                            </div>
                            <span className="font-black text-emerald-800 text-sm shrink-0">
                              <bdi>{formatPrice(previewPrice, store)}</bdi>
                            </span>
                          </div>
                          {(stagedUpdate?.patch.description || product.description) && (
                            <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                              {stagedUpdate?.patch.description || product.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="p-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          data-ai-target={`btn-prod-toggle-stock-${product.id}`}
                          data-ai-action={`Mark ${product.name} as ${product.inStock ? 'Sold Out' : 'In Stock'}`}
                          onClick={() => handleToggleStock(product.id)}
                          className="text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          {product.inStock ? d.markSoldOut : d.markAvailable}
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            data-ai-target={`btn-prod-edit-${product.id}`}
                            data-ai-action={`Edit details and price of ${product.name}`}
                            onClick={() => handleOpenEditProduct(product)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:text-emerald-800 rounded-lg bg-white border border-slate-200 hover:border-emerald-300 transition-colors cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>{d.edit}</span>
                          </button>
                          <button
                            type="button"
                            data-ai-target={`btn-prod-delete-${product.id}`}
                            data-ai-action={`Delete ${product.name} from store`}
                            data-ai-confirm="true"
                            onClick={() => handleDeleteProduct(product.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 rounded-lg bg-white border border-slate-200 hover:border-rose-300 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{d.delete}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 2: STORE SETTINGS */}
      {activeTab === 'settings' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onSaveStore();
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
              data-ai-target="btn-save-settings-top"
              data-ai-action={`Save store settings changes for ${store.name}`}
              disabled={saving}
              className="inline-flex min-h-11 items-center gap-1.5 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? d.saving : d.saveSettings}</span>
            </button>
          </div>

          {/* Section 1: Store Identity */}
          <div className="space-y-4 min-w-0">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">{d.basicDetails}</h4>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1.5 text-sm font-bold text-slate-800">
                <span>{d.storeName}</span>
                <input
                  required
                  maxLength={100}
                  className="w-full min-w-0 rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-semibold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  value={store.name}
                  onChange={(e) => onChangeStore({ ...store, name: e.target.value })}
                />
              </label>

              <div className="grid min-w-0 gap-1.5 text-sm">
                <strong className="text-slate-800">{d.websiteLink}</strong>
                <bdi dir="ltr" className="break-all rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 font-mono text-xs text-slate-700">
                  {storeShareableUrl}
                </bdi>
              </div>

              <label className="grid min-w-0 gap-1.5 text-sm font-bold text-slate-800">
                <span>{d.storeLang}</span>
                <select
                  className="w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm font-semibold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  value={store.locale || 'en'}
                  onChange={(e) => onChangeStore({ ...store, locale: e.target.value as Store['locale'] })}
                >
                  <option value="en">English</option>
                  <option value="ml">മലയാളം</option>
                  <option value="hi">हिन्दी</option>
                  <option value="ar">العربية</option>
                </select>
              </label>

              <label className="grid min-w-0 gap-1.5 text-sm font-bold text-slate-800">
                <span>{d.shortTagline}</span>
                <input
                  type="text"
                  value={store.tagline}
                  onChange={(e) => onChangeStore({ ...store, tagline: e.target.value })}
                  className="w-full min-w-0 rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                />
              </label>
            </div>

            <label className="grid gap-1.5 text-sm font-bold text-slate-800">
              <span>{d.aboutStore}</span>
              <textarea
                rows={2}
                value={store.description}
                onChange={(e) => onChangeStore({ ...store, description: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-emerald-600 focus:outline-none leading-relaxed"
              />
            </label>
          </div>

          {/* Admin-Only Store Owner Reassignment Section (Only shown when opened in Admin Mode) */}
          {isAdminMode && (
            <div className="space-y-3 pt-4 border-t border-slate-100 rounded-2xl bg-amber-50/70 border border-amber-200 p-4">
              <div className="flex items-center gap-2 text-amber-900">
                <Shield className="w-4 h-4 text-amber-700" />
                <h4 className="text-xs font-extrabold uppercase tracking-wider">Store Owner Account (Admin)</h4>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                  <span>Owner Email</span>
                  <input
                    type="email"
                    required
                    list="seller-editor-user-emails"
                    value={store.ownerEmail}
                    onChange={(e) => {
                      const nextEmail = e.target.value;
                      const matchedUser = adminUsers.find(
                        (u) => u.email.toLowerCase() === nextEmail.toLowerCase()
                      );
                      onChangeStore({
                        ...store,
                        ownerEmail: nextEmail,
                        ownerName: matchedUser ? matchedUser.name : store.ownerName
                      });
                    }}
                    className="min-w-0 rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  />
                  {adminUsers.length > 0 && (
                    <datalist id="seller-editor-user-emails">
                      {adminUsers.map((u) => (
                        <option key={u.id} value={u.email}>
                          {u.name}
                        </option>
                      ))}
                    </datalist>
                  )}
                </label>
                <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                  <span>Owner Name</span>
                  <input
                    type="text"
                    value={store.ownerName}
                    onChange={(e) => onChangeStore({ ...store, ownerName: e.target.value })}
                    className="min-w-0 rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Section 2: WhatsApp & Currency */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">{d.whatsappCurrency}</h4>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <label className="block text-sm font-bold text-slate-800 mb-1.5">{d.bizWhatsapp}</label>
                <div className="flex gap-2 min-w-0" dir="ltr">
                  <select
                    value={splitPhoneNumber(store.whatsappNumber).callingCode}
                    onChange={(e) => {
                      const newCode = e.target.value;
                      const national = splitPhoneNumber(store.whatsappNumber).nationalNumber;
                      const matched = getCountryByCallingCode(newCode);
                      onChangeStore({
                        ...store,
                        whatsappNumber: newCode + national,
                        ...(matched ? { currency: matched.currency } : {})
                      });
                    }}
                    className="w-24 max-w-[96px] shrink-0 px-2 py-2.5 text-xs font-bold border border-slate-300 rounded-xl bg-slate-50 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.callingCode}>
                        {c.flag} {c.callingCode}
                      </option>
                    ))}
                  </select>
                  <div className="relative flex-1 min-w-0">
                    <Phone className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      data-clarity-mask="true"
                      required
                      placeholder="9000012345"
                      value={splitPhoneNumber(store.whatsappNumber).nationalNumber}
                      onChange={(e) => {
                        const code = splitPhoneNumber(store.whatsappNumber).callingCode;
                        const rawDigits = e.target.value.replace(/[^0-9]/g, '');
                        onChangeStore({
                          ...store,
                          whatsappNumber: code + rawDigits
                        });
                      }}
                      className="w-full min-w-0 pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 focus:outline-none font-mono font-bold placeholder:text-slate-400 placeholder:font-normal"
                    />
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-1">{d.whatsappHint}</p>
              </div>

              <div className="min-w-0">
                <label className="block text-sm font-bold text-slate-800 mb-1.5">{d.countryCurrency}</label>
                <select
                  value={
                    COUNTRIES.find((c) => c.currency === store.currency)?.code ||
                    (store.whatsappNumber.startsWith('971') || store.whatsappNumber.startsWith('+971') ? 'AE' : 'IN')
                  }
                  onChange={(e) => {
                    const countryCode = e.target.value;
                    const presetCurrency = getCurrencyForCountry(countryCode);
                    onChangeStore({
                      ...store,
                      country: countryCode,
                      currency: presetCurrency
                    });
                  }}
                  className="w-full min-w-0 max-w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 focus:outline-none bg-white font-semibold"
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

          {/* Section 3: Delivery Charges Configuration */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Delivery &amp; Pickup Charges
              </h4>
              <span className="text-[11px] font-semibold text-emerald-800">
                Shown directly to buyers at checkout
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                <span>Fulfillment Mode</span>
                <select
                  data-ai-target="settings-delivery-method"
                  value={store.deliverySettings?.method || 'both'}
                  onChange={(e) =>
                    onChangeStore({
                      ...store,
                      deliverySettings: {
                        ...store.deliverySettings,
                        method: e.target.value as 'pickup' | 'delivery' | 'both'
                      }
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                >
                  <option value="both">Delivery &amp; Store Pickup</option>
                  <option value="delivery">Delivery Only</option>
                  <option value="pickup">Store Pickup Only</option>
                </select>
              </label>

              {(store.deliverySettings?.method || 'both') !== 'pickup' && (
                <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                  <span>Delivery Charge Rule</span>
                  <select
                    data-ai-target="settings-fee-mode"
                    value={store.deliverySettings?.feeMode || 'chat'}
                    onChange={(e) =>
                      onChangeStore({
                        ...store,
                        deliverySettings: {
                          ...store.deliverySettings,
                          feeMode: e.target.value as 'flat' | 'free' | 'chat'
                        }
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  >
                    <option value="chat">Confirm Delivery Charge on WhatsApp</option>
                    <option value="free">Free Delivery</option>
                    <option value="flat">Flat Delivery Fee</option>
                  </select>
                </label>
              )}
            </div>

            {(store.deliverySettings?.method || 'both') !== 'pickup' &&
              store.deliverySettings?.feeMode === 'flat' && (
                <div className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                    <span>Flat Delivery Fee ({store.currency || 'INR'})</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      data-ai-target="settings-flat-fee"
                      value={store.deliverySettings?.flatFee ?? 0}
                      onChange={(e) =>
                        onChangeStore({
                          ...store,
                          deliverySettings: {
                            ...store.deliverySettings,
                            flatFee: Math.max(0, Number(e.target.value) || 0)
                          }
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm font-bold text-slate-800">
                    <span>Free Delivery Above ({store.currency || 'INR'}, 0 = off)</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      data-ai-target="settings-free-above"
                      value={store.deliverySettings?.freeAboveThreshold ?? 0}
                      onChange={(e) =>
                        onChangeStore({
                          ...store,
                          deliverySettings: {
                            ...store.deliverySettings,
                            freeAboveThreshold: Math.max(0, Number(e.target.value) || 0)
                          }
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                    />
                  </label>
                </div>
              )}

            <label className="grid gap-1.5 text-sm font-bold text-slate-800">
              <span>Delivery Note (Optional)</span>
              <input
                type="text"
                maxLength={250}
                placeholder="e.g. Same-day delivery within Kochi • Dispatched within 24 hrs"
                value={store.deliverySettings?.deliveryNotes || ''}
                onChange={(e) =>
                  onChangeStore({
                    ...store,
                    deliverySettings: {
                      ...store.deliverySettings,
                      deliveryNotes: e.target.value
                    }
                  })
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              />
            </label>
          </div>

          {/* Section 4: Payment Options */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              {paymentCopy.heading}
            </h4>

            <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                  <MessageCircle className="w-4 h-4 text-[#25D366]" />
                  <span>{paymentCopy.whatsappCheckout}</span>
                </span>
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-black uppercase text-white">
                  {paymentCopy.activeBadge}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {paymentCopy.description}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {([
                  { id: 'chat', label: paymentCopy.methodChat },
                  { id: 'cod', label: paymentCopy.methodCod },
                  { id: 'upi', label: paymentCopy.methodUpi }
                ] as const).map((pm) => {
                  const currentMethods = store.deliverySettings?.paymentMethods?.length
                    ? store.deliverySettings.paymentMethods
                    : ['chat' as const];
                  const checked = currentMethods.includes(pm.id);
                  return (
                    <label
                      key={pm.id}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                        checked
                          ? 'border-emerald-600 bg-white text-emerald-900'
                          : 'border-slate-200 bg-white/60 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const nextSet = new Set(currentMethods);
                          if (e.target.checked) nextSet.add(pm.id);
                          else if (nextSet.size > 1) nextSet.delete(pm.id);
                          onChangeStore({
                            ...store,
                            deliverySettings: {
                              ...store.deliverySettings,
                              paymentMethods: Array.from(nextSet)
                            }
                          });
                        }}
                      />
                      <span>{pm.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              data-ai-target="btn-save-settings-bottom"
              data-ai-action={`Save store settings changes for ${store.name}`}
              disabled={saving}
              className="inline-flex min-h-11 items-center gap-2 px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-bold shadow-sm transition-all cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? d.saving : d.saveSettings}</span>
            </button>
          </div>

          {onDeleteStore && (
            <div className="pt-5 border-t border-rose-200/80">
              <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h4 className="text-sm font-extrabold text-rose-900">{d.deleteStore}</h4>
                  <p className="text-xs text-rose-800/80">{d.deleteStoreDesc}</p>
                </div>
                <button
                  type="button"
                  data-ai-target="btn-editor-delete-store"
                  data-ai-action={`Delete store ${store.name}`}
                  data-ai-confirm="true"
                  onClick={() => {
                    setDeleteStoreError('');
                    setDeleteConfirmOpen(true);
                  }}
                  className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{d.deleteStore}</span>
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {/* TAB 3: THEME TEMPLATE */}
      {activeTab === 'template' && (
        <div className="space-y-5">
          {/* Storefront Design Mode: Custom AI Design vs KadaLink Default + Rollback */}
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-emerald-50/40 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>{customCopy.designModeTitle}</span>
                </h3>
                <p className="text-xs text-slate-600">{customCopy.designModeSub}</p>
              </div>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full w-fit border ${
                  store.storefrontMode === 'custom' && store.customDesign
                    ? 'text-amber-900 bg-amber-100 border-amber-300'
                    : 'text-emerald-800 bg-emerald-50 border-emerald-200'
                }`}
              >
                {store.storefrontMode === 'custom' && store.customDesign
                  ? customCopy.customDesignActive
                  : customCopy.defaultDesignActive}
              </span>
            </div>

            {store.customDesign ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-ai-target="btn-mode-custom"
                    data-ai-action="Switch storefront to saved custom design"
                    disabled={saving}
                    onClick={() => handleModeChange('custom')}
                    className={`flex-1 sm:flex-initial min-h-10 px-4 py-2 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      store.storefrontMode === 'custom'
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>{customCopy.useCustomBtn}</span>
                  </button>
                  <button
                    type="button"
                    data-ai-target="btn-mode-default"
                    data-ai-action="Switch storefront to KadaLink default template"
                    disabled={saving}
                    onClick={() => handleModeChange('default')}
                    className={`flex-1 sm:flex-initial min-h-10 px-4 py-2 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      store.storefrontMode !== 'custom'
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{customCopy.useDefaultBtn}</span>
                  </button>
                </div>

                <div className="text-xs text-slate-600 bg-white/80 rounded-xl border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-800">{store.customDesign.name}</span>
                  <span className="text-[11px] text-slate-500">
                    {store.customDesign.kind === 'code'
                      ? 'Custom Website (HTML/CSS/JS)'
                      : `${store.customDesign.sections.filter((s) => s.enabled !== false).length} sections`}
                  </span>
                </div>

                {store.customDesignHistory && store.customDesignHistory.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-800">{customCopy.rollbackTitle}</h4>
                      <p className="text-[11px] text-slate-500">{customCopy.rollbackSub}</p>
                    </div>
                    <div className="space-y-1.5">
                      {store.customDesignHistory.map((rev) => (
                        <div
                          key={rev.id}
                          className="flex items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 truncate">{rev.name}</p>
                            <p className="text-[10px] text-slate-500">
                              {new Date(rev.savedAt).toLocaleString(lang === 'ml' ? 'ml-IN' : lang === 'hi' ? 'hi-IN' : lang === 'ar' ? 'ar' : 'en-IN')}
                            </p>
                          </div>
                          <button
                            type="button"
                            data-ai-target={`btn-rollback-design-${rev.id}`}
                            data-ai-action={`Restore previous custom storefront design ${rev.name}`}
                            disabled={saving}
                            onClick={() => handleRollbackCustomDesign(rev.id)}
                            className="shrink-0 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-800 text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{customCopy.rollbackBtn}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-600 bg-white/80 rounded-xl border border-dashed border-slate-300 px-3.5 py-3">
                {customCopy.noCustomYetHint}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">{d.themesTitle}</h3>
              <p className="text-xs text-slate-500">{d.themesSub}</p>
            </div>
            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full w-fit">
              {d.activePrefix} {TEMPLATES[store.templateId]?.name || store.templateId}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(Object.keys(TEMPLATES) as TemplateId[]).map((tId) => {
              const tmpl = TEMPLATES[tId];
              const isSelected = store.storefrontMode !== 'custom' && store.templateId === tId;
              const isPreviewTheme =
                voicePreview?.active &&
                voicePreview.stagedActions.some(
                  (a) => a.type === 'update_store' && a.storeSlug === store.slug && a.patch.templateId === tId
                );

              return (
                <button
                  type="button"
                  key={tId}
                  data-ai-target={`theme-card-${tId}`}
                  data-ai-action={`Apply the ${tmpl.name} theme to this store`}
                  data-ai-confirm="true"
                  onClick={() => handleTemplateChange(tId)}
                  className={`rounded-2xl border-2 p-5 transition-all text-start bg-white flex flex-col justify-between space-y-4 cursor-pointer ${
                    isPreviewTheme
                      ? 'border-amber-400 ring-4 ring-amber-400/25 shadow-lg bg-amber-50/30'
                      : isSelected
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
                      {store.name}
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

      {/* TAB 4: AI TOKEN USAGE ANALYSIS */}
      {activeTab === 'ai-usage' && (
        <AiTokenUsagePanel
          defaultScope="mine"
          allowScopeToggle={isAdminMode}
          storeSlugFilter={store.slug}
        />
      )}

      {/* Product Add / Edit Modal */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-lg w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-slate-800 text-sm">
                {editingProduct ? d.editProduct : d.addProductTitle}
              </h3>
              <button
                type="button"
                data-ai-target="btn-close-product-modal"
                data-ai-action="Close Add or Edit Product dialog"
                onClick={() => setIsProductModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {/* 1. Image Upload First */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800">{d.photoOptional}</label>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-0 grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                    <label className={`flex min-w-0 items-center justify-center gap-2 border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 rounded-xl p-2.5 text-center cursor-pointer transition-colors ${uploadingImage ? 'opacity-50 pointer-events-none' : ''}`}>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleProductImageUpload}
                        className="hidden"
                        disabled={uploadingImage}
                      />
                      <Camera className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span className="text-xs font-bold text-emerald-800 truncate">
                        {uploadingImage ? d.uploading : d.takePhoto}
                      </span>
                    </label>

                    <label className={`flex min-w-0 items-center justify-center gap-2 border border-slate-300 bg-white hover:bg-slate-50 rounded-xl p-2.5 text-center cursor-pointer transition-colors ${uploadingImage ? 'opacity-50 pointer-events-none' : ''}`}>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProductImageUpload}
                        className="hidden"
                        disabled={uploadingImage}
                      />
                      <Upload className="w-4 h-4 text-slate-600 shrink-0" />
                      <span className="text-xs font-bold text-slate-700 truncate">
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
                        data-ai-target="btn-product-modal-remove-photo"
                        data-ai-action="Remove image from product form"
                        onClick={() => setProductForm({ ...productForm, imageUrl: '' })}
                        aria-label="Remove photo"
                        className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-xs cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                <details className="text-xs">
                  <summary className="cursor-pointer font-semibold text-slate-500 hover:text-emerald-700 py-1">
                    {d.pickSamplePhoto}
                  </summary>
                  <div className="grid grid-cols-4 gap-2 pt-2">
                    {PRODUCT_IMAGE_PRESETS.map((preset) => (
                      <button
                        type="button"
                        key={preset.name}
                        data-ai-target={`btn-product-preset-${slugTarget(preset.name)}`}
                        data-ai-action={`Choose preset image: ${preset.name}`}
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
                  {d.priceLabel} ({store.currency || 'INR'}) *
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  data-ai-target="btn-product-modal-cancel"
                  data-ai-action="Cancel and close Add or Edit Product modal"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  {d.cancel}
                </button>
                <button
                  type="submit"
                  data-ai-target="btn-product-modal-submit"
                  data-ai-action="Save product changes to store catalog"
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

      {/* Unified Share Store Panel (1080x1920 Status Card + QR + WhatsApp Share) */}
      {isShareModalOpen && (
        <AssistantSharePanel
          store={store}
          channel="whatsapp_chat"
          autoTrigger={false}
          onClose={() => setIsShareModalOpen(false)}
        />
      )}

      {/* Delete Store Confirmation Modal */}
      {deleteConfirmOpen && onDeleteStore && (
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
                <h3 className="text-base font-black text-slate-900">{d.deleteStoreTitle}</h3>
                <p className="text-xs font-bold text-slate-800 mt-0.5 truncate">
                  {store.name} (/store/{store.slug})
                </p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{d.deleteStoreDesc}</p>
              </div>
            </div>

            {deleteStoreError && (
              <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                {deleteStoreError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                data-ai-target="btn-editor-delete-cancel"
                data-ai-action="Cancel deleting store and keep it"
                disabled={deletingStore}
                onClick={() => setDeleteConfirmOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-50"
              >
                {d.cancel}
              </button>
              <button
                type="button"
                data-ai-target="btn-editor-delete-confirm"
                data-ai-action={`Confirm permanently deleting ${store.name}`}
                data-ai-confirm="true"
                disabled={deletingStore}
                onClick={async () => {
                  setDeletingStore(true);
                  setDeleteStoreError('');
                  try {
                    await onDeleteStore(store);
                    setDeleteConfirmOpen(false);
                  } catch (err) {
                    setDeleteStoreError(
                      err instanceof Error ? err.message : 'Could not delete store. Please try again.'
                    );
                  } finally {
                    setDeletingStore(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deletingStore ? d.deleting : d.deleteStoreConfirm}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
