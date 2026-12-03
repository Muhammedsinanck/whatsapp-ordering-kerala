'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { TEMPLATES } from '@/lib/templates';
import { useLanguage } from '@/lib/i18n';
import { SHOWCASE_COPY } from '@/lib/showcase-copy';
import type { TemplateId } from '@/types';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import {
  Plus,
  Sparkles,
  Lock,
  Check,
  CheckCheck,
  ShoppingBag,
  MapPin,
  User,
  Pause,
  Play
} from 'lucide-react';

interface DemoProductPreview {
  name: string;
  price: number;
  unit: string;
  imageUrl: string;
}

interface DemoSlide {
  slug: string;
  storeName: string;
  tagline: string;
  categoryLabel: string;
  emoji: string;
  currencySymbol: string;
  sampleCustomerAddress: string;
  templateId: TemplateId;
  products: DemoProductPreview[];
}

export const DEMO_SLIDES: DemoSlide[] = [
  {
    slug: 'sweet-tooth-bakery',
    storeName: 'Sweet Tooth Studio',
    tagline: 'Fresh custom cakes, brownies & dessert jars baked to order',
    categoryLabel: 'Home Bakes',
    emoji: '🍰',
    currencySymbol: '₹',
    sampleCustomerAddress: 'MG Road, Ernakulam, Kochi',
    templateId: 'bakery-fresh',
    products: [
      {
        name: 'Belgian Chocolate Truffle Cake',
        price: 850,
        unit: '1 Kg',
        imageUrl: '/images/demos/bakery-chocolate-cake.jpg'
      },
      {
        name: 'Tender Coconut (Elaneer) Cake',
        price: 790,
        unit: '1 Kg',
        imageUrl: '/images/demos/bakery-elaneer-cake.jpg'
      },
      {
        name: 'Fudgy Walnut Brownie Box',
        price: 420,
        unit: 'Box of 6',
        imageUrl: '/images/demos/bakery-brownie-box.jpg'
      }
    ]
  },
  {
    slug: 'aira-boutique',
    storeName: 'Aira Handloom Boutique',
    tagline: 'Kasavu sarees, chikankari kurtis & festive ethnic wear',
    categoryLabel: 'Dresses',
    emoji: '👗',
    currencySymbol: '₹',
    sampleCustomerAddress: 'Thalassery Road, Kannur',
    templateId: 'boutique-elegance',
    products: [
      {
        name: 'Kerala Kasavu Handloom Saree',
        price: 2450,
        unit: 'With Blouse',
        imageUrl: '/images/demos/dress-kasavu-saree.jpg'
      },
      {
        name: 'Rose Chikankari Cotton Kurti',
        price: 1190,
        unit: 'M / L / XL',
        imageUrl: '/images/demos/dress-chikankari-kurti.jpg'
      },
      {
        name: 'Champagne Silk Dupatta Set',
        price: 1650,
        unit: 'Free Size',
        imageUrl: '/images/demos/dress-silk-dupatta.jpg'
      }
    ]
  },
  {
    slug: 'canvas-backwaters',
    storeName: 'Canvas & Backwaters Art',
    tagline: 'Original Kerala backwater paintings, Kathakali portraits & watercolors',
    categoryLabel: 'Paintings',
    emoji: '🎨',
    currencySymbol: '₹',
    sampleCustomerAddress: 'Beach Road, Kozhikode',
    templateId: 'artisan-gallery',
    products: [
      {
        name: 'Kerala Backwaters Acrylic Painting',
        price: 1850,
        unit: '16 × 20 in',
        imageUrl: '/images/demos/craft-kerala-painting.jpg'
      },
      {
        name: 'Kathakali Classical Canvas Art',
        price: 2200,
        unit: '18 × 24 in',
        imageUrl: '/images/demos/painting-kathakali-canvas.jpg'
      },
      {
        name: 'Custom Pastel Watercolor Painting',
        price: 1490,
        unit: 'A3 Sheet',
        imageUrl: '/images/demos/painting-watercolor-floral.jpg'
      }
    ]
  },
  {
    slug: 'hands-loom-crafts',
    storeName: 'Hands & Loom Crafts',
    tagline: 'Hand-knotted macramé, painted terracotta & woven home baskets',
    categoryLabel: 'Crafts',
    emoji: '🧶',
    currencySymbol: '₹',
    sampleCustomerAddress: 'Kowdiar Square, Trivandrum',
    templateId: 'modern-minimal',
    products: [
      {
        name: 'Handmade Cotton Macramé Hanging',
        price: 690,
        unit: '1 Piece',
        imageUrl: '/images/demos/craft-macrame-wall.jpg'
      },
      {
        name: 'Handpainted Terracotta Planters',
        price: 480,
        unit: 'Set of 2',
        imageUrl: '/images/demos/craft-terracotta-planter.jpg'
      },
      {
        name: 'Handwoven Seagrass Basket',
        price: 750,
        unit: 'Medium',
        imageUrl: '/images/demos/craft-woven-basket.jpg'
      }
    ]
  },
  {
    slug: 'zari-handmade-jewels',
    storeName: 'Zari Handmade Jewels',
    tagline: 'Handmade pearl bridal necklaces, stone drops & minimalist daily jewellery',
    categoryLabel: 'Jewellery',
    emoji: '📿',
    currencySymbol: '₹',
    sampleCustomerAddress: 'Round North, Thrissur',
    templateId: 'jewel-luxe',
    products: [
      {
        name: 'Festive Gold & Pearl Bridal Necklace Set',
        price: 1890,
        unit: 'Bridal Set',
        imageUrl: '/images/demos/jewel-bridal-bangles.jpg'
      },
      {
        name: 'Emerald Stone Gold Drop Earrings',
        price: 650,
        unit: '1 Pair',
        imageUrl: '/images/demos/jewel-gold-set.jpg'
      },
      {
        name: 'Layered Pendant & Rose Cuff Set',
        price: 890,
        unit: '3-Piece Set',
        imageUrl: '/images/demos/jewel-gold-earrings.jpg'
      }
    ]
  },
  {
    slug: 'jumping-cliff',
    storeName: 'Jumping Cliff',
    tagline: 'Lightweight slings, totes & crossbody bags designed for movement',
    categoryLabel: 'Bags',
    emoji: '👜',
    currencySymbol: 'AED ',
    sampleCustomerAddress: 'Al Barsha 1, Dubai',
    templateId: 'modern-minimal',
    products: [
      {
        name: 'Stride Tote Bag',
        price: 179,
        unit: '1 Unit',
        imageUrl: '/images/jumping-cliff/stride-tote-bag-1.jpg'
      },
      {
        name: 'Chroma Carry Tote Bag',
        price: 169,
        unit: '1 Unit',
        imageUrl: '/images/jumping-cliff/chroma-carry-tote-bag-3.jpg'
      },
      {
        name: 'Bold Bloom Sling Bag',
        price: 129,
        unit: '1 Unit',
        imageUrl: '/images/jumping-cliff/bold-bloom-sling-bag-7.jpg'
      }
    ]
  },
  {
    slug: 'flawless-organics',
    storeName: 'Flawless Organics',
    tagline: 'Cold-pressed skincare serums, whipped body butter & rose mist',
    categoryLabel: 'Skincare',
    emoji: '✨',
    currencySymbol: '₹',
    sampleCustomerAddress: 'Panampilly Nagar, Kochi',
    templateId: 'boutique-elegance',
    products: [
      {
        name: 'Organic Lash & Brow Growth Serum',
        price: 349,
        unit: '10 ml',
        imageUrl: '/images/flawless-organics/lash-brow-growth-serum.jpg'
      },
      {
        name: 'Whipped Shea & Mango Body Butter',
        price: 449,
        unit: '150 gm',
        imageUrl: '/images/flawless-organics/whipped-body-butter.jpg'
      },
      {
        name: 'Kumkumadi Radiance Face Oil',
        price: 599,
        unit: '30 ml',
        imageUrl: '/images/flawless-organics/kumkumadi-face-oil.jpg'
      }
    ]
  },
  {
    slug: 'malabar-heritage-kitchen',
    storeName: 'Malabar Heritage Kitchen',
    tagline: 'Homemade pickles, coconut oil banana chips & whole spices',
    categoryLabel: 'Pickles & Spices',
    emoji: '🌶️',
    currencySymbol: '₹',
    sampleCustomerAddress: 'SM Street, Calicut',
    templateId: 'kerala-heritage',
    products: [
      {
        name: "Grandma's Cut Mango Pickle",
        price: 220,
        unit: '500 gm',
        imageUrl: '/images/demos/food-mango-pickle.jpg'
      },
      {
        name: 'Coconut Oil Nendran Chips',
        price: 190,
        unit: '500 gm',
        imageUrl: '/images/demos/food-banana-chips.jpg'
      },
      {
        name: 'Malabar Cardamom & Spice Pack',
        price: 320,
        unit: '250 gm',
        imageUrl: '/images/demos/food-garam-masala.jpg'
      }
    ]
  }
];

const JOURNEY_STEPS = [
  { id: 0, label: '1. Scroll Store', short: 'Browse' },
  { id: 1, label: '2. Add to Cart', short: 'Add' },
  { id: 2, label: '3. Checkout', short: 'Checkout' },
  { id: 3, label: '4. Order Sent', short: 'WhatsApp' },
  { id: 4, label: '5. Reply & Pay', short: 'Paid' }
];

export default function ThemeDemoSlideshow() {
  const { lang } = useLanguage();
  const s = SHOWCASE_COPY[lang] || SHOWCASE_COPY.en;
  const [activeIndex, setActiveIndex] = useState(0);
  const [walkStage, setWalkStage] = useState<number>(0); // 0=Scroll, 1=Add to Cart, 2=Checkout, 3=WhatsApp Sent, 4=Owner Reply & Pay
  const [isPaused, setIsPaused] = useState(false);

  // Stay inside the selected store section and slowly cycle through its 5 customer stages
  useEffect(() => {
    if (isPaused) return;
    const timer = setTimeout(() => {
      setWalkStage((prev) => (prev + 1) % 5);
    }, 4000);
    return () => clearTimeout(timer);
  }, [walkStage, isPaused, activeIndex]);

  const slide = DEMO_SLIDES[activeIndex];
  const theme = TEMPLATES[slide.templateId];
  const featuredProduct = slide.products[0];
  const activeDetail = s.stepDetails[walkStage] || s.stepDetails[0];

  const selectStore = (index: number) => {
    setActiveIndex(index);
    setWalkStage(0);
  };

  const formatMoney = (price: number) => `${slide.currencySymbol}${price.toLocaleString('en-IN')}`;

  return (
    <section
      id="demo-stores"
      className="relative py-10 sm:py-14 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto w-full scroll-mt-20"
    >
      <div id="templates" className="scroll-mt-20" />
      <div id="themes" className="space-y-6 scroll-mt-20">
        {/* Section Header */}
        <div className="text-center space-y-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-3.5 py-1 rounded-full border border-emerald-200 shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>{s.badge}</span>
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            {s.heading}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
            {s.subheading}
          </p>
        </div>

        {/* Manual Store Category Switcher (never auto-advances across sections) */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {DEMO_SLIDES.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => selectStore(idx)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all duration-200 cursor-pointer border ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="text-sm">{item.emoji}</span>
                <span>{s.categories[item.slug] || item.categoryLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Focused Single-Section Stage: Step Story + Mobile Animation (nothing unwanted below phone) */}
        <div className="relative">
          <div
            aria-hidden="true"
            style={{ backgroundColor: theme.accentColor }}
            className="pointer-events-none absolute -inset-2 sm:-inset-4 rounded-[2.5rem] opacity-10 blur-2xl transition-colors duration-700"
          />

          <div className="relative rounded-3xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
              {/* STEP EXPLANATION TRANSITION PANEL (Above phone on mobile, beside phone on desktop) */}
              <div className="lg:col-span-6 p-5 sm:p-7 space-y-4 border-b lg:border-b-0 lg:border-e border-slate-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>
                      {walkStage + 1} / {JOURNEY_STEPS.length} · {slide.emoji} {slide.storeName}
                    </span>
                  </span>

                  <button
                    type="button"
                    onClick={() => setIsPaused((p) => !p)}
                    aria-label={isPaused ? 'Play walkthrough' : 'Pause walkthrough'}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer shrink-0"
                  >
                    {isPaused ? (
                      <Play className="w-3 h-3 fill-slate-700" />
                    ) : (
                      <Pause className="w-3 h-3 fill-slate-700" />
                    )}
                    <span>{isPaused ? 'Play' : 'Pause'}</span>
                  </button>
                </div>

                {/* Animated Text Transition Explaining What Each Step Represents */}
                <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-white to-slate-50 p-4 sm:p-5 min-h-[120px] flex flex-col justify-between gap-3">
                  <div key={`${slide.slug}-${walkStage}`} className="animate-step-caption space-y-1.5">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                      {s.steps[walkStage] || JOURNEY_STEPS[walkStage].label}
                    </p>
                    <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                      {activeDetail.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {activeDetail.desc}
                    </p>
                  </div>

                  {!isPaused && (
                    <div className="h-1 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        key={`bar-${walkStage}-${activeIndex}`}
                        className="h-full bg-emerald-600 animate-progress-fill"
                      />
                    </div>
                  )}
                </div>

                {/* Compact Step Selector Pills */}
                <div className="grid grid-cols-5 gap-1.5">
                  {JOURNEY_STEPS.map((step, idx) => {
                    const active = walkStage === step.id;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => setWalkStage(step.id)}
                        className={`rounded-xl px-1.5 py-2 text-center text-[10px] sm:text-[11px] font-bold border transition-all cursor-pointer truncate ${
                          active
                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                        title={s.steps[idx] || step.label}
                      >
                        {idx + 1}. {step.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* MOBILE PHONE ANIMATION (Final visual inside the showcase) */}
              <div className="lg:col-span-6 bg-gradient-to-b from-slate-100 via-slate-50 to-slate-100 p-5 sm:p-7 flex flex-col items-center justify-center">
                {/* Mobile Phone Bezel */}
                <div className="relative w-full max-w-[295px] h-[520px] rounded-[2.6rem] border-[7px] border-slate-900 bg-slate-900 shadow-2xl overflow-hidden flex flex-col">
                  {/* Dynamic Island / Speaker */}
                  <div className="bg-slate-900 pt-2 pb-1.5 px-5 flex items-center justify-between text-[10px] font-bold text-white/80 shrink-0">
                    <span>9:41</span>
                    <div className="h-3.5 w-16 rounded-full bg-black border border-slate-800" />
                    <span>5G</span>
                  </div>

                  {/* Mobile Browser Bar */}
                  <div className="bg-white border-b border-slate-200 px-3 py-1.5 flex items-center gap-1.5 text-[10px] text-slate-600 shrink-0">
                    <Lock className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                    <span className="font-mono truncate" dir="ltr">
                      kadalink.vercel.app/store/{slide.slug}
                    </span>
                  </div>

                  {/* SCREEN CONTENT BY STAGE */}
                  <div className={`relative flex-1 overflow-hidden flex flex-col ${walkStage >= 3 ? 'bg-[#efeae2]' : theme.bgClass}`}>
                    {/* STAGE 0 & 1: MOBILE STOREFRONT SCROLLING + TAP ADD TO CART */}
                    {(walkStage === 0 || walkStage === 1) && (
                      <>
                        {/* Scrolling Storefront Body */}
                        <div className={`flex-1 ${walkStage === 0 ? 'animate-mobile-scroll' : ''}`}>
                          {/* Compact Mobile Header */}
                          <div className={`${theme.headerBg} px-3.5 py-3.5`}>
                            <div className="flex items-center gap-2.5">
                              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-lg shrink-0">
                                {slide.emoji}
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-extrabold text-xs leading-tight truncate">{slide.storeName}</h4>
                                <p className="text-[10px] opacity-80 truncate">{slide.tagline}</p>
                              </div>
                            </div>
                          </div>

                          {/* Product Cards in Mobile View */}
                          <div className="p-2.5 space-y-2.5">
                            {slide.products.map((prod, idx) => {
                              const isTarget = idx === 0;
                              const isAdded = walkStage === 1 && isTarget;
                              return (
                                <div
                                  key={prod.name}
                                  className={`rounded-xl border p-2 flex items-center gap-2.5 bg-white shadow-2xs transition-all ${
                                    isAdded ? 'ring-2 ring-emerald-500 border-emerald-500' : 'border-slate-200'
                                  }`}
                                >
                                  <img
                                    src={prod.imageUrl}
                                    alt={prod.name}
                                    className="w-16 h-16 rounded-lg object-cover shrink-0 bg-slate-100"
                                  />
                                  <div className="flex-1 min-w-0 space-y-1">
                                    <p className="font-bold text-slate-900 text-[11px] leading-snug line-clamp-2">
                                      {prod.name}
                                    </p>
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="font-black text-slate-900 text-xs">{formatMoney(prod.price)}</span>
                                      <div className="relative">
                                        {isAdded && (
                                          <span
                                            aria-hidden="true"
                                            className="absolute -inset-1.5 rounded-full bg-emerald-400/50 animate-tap-pulse"
                                          />
                                        )}
                                        <span
                                          style={{ backgroundColor: isAdded ? '#059669' : theme.accentColor }}
                                          className="relative inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-bold text-white shadow-2xs"
                                        >
                                          {isAdded ? (
                                            <>
                                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                                              <span>{s.addedBtn}</span>
                                            </>
                                          ) : (
                                            <>
                                              <Plus className="w-2.5 h-2.5 stroke-[3]" />
                                              <span>{s.addBtn}</span>
                                            </>
                                          )}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Floating Mobile Bottom Cart Bar & WhatsApp Button */}
                        <div className="relative z-10 p-2.5 bg-gradient-to-t from-black/15 via-transparent to-transparent flex flex-col items-end gap-1.5 shrink-0">
                          <div className="w-9 h-9 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-lg border border-white/30">
                            <WhatsAppIcon />
                          </div>
                          {walkStage === 1 && (
                            <div className="animate-sheet-up w-full rounded-xl bg-emerald-800 px-3 py-2 text-white shadow-xl flex items-center justify-between text-[11px] font-extrabold">
                              <span className="flex items-center gap-1.5">
                                <span className="px-1.5 py-0.5 rounded bg-emerald-950/50 text-[10px]">1</span>
                                <span>{formatMoney(featuredProduct.price)}</span>
                              </span>
                              <span>{s.viewCart}</span>
                            </div>
                          )}
                        </div>
                      </>
                    )}

                    {/* STAGE 2: GUEST CHECKOUT SHEET */}
                    {walkStage === 2 && (
                      <div className="animate-sheet-up flex-1 bg-white flex flex-col justify-between p-3.5">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <div className="flex items-center gap-1.5">
                              <ShoppingBag className="w-4 h-4 text-emerald-700" />
                              <span className="font-black text-slate-900 text-xs">{s.quickCheckout}</span>
                            </div>
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                              {s.noLoginNeeded}
                            </span>
                          </div>

                          {/* Selected Item Row */}
                          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2">
                            <img
                              src={featuredProduct.imageUrl}
                              alt={featuredProduct.name}
                              className="w-11 h-11 rounded-lg object-cover shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] font-bold text-slate-900 truncate">1 × {featuredProduct.name}</p>
                              <p className="text-[11px] font-extrabold text-emerald-800">{formatMoney(featuredProduct.price)}</p>
                            </div>
                          </div>

                          {/* Guest Details Auto-Filled */}
                          <div className="space-y-2">
                            <div className="rounded-xl border border-slate-200 px-2.5 py-2 space-y-0.5">
                              <span className="text-[9px] font-bold uppercase text-slate-400 flex items-center gap-1">
                                <User className="w-2.5 h-2.5" /> {s.yourName}
                              </span>
                              <p className="text-xs font-bold text-slate-900">Ayesha</p>
                            </div>
                            <div className="rounded-xl border border-slate-200 px-2.5 py-2 space-y-0.5">
                              <span className="text-[9px] font-bold uppercase text-slate-400 flex items-center gap-1">
                                <MapPin className="w-2.5 h-2.5" /> {s.deliveryLocation}
                              </span>
                              <p className="text-xs font-semibold text-slate-800 truncate">{slide.sampleCustomerAddress}</p>
                            </div>
                          </div>

                          <div className="rounded-xl bg-emerald-50 px-3 py-2 flex items-center justify-between text-[11px]">
                            <span className="text-slate-600 font-semibold">{s.subtotal}</span>
                            <span className="font-black text-slate-900">{formatMoney(featuredProduct.price)}</span>
                          </div>
                        </div>

                        <div className="relative pt-2">
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 top-2 rounded-xl bg-emerald-500/30 animate-tap-pulse"
                          />
                          <div className="relative w-full rounded-xl bg-[#25D366] text-white py-2.5 px-3 text-center text-xs font-black shadow-md flex items-center justify-center gap-1.5">
                            <WhatsAppIcon />
                            <span>{s.placeOrderWhatsapp}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* STAGE 3 & 4: WHATSAPP ORDER -> OWNER REPLY -> PAY ON WHATSAPP */}
                    {(walkStage === 3 || walkStage === 4) && (
                      <div className="animate-sheet-up flex-1 flex flex-col">
                        {/* WhatsApp Chat Header */}
                        <div className="bg-[#075E54] text-white px-3 py-2.5 flex items-center gap-2.5 shrink-0">
                          <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-sm">
                            {slide.emoji}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{slide.storeName}</p>
                            <p className="text-[9px] text-emerald-200">
                              {walkStage === 3 ? s.whatsappOnline : s.typingConfirmed}
                            </p>
                          </div>
                        </div>

                        {/* Chat Messages Area */}
                        <div className="flex-1 p-2.5 flex flex-col justify-center space-y-2 overflow-y-auto">
                          {/* Outgoing Customer Order Bubble */}
                          <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-xs bg-[#dcf8c6] p-2.5 shadow-xs border border-emerald-200/60 space-y-1 text-[10px] text-slate-900">
                            <p className="font-extrabold text-emerald-950">{s.orderFor} {slide.storeName}</p>
                            <p className="font-semibold">
                              1 × {featuredProduct.name} — {formatMoney(featuredProduct.price)}
                            </p>
                            <p className="text-[9px] text-slate-700">
                              Ayesha · {slide.sampleCustomerAddress}
                            </p>
                            <div className="flex items-center justify-end gap-1 text-[8px] text-emerald-800 font-bold">
                              <span>10:42 AM</span>
                              <CheckCheck className="w-3 h-3 text-sky-600" />
                            </div>
                          </div>

                          {/* Stage 4: Seller Reply + Pay via WhatsApp */}
                          {walkStage === 4 ? (
                            <div className="animate-sheet-up space-y-2">
                              {/* Owner Reply Bubble */}
                              <div className="mr-auto max-w-[92%] rounded-2xl rounded-tl-xs bg-white p-2.5 shadow-xs border border-slate-200 space-y-1.5 text-[10px] text-slate-900">
                                <p className="font-bold text-[#075E54]">{s.thanksReplyPrefix}</p>
                                <p className="text-slate-700 leading-snug">{s.confirmedTapPay}</p>
                                {/* Embedded UPI / Pay Pill */}
                                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2 flex items-center justify-between gap-2">
                                  <div>
                                    <p className="text-[9px] font-bold text-emerald-800 uppercase">{s.upiPayLabel}</p>
                                    <p className="text-xs font-black text-slate-900">{formatMoney(featuredProduct.price)}</p>
                                  </div>
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-extrabold text-white shadow-2xs">
                                    <Check className="w-3 h-3 stroke-[3]" />
                                    <span>{s.paidLabel}</span>
                                  </span>
                                </div>
                              </div>

                              {/* Payment Confirmed Notice */}
                              <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-xs bg-[#dcf8c6] px-2.5 py-1.5 shadow-2xs border border-emerald-200/70 flex items-center justify-between gap-2 text-[10px] font-bold text-emerald-950">
                                <span>{s.paymentDoneWhatsapp}</span>
                                <CheckCheck className="w-3 h-3 text-sky-600 shrink-0" />
                              </div>
                            </div>
                          ) : (
                            <div className="rounded-xl bg-white/90 border border-emerald-200 px-3 py-2 text-center shadow-2xs">
                              <p className="text-[10px] font-extrabold text-emerald-800">{s.orderReceivedSeller}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Mobile Bottom Safe Home Indicator */}
                  <div className="bg-slate-900 py-1.5 flex justify-center shrink-0">
                    <div className="h-1 w-24 rounded-full bg-white/30" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
