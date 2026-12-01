'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { TEMPLATES } from '@/lib/templates';
import { useLanguage } from '@/lib/i18n';
import { SHOWCASE_COPY } from '@/lib/showcase-copy';
import type { TemplateId } from '@/types';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  ArrowRight,
  Sparkles,
  Lock,
  Check,
  CheckCheck,
  ShoppingBag,
  MapPin,
  User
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
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const [walkStage, setWalkStage] = useState<number>(0); // 0=Scroll, 1=Add to Cart, 2=Checkout, 3=WhatsApp Sent, 4=Owner Reply & Pay
  const [selectedProdIdx, setSelectedProdIdx] = useState<number>(0);
  const touchStartX = useRef<number | null>(null);

  // Always auto-advance smoothly through all 5 mobile customer stages and all demo stores
  useEffect(() => {
    const timer = setTimeout(() => {
      if (walkStage < 4) {
        setWalkStage(walkStage + 1);
      } else {
        setDirection('next');
        setActiveIndex((prevSlide) => (prevSlide + 1) % DEMO_SLIDES.length);
        setSelectedProdIdx(0);
        setWalkStage(0);
      }
    }, 2200);
    return () => clearTimeout(timer);
  }, [activeIndex, walkStage]);

  const slide = DEMO_SLIDES[activeIndex];
  const theme = TEMPLATES[slide.templateId];
  const featuredProduct = slide.products[selectedProdIdx] || slide.products[0];

  const goToSlide = (index: number) => {
    setDirection(index >= activeIndex ? 'next' : 'prev');
    setActiveIndex(index);
    setWalkStage(0);
    setSelectedProdIdx(0);
  };

  const handlePrev = () => {
    setDirection('prev');
    setActiveIndex((prev) => (prev - 1 + DEMO_SLIDES.length) % DEMO_SLIDES.length);
    setWalkStage(0);
    setSelectedProdIdx(0);
  };

  const handleNext = () => {
    setDirection('next');
    setActiveIndex((prev) => (prev + 1) % DEMO_SLIDES.length);
    setWalkStage(0);
    setSelectedProdIdx(0);
  };

  const formatMoney = (price: number) => `${slide.currencySymbol}${price.toLocaleString('en-IN')}`;
  const localizedCategory = s.categories[slide.slug] || slide.categoryLabel;

  return (
    <section
      id="demo-stores"
      className="relative py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full scroll-mt-20"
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

        {/* Category Pills */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {DEMO_SLIDES.map((item, idx) => {
            const isActive = idx === activeIndex;
            const itemTheme = TEMPLATES[item.templateId];
            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => goToSlide(idx)}
                className={`relative overflow-hidden inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all duration-300 cursor-pointer border ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md scale-[1.03]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="text-sm">{item.emoji}</span>
                <span>{s.categories[item.slug] || item.categoryLabel}</span>
                {isActive && (
                  <span
                    key={`prog-${activeIndex}`}
                    style={{ backgroundColor: itemTheme.accentColor }}
                    className="absolute inset-x-0 bottom-0 h-[3px] animate-progress-fill"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Interactive Stage */}
        <div
          className="relative"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const delta = e.changedTouches[0].clientX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(delta) > 45) {
              if (delta < 0) handleNext();
              else handlePrev();
            }
          }}
        >
          {/* Dynamic Theme Glow Backdrop */}
          <div
            aria-hidden="true"
            style={{ backgroundColor: theme.accentColor }}
            className="pointer-events-none absolute -inset-3 sm:-inset-5 rounded-[2.5rem] opacity-15 blur-2xl transition-colors duration-700"
          />

          {/* Floating Desktop Arrows */}
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous theme demo"
            className="hidden lg:flex absolute -left-5 top-1/2 -translate-y-1/2 z-20 h-11 w-11 rounded-full bg-white/95 hover:bg-white border border-slate-200 shadow-lg items-center justify-center text-slate-800 hover:scale-110 active:scale-95 transition-all cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Next theme demo"
            className="hidden lg:flex absolute -right-5 top-1/2 -translate-y-1/2 z-20 h-11 w-11 rounded-full bg-white/95 hover:bg-white border border-slate-200 shadow-lg items-center justify-center text-slate-800 hover:scale-110 active:scale-95 transition-all cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Main Showcase Container */}
          <div className="relative rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div
              key={slide.slug}
              className={`${direction === 'next' ? 'animate-slide-next' : 'animate-slide-prev'} grid grid-cols-1 lg:grid-cols-12 items-center`}
            >
              {/* LEFT: ANIMATED REAL-EXPERIENCE MOBILE PHONE WALKTHROUGH */}
              <div className="lg:col-span-5 bg-gradient-to-b from-slate-100 via-slate-50 to-slate-100 p-5 sm:p-7 flex flex-col items-center justify-center border-b lg:border-b-0 lg:border-r border-slate-200">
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
                              const isTarget = idx === selectedProdIdx;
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

              {/* RIGHT: INTERACTIVE CONTROLS, WALKTHROUGH STEPS & STORE PRODUCTS */}
              <div className="lg:col-span-7 p-5 sm:p-7 space-y-5">
                {/* Theme & Store Intro */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        style={{ backgroundColor: theme.accentColor }}
                        className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold text-white"
                      >
                        {theme.name} {s.themeSuffix}
                      </span>
                      <span className="text-xs font-bold text-slate-500">
                        {localizedCategory} {s.demoSuffix}
                      </span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
                      {slide.emoji} {slide.storeName}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{slide.tagline}</p>
                  </div>
                </div>

                {/* 5 Clickable Journey Walkthrough Step Pills */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                    <span>{s.flowTitle}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {JOURNEY_STEPS.map((step, idx) => {
                      const active = walkStage === step.id;
                      return (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => setWalkStage(step.id)}
                          className={`rounded-xl px-2.5 py-2 text-start text-[11px] font-bold border transition-all cursor-pointer ${
                            active
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-2xs ring-2 ring-emerald-500/20'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {s.steps[idx] || step.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Real Product Preview Strip (Tap any item to preview ordering it in the phone) */}
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    {s.tapProductHint}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {slide.products.map((prod, idx) => {
                      const isPicked = selectedProdIdx === idx;
                      return (
                        <button
                          type="button"
                          key={prod.name}
                          onClick={() => {
                            setSelectedProdIdx(idx);
                            setWalkStage(1);
                          }}
                          className={`text-left rounded-2xl border p-2.5 flex sm:flex-col items-center sm:items-stretch gap-2.5 transition-all cursor-pointer ${
                            isPicked
                              ? 'border-emerald-600 bg-emerald-50/40 ring-2 ring-emerald-500/20 shadow-xs'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <img
                            src={prod.imageUrl}
                            alt={prod.name}
                            className="w-14 h-14 sm:w-full sm:h-24 rounded-xl object-cover shrink-0 bg-slate-100"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="font-bold text-slate-900 text-xs leading-snug line-clamp-2">{prod.name}</p>
                            <p className="font-black text-emerald-800 text-xs">{formatMoney(prod.price)}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Direct Actions */}
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 pt-2 border-t border-slate-100">
                  <Link
                    href={`/store/${slide.slug}?demo=1`}
                    className="sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-extrabold shadow-md transition-all"
                  >
                    <span>
                      {[s.visitStorePrefix, localizedCategory, s.visitStoreSuffix].filter(Boolean).join(' ')}
                    </span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </Link>
                  <Link
                    href="/signup"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs sm:text-sm font-extrabold transition-colors"
                  >
                    <span>{s.createStore}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Bottom Dots & Mobile Prev/Next Bar */}
            <div className="bg-slate-50 border-t border-slate-200 px-3 sm:px-6 py-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handlePrev}
                aria-label={s.previous}
                className="h-9 px-2.5 sm:px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-slate-700 cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>{s.previous}</span>
              </button>

              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 justify-center">
                {DEMO_SLIDES.map((item, idx) => (
                  <button
                    key={item.slug}
                    type="button"
                    aria-label={`Slide ${idx + 1}: ${s.categories[item.slug] || item.categoryLabel}`}
                    onClick={() => goToSlide(idx)}
                    className={`h-2 sm:h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                      idx === activeIndex ? 'w-5 sm:w-7 bg-emerald-700' : 'w-2 sm:w-2.5 bg-slate-300 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={handleNext}
                aria-label={s.next}
                className="h-9 px-2.5 sm:px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-slate-700 cursor-pointer shrink-0"
              >
                <span>{s.next}</span>
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
