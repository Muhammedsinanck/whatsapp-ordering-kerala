'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { CartItem, CustomStorefrontDesign, Product, Store } from '@/types';
import { buildSandboxedStorefrontSrcDoc } from '@/lib/custom-storefront';
import CartDrawer from '@/components/CartDrawer';
import AssistantSharePanel from '@/components/AssistantSharePanel';
import StoreReportBar from '@/components/StoreReportBar';
import { formatPrice, normalizePhone } from '@/lib/commerce';
import { buildShareCaption, openWhatsAppShare, storePublicUrl } from '@/lib/share-store';
import { CHECKOUT_COPY } from '@/lib/checkout-copy';
import { STOREFRONT_COPY } from '@/lib/storefront-copy';
import { TRANSLATIONS, type SupportedLanguage } from '@/lib/i18n';
import { CUSTOM_STOREFRONT_COPY, STOREFRONT_EXTRA_COPY } from '@/lib/v1-copy';
import { Pencil, RotateCcw, Share2, Sparkles, X } from 'lucide-react';

interface CustomCodeStorefrontViewProps {
  store: Store;
  design: CustomStorefrontDesign;
  locale: SupportedLanguage;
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
  onSwitchStorefrontMode?: (mode: 'default' | 'custom') => Promise<void> | void;
  switchingMode?: boolean;
}

export default function CustomCodeStorefrontView({
  store,
  design,
  locale,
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
  onSwitchStorefrontMode,
  switchingMode = false
}: CustomCodeStorefrontViewProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [ownerBarDismissed, setOwnerBarDismissed] = useState(false);
  const [statusShareOpen, setStatusShareOpen] = useState(false);
  const [sampleChat, setSampleChat] = useState('');
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') setOrigin(window.location.origin);
  }, []);

  const t = TRANSLATIONS[locale] || TRANSLATIONS.en;
  const checkout = CHECKOUT_COPY[locale] || CHECKOUT_COPY.en;
  const copy = STOREFRONT_COPY[locale] || STOREFRONT_COPY.en;
  const extra = STOREFRONT_EXTRA_COPY[locale] || STOREFRONT_EXTRA_COPY.en;
  const customCopy = CUSTOM_STOREFRONT_COPY[locale] || CUSTOM_STOREFRONT_COPY.en;

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const money = (amount: number) => formatPrice(amount, { currency: store.currency, locale });
  const phone = normalizePhone(store.whatsappNumber || '');

  const formattedProducts = useMemo(
    () =>
      store.products.map((p) => ({
        ...p,
        formattedPrice: formatPrice(p.price, { currency: store.currency, locale })
      })),
    [store.products, store.currency, locale]
  );

  const srcDoc = useMemo(() => {
    if (!design.customCode) return '';
    return buildSandboxedStorefrontSrcDoc({
      code: design.customCode,
      store,
      locale,
      origin,
      formattedProducts
    });
  }, [design.customCode, store, locale, origin, formattedProducts]);

  const cartRef = useRef(cart);
  const productsRef = useRef(store.products);
  const onAddToCartRef = useRef(onAddToCart);
  const onUpdateQuantityRef = useRef(onUpdateQuantity);
  const onOpenCartRef = useRef(onOpenCart);
  cartRef.current = cart;
  productsRef.current = store.products;
  onAddToCartRef.current = onAddToCart;
  onUpdateQuantityRef.current = onUpdateQuantity;
  onOpenCartRef.current = onOpenCart;

  const postCartState = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const currentCart = cartRef.current;
    const currentCount = currentCart.reduce((sum, item) => sum + item.quantity, 0);
    const currentSubtotal = currentCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    const payload = {
      count: currentCount,
      subtotal: currentSubtotal,
      formattedSubtotal: money(currentSubtotal),
      items: currentCart.map((c) => ({
        id: c.product.id,
        name: c.product.name,
        price: c.product.price,
        quantity: c.quantity
      }))
    };
    try {
      win.postMessage({ channel: 'kadalink-bridge', type: 'kadalink:cart_state', payload }, '*');
    } catch {
      // ignore sandbox post errors before ready
    }
  };
  const postCartStateRef = useRef(postCartState);
  postCartStateRef.current = postCartState;

  useEffect(() => {
    postCartState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, locale, srcDoc]);

  useEffect(() => {
    const findProduct = (ref: string): Product | undefined => {
      const needle = ref.trim().toLowerCase();
      if (!needle) return undefined;
      const list = productsRef.current;
      return (
        list.find((p) => p.id.toLowerCase() === needle) ||
        list.find((p) => p.name.trim().toLowerCase() === needle)
      );
    };

    const onMessage = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      const data = ev.data as { channel?: string; type?: string; payload?: Record<string, unknown> } | null;
      if (!data || data.channel !== 'kadalink-bridge' || typeof data.type !== 'string') return;
      const payload = data.payload || {};

      switch (data.type) {
        case 'kadalink:ready':
          postCartStateRef.current();
          break;
        case 'kadalink:add_to_cart': {
          const ref = typeof payload.productRef === 'string' ? payload.productRef : '';
          const qty = Math.min(99, Math.max(1, Math.round(Number(payload.qty) || 1)));
          const product = findProduct(ref);
          if (!product || !product.inStock) return;
          for (let i = 0; i < qty; i += 1) {
            onAddToCartRef.current(product);
          }
          break;
        }
        case 'kadalink:update_qty': {
          const ref = typeof payload.productRef === 'string' ? payload.productRef : '';
          const qty = Math.min(99, Math.max(0, Math.round(Number(payload.qty) || 0)));
          const product = findProduct(ref);
          if (!product) return;
          onUpdateQuantityRef.current(product.id, qty);
          break;
        }
        case 'kadalink:open_cart':
          onOpenCartRef.current?.();
          break;
        case 'kadalink:open_whatsapp': {
          const msg = typeof payload.message === 'string' ? payload.message.trim().slice(0, 1000) : '';
          if (testOrder || previewMode || !phone) {
            setSampleChat(msg || copy.test);
            return;
          }
          const url = msg
            ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
            : `https://wa.me/${phone}`;
          window.open(url, '_blank', 'noopener,noreferrer');
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, testOrder, previewMode]);

  const showOwnerBar = canManage && !previewMode && !ownerBarDismissed;

  return (
    <div
      lang={locale}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      data-ai-target="page-custom-code-storefront"
      data-custom-kind="code"
      className={`${previewMode ? 'min-h-[560px] w-full rounded-xl overflow-hidden border border-slate-200 relative' : 'min-h-dvh w-full relative'} flex flex-col bg-white`}
    >
      {/* Seller Owner Bar (with 1-tap Switch to Default!) */}
      {showOwnerBar && (
        <div className="sticky top-0 z-50 bg-slate-900/95 backdrop-blur-md text-white border-b border-slate-800 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <div className="hidden md:flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span className="text-xs font-semibold text-slate-200 truncate">
              {customCopy.customDesignActive} · {design.name}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full md:w-auto justify-end">
            {onSwitchStorefrontMode && (
              <button
                type="button"
                data-ai-target="owner-switch-default-mode"
                data-ai-action="Switch storefront to KadaLink default layout"
                disabled={switchingMode}
                onClick={() => void onSwitchStorefrontMode('default')}
                className="inline-flex flex-1 sm:flex-initial min-h-9 items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>{switchingMode ? customCopy.switchingMode : customCopy.switchToDefault}</span>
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
              onClick={() => openWhatsAppShare(buildShareCaption(store, storePublicUrl(store)))}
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
              data-ai-target="btn-ccsf-hide-owner-bar"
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

      {testOrder && !previewMode && (
        <p className="bg-amber-50 px-4 py-2 text-center text-sm font-semibold text-amber-900">{copy.test}</p>
      )}

      {/* Zero-trust sandboxed iframe (deliberately omits allow-same-origin for strict XSS isolation!) */}
      <iframe
        ref={iframeRef}
        title={store.name}
        srcDoc={srcDoc}
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
        className={`w-full flex-1 border-0 bg-white ${
          previewMode
            ? 'min-h-[560px]'
            : showOwnerBar
            ? 'h-[calc(100dvh-84px)] min-h-[420px]'
            : 'h-[calc(100dvh-34px)] min-h-[420px]'
        }`}
      />

      {/* Tamper-proof host-DOM trust & report bar (outside iframe so custom code cannot remove or hide it) */}
      <StoreReportBar
        storeSlug={store.slug}
        storeName={store.name}
        locale={locale}
        variant="bar"
        previewMode={previewMode}
      />

      {sampleChat && (
        <div className="fixed bottom-24 end-4 z-50 max-w-sm rounded-xl border border-amber-200 bg-white p-3 text-xs text-slate-800 shadow-2xl flex items-start gap-2">
          <span className="flex-1">{sampleChat}</span>
          <button
            type="button"
            data-ai-target="btn-ccsf-close-sample-chat"
            data-ai-action="Dismiss WhatsApp preview message"
            onClick={() => setSampleChat('')}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Flush Native Floating View Cart Bar (always accessible whenever cart has items) */}
      {totalCartCount > 0 && (
        <aside
          dir="ltr"
          className="pointer-events-none fixed z-40 flex flex-col items-end gap-2 inset-x-0 bottom-10 mx-auto w-full max-w-lg px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:left-auto sm:right-6 sm:bottom-11 sm:mx-0 sm:w-auto sm:max-w-md sm:px-0 sm:pb-0"
        >
          <button
            type="button"
            data-ai-target="btn-ccsf-view-cart"
            data-ai-action="Open shopping cart drawer to send WhatsApp order"
            onClick={() => onOpenCart?.()}
            className="pointer-events-auto flex min-h-12 w-full sm:w-80 min-w-0 items-center justify-between gap-3 rounded-2xl bg-emerald-800 hover:bg-emerald-700 active:scale-98 px-5 py-3 text-start font-bold text-white shadow-2xl transition-all border border-emerald-600/40 cursor-pointer"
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
        </aside>
      )}

      {/* Native KadaLink Cart Drawer & WhatsApp Checkout */}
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
