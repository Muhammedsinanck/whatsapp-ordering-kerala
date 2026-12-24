'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Store, Product, CartItem } from '@/types';
import { CHECKOUT_COPY } from '@/lib/checkout-copy';
import { getSavedClientLanguage, isSupportedLanguage, useLanguage, type SupportedLanguage } from '@/lib/i18n';
import { STOREFRONT_EXTRA_COPY } from '@/lib/v1-copy';
import StorefrontView from '@/components/StorefrontView';
import { subscribeStoresChanged } from '@/lib/store-sync';

export default function StorefrontPage() {
  const params = useParams();
  const slug = params?.slug as string;

  const [store, setStore] = useState<Store | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorKind, setErrorKind] = useState<'none' | 'not_found' | 'closed'>('none');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const { lang: appLang, setLanguage: setAppLanguage } = useLanguage();
  const [storeDefaultLocale, setStoreDefaultLocale] = useState<SupportedLanguage | null>(null);
  const [hasExplicitLang, setHasExplicitLang] = useState(false);
  const [testOrder, setTestOrder] = useState(false);
  const [catalogueNotice, setCatalogueNotice] = useState('');
  const readyCart = useRef('');

  useEffect(() => {
    const syncExplicit = () => setHasExplicitLang(Boolean(getSavedClientLanguage()));
    syncExplicit();
    window.addEventListener('language-change', syncExplicit);
    return () => window.removeEventListener('language-change', syncExplicit);
  }, []);

  const effectiveLocale: SupportedLanguage = hasExplicitLang ? appLang : storeDefaultLocale || appLang;
  const isRtl = effectiveLocale === 'ar';
  const checkout = CHECKOUT_COPY[effectiveLocale] || CHECKOUT_COPY.en;
  const extra = STOREFRONT_EXTRA_COPY[effectiveLocale] || STOREFRONT_EXTRA_COPY.en;

  useEffect(() => {
    if (!slug) return;
    let active = true;
    const key = 'kadalink_cart:' + slug;
    const search = new URLSearchParams(window.location.search);
    setTestOrder(search.get('test') === '1' || search.get('demo') === '1');
    setLoading(true);
    setErrorKind('none');
    setIsCartOpen(false);
    setCatalogueNotice('');

    // A brand-new store can take a moment to propagate; retry a few times before showing "not found"
    const fetchStoreWithRetry = async (): Promise<Store & { canManage?: boolean }> => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const res = await fetch('/api/stores/' + encodeURIComponent(slug), { cache: 'no-store' });
        if (res.ok) return res.json();
        if (res.status !== 404 || !active) break;
        await new Promise((r) => setTimeout(r, 600 + attempt * 500));
      }
      throw new Error('Store not found');
    };

    fetchStoreWithRetry()
      .then((data: Store & { canManage?: boolean }) => {
        if (!active) return;
        let quantities: { id: string; quantity: number; price: number }[] = [];
        try {
          quantities = JSON.parse(localStorage.getItem(key) || '[]');
        } catch {}
        if (!Array.isArray(quantities)) quantities = [];
        const restored = quantities.flatMap((item) => {
          if (!item || !Number.isInteger(item.quantity) || item.quantity <= 0) return [];
          const product = data.products.find((candidate) => candidate.id === item.id && candidate.inStock);
          return product ? [{ product, quantity: Math.min(99, item.quantity) }] : [];
        });
        setCatalogueNotice(
          restored.length !== quantities.length ||
            restored.some((item) => quantities.find((saved) => saved?.id === item.product.id)?.price !== item.product.price)
            ? 'changed'
            : ''
        );
        readyCart.current = key;
        setCart(restored);
        setStore(data);
        setCanManage(Boolean(data.canManage));
        setStoreDefaultLocale(isSupportedLanguage(data.locale) ? data.locale : 'en');
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setErrorKind('not_found');
        setLoading(false);
      });
    return () => {
      active = false;
      readyCart.current = '';
    };
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    return subscribeStoresChanged(({ updatedStores, removedSlugs }) => {
      if (removedSlugs?.includes(slug)) {
        setStore(null);
        setErrorKind('closed');
        return;
      }
      const directMatch = updatedStores?.find((s) => s.slug === slug);
      if (directMatch) {
        setStore(directMatch);
        setStoreDefaultLocale(isSupportedLanguage(directMatch.locale) ? directMatch.locale : 'en');
        return;
      }
      void fetch('/api/stores/' + encodeURIComponent(slug), { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: (Store & { canManage?: boolean }) | null) => {
          if (!data) return;
          setStore(data);
          setCanManage(Boolean(data.canManage));
          setStoreDefaultLocale(isSupportedLanguage(data.locale) ? data.locale : 'en');
        })
        .catch(() => {});
    });
  }, [slug]);

  useEffect(() => {
    const key = 'kadalink_cart:' + slug;
    if (readyCart.current !== key || loading) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify(
          cart.map((item) => ({
            id: item.product.id,
            quantity: item.quantity,
            price: item.product.price
          }))
        )
      );
    } catch {}
  }, [cart, slug, loading]);

  const handleAddToCart = (product: Product) => {
    if (!product.inStock) return;
    setCart((previous) => {
      const existing = previous.find((item) => item.product.id === product.id);
      return existing
        ? previous.map((item) => (item === existing ? { ...item, quantity: Math.min(99, item.quantity + 1) } : item))
        : [...previous, { product, quantity: 1 }];
    });
  };

  const handleUpdateQuantity = (productId: string, quantity: number) => {
    setCart((previous) =>
      quantity <= 0
        ? previous.filter((item) => item.product.id !== productId)
        : previous.map((item) => (item.product.id === productId ? { ...item, quantity: Math.min(99, quantity) } : item))
    );
  };

  async function openCart() {
    try {
      const response = await fetch('/api/stores/' + encodeURIComponent(slug), { cache: 'no-store' });
      if (response.ok) {
        const latest = (await response.json()) as Store;
        const updated = cart.flatMap((item) => {
          const product = latest.products.find((candidate) => candidate.id === item.product.id && candidate.inStock);
          return product ? [{ ...item, product }] : [];
        });
        if (
          updated.length !== cart.length ||
          updated.some((item, index) => item.product.price !== cart[index]?.product.price)
        ) {
          setCatalogueNotice('changed');
        }
        setStore(latest);
        setCart(updated);
      }
    } catch {
      // The loaded catalogue remains usable if refresh is temporarily unavailable.
    } finally {
      setIsCartOpen(true);
    }
  }

  if (loading) {
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">{extra.loadingStore}</p>
        </div>
      </div>
    );
  }

  if (errorKind !== 'none' || !store) {
    const errorMsg =
      errorKind === 'closed'
        ? extra.storeClosedDesc
        : errorKind === 'not_found'
        ? extra.storeNotFoundDesc
        : extra.checkLinkDesc;
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-sm border border-slate-200 text-center space-y-4">
          <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto text-2xl font-bold">
            !
          </div>
          <h2 className="text-xl font-bold text-slate-800">{extra.storeNotFound}</h2>
          <p className="text-sm text-slate-600">{errorMsg}</p>
          <Link
            href="/"
            data-ai-target="link-store-notfound-home"
            data-ai-action="Return to KadaLink Home page"
            className="inline-flex items-center justify-center px-4 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800"
          >
            {extra.goHome}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <StorefrontView
      store={store}
      locale={effectiveLocale}
      onLocaleChange={(next) => {
        setAppLanguage(next);
        setHasExplicitLang(true);
      }}
      cart={cart}
      onAddToCart={handleAddToCart}
      onUpdateQuantity={handleUpdateQuantity}
      onOpenCart={() => void openCart()}
      isCartOpen={isCartOpen}
      onCloseCart={() => setIsCartOpen(false)}
      onClearCart={() => setCart([])}
      testOrder={testOrder}
      canManage={canManage}
      catalogueNotice={catalogueNotice ? checkout.catalogueChanged : undefined}
    />
  );
}
