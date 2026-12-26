'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Store, Product, CartItem } from '@/types';
import { TEMPLATES } from '@/lib/templates';
import CartDrawer from '@/components/CartDrawer';
import CustomStorefrontView from '@/components/CustomStorefrontView';
import CustomCodeStorefrontView from '@/components/CustomCodeStorefrontView';
import AssistantSharePanel from '@/components/AssistantSharePanel';
import StoreReportBar from '@/components/StoreReportBar';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import { formatPrice, normalizePhone } from '@/lib/commerce';
import { buildShareCaption, openWhatsAppShare, storePublicUrl } from '@/lib/share-store';
import { CHECKOUT_COPY } from '@/lib/checkout-copy';
import { STOREFRONT_COPY } from '@/lib/storefront-copy';
import { LANGUAGES, TRANSLATIONS, type SupportedLanguage } from '@/lib/i18n';
import { CUSTOM_STOREFRONT_COPY, STOREFRONT_EXTRA_COPY } from '@/lib/v1-copy';
import {
  type ActiveImageGenItem,
  isProductGeneratingImage,
  subscribeImageGenerating
} from '@/lib/image-generation-state';
import { Truck, Plus, Minus, Search, Package, Pencil, Share2, Sparkles, X } from 'lucide-react';

interface StorefrontViewProps {
  store: Store;
  locale: SupportedLanguage;
  onLocaleChange: (next: SupportedLanguage) => void;
  cart: CartItem[];
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onOpenCart?: () => void;
  isCartOpen: boolean;
  onCloseCart: () => void;
  onClearCart?: () => void;
  testOrder?: boolean;
  previewMode?: boolean;
  canManage?: boolean;
  catalogueNotice?: string;
  /** Names of products currently having studio AI photos generated (shows animated shimmer on cards). */
  generatingProductNames?: string[];
  onSwitchStorefrontMode?: (mode: 'default' | 'custom') => Promise<void> | void;
  switchingMode?: boolean;
}

export default function StorefrontView({
  store,
  locale,
  onLocaleChange,
  cart,
  onAddToCart,
  onUpdateQuantity,
  onOpenCart,
  isCartOpen,
  onCloseCart,
  onClearCart,
  testOrder = false,
  previewMode = false,
  canManage = false,
  catalogueNotice,
  generatingProductNames = [],
  onSwitchStorefrontMode,
  switchingMode = false
}: StorefrontViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sampleChat, setSampleChat] = useState(false);
  const [ownerBarDismissed, setOwnerBarDismissed] = useState(false);
  const [statusShareOpen, setStatusShareOpen] = useState(false);
  const [activeImageGens, setActiveImageGens] = useState<ActiveImageGenItem[]>([]);

  useEffect(() => subscribeImageGenerating(setActiveImageGens), []);

  const t = TRANSLATIONS[locale] || TRANSLATIONS.en;
  const checkout = CHECKOUT_COPY[locale] || CHECKOUT_COPY.en;
  const copy = STOREFRONT_COPY[locale] || STOREFRONT_COPY.en;
  const extra = STOREFRONT_EXTRA_COPY[locale] || STOREFRONT_EXTRA_COPY.en;
  const customCopy = CUSTOM_STOREFRONT_COPY[locale] || CUSTOM_STOREFRONT_COPY.en;
  const template = TEMPLATES[store.templateId] || TEMPLATES['modern-minimal'];

  if (store.storefrontMode === 'custom' && store.customDesign) {
    if (store.customDesign.kind === 'code' && store.customDesign.customCode?.html) {
      return (
        <CustomCodeStorefrontView
          store={store}
          design={store.customDesign}
          locale={locale}
          cart={cart}
          onAddToCart={onAddToCart}
          onUpdateQuantity={onUpdateQuantity}
          onOpenCart={onOpenCart}
          isCartOpen={isCartOpen}
          onCloseCart={onCloseCart}
          onClearCart={onClearCart}
          testOrder={testOrder}
          previewMode={previewMode}
          canManage={canManage}
          catalogueNotice={catalogueNotice}
          onSwitchStorefrontMode={onSwitchStorefrontMode}
          switchingMode={switchingMode}
        />
      );
    }
    return (
      <CustomStorefrontView
        store={store}
        design={store.customDesign}
        locale={locale}
        onLocaleChange={onLocaleChange}
        cart={cart}
        onAddToCart={onAddToCart}
        onUpdateQuantity={onUpdateQuantity}
        onOpenCart={onOpenCart}
        isCartOpen={isCartOpen}
        onCloseCart={onCloseCart}
        onClearCart={onClearCart}
        testOrder={testOrder}
        previewMode={previewMode}
        canManage={canManage}
        catalogueNotice={catalogueNotice}
        generatingProductNames={generatingProductNames}
        onSwitchStorefrontMode={onSwitchStorefrontMode}
        switchingMode={switchingMode}
      />
    );
  }

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const categories = ['All', ...Array.from(new Set(store.products.map((p) => p.category).filter(Boolean)))];
  const filteredProducts = store.products.filter((p) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q);
    const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const money = (amount: number) => formatPrice(amount, { currency: store.currency, locale });
  const phone = normalizePhone(store.whatsappNumber || '');
  const delivery = store.deliverySettings || { method: 'both', feeMode: 'chat', flatFee: 0, freeAboveThreshold: 0 };
  const deliveryText =
    delivery.deliveryNotes ||
    (delivery.method === 'pickup'
      ? checkout.pickup
      : delivery.feeMode === 'chat' || !delivery.feeMode
      ? t.deliveryToConfirm
      : delivery.feeMode === 'free'
      ? t.freeDelivery
      : `${t.flatDelivery} · ${money(delivery.flatFee)}`);

  const chatControl =
    'pointer-events-auto flex items-center justify-center gap-2 rounded-full bg-[#25D366] hover:bg-[#20ba59] active:scale-95 text-white shadow-xl hover:shadow-2xl transition-all duration-200 h-12 w-12 sm:h-auto sm:w-auto p-3 sm:px-4 sm:py-2.5 border border-white/20';

  const handleCartTrigger = () => {
    if (onOpenCart) {
      onOpenCart();
    }
  };

  return (
    <div
      lang={locale}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      data-ai-target="page-storefront"
      className={`${previewMode ? 'min-h-[460px] w-full max-w-full rounded-xl sm:rounded-2xl overflow-x-clip overflow-y-hidden border border-slate-200 shadow-inner relative' : 'min-h-screen w-full max-w-full pb-32 overflow-x-clip'} flex flex-col ${template.bgClass}`}
    >
      {/* Industry-Standard Single Sticky Owner Bar (wraps cleanly on mobile so Edit Store is never clipped) */}
      {canManage && !previewMode && !ownerBarDismissed && (
        <div className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md text-white border-b border-slate-800 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <div className="hidden md:flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="text-xs font-semibold text-slate-200 truncate">
              {copy.sellerBarNote}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full md:w-auto justify-end">
            {store.customDesign && onSwitchStorefrontMode && (
              <button
                type="button"
                data-ai-target="owner-switch-custom-mode"
                data-ai-action="Switch storefront to saved custom design"
                disabled={switchingMode}
                onClick={() => void onSwitchStorefrontMode('custom')}
                className="inline-flex flex-1 sm:flex-initial min-h-9 items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                <span>{switchingMode ? customCopy.switchingMode : customCopy.switchToCustom}</span>
              </button>
            )}
            <Link
              href={`/dashboard?store=${encodeURIComponent(store.slug)}`}
              data-ai-target="owner-edit-store"
              data-ai-action={`Open dashboard editor for ${store.name}`}
              className="inline-flex flex-1 sm:flex-initial min-h-9 items-center justify-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-black shadow-xs transition-all whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.editStore}</span>
            </Link>
            <button
              type="button"
              data-ai-target="owner-share-whatsapp"
              data-ai-action={`Share ${store.name} link directly on WhatsApp`}
              onClick={() => {
                openWhatsAppShare(buildShareCaption(store, storePublicUrl(store)));
              }}
              className="inline-flex flex-1 sm:flex-initial min-h-9 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1fb958] text-white px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-extrabold shadow-xs transition-all whitespace-nowrap cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>{extra.shareOnWhatsApp}</span>
            </button>
            <button
              type="button"
              data-ai-target="owner-share-status"
              data-ai-action={`Put ${store.name} website link as WhatsApp Status`}
              onClick={() => setStatusShareOpen(true)}
              className="inline-flex flex-1 sm:flex-initial min-h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-black shadow-xs transition-all whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{extra.whatsappStatus}</span>
            </button>
            <button
              type="button"
              data-ai-target="btn-sf-hide-owner-bar"
              data-ai-action="Hide owner quick-share bar on storefront"
              onClick={() => setOwnerBarDismissed(true)}
              aria-label={extra.hideOwnerBarAria}
              className="shrink-0 min-h-9 min-w-9 inline-flex items-center justify-center text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top Delivery Banner */}
      <div className="bg-emerald-800 text-emerald-50 px-3 sm:px-4 py-2 text-xs flex items-center justify-between gap-3 shadow-inner">
        <div className="flex min-w-0 items-center gap-2">
          <Truck className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="font-medium truncate">{deliveryText}</span>
        </div>
        {previewMode && (
          <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            {locale === 'ml' ? 'പ്രിവ്യൂ' : locale === 'hi' ? 'प्रीव्यू' : locale === 'ar' ? 'معاينة' : 'Preview'}
          </span>
        )}
      </div>

      {testOrder && !previewMode && (
        <p className="bg-amber-50 px-4 py-2 text-center text-sm font-semibold text-amber-900">{copy.test}</p>
      )}

      {/* Store Header */}
      <header data-ai-target="storefront-header" className={`${template.headerBg} py-6 px-4 sm:px-6 lg:px-8 transition-colors border-b border-black/5`}>
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-start">
          {store.logoUrl ? (
            <img
              src={store.logoUrl}
              alt={store.name}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shadow-lg border-2 border-white/20 flex-shrink-0"
            />
          ) : (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/10 flex items-center justify-center text-2xl font-bold border border-white/20 shrink-0">
              {(store.name || 'S').charAt(0).toUpperCase()}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5 w-full">
            <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2.5">
              <h1 className="min-w-0 break-words text-xl sm:text-2xl font-extrabold tracking-tight">{store.name}</h1>
              {totalCartCount > 0 && (
                <button
                  type="button"
                  data-ai-target="btn-sf-header-cart"
                  data-ai-action="Open shopping cart and WhatsApp checkout"
                  onClick={handleCartTrigger}
                  className="hidden sm:inline-flex items-center gap-2 px-4 py-2 bg-white text-slate-900 rounded-xl text-xs font-extrabold shadow-sm hover:bg-slate-100 border border-slate-200 transition-all cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{t.viewCart} ({totalCartCount})</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-800 text-white text-[10px] font-black">
                    {money(cartSubtotal)}
                  </span>
                </button>
              )}
            </div>

            {store.tagline && <p className="break-words text-xs sm:text-sm font-medium opacity-90">{store.tagline}</p>}
            {store.description && (
              <p className="break-words text-xs opacity-75 max-w-2xl leading-relaxed">{store.description}</p>
            )}
          </div>
        </div>
      </header>

      {/* Main Catalog */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={copy.search}
              aria-label={copy.search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full ps-9 pe-4 py-2 text-xs bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {categories.length > 1 && (
            <div className="flex items-center gap-2 min-w-0 max-w-full overflow-x-auto w-full sm:w-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat as string}
                  type="button"
                  data-ai-target={`btn-sf-cat-${String(cat).replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}`}
                  data-ai-action={`Filter products by category: ${cat === 'All' ? copy.all : cat}`}
                  onClick={() => setSelectedCategory(cat as string)}
                  className={`text-xs px-3 py-1.5 rounded-full font-medium transition-all whitespace-nowrap ${
                    selectedCategory === cat
                      ? template.primaryButtonClass
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {cat === 'All' ? copy.all : cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-12 bg-white/60 rounded-2xl border border-slate-200 space-y-2">
            <p className="text-sm font-semibold text-slate-700">{copy.empty}</p>
            <p className="text-xs text-slate-500">{copy.trySearch}</p>
          </div>
        ) : (
          <div className={`grid gap-4 ${previewMode ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'}`}>
            {filteredProducts.map((product) => {
              const inCart = cart.find((item) => item.product.id === product.id);
              const isGeneratingPhoto =
                generatingProductNames.some(
                  (n) => n.trim().toLowerCase() === product.name.trim().toLowerCase()
                ) ||
                isProductGeneratingImage(activeImageGens, {
                  productId: product.id,
                  productName: product.name,
                  storeSlug: store.slug
                });

              return (
                <div
                  key={product.id}
                  data-ai-target={`product-card-${product.id}`}
                  className={`flex flex-col rounded-2xl overflow-hidden border transition-all duration-200 ${
                    isGeneratingPhoto
                      ? 'border-2 border-amber-400 ring-4 ring-amber-300/35 shadow-lg bg-amber-50/30'
                      : template.cardBg
                  }`}
                >
                  <div className="relative aspect-[16/10] sm:aspect-[4/3] w-full overflow-hidden bg-slate-100 flex items-center justify-center">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover transition-all duration-500 hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-slate-400">
                        <Package className="w-8 h-8" />
                      </div>
                    )}
                    {isGeneratingPhoto && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-amber-50/90 via-white/85 to-emerald-50/90 backdrop-blur-[2px] animate-pulse p-3 text-center"
                      >
                        <div className="w-10 h-10 rounded-full bg-white/95 border border-amber-300 shadow-sm flex items-center justify-center text-amber-600">
                          <Sparkles className="w-5 h-5 animate-spin" />
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-slate-950 shadow-xs">
                          {extra.generatingPhoto}
                        </span>
                      </div>
                    )}
                    {product.unit && (
                      <span className="absolute bottom-2.5 start-2.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-black/70 text-white backdrop-blur-sm">
                        {product.unit}
                      </span>
                    )}
                    {!product.inStock && (
                      <span className="absolute top-2.5 end-2.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-600 text-white">
                        {t.soldOut}
                      </span>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2">{product.name}</h3>
                      {product.description && (
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">{product.description}</p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-lg font-extrabold text-slate-900">
                        <bdi>{money(product.price)}</bdi>
                      </div>

                      {product.inStock ? (
                        inCart ? (
                          <div className="flex items-center gap-1.5 bg-slate-100 rounded-xl p-1 border border-slate-200">
                            <button
                              type="button"
                              data-ai-target={`btn-sf-dec-${product.id}`}
                              data-ai-action={`Decrease quantity of ${product.name}`}
                              aria-label={`${checkout.remove} ${product.name}`}
                              onClick={() => onUpdateQuantity(product.id, inCart.quantity - 1)}
                              className="w-9 h-9 flex items-center justify-center rounded-lg bg-white text-slate-800 hover:bg-slate-200 shadow-sm font-bold"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-extrabold px-1 min-w-[1.2rem] text-center text-slate-900">
                              {inCart.quantity}
                            </span>
                            <button
                              type="button"
                              data-ai-target={`btn-sf-inc-${product.id}`}
                              data-ai-action={`Increase quantity of ${product.name}`}
                              aria-label={`${checkout.add} ${product.name}`}
                              onClick={() => onUpdateQuantity(product.id, inCart.quantity + 1)}
                              className="w-9 h-9 flex items-center justify-center rounded-lg bg-white text-slate-800 hover:bg-slate-200 shadow-sm font-bold"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            data-ai-target={`btn-sf-add-${product.id}`}
                            data-ai-action={`Add ${product.name} to order cart`}
                            onClick={() => onAddToCart(product)}
                            style={{ backgroundColor: template.accentColor }}
                            className="px-4 py-2 text-xs font-black text-white rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 active:scale-95 transition-all"
                          >
                            <Plus className="w-4 h-4 stroke-[3]" />
                            <span>{t.addToCart}</span>
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          data-ai-target={`btn-sf-soldout-${product.id}`}
                          data-ai-action={`${product.name} is sold out`}
                          disabled
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-400 cursor-not-allowed"
                        >
                          {t.soldOut}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Storefront Floating Action Bar (Identical in Live & Preview views, including WhatsApp Chat + Cart) */}
      {(totalCartCount > 0 || phone || previewMode) && (
        <aside
          dir="ltr"
          className={`${
            previewMode
              ? 'pointer-events-none sticky bottom-3 z-30 ml-auto flex flex-col items-end gap-2.5 px-3 pb-1 w-full sm:w-auto sm:max-w-md'
              : 'pointer-events-none fixed z-40 flex flex-col items-end gap-2.5 transition-all duration-300 inset-x-0 bottom-0 mx-auto w-full max-w-lg px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:left-auto sm:right-6 sm:bottom-6 sm:mx-0 sm:w-auto sm:max-w-md sm:px-0 sm:pb-0'
          }`}
        >
          {sampleChat && (
            <p
              dir={locale === 'ar' ? 'rtl' : 'ltr'}
              className="pointer-events-auto max-w-full rounded-xl border bg-white p-3 text-sm shadow-xl"
              role="status"
            >
              {copy.test}
            </p>
          )}

          {(phone || previewMode) &&
            (testOrder || previewMode ? (
              <button
                type="button"
                data-ai-target="btn-sf-whatsapp-chat"
                data-ai-action="Preview WhatsApp chat order message"
                aria-label={t.chatOnWhatsApp}
                title={t.chatOnWhatsApp}
                aria-expanded={sampleChat}
                onClick={() => setSampleChat(!sampleChat)}
                className={chatControl}
              >
                <WhatsAppIcon />
                <span className="hidden sm:inline text-xs font-black tracking-wide">{t.chatOnWhatsApp}</span>
              </button>
            ) : (
              <a
                aria-label={t.chatOnWhatsApp}
                title={t.chatOnWhatsApp}
                data-ai-target="link-sf-whatsapp-chat"
                data-ai-action={`Start a WhatsApp chat with ${store.name}`}
                href={'https://wa.me/' + phone}
                target="_blank"
                rel="noopener noreferrer"
                className={chatControl}
              >
                <WhatsAppIcon />
                <span className="hidden sm:inline text-xs font-black tracking-wide">{t.chatOnWhatsApp}</span>
              </a>
            ))}

          {totalCartCount > 0 && (
            <button
              type="button"
              data-ai-target="btn-sf-view-cart"
              data-ai-action="Open shopping cart drawer to send WhatsApp order"
              onClick={handleCartTrigger}
              className="pointer-events-auto flex min-h-12 w-full sm:w-80 min-w-0 items-center justify-between gap-3 rounded-2xl bg-emerald-800 hover:bg-emerald-700 active:scale-98 px-5 py-3 text-start font-bold text-white shadow-2xl transition-all border border-emerald-600/40"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-950/40 font-extrabold text-xs text-white">
                  <bdi>{totalCartCount}</bdi>
                </span>
                <span className="text-sm font-extrabold">
                  <bdi>{money(cartSubtotal)}</bdi>
                </span>
              </div>
              <span dir="auto" className="text-xs font-black tracking-wide uppercase">
                {t.viewCart} →
              </span>
            </button>
          )}
        </aside>
      )}

      {/* Store Footer */}
      <footer className="mt-auto py-6 border-t border-slate-200/60 text-center text-xs text-slate-500 space-y-2 bg-white/40">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span>{copy.powered}</span>
          <Link href="/" data-ai-target="nav-sf-powered-home" data-ai-action="Go to KadaLink Home page" className="font-bold text-slate-800 hover:text-emerald-600">
            KadaLink
          </Link>
          {!previewMode && !canManage && (
            <>
              <span className="text-slate-300">·</span>
              <Link
                href={`/dashboard?store=${encodeURIComponent(store.slug)}`}
                data-ai-target="nav-sf-owner-edit"
                data-ai-action={`Sign in and edit ${store.name} in dashboard`}
                className="text-slate-400 hover:text-emerald-700 font-medium transition-colors"
              >
                {copy.signInToEdit}
              </Link>
            </>
          )}
          {!previewMode && (
            <>
              <span className="text-slate-300">·</span>
              <StoreReportBar
                storeSlug={store.slug}
                storeName={store.name}
                locale={locale}
                variant="inline"
                previewMode={previewMode}
              />
            </>
          )}
        </div>
        {!previewMode && (
          <div className="pt-2 flex justify-center">
            <label className="grid gap-1">
              <span className="sr-only">{copy.storeLanguage}</span>
              <select
                aria-label={copy.storeLanguage}
                className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 shadow-2xs"
                value={locale}
                onChange={(event) => onLocaleChange(event.target.value as SupportedLanguage)}
              >
                {LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code} lang={language.code}>
                    {language.nativeName}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </footer>

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={onCloseCart}
        cart={cart}
        store={store}
        onUpdateQuantity={onUpdateQuantity}
        onClearCart={onClearCart}
        locale={locale}
        testOrder={testOrder || previewMode}
        catalogueNotice={catalogueNotice ? checkout.catalogueChanged : undefined}
      />

      {statusShareOpen && (
        <AssistantSharePanel
          store={store}
          channel="whatsapp_status"
          autoTrigger={false}
          onClose={() => setStatusShareOpen(false)}
        />
      )}
    </div>
  );
}
