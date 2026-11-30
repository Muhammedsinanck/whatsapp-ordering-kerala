'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import { Store, Product, CartItem } from '@/types';
import { TEMPLATES } from '@/lib/templates';
import CartDrawer from '@/components/CartDrawer';
import { formatPrice, normalizePhone } from '@/lib/commerce';
import { CHECKOUT_COPY } from '@/lib/checkout-copy';
import { STOREFRONT_COPY } from '@/lib/storefront-copy';
import { LANGUAGES, TRANSLATIONS, type SupportedLanguage } from '@/lib/i18n';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import {
  Truck,
  Plus,
  Minus,
  Sparkles,
  Search
} from 'lucide-react';
import Link from 'next/link';

export default function StorefrontPage() {
  const params = useParams();
  const slug = params?.slug as string;

  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const [locale, setLocale] = useState<SupportedLanguage>('en');
  const [testOrder, setTestOrder] = useState(false);
  const [sampleChat, setSampleChat] = useState(false);
  const [catalogueNotice, setCatalogueNotice] = useState('');
  const readyCart = useRef('');
  const t = TRANSLATIONS[locale];
  const checkout = CHECKOUT_COPY[locale];
  const copy = STOREFRONT_COPY[locale];

  useEffect(() => {
    if (!slug) return;
    let active = true;
    const key = 'kadalink_cart:' + slug;
    const search = new URLSearchParams(window.location.search);
    setTestOrder(search.get('test')==='1' || search.get('demo')==='1');
    setLoading(true);
    setError(null);
    setIsCartOpen(false);
    setSampleChat(false);
    setCatalogueNotice('');

    fetch('/api/stores/' + encodeURIComponent(slug), {cache:'no-store'})
      .then((res) => {
        if (!res.ok) throw new Error('Store not found');
        return res.json();
      })
      .then((data: Store) => {
        if (!active) return;
        let quantities: {id:string;quantity:number;price:number}[] = [];
        try { quantities = JSON.parse(localStorage.getItem(key) || '[]'); } catch {}
        if (!Array.isArray(quantities)) quantities=[];
        const restored = quantities.flatMap(item => {
          if (!item || !Number.isInteger(item.quantity) || item.quantity<=0) return [];
          const product=data.products.find(product=>product.id===item.id && product.inStock);
          return product ? [{product,quantity:Math.min(99,item.quantity)}] : [];
        });
        setCatalogueNotice(restored.length!==quantities.length ||
          restored.some(item=>quantities.find(saved=>saved?.id===item.product.id)?.price!==item.product.price) ? 'changed' : '');
        readyCart.current=key;
        setCart(restored);
        setStore(data);
        setLocale(data.locale || 'en');
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('This store could not be found or has not been published yet.');
        setLoading(false);
      });
    return () => { active=false;readyCart.current=''; };
  }, [slug]);

  useEffect(()=>{
    const key='kadalink_cart:'+slug;
    if (readyCart.current!==key || loading) return;
    try { localStorage.setItem(key, JSON.stringify(cart.map(item=>({
      id:item.product.id,quantity:item.quantity,price:item.product.price
    })))); } catch {}
  },[cart,slug,loading]);

  const handleAddToCart = (product: Product) => {
    if (!product.inStock) return;
    setCart(previous => {
      const existing = previous.find(item=>item.product.id===product.id);
      return existing ? previous.map(item=>item===existing?{...item,quantity:Math.min(99,item.quantity+1)}:item)
        : [...previous,{product,quantity:1}];
    });
  };

  const handleUpdateQuantity = (productId: string, quantity: number) => {
    setCart(previous => quantity<=0 ? previous.filter(item=>item.product.id!==productId)
      : previous.map(item=>item.product.id===productId?{...item,quantity:Math.min(99,quantity)}:item));
  };

  async function openCart() {
    try {
      const response = await fetch('/api/stores/'+encodeURIComponent(slug),{cache:'no-store'});
      if (response.ok) {
        const latest = await response.json() as Store;
        const updated = cart.flatMap(item=>{
          const product = latest.products.find(candidate=>candidate.id===item.product.id&&candidate.inStock);
          return product ? [{...item,product}] : [];
        });
        if (updated.length!==cart.length || updated.some((item,index)=>item.product.price!==cart[index]?.product.price)) setCatalogueNotice('changed');
        setStore(latest);
        setCart(updated);
      }
    } catch {
      // The loaded catalogue remains usable if refresh is temporarily unavailable.
    } finally {setIsCartOpen(true);}
  }

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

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

  const template = TEMPLATES[store.templateId] || TEMPLATES['kerala-heritage'];

  // Categories
  const categories = ['All', ...Array.from(new Set(store.products.map((p) => p.category).filter(Boolean)))];

  const filteredProducts = store.products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const money = (amount:number) => formatPrice(amount,{currency:store.currency,locale});
  const phone = normalizePhone(store.whatsappNumber);
  const delivery = store.deliverySettings;
  const deliveryText = delivery.deliveryNotes || (delivery.method==='pickup'?checkout.pickup:
    delivery.feeMode==='chat'?t.deliveryToConfirm:delivery.feeMode==='free'?t.freeDelivery:
    t.flatDelivery+' · '+money(delivery.flatFee));
  const chatControl =
    'pointer-events-auto flex items-center justify-center gap-2 rounded-full bg-[#25D366] hover:bg-[#20ba59] active:scale-95 text-white shadow-xl hover:shadow-2xl transition-all duration-200 h-12 w-12 sm:h-auto sm:w-auto p-3 sm:px-4 sm:py-2.5 border border-white/20';

  return (
    <div lang={locale} dir={locale==='ar'?'rtl':'ltr'} className={`min-h-screen flex flex-col pb-36 ${template.bgClass}`}>
      {/* Top Banner */}
      <div className="bg-emerald-800 text-emerald-50 px-4 py-2 text-xs flex items-center justify-between gap-3 shadow-inner">
        <div className="flex min-w-0 items-center gap-2 mx-auto sm:mx-0">
          <Truck className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="font-medium truncate">
            {deliveryText}
          </span>
        </div>

      </div>

      {testOrder && <p className="bg-amber-50 px-4 py-2 text-center text-sm font-semibold text-amber-900">{copy.test}</p>}

      {/* Store Header */}
      <header className={`${template.headerBg} py-7 px-4 sm:px-6 lg:px-8 transition-colors border-b border-black/5`}>
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
          {store.logoUrl ? (
            <img
              src={store.logoUrl}
              alt={store.name}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover shadow-lg border-2 border-white/20 flex-shrink-0"
            />
          ) : (
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white/10 flex items-center justify-center text-3xl font-bold border border-white/20">
              {store.name.charAt(0)}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="min-w-0 break-words text-2xl font-extrabold tracking-tight sm:text-3xl">{store.name}</h1>
              <div className="flex items-center gap-2">
                <select
                  aria-label={copy.storeLanguage}
                  className="bg-white/15 hover:bg-white/25 text-inherit text-xs font-bold rounded-xl px-2.5 py-1.5 border border-white/20 focus:outline-none cursor-pointer backdrop-blur-xs"
                  value={locale}
                  onChange={(event) => setLocale(event.target.value as SupportedLanguage)}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code} className="bg-slate-900 text-white">
                      {l.flag} {l.nativeName}
                    </option>
                  ))}
                </select>

                {totalCartCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void openCart()}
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
            </div>

            <p className="break-words text-sm font-medium opacity-90">{store.tagline}</p>
            <p className="break-words text-xs opacity-75 max-w-2xl leading-relaxed">{store.description}</p>


          </div>
        </div>
      </header>

      {/* Main Catalog */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={copy.search} aria-label={copy.search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Category Chips */}
          {categories.length > 1 && (
            <div className="flex items-center gap-2 min-w-0 max-w-full overflow-x-auto w-full sm:w-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat as string}
                  onClick={() => setSelectedCategory(cat as string)}
                  className={`text-xs px-3 py-1.5 rounded-full font-medium transition-all whitespace-nowrap ${
                    selectedCategory === cat
                      ? template.primaryButtonClass
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {cat==='All'?copy.all:cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-16 bg-white/60 rounded-2xl border border-slate-200 space-y-2">
            <p className="text-sm font-semibold text-slate-700">{copy.empty}</p>
            <p className="text-xs text-slate-500">{copy.trySearch}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProducts.map((product) => {
              const inCart = cart.find((item) => item.product.id === product.id);

              return (
                <div
                  key={product.id}
                  className={`flex flex-col rounded-2xl overflow-hidden border transition-all duration-200 ${template.cardBg}`}
                >
                  {/* Product Image */}
                  {(product.imageUrl || !product.inStock) && <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    {product.imageUrl && <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                      loading="lazy"
                    />}
                    {product.unit && (
                      <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-black/70 text-white backdrop-blur-sm">
                        {product.unit}
                      </span>
                    )}
                    {!product.inStock && (
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-600 text-white">
                        {t.soldOut}
                      </span>
                    )}
                  </div>}

                  {/* Product Info */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2">
                        {product.name}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div>

                        <div className="text-lg font-extrabold text-slate-900"><bdi>{money(product.price)}</bdi></div>
                      </div>

                      {product.inStock ? (
                        inCart ? (
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1.5 bg-slate-100 rounded-xl p-1 border border-slate-200">
                              <button
                                aria-label={checkout.remove+' '+product.name} onClick={() => handleUpdateQuantity(product.id, inCart.quantity - 1)}
                                className="w-11 h-11 flex items-center justify-center rounded-lg bg-white text-slate-800 hover:bg-slate-200 shadow-sm font-bold"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-xs font-extrabold px-1 min-w-[1.2rem] text-center text-slate-900">
                                {inCart.quantity}
                              </span>
                              <button
                                aria-label={checkout.add+' '+product.name} onClick={() => handleUpdateQuantity(product.id, inCart.quantity + 1)}
                                className="w-11 h-11 flex items-center justify-center rounded-lg bg-white text-slate-800 hover:bg-slate-200 shadow-sm font-bold"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                          </div>
                        ) : (
                          <button
                            onClick={() => handleAddToCart(product)}
                            style={{ backgroundColor: template.accentColor }}
                            className="px-4 py-2.5 text-xs font-black text-white rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 active:scale-95 transition-all"
                          >
                            <Plus className="w-4 h-4 stroke-[3]" />
                            <span>{t.addToCart}</span>
                          </button>
                        )
                      ) : (
                        <button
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

      {(totalCartCount > 0 || phone) && (
        <aside
          dir="ltr"
          className="pointer-events-none fixed z-40 flex flex-col items-end gap-2.5 transition-all duration-300
                     inset-x-0 bottom-0 mx-auto w-full max-w-lg px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]
                     sm:inset-x-auto sm:left-auto sm:right-6 sm:bottom-6 sm:mx-0 sm:w-auto sm:max-w-md sm:px-0 sm:pb-0"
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

          {phone &&
            (testOrder ? (
              <button
                type="button"
                aria-label={t.chatOnWhatsApp}
                title={t.chatOnWhatsApp}
                aria-expanded={sampleChat}
                onClick={() => setSampleChat(!sampleChat)}
                className={chatControl}
              >
                <WhatsAppIcon />
                <span className="hidden sm:inline text-xs font-black tracking-wide">
                  {t.chatOnWhatsApp}
                </span>
              </button>
            ) : (
              <a
                aria-label={t.chatOnWhatsApp}
                title={t.chatOnWhatsApp}
                href={'https://wa.me/' + phone}
                target="_blank"
                rel="noopener noreferrer"
                className={chatControl}
              >
                <WhatsAppIcon />
                <span className="hidden sm:inline text-xs font-black tracking-wide">
                  {t.chatOnWhatsApp}
                </span>
              </a>
            ))}

          {totalCartCount > 0 && (
            <button
              type="button"
              onClick={() => void openCart()}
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
      <footer className="mt-auto py-8 border-t border-slate-200/60 text-center text-xs text-slate-500 space-y-2 bg-white/40">
        <div className="flex items-center justify-center gap-2">
          <span>{copy.powered}</span>
          <Link href="/" className="font-bold text-slate-800 hover:text-emerald-600">
            KadaLink
          </Link>
        </div>
        <div className="pt-2 flex justify-center">
          <label className="grid gap-1">
            <span className="sr-only">{copy.storeLanguage}</span>
            <select aria-label={copy.storeLanguage} className="min-h-11 rounded-xl border bg-white px-3" value={locale}
              onChange={event=>setLocale(event.target.value as SupportedLanguage)}>
              {LANGUAGES.map(language=><option key={language.code} value={language.code} lang={language.code}>{language.nativeName}</option>)}
            </select>
          </label>
        </div>
      </footer>

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        store={store}
        onUpdateQuantity={handleUpdateQuantity}
        locale={locale}
        testOrder={testOrder}
        catalogueNotice={catalogueNotice ? checkout.catalogueChanged : undefined}
      />
    </div>
  );
}
