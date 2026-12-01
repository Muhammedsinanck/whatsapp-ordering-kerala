'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Store, Product, CartItem } from '@/types';
import { CHECKOUT_COPY } from '@/lib/checkout-copy';
import { type SupportedLanguage } from '@/lib/i18n';
import StorefrontView from '@/components/StorefrontView';

export default function StorefrontPage() {
  const params = useParams();
  const slug = params?.slug as string;

  const [store, setStore] = useState<Store | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [locale, setLocale] = useState<SupportedLanguage>('en');
  const [testOrder, setTestOrder] = useState(false);
  const [catalogueNotice, setCatalogueNotice] = useState('');
  const readyCart = useRef('');
  const checkout = CHECKOUT_COPY[locale];

  useEffect(() => {
    if (!slug) return;
    let active = true;
    const key = 'kadalink_cart:' + slug;
    const search = new URLSearchParams(window.location.search);
    setTestOrder(search.get('test') === '1' || search.get('demo') === '1');
    setLoading(true);
    setError(null);
    setIsCartOpen(false);
    setCatalogueNotice('');

    fetch('/api/stores/' + encodeURIComponent(slug), { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error('Store not found');
        return res.json();
      })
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
        setLocale(data.locale || 'en');
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('This store could not be found or has not been published yet.');
        setLoading(false);
      });
    return () => {
      active = false;
      readyCart.current = '';
    };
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
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">Loading store...</p>
        </div>
      </div>
    );
  }

  if (error || !store) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-sm border border-slate-200 text-center space-y-4">
          <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto text-2xl font-bold">
            !
          </div>
          <h2 className="text-xl font-bold text-slate-800">Store Not Found</h2>
          <p className="text-sm text-slate-600">{error || 'Please check the store link.'}</p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-4 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800"
          >
            Go to KadaLink Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <StorefrontView
      store={store}
      locale={locale}
      onLocaleChange={setLocale}
      cart={cart}
      onAddToCart={handleAddToCart}
      onUpdateQuantity={handleUpdateQuantity}
      onOpenCart={() => void openCart()}
      isCartOpen={isCartOpen}
      onCloseCart={() => setIsCartOpen(false)}
      testOrder={testOrder}
      canManage={canManage}
      catalogueNotice={catalogueNotice ? checkout.catalogueChanged : undefined}
    />
  );
}
