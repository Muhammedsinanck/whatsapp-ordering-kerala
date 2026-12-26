'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type {
  CartItem,
  CustomFocalPoint,
  CustomImageAspect,
  CustomImageFilter,
  CustomImagePadding,
  CustomRadiusPreset,
  CustomSectionIcon,
  CustomStorefrontDesign,
  CustomStorefrontSection,
  Product,
  Store
} from '@/types';
import { FONT_PRESET_CONFIG, sanitizeSafeUrl } from '@/lib/custom-storefront';
import CartDrawer from '@/components/CartDrawer';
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
import {
  Award,
  Check,
  ChevronDown,
  Clock,
  Flame,
  Heart,
  Leaf,
  Minus,
  Package,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  X
} from 'lucide-react';

interface CustomStorefrontViewProps {
  store: Store;
  design: CustomStorefrontDesign;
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
  generatingProductNames?: string[];
  onSwitchStorefrontMode?: (mode: 'default' | 'custom') => Promise<void> | void;
  switchingMode?: boolean;
}

const ASPECT_CLASS: Record<CustomImageAspect, string> = {
  '1:1': 'aspect-square',
  '4:5': 'aspect-[4/5]',
  '3:4': 'aspect-[3/4]',
  '4:3': 'aspect-[4/3]',
  '16:9': 'aspect-[16/9]'
};

const FOCAL_CLASS: Record<CustomFocalPoint, string> = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
  left: 'object-left',
  right: 'object-right'
};

const PADDING_CLASS: Record<CustomImagePadding, string> = {
  none: 'p-0',
  sm: 'p-3',
  md: 'p-5'
};

const FILTER_STYLE: Record<CustomImageFilter, string> = {
  none: 'none',
  warm: 'saturate(1.06) contrast(1.02) sepia(0.06)',
  crisp: 'contrast(1.06) saturate(1.08)',
  vivid: 'contrast(1.08) saturate(1.22)',
  editorial: 'contrast(1.04) saturate(0.94)'
};

const RADIUS_PX: Record<CustomRadiusPreset, string> = {
  none: '0px',
  sm: '6px',
  md: '12px',
  lg: '16px',
  xl: '22px',
  pill: '28px'
};

function renderSectionIcon(icon: CustomSectionIcon, className = 'w-5 h-5') {
  switch (icon) {
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'leaf':
      return <Leaf className={className} />;
    case 'truck':
      return <Truck className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'clock':
      return <Clock className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'bag':
      return <ShoppingBag className={className} />;
    case 'phone':
      return <Phone className={className} />;
    case 'check':
    default:
      return <Check className={className} />;
  }
}

export default function CustomStorefrontView({
  store,
  design,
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
}: CustomStorefrontViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [sampleChat, setSampleChat] = useState(false);
  const [ownerBarDismissed, setOwnerBarDismissed] = useState(false);
  const [statusShareOpen, setStatusShareOpen] = useState(false);
  const [activeImageGens, setActiveImageGens] = useState<ActiveImageGenItem[]>([]);

  useEffect(() => subscribeImageGenerating(setActiveImageGens), []);

  const fontCfg = FONT_PRESET_CONFIG[design.theme.fontPreset] || FONT_PRESET_CONFIG['modern-sans'];

  useEffect(() => {
    if (previewMode || typeof document === 'undefined') return;
    const id = 'kadalink-custom-storefront-font';
    let link = document.getElementById(id) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    if (link.href !== fontCfg.googleFontsUrl) {
      link.href = fontCfg.googleFontsUrl;
    }
  }, [fontCfg.googleFontsUrl, previewMode]);

  const t = TRANSLATIONS[locale] || TRANSLATIONS.en;
  const checkout = CHECKOUT_COPY[locale] || CHECKOUT_COPY.en;
  const copy = STOREFRONT_COPY[locale] || STOREFRONT_COPY.en;
  const extra = STOREFRONT_EXTRA_COPY[locale] || STOREFRONT_EXTRA_COPY.en;
  const customCopy = CUSTOM_STOREFRONT_COPY[locale] || CUSTOM_STOREFRONT_COPY.en;

  const { theme } = design;
  const radiusVal = RADIUS_PX[theme.radius] || '12px';
  const btnRadiusVal =
    theme.buttonStyle === 'pill' ? '9999px' : theme.buttonStyle === 'sharp' ? '0px' : radiusVal;
  const sectionPadY =
    theme.density === 'compact'
      ? 'py-8 sm:py-10'
      : theme.density === 'airy'
      ? 'py-14 sm:py-20'
      : 'py-10 sm:py-14';

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const money = (amount: number) => formatPrice(amount, { currency: store.currency, locale });
  const phone = normalizePhone(store.whatsappNumber || '');
  const categories = Array.from(new Set(store.products.map((p) => p.category).filter(Boolean) as string[]));

  const scrollToCatalog = () => {
    const el = document.getElementById('custom-catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openWhatsAppDirect = () => {
    if (testOrder || previewMode || !phone) {
      setSampleChat((v) => !v);
      return;
    }
    window.open(`https://wa.me/${phone}`, '_blank', 'noopener,noreferrer');
  };

  const handleCategoryJump = (category: string) => {
    setSelectedCategory(category);
    setTimeout(scrollToCatalog, 40);
  };

  const cssVars = {
    '--ks-bg': theme.bg,
    '--ks-surface': theme.surface,
    '--ks-surface-alt': theme.surfaceAlt,
    '--ks-text': theme.text,
    '--ks-muted': theme.mutedText,
    '--ks-primary': theme.primary,
    '--ks-primary-text': theme.primaryText,
    '--ks-accent': theme.accent,
    '--ks-accent-text': theme.accentText,
    '--ks-border': theme.border,
    '--ks-header-bg': theme.headerBg,
    '--ks-header-text': theme.headerText,
    '--ks-footer-bg': theme.footerBg,
    '--ks-footer-text': theme.footerText,
    '--ks-radius': radiusVal,
    '--ks-btn-radius': btnRadiusVal,
    fontFamily: fontCfg.bodyFont,
    backgroundColor: theme.bg,
    color: theme.text
  } as React.CSSProperties;

  const headingStyle: React.CSSProperties = {
    fontFamily: fontCfg.headingFont
  };

  const cardSurfaceStyle: React.CSSProperties = {
    backgroundColor: theme.cardStyle === 'glass' ? 'rgba(255,255,255,0.78)' : theme.surface,
    borderColor: theme.border,
    borderRadius: radiusVal,
    borderWidth: theme.cardStyle === 'bordered' || theme.cardStyle === 'glass' ? 1 : theme.cardStyle === 'editorial' ? 0 : 1,
    boxShadow:
      theme.cardStyle === 'elevated'
        ? '0 10px 30px -12px rgba(0,0,0,0.12)'
        : theme.cardStyle === 'minimal' || theme.cardStyle === 'editorial'
        ? 'none'
        : '0 2px 10px -4px rgba(0,0,0,0.06)'
  };

  const primaryBtnStyle: React.CSSProperties =
    theme.buttonStyle === 'outline'
      ? {
          backgroundColor: 'transparent',
          color: theme.primary,
          border: `1.5px solid ${theme.primary}`,
          borderRadius: btnRadiusVal
        }
      : {
          backgroundColor: theme.primary,
          color: theme.primaryText,
          border: 'none',
          borderRadius: btnRadiusVal
        };

  const accentBtnStyle: React.CSSProperties = {
    backgroundColor: theme.accent,
    color: theme.accentText,
    borderRadius: btnRadiusVal
  };

  const activeSections = design.sections.filter((s) => s.enabled !== false);
  const hasCustomFooter = activeSections.some((s) => s.type === 'custom_footer');
  const announcement = activeSections.find((s) => s.type === 'announcement_bar');
  const bodySections = activeSections.filter((s) => s.type !== 'announcement_bar');

  const renderProductCard = (
    product: Product,
    opts: { showDescription: boolean; showUnit: boolean; cardVariant: string }
  ) => {
    const cartItem = cart.find((c) => c.product.id === product.id);
    const qty = cartItem?.quantity || 0;
    const isGenerating =
      generatingProductNames.some((n) => n.trim().toLowerCase() === product.name.trim().toLowerCase()) ||
      isProductGeneratingImage(activeImageGens, {
        productId: product.id,
        productName: product.name,
        storeSlug: store.slug
      });
    const override = design.productImageStyles?.[product.id];
    const aspect = override?.aspectRatio || theme.imageStyle.aspectRatio;
    const fit = override?.fit || theme.imageStyle.fit;
    const focal = override?.focalPoint || theme.imageStyle.focalPoint;
    const imgBg = override?.imageBg || theme.imageStyle.imageBg;
    const imgPad = override?.padding || theme.imageStyle.padding;
    const filterCss = FILTER_STYLE[theme.imageStyle.filter] || 'none';
    const safeImg = sanitizeSafeUrl(product.imageUrl);
    const hoverClass =
      theme.imageStyle.hoverEffect === 'zoom'
        ? 'group-hover:scale-105'
        : '';
    const cardHoverClass =
      theme.imageStyle.hoverEffect === 'lift'
        ? 'hover:-translate-y-1'
        : '';
    const compareAt = override?.compareAtPrice && override.compareAtPrice > product.price
      ? override.compareAtPrice
      : undefined;
    const discountPct = compareAt
      ? Math.round(((compareAt - product.price) / compareAt) * 100)
      : 0;
    const isCompactList = opts.cardVariant === 'compact-list';

    return (
      <article
        key={product.id}
        data-ai-target={`custom-product-card-${product.id}`}
        style={cardSurfaceStyle}
        className={`group overflow-hidden transition-all duration-300 flex ${
          isCompactList ? 'flex-row items-center gap-3 p-3' : 'flex-col'
        } ${cardHoverClass}`}
      >
        <div
          style={{ backgroundColor: imgBg, borderRadius: isCompactList ? radiusVal : opts.cardVariant === 'editorial' ? radiusVal : undefined }}
          className={`relative overflow-hidden shrink-0 ${
            isCompactList
              ? 'w-24 h-24 sm:w-28 sm:h-28'
              : `w-full ${ASPECT_CLASS[aspect]}`
          } ${PADDING_CLASS[imgPad]}`}
        >
          {safeImg ? (
            <img
              src={safeImg}
              alt={product.name}
              style={{ filter: filterCss }}
              className={`w-full h-full ${fit === 'contain' ? 'object-contain' : 'object-cover'} ${FOCAL_CLASS[focal]} transition-transform duration-500 ${hoverClass}`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center opacity-35">
              <Package className="w-8 h-8" />
            </div>
          )}

          {isGenerating && (
            <div className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1.5 text-white">
              <Sparkles className="w-5 h-5 animate-pulse text-amber-300" />
              <span className="text-[10px] font-bold uppercase tracking-wider">Enhancing</span>
            </div>
          )}

          {(override?.badge || discountPct > 0) && !isCompactList && (
            <div className="absolute top-2.5 start-2.5 flex flex-wrap gap-1.5">
              {override?.badge && (
                <span
                  style={{ backgroundColor: theme.accent, color: theme.accentText, borderRadius: btnRadiusVal }}
                  className="px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow-sm"
                >
                  {override.badge}
                </span>
              )}
              {discountPct > 0 && (
                <span
                  style={{ backgroundColor: theme.primary, color: theme.primaryText, borderRadius: btnRadiusVal }}
                  className="px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow-sm"
                >
                  -{discountPct}% {customCopy.saveTag}
                </span>
              )}
            </div>
          )}

          {!product.inStock && (
            <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
              <span className="px-3 py-1 bg-white text-slate-900 text-xs font-extrabold rounded-full">
                {t.soldOut}
              </span>
            </div>
          )}
        </div>

        <div className={`flex flex-1 flex-col min-w-0 ${isCompactList ? 'gap-1.5' : opts.cardVariant === 'editorial' ? 'pt-3.5 pb-1 gap-2' : 'p-3.5 sm:p-4 gap-2'}`}>
          <div className="flex flex-wrap items-center justify-between gap-1">
            {product.category && (
              <span
                style={{ color: theme.mutedText }}
                className="text-[10px] font-bold uppercase tracking-wider truncate"
              >
                {product.category}
              </span>
            )}
            {override?.badge && isCompactList && (
              <span
                style={{ backgroundColor: theme.accent, color: theme.accentText, borderRadius: btnRadiusVal }}
                className="px-2 py-0.5 text-[10px] font-bold"
              >
                {override.badge}
              </span>
            )}
          </div>

          <h3
            style={opts.cardVariant === 'editorial' ? headingStyle : undefined}
            className={`font-bold leading-snug break-words ${isCompactList ? 'text-sm sm:text-base' : 'text-sm sm:text-base'}`}
          >
            {product.name}
          </h3>

          {opts.showDescription && product.description && (
            <p
              style={{ color: theme.mutedText }}
              className="text-xs leading-relaxed line-clamp-2"
            >
              {product.description}
            </p>
          )}

          <div className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="text-base sm:text-lg font-extrabold tracking-tight">
                  <bdi>{money(product.price)}</bdi>
                </span>
                {compareAt && (
                  <span style={{ color: theme.mutedText }} className="text-xs line-through">
                    <bdi>{money(compareAt)}</bdi>
                  </span>
                )}
              </div>
              {opts.showUnit && product.unit && (
                <span style={{ color: theme.mutedText }} className="text-[11px] font-medium">
                  {product.unit}
                </span>
              )}
            </div>

            {product.inStock ? (
              qty > 0 ? (
                <div
                  style={{ borderColor: theme.primary, borderRadius: btnRadiusVal, backgroundColor: theme.surfaceAlt }}
                  className="inline-flex items-center gap-1 border p-0.5 shrink-0"
                >
                  <button
                    type="button"
                    data-ai-target={`btn-csf-dec-${product.id}`}
                    data-ai-action={`Decrease quantity of ${product.name}`}
                    onClick={() => onUpdateQuantity(product.id, qty - 1)}
                    aria-label={`Decrease quantity of ${product.name}`}
                    style={{ color: theme.text }}
                    className="w-8 h-8 inline-flex items-center justify-center rounded-md hover:opacity-75 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="min-w-[1.5rem] text-center text-xs font-extrabold">{qty}</span>
                  <button
                    type="button"
                    data-ai-target={`btn-csf-inc-${product.id}`}
                    data-ai-action={`Increase quantity of ${product.name}`}
                    onClick={() => onUpdateQuantity(product.id, qty + 1)}
                    aria-label={`Increase quantity of ${product.name}`}
                    style={{ backgroundColor: theme.primary, color: theme.primaryText, borderRadius: btnRadiusVal }}
                    className="w-8 h-8 inline-flex items-center justify-center hover:opacity-90 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-ai-target={`btn-csf-add-${product.id}`}
                  data-ai-action={`Add ${product.name} to order cart`}
                  onClick={() => onAddToCart(product)}
                  style={primaryBtnStyle}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-extrabold transition-all active:scale-95 hover:opacity-90 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  <span>{t.addToCart}</span>
                </button>
              )
            ) : (
              <button
                type="button"
                disabled
                data-ai-target={`btn-csf-soldout-${product.id}`}
                data-ai-action={`${product.name} is sold out`}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-200/70 text-slate-500 cursor-not-allowed"
              >
                {t.soldOut}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const renderSection = (section: CustomStorefrontSection) => {
    switch (section.type) {
      case 'hero': {
        const heroImg = sanitizeSafeUrl(section.imageUrl || store.bannerUrl || store.products[0]?.imageUrl || '');
        const overlay = section.overlayOpacity ?? 0.45;
        const heroFit = section.imageFit || 'cover';
        const heroFocal = FOCAL_CLASS[section.focalPoint || 'center'];
        const onPrimaryHero = () => (section.ctaAction === 'whatsapp' ? openWhatsAppDirect() : scrollToCatalog());

        if (section.variant === 'split') {
          return (
            <section
              key={section.id}
              style={{ backgroundColor: theme.surfaceAlt }}
              className="w-full px-4 sm:px-6 lg:px-10 py-10 sm:py-16 border-b"
            >
              <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
                <div className="space-y-5 text-center lg:text-start">
                  {section.eyebrow && (
                    <span
                      style={{ backgroundColor: theme.accent, color: theme.accentText, borderRadius: '9999px' }}
                      className="inline-flex items-center px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-widest"
                    >
                      {section.eyebrow}
                    </span>
                  )}
                  <h1 style={headingStyle} className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] break-words">
                    {section.headline}
                  </h1>
                  {section.subtitle && (
                    <p style={{ color: theme.mutedText }} className="text-sm sm:text-lg max-w-xl mx-auto lg:mx-0 leading-relaxed">
                      {section.subtitle}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
                    <button
                      type="button"
                      data-ai-target={`btn-csf-hero-cta-${section.id}`}
                      data-ai-action={section.ctaText || customCopy.shopNow}
                      onClick={onPrimaryHero}
                      style={primaryBtnStyle}
                      className="px-6 py-3 text-sm font-extrabold transition-all hover:opacity-90 active:scale-95 cursor-pointer"
                    >
                      {section.ctaText || customCopy.shopNow}
                    </button>
                    {section.secondaryCtaText && (
                      <button
                        type="button"
                        data-ai-target={`btn-csf-hero-sec-${section.id}`}
                        data-ai-action={section.secondaryCtaText}
                        onClick={openWhatsAppDirect}
                        style={{ borderColor: theme.border, color: theme.text, backgroundColor: theme.surface, borderRadius: btnRadiusVal }}
                        className="px-5 py-3 text-sm font-bold border transition-all hover:opacity-90 cursor-pointer inline-flex items-center gap-2"
                      >
                        <WhatsAppIcon />
                        <span>{section.secondaryCtaText}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="relative">
                  <div
                    style={{ backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radiusVal }}
                    className="relative aspect-square sm:aspect-[4/3] w-full overflow-hidden border shadow-xl"
                  >
                    {heroImg ? (
                      <img
                        src={heroImg}
                        alt={section.headline}
                        className={`w-full h-full ${heroFit === 'contain' ? 'object-contain p-4 sm:p-6' : 'object-cover'} ${heroFocal}`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center opacity-20">
                        <Package className="w-20 h-20" />
                      </div>
                    )}
                  </div>
                  {section.statBadge && (
                    <span
                      style={{ backgroundColor: theme.primary, color: theme.primaryText, borderRadius: '9999px' }}
                      className="absolute bottom-4 start-4 px-4 py-1.5 text-xs font-extrabold shadow-lg"
                    >
                      {section.statBadge}
                    </span>
                  )}
                </div>
              </div>
            </section>
          );
        }

        if (section.variant === 'editorial-banner') {
          return (
            <section
              key={section.id}
              className="w-full px-4 sm:px-6 lg:px-10 py-10 sm:py-16"
            >
              <div className="max-w-6xl mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b pb-6" style={{ borderColor: theme.border }}>
                  <div className="space-y-2 max-w-2xl">
                    {section.eyebrow && (
                      <p style={{ color: theme.accent }} className="text-xs font-extrabold uppercase tracking-[0.2em]">
                        {section.eyebrow}
                      </p>
                    )}
                    <h1 style={headingStyle} className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight break-words">
                      {section.headline}
                    </h1>
                    {section.subtitle && (
                      <p style={{ color: theme.mutedText }} className="text-sm sm:text-base leading-relaxed">
                        {section.subtitle}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    data-ai-target={`btn-csf-hero-cta-${section.id}`}
                    data-ai-action={section.ctaText || customCopy.shopNow}
                    onClick={onPrimaryHero}
                    style={primaryBtnStyle}
                    className="px-6 py-3 text-sm font-extrabold self-start sm:self-end shrink-0 cursor-pointer hover:opacity-90"
                  >
                    {section.ctaText || customCopy.shopNow}
                  </button>
                </div>
                {heroImg && (
                  <div
                    style={{ borderRadius: radiusVal, backgroundColor: theme.surfaceAlt }}
                    className="w-full aspect-[16/9] sm:aspect-[21/9] overflow-hidden"
                  >
                    <img
                      src={heroImg}
                      alt={section.headline}
                      className={`w-full h-full ${heroFit === 'contain' ? 'object-contain p-4' : 'object-cover'} ${heroFocal}`}
                    />
                  </div>
                )}
              </div>
            </section>
          );
        }

        // full-bleed or centered
        const isCentered = section.variant === 'centered';
        return (
          <section
            key={section.id}
            style={{ backgroundColor: theme.headerBg }}
            className={`relative w-full overflow-hidden ${isCentered ? 'min-h-[420px] sm:min-h-[520px]' : 'min-h-[440px] sm:min-h-[560px]'} flex items-center`}
          >
            {heroImg && (
              <img
                src={heroImg}
                alt={section.headline}
                className={`absolute inset-0 w-full h-full ${heroFit === 'contain' ? 'object-contain p-6' : 'object-cover'} ${heroFocal}`}
              />
            )}
            <div
              className="absolute inset-0"
              style={{
                background: isCentered
                  ? `rgba(0,0,0,${overlay})`
                  : `linear-gradient(90deg, rgba(0,0,0,${Math.min(0.88, overlay + 0.25)}) 0%, rgba(0,0,0,${overlay}) 60%, rgba(0,0,0,${Math.max(0.15, overlay - 0.15)}) 100%)`
              }}
            />
            <div className={`relative z-10 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-10 py-14 sm:py-20 ${isCentered ? 'text-center' : 'text-start'}`}>
              <div className={`space-y-4 sm:space-y-5 text-white ${isCentered ? 'max-w-2xl mx-auto' : 'max-w-2xl'}`}>
                <div className={`flex flex-wrap items-center gap-2 ${isCentered ? 'justify-center' : 'justify-start'}`}>
                  {section.eyebrow && (
                    <span
                      style={{ backgroundColor: theme.accent, color: theme.accentText, borderRadius: '9999px' }}
                      className="px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest"
                    >
                      {section.eyebrow}
                    </span>
                  )}
                  {section.statBadge && (
                    <span className="px-3 py-1 text-[11px] font-bold rounded-full bg-white/15 backdrop-blur-sm border border-white/25">
                      {section.statBadge}
                    </span>
                  )}
                </div>
                <h1 style={headingStyle} className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06] break-words">
                  {section.headline}
                </h1>
                {section.subtitle && (
                  <p className="text-sm sm:text-lg text-white/90 leading-relaxed max-w-xl mx-auto lg:mx-0">
                    {section.subtitle}
                  </p>
                )}
                <div className={`flex flex-wrap items-center gap-3 pt-2 ${isCentered ? 'justify-center' : 'justify-start'}`}>
                  <button
                    type="button"
                    data-ai-target={`btn-csf-hero-cta-${section.id}`}
                    data-ai-action={section.ctaText || customCopy.shopNow}
                    onClick={onPrimaryHero}
                    style={accentBtnStyle}
                    className="px-6 py-3 text-sm font-extrabold shadow-lg transition-all hover:opacity-95 active:scale-95 cursor-pointer"
                  >
                    {section.ctaText || customCopy.shopNow}
                  </button>
                  {section.secondaryCtaText && (
                    <button
                      type="button"
                      data-ai-target={`btn-csf-hero-sec-${section.id}`}
                      data-ai-action={section.secondaryCtaText}
                      onClick={openWhatsAppDirect}
                      style={{ borderRadius: btnRadiusVal }}
                      className="px-5 py-3 text-sm font-bold bg-white/15 hover:bg-white/25 text-white border border-white/35 backdrop-blur-sm cursor-pointer inline-flex items-center gap-2"
                    >
                      <WhatsAppIcon />
                      <span>{section.secondaryCtaText}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        );
      }

      case 'promo_banner':
        return (
          <section
            key={section.id}
            style={{ backgroundColor: section.bg || theme.primary, color: section.textColor || theme.primaryText }}
            className="w-full px-4 sm:px-6 lg:px-10 py-6 sm:py-8"
          >
            <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-start">
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                  {section.badge && (
                    <span className="px-2.5 py-0.5 rounded-full bg-white/18 text-[10px] font-extrabold uppercase tracking-widest">
                      {section.badge}
                    </span>
                  )}
                  {section.highlightPill && (
                    <span
                      style={{ backgroundColor: theme.accent, color: theme.accentText }}
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold"
                    >
                      {section.highlightPill}
                    </span>
                  )}
                </div>
                <h2 style={headingStyle} className="text-xl sm:text-2xl font-extrabold leading-tight">
                  {section.headline}
                </h2>
                {section.subtext && (
                  <p className="text-xs sm:text-sm opacity-85">{section.subtext}</p>
                )}
              </div>
              {section.ctaText && (
                <button
                  type="button"
                  data-ai-target={`btn-csf-promo-${section.id}`}
                  data-ai-action={section.ctaText}
                  onClick={scrollToCatalog}
                  style={{ backgroundColor: theme.accent, color: theme.accentText, borderRadius: btnRadiusVal }}
                  className="px-5 py-2.5 text-xs sm:text-sm font-extrabold shrink-0 cursor-pointer hover:opacity-95"
                >
                  {section.ctaText}
                </button>
              )}
            </div>
          </section>
        );

      case 'trust_badges':
        return (
          <section
            key={section.id}
            style={{ backgroundColor: section.style === 'strip' ? theme.surfaceAlt : theme.bg, borderColor: theme.border }}
            className="w-full px-4 sm:px-6 lg:px-10 py-6 sm:py-8 border-b"
          >
            <div className="max-w-6xl mx-auto space-y-5">
              {section.title && (
                <h2 style={headingStyle} className="text-center text-lg sm:text-xl font-extrabold">
                  {section.title}
                </h2>
              )}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                {section.items.map((item, idx) => (
                  <div
                    key={idx}
                    style={section.style === 'cards' ? cardSurfaceStyle : undefined}
                    className={`flex items-center gap-3 ${section.style === 'cards' ? 'p-4' : 'p-2 justify-center sm:justify-start'}`}
                  >
                    <div
                      style={{ backgroundColor: theme.primary, color: theme.primaryText, borderRadius: '9999px' }}
                      className="w-10 h-10 shrink-0 inline-flex items-center justify-center"
                    >
                      {renderSectionIcon(item.icon, 'w-4 h-4')}
                    </div>
                    <div className="min-w-0 text-start">
                      <p className="text-xs sm:text-sm font-extrabold leading-tight break-words">{item.label}</p>
                      {item.sublabel && (
                        <p style={{ color: theme.mutedText }} className="text-[11px] truncate">
                          {item.sublabel}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'category_showcase':
        return (
          <section key={section.id} className={`w-full px-4 sm:px-6 lg:px-10 ${sectionPadY}`}>
            <div className="max-w-6xl mx-auto space-y-6">
              {(section.title || section.subtitle) && (
                <div className="text-center sm:text-start space-y-1">
                  {section.title && (
                    <h2 style={headingStyle} className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                      {section.title}
                    </h2>
                  )}
                  {section.subtitle && (
                    <p style={{ color: theme.mutedText }} className="text-xs sm:text-sm">
                      {section.subtitle}
                    </p>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                {section.items.map((item, idx) => {
                  const safeImg = sanitizeSafeUrl(item.imageUrl);
                  return (
                    <button
                      type="button"
                      key={idx}
                      data-ai-target={`btn-csf-catcard-${section.id}-${idx}`}
                      data-ai-action={`Filter storefront by ${item.category}`}
                      onClick={() => handleCategoryJump(item.category)}
                      style={cardSurfaceStyle}
                      className="group text-start overflow-hidden cursor-pointer transition-all hover:-translate-y-0.5"
                    >
                      <div
                        style={{ backgroundColor: item.imageBg || theme.surfaceAlt }}
                        className="relative aspect-[4/3] w-full overflow-hidden"
                      >
                        {safeImg ? (
                          <img
                            src={safeImg}
                            alt={item.title}
                            className={`w-full h-full ${item.imageFit === 'contain' ? 'object-contain p-3' : 'object-cover'} transition-transform duration-500 group-hover:scale-105`}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center opacity-25">
                            <ShoppingBag className="w-8 h-8" />
                          </div>
                        )}
                      </div>
                      <div className="p-3 sm:p-4">
                        <p className="text-sm font-extrabold truncate">{item.title}</p>
                        {item.subtitle && (
                          <p style={{ color: theme.mutedText }} className="text-xs truncate">
                            {item.subtitle}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'product_grid': {
        const effectiveCat = section.categoryFilter || selectedCategory;
        const q = searchQuery.trim().toLowerCase();
        const filtered = store.products.filter((p) => {
          const matchesQ =
            !q ||
            p.name.toLowerCase().includes(q) ||
            (p.description || '').toLowerCase().includes(q) ||
            (p.category || '').toLowerCase().includes(q);
          const matchesC = effectiveCat === 'All' || (p.category || '') === effectiveCat;
          return matchesQ && matchesC;
        });

        const gridCols =
          section.cardVariant === 'compact-list'
            ? 'grid-cols-1 md:grid-cols-2'
            : section.columns === 2
            ? 'grid-cols-2 sm:grid-cols-2'
            : section.columns === 4
            ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
            : 'grid-cols-2 md:grid-cols-3';

        return (
          <section
            key={section.id}
            id="custom-catalog"
            className={`w-full px-4 sm:px-6 lg:px-10 ${sectionPadY} scroll-mt-16`}
          >
            <div className="max-w-6xl mx-auto space-y-6">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-1">
                  {section.title && (
                    <h2 style={headingStyle} className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                      {section.title}
                    </h2>
                  )}
                  {section.subtitle && (
                    <p style={{ color: theme.mutedText }} className="text-xs sm:text-sm">
                      {section.subtitle}
                    </p>
                  )}
                </div>

                {section.showSearch !== false && store.products.length > 2 && (
                  <div className="relative w-full md:w-72">
                    <Search
                      style={{ color: theme.mutedText }}
                      className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={customCopy.searchPlaceholder}
                      style={{
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                        color: theme.text,
                        borderRadius: btnRadiusVal
                      }}
                      className="w-full ps-9 pe-3 py-2 text-sm border focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {section.showCategoryTabs !== false && !section.categoryFilter && categories.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  {['All', ...categories].map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        type="button"
                        key={cat}
                        data-ai-target={`btn-csf-tab-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                        data-ai-action={`Show ${cat} products`}
                        onClick={() => setSelectedCategory(cat)}
                        style={
                          active
                            ? { backgroundColor: theme.primary, color: theme.primaryText, borderRadius: '9999px' }
                            : { backgroundColor: theme.surfaceAlt, color: theme.text, borderColor: theme.border, borderRadius: '9999px' }
                        }
                        className="px-4 py-1.5 text-xs font-bold border border-transparent cursor-pointer transition-all hover:opacity-90"
                      >
                        {cat === 'All' ? customCopy.allCategories : cat}
                      </button>
                    );
                  })}
                </div>
              )}

              {filtered.length === 0 ? (
                <div
                  style={{ backgroundColor: theme.surfaceAlt, borderColor: theme.border, borderRadius: radiusVal }}
                  className="p-8 text-center border space-y-3"
                >
                  <p style={{ color: theme.mutedText }} className="text-sm font-medium">
                    {customCopy.noMatchingProducts}
                  </p>
                  <button
                    type="button"
                    data-ai-target="btn-csf-clear-filters"
                    data-ai-action="Clear product search and category filter"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                    }}
                    style={primaryBtnStyle}
                    className="px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    {customCopy.clearFilters}
                  </button>
                </div>
              ) : (
                <div className={`grid ${gridCols} gap-3 sm:gap-5`}>
                  {filtered.map((product) =>
                    renderProductCard(product, {
                      showDescription: section.showDescription !== false,
                      showUnit: section.showUnit !== false,
                      cardVariant: section.cardVariant || 'standard'
                    })
                  )}
                </div>
              )}
            </div>
          </section>
        );
      }

      case 'brand_story': {
        const storyImg = sanitizeSafeUrl(section.imageUrl);
        const imgFirst = section.imagePosition === 'left';
        const aspect = section.aspectRatio || '4:3';
        return (
          <section
            key={section.id}
            style={{ backgroundColor: theme.surfaceAlt, borderColor: theme.border }}
            className={`w-full px-4 sm:px-6 lg:px-10 ${sectionPadY} border-y`}
          >
            <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
              {storyImg && (
                <div
                  style={{ backgroundColor: theme.surface, borderRadius: radiusVal }}
                  className={`w-full overflow-hidden shadow-md ${ASPECT_CLASS[aspect]} ${imgFirst ? 'lg:order-1' : 'lg:order-2'}`}
                >
                  <img
                    src={storyImg}
                    alt={section.title}
                    className={`w-full h-full ${section.imageFit === 'contain' ? 'object-contain p-4' : 'object-cover'}`}
                  />
                </div>
              )}
              <div className={`space-y-4 ${imgFirst ? 'lg:order-2' : 'lg:order-1'}`}>
                {section.eyebrow && (
                  <p style={{ color: theme.accent }} className="text-xs font-extrabold uppercase tracking-[0.2em]">
                    {section.eyebrow}
                  </p>
                )}
                <h2 style={headingStyle} className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                  {section.title}
                </h2>
                <p style={{ color: theme.mutedText }} className="text-sm sm:text-base leading-relaxed whitespace-pre-line">
                  {section.body}
                </p>
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="space-y-2 pt-1">
                    {section.bullets.map((b, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm font-semibold">
                        <span
                          style={{ backgroundColor: theme.accent, color: theme.accentText }}
                          className="w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 mt-0.5"
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {section.ctaText && (
                  <button
                    type="button"
                    data-ai-target={`btn-csf-story-${section.id}`}
                    data-ai-action={section.ctaText}
                    onClick={scrollToCatalog}
                    style={primaryBtnStyle}
                    className="mt-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold cursor-pointer hover:opacity-90"
                  >
                    {section.ctaText}
                  </button>
                )}
              </div>
            </div>
          </section>
        );
      }

      case 'feature_grid':
        return (
          <section key={section.id} className={`w-full px-4 sm:px-6 lg:px-10 ${sectionPadY}`}>
            <div className="max-w-6xl mx-auto space-y-8">
              {(section.eyebrow || section.title || section.subtitle) && (
                <div className="text-center max-w-2xl mx-auto space-y-2">
                  {section.eyebrow && (
                    <p style={{ color: theme.accent }} className="text-xs font-extrabold uppercase tracking-[0.2em]">
                      {section.eyebrow}
                    </p>
                  )}
                  {section.title && (
                    <h2 style={headingStyle} className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                      {section.title}
                    </h2>
                  )}
                  {section.subtitle && (
                    <p style={{ color: theme.mutedText }} className="text-sm">
                      {section.subtitle}
                    </p>
                  )}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {section.items.map((item, idx) => (
                  <div
                    key={idx}
                    style={
                      section.style === 'minimal'
                        ? undefined
                        : {
                            backgroundColor: theme.surface,
                            borderColor: theme.border,
                            borderRadius: radiusVal,
                            borderWidth: section.style === 'bordered' ? 1 : 0,
                            boxShadow: section.style === 'cards' ? '0 8px 24px -10px rgba(0,0,0,0.1)' : 'none'
                          }
                    }
                    className="p-5 sm:p-6 space-y-3"
                  >
                    <div
                      style={{ backgroundColor: theme.surfaceAlt, color: theme.primary, borderRadius: radiusVal }}
                      className="w-11 h-11 inline-flex items-center justify-center"
                    >
                      {renderSectionIcon(item.icon, 'w-5 h-5')}
                    </div>
                    <h3 style={headingStyle} className="text-base sm:text-lg font-extrabold">
                      {item.title}
                    </h3>
                    <p style={{ color: theme.mutedText }} className="text-xs sm:text-sm leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'gallery': {
        const gCols =
          section.columns === 2
            ? 'grid-cols-2'
            : section.columns === 4
            ? 'grid-cols-2 lg:grid-cols-4'
            : 'grid-cols-2 md:grid-cols-3';
        const aspect = section.aspectRatio || '4:5';
        return (
          <section key={section.id} className={`w-full px-4 sm:px-6 lg:px-10 ${sectionPadY}`}>
            <div className="max-w-6xl mx-auto space-y-6">
              {(section.title || section.subtitle) && (
                <div className="text-center sm:text-start space-y-1">
                  {section.title && (
                    <h2 style={headingStyle} className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                      {section.title}
                    </h2>
                  )}
                  {section.subtitle && (
                    <p style={{ color: theme.mutedText }} className="text-xs sm:text-sm">
                      {section.subtitle}
                    </p>
                  )}
                </div>
              )}
              <div className={`grid ${gCols} gap-3 sm:gap-4`}>
                {section.items.map((item, idx) => (
                  <figure
                    key={idx}
                    style={{ backgroundColor: theme.surfaceAlt, borderRadius: radiusVal }}
                    className="group relative overflow-hidden"
                  >
                    <div className={`${ASPECT_CLASS[aspect]} w-full overflow-hidden`}>
                      <img
                        src={sanitizeSafeUrl(item.imageUrl)}
                        alt={item.caption || `${store.name} lookbook ${idx + 1}`}
                        className={`w-full h-full ${item.fit === 'contain' ? 'object-contain p-3' : 'object-cover'} transition-transform duration-500 group-hover:scale-105`}
                      />
                    </div>
                    {item.caption && (
                      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 py-2.5 text-xs font-bold text-white">
                        {item.caption}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </div>
          </section>
        );
      }

      case 'how_to_order':
        return (
          <section
            key={section.id}
            style={{ backgroundColor: theme.surfaceAlt, borderColor: theme.border }}
            className={`w-full px-4 sm:px-6 lg:px-10 ${sectionPadY} border-y`}
          >
            <div className="max-w-5xl mx-auto space-y-8">
              <div className="text-center space-y-1.5">
                {section.title && (
                  <h2 style={headingStyle} className="text-2xl sm:text-3xl font-extrabold">
                    {section.title}
                  </h2>
                )}
                {section.subtitle && (
                  <p style={{ color: theme.mutedText }} className="text-xs sm:text-sm">
                    {section.subtitle}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
                {section.steps.map((step, idx) => (
                  <div
                    key={idx}
                    style={{ backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radiusVal }}
                    className="p-5 sm:p-6 border space-y-2.5 text-center md:text-start"
                  >
                    <span
                      style={{ backgroundColor: theme.primary, color: theme.primaryText, borderRadius: '9999px' }}
                      className="inline-flex items-center justify-center px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider"
                    >
                      {customCopy.orderStepPrefix} {idx + 1}
                    </span>
                    <h3 style={headingStyle} className="text-base sm:text-lg font-extrabold">
                      {step.title}
                    </h3>
                    <p style={{ color: theme.mutedText }} className="text-xs sm:text-sm leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'testimonials':
        return (
          <section key={section.id} className={`w-full px-4 sm:px-6 lg:px-10 ${sectionPadY}`}>
            <div className="max-w-6xl mx-auto space-y-6">
              {section.title && (
                <h2 style={headingStyle} className="text-center text-2xl sm:text-3xl font-extrabold">
                  {section.title}
                </h2>
              )}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
                {section.items.map((item, idx) => (
                  <blockquote key={idx} style={cardSurfaceStyle} className="p-5 sm:p-6 space-y-3 border">
                    <div className="flex items-center gap-0.5" style={{ color: theme.accent }}>
                      {Array.from({ length: item.rating || 5 }).map((_, s) => (
                        <Star key={s} className="w-4 h-4 fill-current" />
                      ))}
                    </div>
                    <p className="text-sm leading-relaxed">“{item.quote}”</p>
                    <footer className="text-xs font-bold pt-1">
                      <span>{item.author}</span>
                      {item.location && (
                        <span style={{ color: theme.mutedText }} className="font-medium">
                          {' '}· {item.location}
                        </span>
                      )}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </section>
        );

      case 'faq':
        return (
          <section key={section.id} className={`w-full px-4 sm:px-6 lg:px-10 ${sectionPadY}`}>
            <div className="max-w-3xl mx-auto space-y-5">
              <h2 style={headingStyle} className="text-center text-2xl sm:text-3xl font-extrabold">
                {section.title || customCopy.faqTitle}
              </h2>
              <div className="space-y-2.5">
                {section.items.map((item, idx) => {
                  const open = openFaqIdx === idx;
                  return (
                    <div
                      key={idx}
                      style={{ backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radiusVal }}
                      className="border overflow-hidden"
                    >
                      <button
                        type="button"
                        data-ai-target={`btn-csf-faq-${section.id}-${idx}`}
                        data-ai-action={`Toggle FAQ answer: ${item.question}`}
                        aria-expanded={open}
                        onClick={() => setOpenFaqIdx(open ? null : idx)}
                        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-start text-sm font-bold cursor-pointer"
                      >
                        <span>{item.question}</span>
                        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                      </button>
                      {open && (
                        <div style={{ color: theme.mutedText }} className="px-5 pb-4 text-xs sm:text-sm leading-relaxed">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'cta_banner':
        return (
          <section
            key={section.id}
            style={{ backgroundColor: section.bg || theme.primary, color: section.textColor || theme.primaryText }}
            className="w-full px-4 sm:px-6 lg:px-10 py-12 sm:py-16 text-center"
          >
            <div className="max-w-2xl mx-auto space-y-4">
              <h2 style={headingStyle} className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                {section.headline}
              </h2>
              {section.subtitle && (
                <p className="text-sm sm:text-base opacity-85">{section.subtitle}</p>
              )}
              <button
                type="button"
                data-ai-target={`btn-csf-cta-${section.id}`}
                data-ai-action={section.buttonText}
                onClick={() => (section.action === 'scroll_catalog' ? scrollToCatalog() : openWhatsAppDirect())}
                style={{ backgroundColor: theme.accent, color: theme.accentText, borderRadius: btnRadiusVal }}
                className="px-7 py-3.5 text-sm font-extrabold shadow-lg cursor-pointer hover:opacity-95 active:scale-95 transition-all inline-flex items-center gap-2"
              >
                {section.action !== 'scroll_catalog' && <WhatsAppIcon />}
                <span>{section.buttonText}</span>
              </button>
            </div>
          </section>
        );

      case 'custom_footer':
        return (
          <footer
            key={section.id}
            style={{ backgroundColor: theme.footerBg, color: theme.footerText }}
            className="mt-auto w-full px-4 sm:px-6 lg:px-10 pt-10 pb-8 text-xs"
          >
            <div className="max-w-6xl mx-auto space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <p style={headingStyle} className="text-base font-extrabold">
                    {store.name}
                  </p>
                  {section.about && <p className="opacity-80 leading-relaxed">{section.about}</p>}
                  {section.licenseText && (
                    <p className="inline-block px-2.5 py-1 rounded bg-white/10 font-bold text-[11px]">
                      {section.licenseText}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5 opacity-85">
                  {section.address && <p>{section.address}</p>}
                  {section.contactPhone && <p>WhatsApp: +{normalizePhone(section.contactPhone) || section.contactPhone}</p>}
                  {section.contactEmail && <p>{section.contactEmail}</p>}
                  {section.instagramHandle && <p>Instagram: {section.instagramHandle}</p>}
                </div>
                <div className="space-y-2 opacity-85 md:text-end">
                  {section.policyNote && <p>{section.policyNote}</p>}
                  {!previewMode && (
                    <div className="flex md:justify-end pt-1">
                      <label className="grid gap-1">
                        <span className="sr-only">{copy.storeLanguage}</span>
                        <select
                          aria-label={copy.storeLanguage}
                          className="min-h-9 rounded-lg border border-white/25 bg-black/25 px-3 text-xs font-bold text-white"
                          value={locale}
                          onChange={(event) => onLocaleChange(event.target.value as SupportedLanguage)}
                        >
                          {LANGUAGES.map((language) => (
                            <option key={language.code} value={language.code} lang={language.code} className="text-slate-900">
                              {language.nativeName}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              </div>
              <div className="border-t border-white/15 pt-4 flex flex-wrap items-center justify-center gap-2 opacity-75">
                <span>{copy.powered}</span>
                <Link
                  href="/"
                  data-ai-target="nav-csf-powered-home"
                  data-ai-action="Go to KadaLink Home page"
                  className="font-bold underline-offset-2 hover:underline"
                >
                  KadaLink
                </Link>
                {!previewMode && !canManage && (
                  <>
                    <span>·</span>
                    <Link
                      href={`/dashboard?store=${encodeURIComponent(store.slug)}`}
                      data-ai-target="nav-csf-owner-edit"
                      data-ai-action={`Sign in and edit ${store.name} in dashboard`}
                      className="hover:underline"
                    >
                      {copy.signInToEdit}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </footer>
        );

      default:
        return null;
    }
  };

  const chatControl =
    'pointer-events-auto flex items-center justify-center gap-2 rounded-full bg-[#25D366] hover:bg-[#20ba59] active:scale-95 text-white shadow-xl hover:shadow-2xl transition-all duration-200 h-12 w-12 sm:h-auto sm:w-auto p-3 sm:px-4 sm:py-2.5 border border-white/20';

  return (
    <div
      lang={locale}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      data-ai-target="page-custom-storefront"
      data-custom-preset={design.preset || 'custom'}
      style={cssVars}
      className={`${previewMode ? 'min-h-[460px] w-full max-w-full rounded-xl sm:rounded-2xl overflow-x-clip overflow-y-hidden border border-slate-200 shadow-inner relative' : 'min-h-screen w-full max-w-full pb-28 sm:pb-24 overflow-x-clip'} flex flex-col`}
    >
      {/* Seller Owner Bar (with 1-tap Switch to Default!) */}
      {canManage && !previewMode && !ownerBarDismissed && (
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
              data-ai-target="btn-csf-hide-owner-bar"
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

      {/* Optional Announcement Bar */}
      {announcement && announcement.type === 'announcement_bar' && (
        <div
          style={{
            backgroundColor: announcement.bg || theme.accent,
            color: announcement.textColor || theme.accentText
          }}
          className="w-full px-3 py-2 text-center text-[11px] sm:text-xs font-bold tracking-wide"
        >
          <span>{announcement.text}</span>
          {announcement.subtext && <span className="opacity-85"> · {announcement.subtext}</span>}
        </div>
      )}

      {testOrder && !previewMode && (
        <p className="bg-amber-50 px-4 py-2 text-center text-sm font-semibold text-amber-900">{copy.test}</p>
      )}

      {/* Brand Header */}
      <header
        style={{ backgroundColor: theme.headerBg, color: theme.headerText, borderColor: 'rgba(128,128,128,0.18)' }}
        className="w-full px-4 sm:px-6 lg:px-10 py-3.5 border-b sticky top-0 z-30 backdrop-blur-md"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            data-ai-target="btn-csf-brand-top"
            data-ai-action={`Scroll to top of ${store.name}`}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer text-start"
          >
            {sanitizeSafeUrl(store.logoUrl) ? (
              <img
                src={sanitizeSafeUrl(store.logoUrl)}
                alt={store.name}
                className="w-9 h-9 rounded-xl object-cover border border-white/20 shrink-0"
              />
            ) : (
              <div
                style={{ backgroundColor: theme.accent, color: theme.accentText }}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-extrabold shrink-0"
              >
                {(store.name || 'S').charAt(0).toUpperCase()}
              </div>
            )}
            <span style={headingStyle} className="text-base sm:text-lg font-extrabold tracking-tight truncate">
              {store.name}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-ai-target="btn-csf-header-shop"
              data-ai-action="Scroll to product catalog"
              onClick={scrollToCatalog}
              className="hidden sm:inline-flex px-3.5 py-1.5 text-xs font-bold rounded-full border border-current/25 hover:opacity-80 cursor-pointer"
            >
              {customCopy.shopNow}
            </button>
            <button
              type="button"
              data-ai-target="btn-csf-header-cart"
              data-ai-action="Open shopping cart drawer"
              onClick={() => onOpenCart?.()}
              style={accentBtnStyle}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold cursor-pointer hover:opacity-90"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{totalCartCount}</span>
              {totalCartCount > 0 && (
                <span className="hidden sm:inline">· {money(cartSubtotal)}</span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Composable Custom Sections */}
      <main className="flex-1 w-full flex flex-col">
        {bodySections.map((section) => renderSection(section))}
      </main>

      {/* Fallback minimal footer if custom_footer was omitted */}
      {!hasCustomFooter && (
        <footer
          style={{ backgroundColor: theme.footerBg, color: theme.footerText }}
          className="mt-auto py-6 px-4 text-center text-xs space-y-2"
        >
          <div className="flex flex-wrap items-center justify-center gap-2 opacity-80">
            <span>{copy.powered}</span>
            <Link
              href="/"
              data-ai-target="nav-csf-powered-home"
              data-ai-action="Go to KadaLink Home page"
              className="font-bold hover:underline"
            >
              KadaLink
            </Link>
          </div>
        </footer>
      )}

      {/* Mandatory host-DOM trust & report bar (always rendered even if custom_footer is customized) */}
      <StoreReportBar
        storeSlug={store.slug}
        storeName={store.name}
        locale={locale}
        variant="bar"
        previewMode={previewMode}
      />

      {/* Flush Native Floating WhatsApp + View Cart Bar */}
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
              className="pointer-events-auto max-w-full rounded-xl border bg-white p-3 text-sm text-slate-900 shadow-xl"
              role="status"
            >
              {copy.test}
            </p>
          )}

          {(phone || previewMode) &&
            (testOrder || previewMode ? (
              <button
                type="button"
                data-ai-target="btn-csf-whatsapp-chat"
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
                data-ai-target="link-csf-whatsapp-chat"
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
              data-ai-target="btn-csf-view-cart"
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
          )}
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
