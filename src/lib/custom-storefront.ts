import type { Product, Store } from '@/types';

export type StorefrontMode = 'default' | 'custom';

export type CustomPresetId = 'bold-d2c' | 'organic-direct' | 'luxury-editorial' | 'minimal-artisan';

export type CustomFontPreset =
  | 'modern-sans'
  | 'editorial-serif'
  | 'bold-street'
  | 'warm-organic'
  | 'minimal-mono';

export type CustomRadiusPreset = 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'pill';

export type CustomCardStyle = 'elevated' | 'bordered' | 'minimal' | 'glass' | 'editorial';

export type CustomButtonStyle = 'solid' | 'outline' | 'pill' | 'sharp';

export type CustomDensity = 'compact' | 'comfortable' | 'airy';

export type CustomImageAspect = '1:1' | '4:5' | '3:4' | '4:3' | '16:9';

export type CustomImageFit = 'cover' | 'contain';

export type CustomFocalPoint = 'center' | 'top' | 'bottom' | 'left' | 'right';

export type CustomImagePadding = 'none' | 'sm' | 'md';

export type CustomImageFilter = 'none' | 'warm' | 'crisp' | 'vivid' | 'editorial';

export type CustomHoverEffect = 'zoom' | 'lift' | 'none';

export type CustomSectionIcon =
  | 'shield'
  | 'leaf'
  | 'truck'
  | 'award'
  | 'sparkles'
  | 'heart'
  | 'clock'
  | 'check'
  | 'star'
  | 'flame'
  | 'bag'
  | 'phone';

export interface CustomImageStyle {
  aspectRatio: CustomImageAspect;
  fit: CustomImageFit;
  focalPoint: CustomFocalPoint;
  imageBg: string;
  padding: CustomImagePadding;
  filter: CustomImageFilter;
  hoverEffect: CustomHoverEffect;
}

export interface ProductImageOverride {
  fit?: CustomImageFit;
  focalPoint?: CustomFocalPoint;
  aspectRatio?: CustomImageAspect;
  imageBg?: string;
  padding?: CustomImagePadding;
  badge?: string;
  compareAtPrice?: number;
}

export interface CustomStorefrontTheme {
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  mutedText: string;
  primary: string;
  primaryText: string;
  accent: string;
  accentText: string;
  border: string;
  headerBg: string;
  headerText: string;
  footerBg: string;
  footerText: string;
  fontPreset: CustomFontPreset;
  radius: CustomRadiusPreset;
  cardStyle: CustomCardStyle;
  buttonStyle: CustomButtonStyle;
  density: CustomDensity;
  imageStyle: CustomImageStyle;
}

export interface CustomSectionBase {
  id: string;
  enabled?: boolean;
}

export interface AnnouncementBarSection extends CustomSectionBase {
  type: 'announcement_bar';
  text: string;
  subtext?: string;
  bg?: string;
  textColor?: string;
}

export interface HeroSection extends CustomSectionBase {
  type: 'hero';
  variant: 'full-bleed' | 'split' | 'centered' | 'editorial-banner';
  eyebrow?: string;
  headline: string;
  subtitle?: string;
  ctaText?: string;
  ctaAction?: 'scroll_catalog' | 'whatsapp';
  secondaryCtaText?: string;
  imageUrl?: string;
  imageFit?: CustomImageFit;
  focalPoint?: CustomFocalPoint;
  overlayOpacity?: number;
  statBadge?: string;
}

export interface PromoBannerSection extends CustomSectionBase {
  type: 'promo_banner';
  badge?: string;
  headline: string;
  subtext?: string;
  highlightPill?: string;
  bg?: string;
  textColor?: string;
  ctaText?: string;
}

export interface TrustBadgesSection extends CustomSectionBase {
  type: 'trust_badges';
  title?: string;
  style?: 'strip' | 'cards';
  items: Array<{ icon: CustomSectionIcon; label: string; sublabel?: string }>;
}

export interface CategoryShowcaseSection extends CustomSectionBase {
  type: 'category_showcase';
  title?: string;
  subtitle?: string;
  items: Array<{
    title: string;
    subtitle?: string;
    category: string;
    imageUrl?: string;
    imageFit?: CustomImageFit;
    imageBg?: string;
  }>;
}

export interface ProductGridSection extends CustomSectionBase {
  type: 'product_grid';
  title?: string;
  subtitle?: string;
  columns?: 2 | 3 | 4;
  cardVariant?: 'standard' | 'editorial' | 'compact-list' | 'showcase';
  showSearch?: boolean;
  showCategoryTabs?: boolean;
  showDescription?: boolean;
  showUnit?: boolean;
  categoryFilter?: string;
}

export interface BrandStorySection extends CustomSectionBase {
  type: 'brand_story';
  eyebrow?: string;
  title: string;
  body: string;
  bullets?: string[];
  imageUrl?: string;
  imagePosition?: 'left' | 'right';
  imageFit?: CustomImageFit;
  aspectRatio?: CustomImageAspect;
  ctaText?: string;
}

export interface FeatureGridSection extends CustomSectionBase {
  type: 'feature_grid';
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  style?: 'cards' | 'minimal' | 'bordered';
  items: Array<{ icon: CustomSectionIcon; title: string; description: string }>;
}

export interface GallerySection extends CustomSectionBase {
  type: 'gallery';
  title?: string;
  subtitle?: string;
  columns?: 2 | 3 | 4;
  aspectRatio?: CustomImageAspect;
  items: Array<{ imageUrl: string; caption?: string; fit?: CustomImageFit }>;
}

export interface HowToOrderSection extends CustomSectionBase {
  type: 'how_to_order';
  title?: string;
  subtitle?: string;
  steps: Array<{ title: string; description: string }>;
}

export interface TestimonialsSection extends CustomSectionBase {
  type: 'testimonials';
  title?: string;
  items: Array<{ quote: string; author: string; location?: string; rating?: number }>;
}

export interface FaqSection extends CustomSectionBase {
  type: 'faq';
  title?: string;
  items: Array<{ question: string; answer: string }>;
}

export interface CtaBannerSection extends CustomSectionBase {
  type: 'cta_banner';
  headline: string;
  subtitle?: string;
  buttonText: string;
  action?: 'whatsapp' | 'scroll_catalog';
  bg?: string;
  textColor?: string;
}

export interface CustomFooterSection extends CustomSectionBase {
  type: 'custom_footer';
  about?: string;
  address?: string;
  licenseText?: string;
  contactPhone?: string;
  contactEmail?: string;
  instagramHandle?: string;
  policyNote?: string;
}

export type CustomStorefrontSection =
  | AnnouncementBarSection
  | HeroSection
  | PromoBannerSection
  | TrustBadgesSection
  | CategoryShowcaseSection
  | ProductGridSection
  | BrandStorySection
  | FeatureGridSection
  | GallerySection
  | HowToOrderSection
  | TestimonialsSection
  | FaqSection
  | CtaBannerSection
  | CustomFooterSection;

export interface CustomStorefrontCode {
  html: string;
  css?: string;
  js?: string;
}

export interface CustomStorefrontDesign {
  version: 1;
  kind?: 'structured' | 'code';
  preset?: CustomPresetId;
  name: string;
  updatedAt: string;
  theme: CustomStorefrontTheme;
  sections: CustomStorefrontSection[];
  productImageStyles?: Record<string, ProductImageOverride>;
  customCode?: CustomStorefrontCode;
}

export const CUSTOM_CODE_LIMITS = {
  htmlBytes: 140_000,
  cssBytes: 60_000,
  jsBytes: 60_000,
  totalBytes: 200_000,
  historyTotalBytes: 600_000
} as const;

export const KADALINK_BRIDGE_DOCS = {
  overview:
    'Use publish_custom_website to clone or create ANY completely custom website layout using HTML, CSS, and vanilla JS. It renders inside a secure zero-trust sandboxed iframe (unique opaque origin, no access to KadaLink cookies/APIs) while staying 100% wired to KadaLink’s real cart and WhatsApp checkout.',
  limits: {
    maxHtmlBytes: CUSTOM_CODE_LIMITS.htmlBytes,
    maxCssBytes: CUSTOM_CODE_LIMITS.cssBytes,
    maxJsBytes: CUSTOM_CODE_LIMITS.jsBytes,
    maxTotalBytes: CUSTOM_CODE_LIMITS.totalBytes
  },
  liveDataGlobal:
    'window.KADALINK_STORE = { slug, name, tagline, description, currency, locale, whatsappNumber, logoUrl, bannerUrl, deliverySettings, products: [{ id, name, description, price, formattedPrice, unit, category, imageUrl, inStock }] } (all imageUrl values are already absolute HTTPS URLs so images render perfectly inside the sandbox).',
  declarativeAttributes: [
    'data-kadalink-add="<productId or exact product name>" (optional data-kadalink-qty="1")',
    'data-kadalink-inc="<productId or exact product name>"',
    'data-kadalink-dec="<productId or exact product name>"',
    'data-kadalink-open-cart',
    'data-kadalink-whatsapp (optional data-kadalink-message="...")',
    'data-kadalink-cart-count (auto-updated with live cart item count)',
    'data-kadalink-cart-subtotal (auto-updated with live formatted subtotal)',
    'data-kadalink-product-qty="<productId or exact product name>" (auto-updated with live qty)'
  ],
  jsSdk: [
    'window.KadaLink.addToCart(productIdOrName, qty = 1)',
    'window.KadaLink.updateQuantity(productIdOrName, qty)',
    'window.KadaLink.openCart()',
    'window.KadaLink.openWhatsApp(customMessage?)',
    'window.KadaLink.getCart() // returns { count, subtotal, formattedSubtotal, items }',
    'window.KadaLink.onCartChange((cart) => { ... })'
  ],
  tips: [
    'Render products dynamically from window.KADALINK_STORE.products so future price/stock edits update automatically without republishing HTML.',
    'Style images with object-fit: cover for lifestyle/fashion/bags or object-fit: contain + clean padding/background for product pouches/boxes so labels never clip.',
    'Always design mobile-first (360px+) with zero horizontal scroll; Google Fonts (<link> or @import) and https:// images are allowed.'
  ]
};

export interface CustomStorefrontRevision {
  id: string;
  savedAt: string;
  name: string;
  design: CustomStorefrontDesign;
}

export const CUSTOM_SECTION_TYPES = [
  'announcement_bar',
  'hero',
  'promo_banner',
  'trust_badges',
  'category_showcase',
  'product_grid',
  'brand_story',
  'feature_grid',
  'gallery',
  'how_to_order',
  'testimonials',
  'faq',
  'cta_banner',
  'custom_footer'
] as const;

export const CUSTOM_FONT_PRESETS = [
  'modern-sans',
  'editorial-serif',
  'bold-street',
  'warm-organic',
  'minimal-mono'
] as const;

export const CUSTOM_ICON_NAMES = [
  'shield',
  'leaf',
  'truck',
  'award',
  'sparkles',
  'heart',
  'clock',
  'check',
  'star',
  'flame',
  'bag',
  'phone'
] as const;

export const FONT_PRESET_CONFIG: Record<
  CustomFontPreset,
  { label: string; headingFont: string; bodyFont: string; googleFontsUrl: string }
> = {
  'modern-sans': {
    label: 'Modern Sans (Plus Jakarta Sans)',
    headingFont: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
    bodyFont: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap'
  },
  'editorial-serif': {
    label: 'Editorial Serif (Playfair Display + Inter)',
    headingFont: '"Playfair Display", Georgia, serif',
    bodyFont: '"Inter", system-ui, -apple-system, sans-serif',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@500;600;700;800&display=swap'
  },
  'bold-street': {
    label: 'Bold Street D2C (Syne + Space Grotesk)',
    headingFont: '"Syne", "Space Grotesk", system-ui, sans-serif',
    bodyFont: '"Space Grotesk", system-ui, -apple-system, sans-serif',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Syne:wght@600;700;800&display=swap'
  },
  'warm-organic': {
    label: 'Warm Organic (Fraunces + DM Sans)',
    headingFont: '"Fraunces", Georgia, serif',
    bodyFont: '"DM Sans", system-ui, -apple-system, sans-serif',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Fraunces:wght@500;600;700;800&display=swap'
  },
  'minimal-mono': {
    label: 'Minimal Mono (Space Mono + Inter)',
    headingFont: '"Space Mono", ui-monospace, monospace',
    bodyFont: '"Inter", system-ui, -apple-system, sans-serif',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap'
  }
};

export const CUSTOM_STOREFRONT_PRESETS: Record<
  CustomPresetId,
  { id: CustomPresetId; name: string; styleHint: string; bestFor: string }
> = {
  'bold-d2c': {
    id: 'bold-d2c',
    name: 'Bold Street D2C',
    styleHint: 'High-energy full-bleed hero, crisp 4:5 editorial cards, bold typography & lookbook gallery (Jumping Cliff style).',
    bestFor: 'Bags, streetwear, sneakers, lifestyle, accessories & youth brands'
  },
  'organic-direct': {
    id: 'organic-direct',
    name: 'Organic Direct & Bundles',
    styleHint: 'Warm natural palette, split hero, promo bundle banner, trust badges, unclipped contain pouch cards, how-to-order & FAQ (Mama Leeba style).',
    bestFor: 'Baby food, spices, pickles, organic powders, wellness, honey & homemade goods'
  },
  'luxury-editorial': {
    id: 'luxury-editorial',
    name: 'Luxury Editorial',
    styleHint: 'Champagne ivory canvas, antique gold accents, refined serif headings & spacious 3:4 portrait lookbook framing.',
    bestFor: 'Sarees, bridal jewelry, abayas, luxury boutiques, fragrances & fine art'
  },
  'minimal-artisan': {
    id: 'minimal-artisan',
    name: 'Minimal Artisan',
    styleHint: 'Clean gallery white, crisp hairline borders, balanced spacing & focused monochrome-plus-emerald palette.',
    bestFor: 'Ceramics, home decor, specialty coffee, bakeries, crafts & independent makers'
  }
};

const VALID_PRESETS = new Set<CustomPresetId>(['bold-d2c', 'organic-direct', 'luxury-editorial', 'minimal-artisan']);
const VALID_FONTS = new Set<CustomFontPreset>(CUSTOM_FONT_PRESETS);
const VALID_RADII = new Set<CustomRadiusPreset>(['none', 'sm', 'md', 'lg', 'xl', 'pill']);
const VALID_CARD_STYLES = new Set<CustomCardStyle>(['elevated', 'bordered', 'minimal', 'glass', 'editorial']);
const VALID_BUTTON_STYLES = new Set<CustomButtonStyle>(['solid', 'outline', 'pill', 'sharp']);
const VALID_DENSITIES = new Set<CustomDensity>(['compact', 'comfortable', 'airy']);
const VALID_ASPECTS = new Set<CustomImageAspect>(['1:1', '4:5', '3:4', '4:3', '16:9']);
const VALID_FITS = new Set<CustomImageFit>(['cover', 'contain']);
const VALID_FOCALS = new Set<CustomFocalPoint>(['center', 'top', 'bottom', 'left', 'right']);
const VALID_PADDINGS = new Set<CustomImagePadding>(['none', 'sm', 'md']);
const VALID_FILTERS = new Set<CustomImageFilter>(['none', 'warm', 'crisp', 'vivid', 'editorial']);
const VALID_HOVERS = new Set<CustomHoverEffect>(['zoom', 'lift', 'none']);
const VALID_ICONS = new Set<CustomSectionIcon>(CUSTOM_ICON_NAMES);

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB_COLOR_RE = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i;

export function sanitizeCssColor(input: unknown, fallback: string): string {
  if (typeof input !== 'string') return fallback;
  const trimmed = input.trim();
  if (HEX_COLOR_RE.test(trimmed) || RGB_COLOR_RE.test(trimmed)) return trimmed;
  return fallback;
}

/** Pure client-safe URL sanitizer (no Node built-ins). Allows https://, http://, /images/, /api/media/. */
export function sanitizeSafeUrl(input: unknown, fallback = ''): string {
  if (typeof input !== 'string') return fallback;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 2048) return fallback;
  if (trimmed.startsWith('/images/') || trimmed.startsWith('/api/media/')) {
    if (trimmed.includes('..') || /[\s"'<>\\]/.test(trimmed)) return fallback;
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function clampStr(input: unknown, maxLen: number, fallback = ''): string {
  if (typeof input !== 'string') return fallback;
  const trimmed = input.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function clampOptStr(input: unknown, maxLen: number): string | undefined {
  if (typeof input !== 'string') return undefined;
  const trimmed = input.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

function pickEnum<T extends string>(val: unknown, allowed: Set<T>, fallback: T): T {
  return typeof val === 'string' && allowed.has(val as T) ? (val as T) : fallback;
}

function pickOptEnum<T extends string>(val: unknown, allowed: Set<T>): T | undefined {
  return typeof val === 'string' && allowed.has(val as T) ? (val as T) : undefined;
}

function safeId(input: unknown, fallback: string): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return cleaned || fallback;
}

function pickStoreImages(store: Pick<Store, 'bannerUrl' | 'logoUrl' | 'products'>): string[] {
  const urls: string[] = [];
  if (store.bannerUrl) urls.push(sanitizeSafeUrl(store.bannerUrl));
  for (const p of store.products || []) {
    const u = sanitizeSafeUrl(p.imageUrl);
    if (u && !urls.includes(u)) urls.push(u);
  }
  if (store.logoUrl) {
    const l = sanitizeSafeUrl(store.logoUrl);
    if (l && !urls.includes(l)) urls.push(l);
  }
  return urls.filter(Boolean);
}

function uniqueCategories(products: Product[]): string[] {
  const out: string[] = [];
  for (const p of products || []) {
    const cat = (p.category || '').trim();
    if (cat && !out.includes(cat)) out.push(cat);
  }
  return out;
}

export function getDefaultThemeForPreset(preset: CustomPresetId): CustomStorefrontTheme {
  switch (preset) {
    case 'bold-d2c':
      return {
        bg: '#FFFFFF',
        surface: '#FFFFFF',
        surfaceAlt: '#F4F5F7',
        text: '#0B0D12',
        mutedText: '#525866',
        primary: '#0B0D12',
        primaryText: '#FFFFFF',
        accent: '#FF4D2D',
        accentText: '#FFFFFF',
        border: '#E5E7EB',
        headerBg: '#0B0D12',
        headerText: '#FFFFFF',
        footerBg: '#0B0D12',
        footerText: '#E5E7EB',
        fontPreset: 'bold-street',
        radius: 'md',
        cardStyle: 'editorial',
        buttonStyle: 'sharp',
        density: 'comfortable',
        imageStyle: {
          aspectRatio: '4:5',
          fit: 'cover',
          focalPoint: 'center',
          imageBg: '#F4F5F7',
          padding: 'none',
          filter: 'crisp',
          hoverEffect: 'zoom'
        }
      };
    case 'organic-direct':
      return {
        bg: '#FAF6EE',
        surface: '#FFFFFF',
        surfaceAlt: '#F3ECE0',
        text: '#1D2B24',
        mutedText: '#5C6B62',
        primary: '#1F4B3B',
        primaryText: '#FFFFFF',
        accent: '#C97A2B',
        accentText: '#FFFFFF',
        border: '#E5DAC8',
        headerBg: '#1F4B3B',
        headerText: '#FAF6EE',
        footerBg: '#17372B',
        footerText: '#ECE4D6',
        fontPreset: 'warm-organic',
        radius: 'xl',
        cardStyle: 'bordered',
        buttonStyle: 'pill',
        density: 'comfortable',
        imageStyle: {
          aspectRatio: '1:1',
          fit: 'contain',
          focalPoint: 'center',
          imageBg: '#F3ECE0',
          padding: 'sm',
          filter: 'warm',
          hoverEffect: 'lift'
        }
      };
    case 'luxury-editorial':
      return {
        bg: '#FBF8F3',
        surface: '#FFFFFF',
        surfaceAlt: '#F4EDE3',
        text: '#141414',
        mutedText: '#6B6258',
        primary: '#141414',
        primaryText: '#FBF8F3',
        accent: '#A67C52',
        accentText: '#FFFFFF',
        border: '#E5DACB',
        headerBg: '#141414',
        headerText: '#FBF8F3',
        footerBg: '#11100E',
        footerText: '#E8DFD3',
        fontPreset: 'editorial-serif',
        radius: 'none',
        cardStyle: 'minimal',
        buttonStyle: 'sharp',
        density: 'airy',
        imageStyle: {
          aspectRatio: '3:4',
          fit: 'cover',
          focalPoint: 'top',
          imageBg: '#F4EDE3',
          padding: 'none',
          filter: 'editorial',
          hoverEffect: 'zoom'
        }
      };
    case 'minimal-artisan':
    default:
      return {
        bg: '#FAFAFA',
        surface: '#FFFFFF',
        surfaceAlt: '#F1F5F9',
        text: '#111827',
        mutedText: '#64748B',
        primary: '#111827',
        primaryText: '#FFFFFF',
        accent: '#059669',
        accentText: '#FFFFFF',
        border: '#E2E8F0',
        headerBg: '#FFFFFF',
        headerText: '#111827',
        footerBg: '#0F172A',
        footerText: '#E2E8F0',
        fontPreset: 'minimal-mono',
        radius: 'sm',
        cardStyle: 'bordered',
        buttonStyle: 'solid',
        density: 'comfortable',
        imageStyle: {
          aspectRatio: '1:1',
          fit: 'cover',
          focalPoint: 'center',
          imageBg: '#F1F5F9',
          padding: 'none',
          filter: 'none',
          hoverEffect: 'lift'
        }
      };
  }
}

export function buildPresetDesign(
  preset: CustomPresetId,
  store: Pick<Store, 'name' | 'tagline' | 'description' | 'whatsappNumber' | 'bannerUrl' | 'logoUrl' | 'products' | 'deliverySettings'>
): CustomStorefrontDesign {
  const theme = getDefaultThemeForPreset(preset);
  const imgs = pickStoreImages(store);
  const heroImg = sanitizeSafeUrl(store.bannerUrl) || imgs[0] || '';
  const storyImg = imgs[1] || imgs[0] || '';
  const cats = uniqueCategories(store.products);
  const storeName = store.name || 'Our Store';
  const tagline = store.tagline || 'Handpicked quality delivered directly via WhatsApp.';
  const description = store.description || `${storeName} brings curated everyday essentials straight to your door. Browse our collection and order seamlessly on WhatsApp.`;
  const now = new Date().toISOString();

  if (preset === 'bold-d2c') {
    const sections: CustomStorefrontSection[] = [
      {
        id: 'sec-announce',
        type: 'announcement_bar',
        text: store.deliverySettings?.deliveryNotes || 'Express dispatch · Direct WhatsApp ordering · 100% genuine',
        bg: '#FF4D2D',
        textColor: '#FFFFFF'
      },
      {
        id: 'sec-hero',
        type: 'hero',
        variant: 'full-bleed',
        eyebrow: `#${storeName.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 14) || 'NEWDROP'}`,
        headline: storeName,
        subtitle: tagline,
        ctaText: 'Shop the Drop',
        ctaAction: 'scroll_catalog',
        secondaryCtaText: 'Chat on WhatsApp',
        imageUrl: heroImg,
        imageFit: 'cover',
        focalPoint: 'center',
        overlayOpacity: 0.48,
        statBadge: `${store.products.length}+ Live Drops`
      }
    ];

    if (cats.length > 0) {
      sections.push({
        id: 'sec-cats',
        type: 'category_showcase',
        title: 'Shop by Vibe',
        subtitle: 'Explore curated collections made for everyday energy.',
        items: cats.slice(0, 4).map((cat) => {
          const match = store.products.find((p) => (p.category || '').trim() === cat && p.imageUrl);
          return {
            title: cat,
            subtitle: 'Explore drop',
            category: cat,
            imageUrl: sanitizeSafeUrl(match?.imageUrl || heroImg),
            imageFit: 'cover',
            imageBg: '#F4F5F7'
          };
        })
      });
    }

    sections.push(
      {
        id: 'sec-catalog',
        type: 'product_grid',
        title: 'Featured Drops',
        subtitle: 'Tap to add to bag — instant WhatsApp checkout, zero logins.',
        columns: 3,
        cardVariant: 'editorial',
        showSearch: true,
        showCategoryTabs: cats.length > 1,
        showDescription: false,
        showUnit: true
      },
      {
        id: 'sec-story',
        type: 'brand_story',
        eyebrow: 'THE VIBE',
        title: `Built to stand out with ${storeName}.`,
        body: description,
        bullets: ['Fast WhatsApp order confirmation', 'Curated quality & standout design', 'Easy repeat ordering'],
        imageUrl: storyImg,
        imagePosition: 'right',
        imageFit: 'cover',
        aspectRatio: '4:5',
        ctaText: 'Browse Collection'
      },
      {
        id: 'sec-features',
        type: 'feature_grid',
        eyebrow: 'WHY US',
        title: 'Designed for everyday movement',
        style: 'bordered',
        items: [
          { icon: 'flame', title: 'Bold Craftsmanship', description: 'Distinctive designs built to turn heads everywhere you go.' },
          { icon: 'truck', title: 'Swift Dispatch', description: 'Quick order confirmation and smooth doorstep delivery updates.' },
          { icon: 'shield', title: 'Quality Guaranteed', description: 'Checked carefully before packing so every drop arrives fresh.' }
        ]
      }
    );

    if (imgs.length >= 2) {
      sections.push({
        id: 'sec-gallery',
        type: 'gallery',
        title: 'Lookbook',
        subtitle: `In focus from ${storeName}`,
        columns: imgs.length >= 4 ? 4 : Math.min(3, Math.max(2, imgs.length)) as 2 | 3 | 4,
        aspectRatio: '4:5',
        items: imgs.slice(0, 6).map((url, idx) => ({
          imageUrl: url,
          caption: store.products[idx]?.name || undefined,
          fit: 'cover'
        }))
      });
    }

    sections.push(
      {
        id: 'sec-cta',
        type: 'cta_banner',
        headline: 'Ready to grab your favourite?',
        subtitle: 'Add to bag and send your order straight to us on WhatsApp.',
        buttonText: 'Order on WhatsApp',
        action: 'whatsapp',
        bg: '#0B0D12',
        textColor: '#FFFFFF'
      },
      {
        id: 'sec-footer',
        type: 'custom_footer',
        about: tagline,
        contactPhone: store.whatsappNumber,
        policyNote: 'Orders are confirmed directly over WhatsApp chat.'
      }
    );

    return {
      version: 1,
      preset,
      name: `${storeName} — Bold D2C`,
      updatedAt: now,
      theme,
      sections,
      productImageStyles: {}
    };
  }

  if (preset === 'organic-direct') {
    const sections: CustomStorefrontSection[] = [
      {
        id: 'sec-announce',
        type: 'announcement_bar',
        text: store.deliverySettings?.deliveryNotes || '100% Pure & Natural · Direct WhatsApp ordering',
        bg: '#C97A2B',
        textColor: '#FFFFFF'
      },
      {
        id: 'sec-hero',
        type: 'hero',
        variant: 'split',
        eyebrow: 'PURE & WHOLESOME',
        headline: storeName,
        subtitle: tagline,
        ctaText: 'Explore Products',
        ctaAction: 'scroll_catalog',
        secondaryCtaText: 'Order on WhatsApp',
        imageUrl: heroImg,
        imageFit: 'contain',
        focalPoint: 'center',
        statBadge: 'Trusted Direct Store'
      },
      {
        id: 'sec-promo',
        type: 'promo_banner',
        badge: 'DIRECT ORDER SAVINGS',
        headline: 'Bundle your favourites & order in one WhatsApp message',
        subtext: 'Add multiple items to your cart and ask about combo savings directly on chat.',
        highlightPill: 'No Login Needed',
        bg: '#1F4B3B',
        textColor: '#FAF6EE',
        ctaText: 'Build Your Basket'
      },
      {
        id: 'sec-trust',
        type: 'trust_badges',
        style: 'strip',
        items: [
          { icon: 'leaf', label: '100% Natural', sublabel: 'Carefully sourced' },
          { icon: 'shield', label: 'Quality Checked', sublabel: 'Fresh small batches' },
          { icon: 'truck', label: 'Direct Dispatch', sublabel: 'Packed with care' },
          { icon: 'phone', label: 'WhatsApp Support', sublabel: 'Talk directly to us' }
        ]
      },
      {
        id: 'sec-catalog',
        type: 'product_grid',
        title: 'Our Catalog',
        subtitle: 'Clear packaging, honest pricing — tap + Add to build your WhatsApp basket.',
        columns: 3,
        cardVariant: 'standard',
        showSearch: true,
        showCategoryTabs: cats.length > 1,
        showDescription: true,
        showUnit: true
      },
      {
        id: 'sec-how',
        type: 'how_to_order',
        title: 'How to Order',
        subtitle: 'Three simple steps — no accounts, no complicated checkout.',
        steps: [
          { title: 'Pick your items', description: 'Tap + Add on the products and quantities you need.' },
          { title: 'Send on WhatsApp', description: 'Open your cart and send the ready-made list in one tap.' },
          { title: 'Confirm & receive', description: 'We confirm delivery timing and dispatch fresh to your door.' }
        ]
      },
      {
        id: 'sec-story',
        type: 'brand_story',
        eyebrow: 'OUR PROMISE',
        title: `Crafted with care by ${storeName}`,
        body: description,
        bullets: ['Small-batch freshness', 'Transparent pricing & direct chat', 'Safe, clean packaging'],
        imageUrl: storyImg,
        imagePosition: 'left',
        imageFit: 'contain',
        aspectRatio: '1:1'
      },
      {
        id: 'sec-faq',
        type: 'faq',
        title: 'Frequently Asked Questions',
        items: [
          { question: 'How do I place an order?', answer: 'Simply add items to your cart and tap Send Order on WhatsApp. No signup is required.' },
          { question: 'How are delivery charges calculated?', answer: 'Delivery timing and charges are confirmed clearly in WhatsApp before dispatch.' },
          { question: 'Can I customize my order?', answer: 'Yes! Add your notes in the cart drawer or message us directly on WhatsApp.' }
        ]
      },
      {
        id: 'sec-footer',
        type: 'custom_footer',
        about: description,
        contactPhone: store.whatsappNumber,
        policyNote: 'FSSAI / license & return details can be shared directly via WhatsApp.'
      }
    ];

    return {
      version: 1,
      preset,
      name: `${storeName} — Organic Direct`,
      updatedAt: now,
      theme,
      sections,
      productImageStyles: {}
    };
  }

  if (preset === 'luxury-editorial') {
    return {
      version: 1,
      preset,
      name: `${storeName} — Luxury Editorial`,
      updatedAt: now,
      theme,
      sections: [
        {
          id: 'sec-announce',
          type: 'announcement_bar',
          text: store.deliverySettings?.deliveryNotes || 'Curated collection · Personal assistance via WhatsApp',
          bg: '#141414',
          textColor: '#FBF8F3'
        },
        {
          id: 'sec-hero',
          type: 'hero',
          variant: 'centered',
          eyebrow: 'CURATED EDIT',
          headline: storeName,
          subtitle: tagline,
          ctaText: 'Explore Collection',
          ctaAction: 'scroll_catalog',
          secondaryCtaText: 'Concierge on WhatsApp',
          imageUrl: heroImg,
          imageFit: 'cover',
          focalPoint: 'top',
          overlayOpacity: 0.42
        },
        {
          id: 'sec-catalog',
          type: 'product_grid',
          title: 'Signature Pieces',
          subtitle: 'Selected pieces available to reserve via WhatsApp.',
          columns: 3,
          cardVariant: 'editorial',
          showSearch: true,
          showCategoryTabs: cats.length > 1,
          showDescription: true,
          showUnit: true
        },
        {
          id: 'sec-story',
          type: 'brand_story',
          eyebrow: 'ATELIER NOTES',
          title: storeName,
          body: description,
          imageUrl: storyImg,
          imagePosition: 'right',
          imageFit: 'cover',
          aspectRatio: '3:4'
        },
        {
          id: 'sec-footer',
          type: 'custom_footer',
          about: tagline,
          contactPhone: store.whatsappNumber
        }
      ],
      productImageStyles: {}
    };
  }

  // minimal-artisan
  return {
    version: 1,
    preset: 'minimal-artisan',
    name: `${storeName} — Minimal Artisan`,
    updatedAt: now,
    theme,
    sections: [
      {
        id: 'sec-hero',
        type: 'hero',
        variant: 'editorial-banner',
        eyebrow: 'DIRECT STORE',
        headline: storeName,
        subtitle: tagline,
        ctaText: 'View Catalog',
        ctaAction: 'scroll_catalog',
        imageUrl: heroImg,
        imageFit: 'cover',
        focalPoint: 'center'
      },
      {
        id: 'sec-catalog',
        type: 'product_grid',
        title: 'Collection',
        columns: 3,
        cardVariant: 'showcase',
        showSearch: true,
        showCategoryTabs: cats.length > 1,
        showDescription: true,
        showUnit: true
      },
      {
        id: 'sec-footer',
        type: 'custom_footer',
        about: description,
        contactPhone: store.whatsappNumber
      }
    ],
    productImageStyles: {}
  };
}

function sanitizeImageStyle(raw: unknown, fallback: CustomImageStyle): CustomImageStyle {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as Record<string, unknown>;
  return {
    aspectRatio: pickEnum(obj.aspectRatio, VALID_ASPECTS, fallback.aspectRatio),
    fit: pickEnum(obj.fit, VALID_FITS, fallback.fit),
    focalPoint: pickEnum(obj.focalPoint, VALID_FOCALS, fallback.focalPoint),
    imageBg: sanitizeCssColor(obj.imageBg, fallback.imageBg),
    padding: pickEnum(obj.padding, VALID_PADDINGS, fallback.padding),
    filter: pickEnum(obj.filter, VALID_FILTERS, fallback.filter),
    hoverEffect: pickEnum(obj.hoverEffect, VALID_HOVERS, fallback.hoverEffect)
  };
}

function sanitizeTheme(raw: unknown, fallback: CustomStorefrontTheme): CustomStorefrontTheme {
  if (!raw || typeof raw !== 'object') return { ...fallback, imageStyle: { ...fallback.imageStyle } };
  const obj = raw as Record<string, unknown>;
  return {
    bg: sanitizeCssColor(obj.bg, fallback.bg),
    surface: sanitizeCssColor(obj.surface, fallback.surface),
    surfaceAlt: sanitizeCssColor(obj.surfaceAlt, fallback.surfaceAlt),
    text: sanitizeCssColor(obj.text, fallback.text),
    mutedText: sanitizeCssColor(obj.mutedText, fallback.mutedText),
    primary: sanitizeCssColor(obj.primary, fallback.primary),
    primaryText: sanitizeCssColor(obj.primaryText, fallback.primaryText),
    accent: sanitizeCssColor(obj.accent, fallback.accent),
    accentText: sanitizeCssColor(obj.accentText, fallback.accentText),
    border: sanitizeCssColor(obj.border, fallback.border),
    headerBg: sanitizeCssColor(obj.headerBg, fallback.headerBg),
    headerText: sanitizeCssColor(obj.headerText, fallback.headerText),
    footerBg: sanitizeCssColor(obj.footerBg, fallback.footerBg),
    footerText: sanitizeCssColor(obj.footerText, fallback.footerText),
    fontPreset: pickEnum(obj.fontPreset, VALID_FONTS, fallback.fontPreset),
    radius: pickEnum(obj.radius, VALID_RADII, fallback.radius),
    cardStyle: pickEnum(obj.cardStyle, VALID_CARD_STYLES, fallback.cardStyle),
    buttonStyle: pickEnum(obj.buttonStyle, VALID_BUTTON_STYLES, fallback.buttonStyle),
    density: pickEnum(obj.density, VALID_DENSITIES, fallback.density),
    imageStyle: sanitizeImageStyle(obj.imageStyle, fallback.imageStyle)
  };
}

function sanitizeSection(raw: unknown, idx: number, store: Pick<Store, 'name' | 'tagline'>): CustomStorefrontSection | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const type = typeof obj.type === 'string' ? obj.type : '';
  const id = safeId(obj.id, `sec-${type || 'item'}-${idx}`);
  const enabled = obj.enabled !== false;

  switch (type) {
    case 'announcement_bar': {
      const text = clampStr(obj.text, 180);
      if (!text) return null;
      return {
        id,
        enabled,
        type: 'announcement_bar',
        text,
        subtext: clampOptStr(obj.subtext, 140),
        bg: obj.bg ? sanitizeCssColor(obj.bg, '#0B0D12') : undefined,
        textColor: obj.textColor ? sanitizeCssColor(obj.textColor, '#FFFFFF') : undefined
      };
    }
    case 'hero': {
      const headline = clampStr(obj.headline, 140, store.name || 'Welcome');
      const variant = pickEnum(
        obj.variant,
        new Set(['full-bleed', 'split', 'centered', 'editorial-banner'] as const),
        'full-bleed'
      );
      const overlayNum = Number(obj.overlayOpacity);
      return {
        id,
        enabled,
        type: 'hero',
        variant,
        eyebrow: clampOptStr(obj.eyebrow, 60),
        headline,
        subtitle: clampOptStr(obj.subtitle, 280),
        ctaText: clampOptStr(obj.ctaText, 48),
        ctaAction: pickOptEnum(obj.ctaAction, new Set(['scroll_catalog', 'whatsapp'] as const)),
        secondaryCtaText: clampOptStr(obj.secondaryCtaText, 48),
        imageUrl: obj.imageUrl ? sanitizeSafeUrl(obj.imageUrl) || undefined : undefined,
        imageFit: pickOptEnum(obj.imageFit, VALID_FITS),
        focalPoint: pickOptEnum(obj.focalPoint, VALID_FOCALS),
        overlayOpacity: Number.isFinite(overlayNum) ? Math.min(0.85, Math.max(0.05, overlayNum)) : undefined,
        statBadge: clampOptStr(obj.statBadge, 48)
      };
    }
    case 'promo_banner': {
      const headline = clampStr(obj.headline, 160);
      if (!headline) return null;
      return {
        id,
        enabled,
        type: 'promo_banner',
        badge: clampOptStr(obj.badge, 50),
        headline,
        subtext: clampOptStr(obj.subtext, 240),
        highlightPill: clampOptStr(obj.highlightPill, 40),
        bg: obj.bg ? sanitizeCssColor(obj.bg, '#1F4B3B') : undefined,
        textColor: obj.textColor ? sanitizeCssColor(obj.textColor, '#FFFFFF') : undefined,
        ctaText: clampOptStr(obj.ctaText, 48)
      };
    }
    case 'trust_badges': {
      const rawItems = Array.isArray(obj.items) ? obj.items.slice(0, 6) : [];
      const items = rawItems.flatMap((it) => {
        if (!it || typeof it !== 'object') return [];
        const r = it as Record<string, unknown>;
        const label = clampStr(r.label, 60);
        if (!label) return [];
        return [{
          icon: pickEnum(r.icon, VALID_ICONS, 'check'),
          label,
          sublabel: clampOptStr(r.sublabel, 80)
        }];
      });
      if (items.length === 0) return null;
      return {
        id,
        enabled,
        type: 'trust_badges',
        title: clampOptStr(obj.title, 80),
        style: pickOptEnum(obj.style, new Set(['strip', 'cards'] as const)),
        items
      };
    }
    case 'category_showcase': {
      const rawItems = Array.isArray(obj.items) ? obj.items.slice(0, 8) : [];
      const items = rawItems.flatMap((it) => {
        if (!it || typeof it !== 'object') return [];
        const r = it as Record<string, unknown>;
        const title = clampStr(r.title, 60);
        const category = clampStr(r.category, 60, title);
        if (!title) return [];
        return [{
          title,
          subtitle: clampOptStr(r.subtitle, 80),
          category,
          imageUrl: r.imageUrl ? sanitizeSafeUrl(r.imageUrl) || undefined : undefined,
          imageFit: pickOptEnum(r.imageFit, VALID_FITS),
          imageBg: r.imageBg ? sanitizeCssColor(r.imageBg, '#F4F5F7') : undefined
        }];
      });
      if (items.length === 0) return null;
      return {
        id,
        enabled,
        type: 'category_showcase',
        title: clampOptStr(obj.title, 80),
        subtitle: clampOptStr(obj.subtitle, 160),
        items
      };
    }
    case 'product_grid': {
      const colsNum = Number(obj.columns);
      const columns: 2 | 3 | 4 = colsNum === 2 ? 2 : colsNum === 4 ? 4 : 3;
      return {
        id,
        enabled,
        type: 'product_grid',
        title: clampOptStr(obj.title, 80),
        subtitle: clampOptStr(obj.subtitle, 180),
        columns,
        cardVariant: pickOptEnum(
          obj.cardVariant,
          new Set(['standard', 'editorial', 'compact-list', 'showcase'] as const)
        ),
        showSearch: obj.showSearch !== false,
        showCategoryTabs: obj.showCategoryTabs !== false,
        showDescription: obj.showDescription !== false,
        showUnit: obj.showUnit !== false,
        categoryFilter: clampOptStr(obj.categoryFilter, 60)
      };
    }
    case 'brand_story': {
      const title = clampStr(obj.title, 120);
      const body = clampStr(obj.body, 1200);
      if (!title || !body) return null;
      const bullets = Array.isArray(obj.bullets)
        ? obj.bullets.slice(0, 6).map((b) => clampStr(b, 100)).filter(Boolean)
        : undefined;
      return {
        id,
        enabled,
        type: 'brand_story',
        eyebrow: clampOptStr(obj.eyebrow, 50),
        title,
        body,
        bullets: bullets && bullets.length > 0 ? bullets : undefined,
        imageUrl: obj.imageUrl ? sanitizeSafeUrl(obj.imageUrl) || undefined : undefined,
        imagePosition: pickOptEnum(obj.imagePosition, new Set(['left', 'right'] as const)),
        imageFit: pickOptEnum(obj.imageFit, VALID_FITS),
        aspectRatio: pickOptEnum(obj.aspectRatio, VALID_ASPECTS),
        ctaText: clampOptStr(obj.ctaText, 48)
      };
    }
    case 'feature_grid': {
      const rawItems = Array.isArray(obj.items) ? obj.items.slice(0, 8) : [];
      const items = rawItems.flatMap((it) => {
        if (!it || typeof it !== 'object') return [];
        const r = it as Record<string, unknown>;
        const title = clampStr(r.title, 80);
        const description = clampStr(r.description, 220);
        if (!title || !description) return [];
        return [{ icon: pickEnum(r.icon, VALID_ICONS, 'sparkles'), title, description }];
      });
      if (items.length === 0) return null;
      return {
        id,
        enabled,
        type: 'feature_grid',
        eyebrow: clampOptStr(obj.eyebrow, 50),
        title: clampOptStr(obj.title, 100),
        subtitle: clampOptStr(obj.subtitle, 180),
        style: pickOptEnum(obj.style, new Set(['cards', 'minimal', 'bordered'] as const)),
        items
      };
    }
    case 'gallery': {
      const rawItems = Array.isArray(obj.items) ? obj.items.slice(0, 12) : [];
      const items = rawItems.flatMap((it) => {
        if (!it || typeof it !== 'object') return [];
        const r = it as Record<string, unknown>;
        const imageUrl = sanitizeSafeUrl(r.imageUrl);
        if (!imageUrl) return [];
        return [{
          imageUrl,
          caption: clampOptStr(r.caption, 80),
          fit: pickOptEnum(r.fit, VALID_FITS)
        }];
      });
      if (items.length === 0) return null;
      const colsNum = Number(obj.columns);
      const columns: 2 | 3 | 4 = colsNum === 2 ? 2 : colsNum === 4 ? 4 : 3;
      return {
        id,
        enabled,
        type: 'gallery',
        title: clampOptStr(obj.title, 80),
        subtitle: clampOptStr(obj.subtitle, 160),
        columns,
        aspectRatio: pickOptEnum(obj.aspectRatio, VALID_ASPECTS),
        items
      };
    }
    case 'how_to_order': {
      const rawSteps = Array.isArray(obj.steps) ? obj.steps.slice(0, 6) : [];
      const steps = rawSteps.flatMap((it) => {
        if (!it || typeof it !== 'object') return [];
        const r = it as Record<string, unknown>;
        const title = clampStr(r.title, 80);
        const description = clampStr(r.description, 220);
        if (!title || !description) return [];
        return [{ title, description }];
      });
      if (steps.length === 0) return null;
      return {
        id,
        enabled,
        type: 'how_to_order',
        title: clampOptStr(obj.title, 80),
        subtitle: clampOptStr(obj.subtitle, 160),
        steps
      };
    }
    case 'testimonials': {
      const rawItems = Array.isArray(obj.items) ? obj.items.slice(0, 8) : [];
      const items = rawItems.flatMap((it) => {
        if (!it || typeof it !== 'object') return [];
        const r = it as Record<string, unknown>;
        const quote = clampStr(r.quote, 360);
        const author = clampStr(r.author, 80);
        if (!quote || !author) return [];
        const ratingNum = Number(r.rating);
        return [{
          quote,
          author,
          location: clampOptStr(r.location, 60),
          rating: Number.isFinite(ratingNum) ? Math.min(5, Math.max(1, Math.round(ratingNum))) : 5
        }];
      });
      if (items.length === 0) return null;
      return {
        id,
        enabled,
        type: 'testimonials',
        title: clampOptStr(obj.title, 80),
        items
      };
    }
    case 'faq': {
      const rawItems = Array.isArray(obj.items) ? obj.items.slice(0, 10) : [];
      const items = rawItems.flatMap((it) => {
        if (!it || typeof it !== 'object') return [];
        const r = it as Record<string, unknown>;
        const question = clampStr(r.question, 160);
        const answer = clampStr(r.answer, 600);
        if (!question || !answer) return [];
        return [{ question, answer }];
      });
      if (items.length === 0) return null;
      return {
        id,
        enabled,
        type: 'faq',
        title: clampOptStr(obj.title, 80),
        items
      };
    }
    case 'cta_banner': {
      const headline = clampStr(obj.headline, 140);
      const buttonText = clampStr(obj.buttonText, 48, 'Order on WhatsApp');
      if (!headline) return null;
      return {
        id,
        enabled,
        type: 'cta_banner',
        headline,
        subtitle: clampOptStr(obj.subtitle, 220),
        buttonText,
        action: pickOptEnum(obj.action, new Set(['whatsapp', 'scroll_catalog'] as const)),
        bg: obj.bg ? sanitizeCssColor(obj.bg, '#0B0D12') : undefined,
        textColor: obj.textColor ? sanitizeCssColor(obj.textColor, '#FFFFFF') : undefined
      };
    }
    case 'custom_footer': {
      return {
        id,
        enabled,
        type: 'custom_footer',
        about: clampOptStr(obj.about, 400),
        address: clampOptStr(obj.address, 260),
        licenseText: clampOptStr(obj.licenseText, 120),
        contactPhone: clampOptStr(obj.contactPhone, 40),
        contactEmail: clampOptStr(obj.contactEmail, 100),
        instagramHandle: clampOptStr(obj.instagramHandle, 60),
        policyNote: clampOptStr(obj.policyNote, 240)
      };
    }
    default:
      return null;
  }
}

function sanitizeProductImageStyles(
  raw: unknown,
  products: Product[]
): Record<string, ProductImageOverride> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, ProductImageOverride> = {};
  for (const [rawKey, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const keyTrim = rawKey.trim();
    if (!keyTrim) continue;
    // Resolve exact product.id first, otherwise case-insensitive product.name
    const matched =
      products.find((p) => p.id === keyTrim) ||
      products.find((p) => p.name.trim().toLowerCase() === keyTrim.toLowerCase());
    const canonicalKey = matched ? matched.id : keyTrim.slice(0, 80);

    const obj = val as Record<string, unknown>;
    const compareNum = obj.compareAtPrice !== undefined ? Number(obj.compareAtPrice) : NaN;
    const override: ProductImageOverride = {
      fit: pickOptEnum(obj.fit, VALID_FITS),
      focalPoint: pickOptEnum(obj.focalPoint, VALID_FOCALS),
      aspectRatio: pickOptEnum(obj.aspectRatio, VALID_ASPECTS),
      imageBg: obj.imageBg ? sanitizeCssColor(obj.imageBg, '') || undefined : undefined,
      padding: pickOptEnum(obj.padding, VALID_PADDINGS),
      badge: clampOptStr(obj.badge, 28),
      compareAtPrice: Number.isFinite(compareNum) && compareNum > 0 ? compareNum : undefined
    };
    const hasAny = Object.values(override).some((v) => v !== undefined);
    if (hasAny) result[canonicalKey] = override;
  }
  return result;
}

export function sanitizeCustomStorefrontCode(
  raw: unknown
): { code: CustomStorefrontCode; error?: string } | { code: null; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { code: null, error: 'customCode object with html is required.' };
  }
  const obj = raw as Record<string, unknown>;
  let html = typeof obj.html === 'string' ? obj.html.trim() : '';
  let css = typeof obj.css === 'string' ? obj.css.trim() : '';
  let js = typeof obj.js === 'string' ? obj.js.trim() : '';

  if (!html) {
    return { code: null, error: 'html must be a non-empty string.' };
  }

  // Strip dangerous navigation/base tags that can hijack relative URLs or auto-redirect
  html = html
    .replace(/<base\b[^>]*>/gi, '')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*refresh\s*["']?[^>]*>/gi, '');

  // Neutralize parent/top frame navigation breakouts in JS and inline handlers
  const stripBreakout = (s: string) =>
    s
      .replace(/\b(?:window\s*\.\s*)?top\s*\.\s*location\b/gi, 'void 0')
      .replace(/\b(?:window\s*\.\s*)?parent\s*\.\s*location\b/gi, 'void 0');

  html = stripBreakout(html);
  js = stripBreakout(js);

  const htmlBytes = html.length;
  const cssBytes = css.length;
  const jsBytes = js.length;

  if (htmlBytes > CUSTOM_CODE_LIMITS.htmlBytes) {
    return { code: null, error: `html exceeds the ${CUSTOM_CODE_LIMITS.htmlBytes} byte limit.` };
  }
  if (cssBytes > CUSTOM_CODE_LIMITS.cssBytes) {
    return { code: null, error: `css exceeds the ${CUSTOM_CODE_LIMITS.cssBytes} byte limit.` };
  }
  if (jsBytes > CUSTOM_CODE_LIMITS.jsBytes) {
    return { code: null, error: `js exceeds the ${CUSTOM_CODE_LIMITS.jsBytes} byte limit.` };
  }
  if (htmlBytes + cssBytes + jsBytes > CUSTOM_CODE_LIMITS.totalBytes) {
    return {
      code: null,
      error: `Combined html + css + js exceeds the ${CUSTOM_CODE_LIMITS.totalBytes} byte limit.`
    };
  }

  return {
    code: {
      html,
      ...(css ? { css } : {}),
      ...(js ? { js } : {})
    }
  };
}

function escapeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/<\//g, '<\\/')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function absolutizeAssetUrl(url: string | undefined, origin: string): string {
  const safe = sanitizeSafeUrl(url);
  if (!safe) return '';
  if (safe.startsWith('/')) {
    const cleanOrigin = origin.replace(/\/+$/, '');
    return cleanOrigin ? `${cleanOrigin}${safe}` : safe;
  }
  return safe;
}

export function buildSandboxedStorefrontSrcDoc(params: {
  code: CustomStorefrontCode;
  store: Store;
  locale: string;
  origin: string;
  formattedProducts: Array<Product & { formattedPrice: string }>;
}): string {
  const { code, store, locale, origin, formattedProducts } = params;
  const cleanOrigin = origin.replace(/\/+$/, '');

  const storePayload = {
    slug: store.slug,
    name: store.name,
    tagline: store.tagline || '',
    description: store.description || '',
    currency: store.currency || 'INR',
    locale: locale || store.locale || 'en',
    whatsappNumber: store.whatsappNumber || '',
    logoUrl: absolutizeAssetUrl(store.logoUrl, cleanOrigin),
    bannerUrl: absolutizeAssetUrl(store.bannerUrl, cleanOrigin),
    deliverySettings: store.deliverySettings || {},
    products: formattedProducts.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description || '',
      price: p.price,
      formattedPrice: p.formattedPrice,
      unit: p.unit || '',
      category: p.category || '',
      imageUrl: absolutizeAssetUrl(p.imageUrl, cleanOrigin),
      inStock: p.inStock !== false
    }))
  };

  const csp = [
    "default-src 'none'",
    "script-src 'unsafe-inline' https:",
    "style-src 'unsafe-inline' https:",
    "img-src https: http: data: blob:",
    "font-src https: data:",
    "connect-src https: http:",
    "media-src https: data: blob:",
    "object-src 'none'",
    "base-uri https: http:",
    "form-action https:"
  ].join('; ');

  const headInject = [
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    cleanOrigin ? `<base href="${cleanOrigin}/" />` : '',
    `<meta http-equiv="Content-Security-Policy" content="${csp}" />`,
    '<style data-kadalink-reset>*,*::before,*::after{box-sizing:border-box}html,body{margin:0;padding:0;overflow-x:hidden;max-width:100%}img,svg,video{max-width:100%}</style>',
    code.css ? `<style data-kadalink-custom>\n${code.css}\n</style>` : '',
    `<script data-kadalink-bridge>
window.KADALINK_STORE = ${escapeJsonForScript(storePayload)};
(function(){
  var cartState = { count: 0, subtotal: 0, formattedSubtotal: '', items: [] };
  var listeners = [];
  function post(type, payload){
    try { window.parent.postMessage({ channel: 'kadalink-bridge', type: type, payload: payload || {} }, '*'); } catch(e){}
  }
  function findQty(ref){
    if(!ref) return 0;
    var key = String(ref).trim().toLowerCase();
    for(var i=0;i<cartState.items.length;i++){
      var it = cartState.items[i];
      if(String(it.id||'').toLowerCase() === key || String(it.name||'').toLowerCase() === key) return it.quantity || 0;
    }
    return 0;
  }
  function syncDom(){
    document.querySelectorAll('[data-kadalink-cart-count]').forEach(function(el){ el.textContent = String(cartState.count || 0); });
    document.querySelectorAll('[data-kadalink-cart-subtotal]').forEach(function(el){ el.textContent = cartState.formattedSubtotal || ''; });
    document.querySelectorAll('[data-kadalink-product-qty]').forEach(function(el){ el.textContent = String(findQty(el.getAttribute('data-kadalink-product-qty'))); });
  }
  window.KadaLink = {
    addToCart: function(productRef, qty){ post('kadalink:add_to_cart', { productRef: String(productRef || ''), qty: Number(qty) || 1 }); },
    updateQuantity: function(productRef, qty){ post('kadalink:update_qty', { productRef: String(productRef || ''), qty: Number(qty) || 0 }); },
    openCart: function(){ post('kadalink:open_cart', {}); },
    openWhatsApp: function(message){ post('kadalink:open_whatsapp', { message: message ? String(message) : '' }); },
    getCart: function(){ return cartState; },
    onCartChange: function(fn){
      if(typeof fn === 'function'){ listeners.push(fn); try { fn(cartState); } catch(e){} }
      return function(){ listeners = listeners.filter(function(x){ return x !== fn; }); };
    }
  };
  window.addEventListener('message', function(ev){
    var d = ev && ev.data;
    if(!d || d.channel !== 'kadalink-bridge' || d.type !== 'kadalink:cart_state') return;
    cartState = d.payload || cartState;
    syncDom();
    listeners.forEach(function(fn){ try { fn(cartState); } catch(e){} });
  });
  document.addEventListener('click', function(ev){
    var el = ev.target && ev.target.closest ? ev.target.closest('[data-kadalink-add],[data-kadalink-inc],[data-kadalink-dec],[data-kadalink-open-cart],[data-kadalink-whatsapp]') : null;
    if(el){
      if(el.hasAttribute('data-kadalink-add')){
        ev.preventDefault();
        window.KadaLink.addToCart(el.getAttribute('data-kadalink-add'), Number(el.getAttribute('data-kadalink-qty')) || 1);
      } else if(el.hasAttribute('data-kadalink-inc')){
        ev.preventDefault();
        var refInc = el.getAttribute('data-kadalink-inc');
        window.KadaLink.updateQuantity(refInc, findQty(refInc) + 1);
      } else if(el.hasAttribute('data-kadalink-dec')){
        ev.preventDefault();
        var refDec = el.getAttribute('data-kadalink-dec');
        window.KadaLink.updateQuantity(refDec, Math.max(0, findQty(refDec) - 1));
      } else if(el.hasAttribute('data-kadalink-open-cart')){
        ev.preventDefault();
        window.KadaLink.openCart();
      } else if(el.hasAttribute('data-kadalink-whatsapp')){
        ev.preventDefault();
        window.KadaLink.openWhatsApp(el.getAttribute('data-kadalink-message') || '');
      }
      return;
    }
    var link = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if(!link || ev.defaultPrevented) return;
    var rawHref = (link.getAttribute('href') || '').trim();
    var lower = rawHref.toLowerCase();
    if(!rawHref || rawHref === '#' || rawHref === '#top' || rawHref === '/'){
      ev.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if(rawHref.charAt(0) === '#'){
      ev.preventDefault();
      var targetId = rawHref.slice(1);
      try { targetId = decodeURIComponent(targetId); } catch(e){}
      var targetEl = targetId ? (document.getElementById(targetId) || (document.getElementsByName(targetId)[0] || null)) : null;
      if(targetEl && targetEl.scrollIntoView){
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    if(lower.indexOf('http://') === 0 || lower.indexOf('https://') === 0){
      var tgt = (link.getAttribute('target') || '').trim().toLowerCase();
      if(tgt !== '_blank'){
        ev.preventDefault();
        window.open(rawHref, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    if(lower.indexOf('mailto:') === 0 || lower.indexOf('tel:') === 0){
      return;
    }
    if(lower.indexOf('javascript:') === 0){
      ev.preventDefault();
      return;
    }
    if(rawHref.charAt(0) === '/' || rawHref.indexOf(':') === -1){
      ev.preventDefault();
      var cleanPath = rawHref.split('?')[0].split('#')[0];
      while(cleanPath.charAt(0) === '/') cleanPath = cleanPath.slice(1);
      var slugId = cleanPath.split('/')[0];
      try { slugId = decodeURIComponent(slugId); } catch(e){}
      var relEl = slugId ? (document.getElementById(slugId) || (document.getElementsByName(slugId)[0] || null)) : null;
      if(relEl && relEl.scrollIntoView){
        relEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  });
  document.addEventListener('DOMContentLoaded', function(){ syncDom(); post('kadalink:ready', {}); });
  post('kadalink:ready', {});
})();
</script>`
  ].filter(Boolean).join('\n');

  const userJsTag = code.js ? `<script data-kadalink-custom>\n${code.js}\n</script>` : '';
  const isFullDoc = /<!doctype\s+html/i.test(code.html) || /<html\b/i.test(code.html);

  if (isFullDoc) {
    let doc = code.html;
    if (/<head\b[^>]*>/i.test(doc)) {
      doc = doc.replace(/<head\b[^>]*>/i, (m) => `${m}\n${headInject}`);
    } else if (/<html\b[^>]*>/i.test(doc)) {
      doc = doc.replace(/<html\b[^>]*>/i, (m) => `${m}\n<head>${headInject}</head>`);
    } else {
      doc = `<!doctype html><html><head>${headInject}</head>${doc}`;
    }
    if (userJsTag) {
      if (/<\/body>/i.test(doc)) {
        doc = doc.replace(/<\/body>/i, `${userJsTag}\n</body>`);
      } else {
        doc = `${doc}\n${userJsTag}`;
      }
    }
    return doc;
  }

  return `<!doctype html>
<html lang="${locale || 'en'}"${locale === 'ar' ? ' dir="rtl"' : ''}>
<head>
${headInject}
</head>
<body>
${code.html}
${userJsTag}
</body>
</html>`;
}

export function sanitizeCustomStorefrontDesign(
  input: unknown,
  store: Pick<Store, 'name' | 'tagline' | 'description' | 'whatsappNumber' | 'bannerUrl' | 'logoUrl' | 'products' | 'deliverySettings'>,
  fallbackPreset: CustomPresetId = 'bold-d2c'
): CustomStorefrontDesign {
  const obj = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const preset = pickEnum(obj.preset, VALID_PRESETS, fallbackPreset);
  const base = buildPresetDesign(preset, store);

  if (obj.kind === 'code' || (obj.customCode && typeof obj.customCode === 'object')) {
    const checked = sanitizeCustomStorefrontCode(obj.customCode);
    if (checked.code) {
      return {
        version: 1,
        kind: 'code',
        preset,
        name: clampStr(obj.name, 90, `${store.name || 'Store'} — Custom Website`),
        updatedAt: new Date().toISOString(),
        theme: sanitizeTheme(obj.theme, base.theme),
        sections: [],
        productImageStyles: {},
        customCode: checked.code
      };
    }
  }

  const rawSections = Array.isArray(obj.sections) ? obj.sections.slice(0, 14) : null;
  let sections: CustomStorefrontSection[] = rawSections
    ? rawSections
        .map((s, idx) => sanitizeSection(s, idx, store))
        .filter((s): s is CustomStorefrontSection => Boolean(s))
    : base.sections;

  if (sections.length === 0) {
    sections = base.sections;
  }

  // Ensure customers can always browse & add products even if a caller omitted product_grid
  const hasEnabledCatalog = sections.some((s) => s.type === 'product_grid' && s.enabled !== false);
  if (!hasEnabledCatalog) {
    const insertIdx = Math.max(0, sections.findIndex((s) => s.type === 'custom_footer'));
    const fallbackGrid: ProductGridSection = {
      id: 'sec-catalog-auto',
      type: 'product_grid',
      title: 'Featured Products',
      columns: 3,
      showSearch: true,
      showCategoryTabs: true,
      showDescription: true,
      showUnit: true
    };
    if (insertIdx > 0) {
      sections = [...sections.slice(0, insertIdx), fallbackGrid, ...sections.slice(insertIdx)];
    } else {
      sections = [...sections, fallbackGrid];
    }
  }

  // Guarantee unique section IDs
  const seenIds = new Set<string>();
  sections = sections.map((s, idx) => {
    let id = s.id;
    if (seenIds.has(id)) id = `${id}-${idx}`;
    seenIds.add(id);
    return { ...s, id };
  });

  return {
    version: 1,
    preset,
    name: clampStr(obj.name, 90, base.name),
    updatedAt: new Date().toISOString(),
    theme: sanitizeTheme(obj.theme, base.theme),
    sections,
    productImageStyles: sanitizeProductImageStyles(obj.productImageStyles, store.products || [])
  };
}

export function pushCustomDesignRevision(
  history: CustomStorefrontRevision[] | undefined,
  previousDesign: CustomStorefrontDesign | undefined,
  maxItems = 5
): CustomStorefrontRevision[] {
  const existing = Array.isArray(history) ? history.filter((r) => r && r.id && r.design) : [];
  if (!previousDesign) return existing.slice(0, maxItems);
  const rev: CustomStorefrontRevision = {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    savedAt: previousDesign.updatedAt || new Date().toISOString(),
    name: previousDesign.name || 'Previous Custom Design',
    design: previousDesign
  };
  const next = [rev, ...existing].slice(0, maxItems);
  while (next.length > 1 && JSON.stringify(next).length > CUSTOM_CODE_LIMITS.historyTotalBytes) {
    next.pop();
  }
  return next;
}

export function sanitizeCustomDesignHistory(
  raw: unknown,
  store: Pick<Store, 'name' | 'tagline' | 'description' | 'whatsappNumber' | 'bannerUrl' | 'logoUrl' | 'products' | 'deliverySettings'>,
  maxItems = 5
): CustomStorefrontRevision[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomStorefrontRevision[] = [];
  for (const [idx, item] of raw.slice(0, maxItems).entries()) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (!obj.design || typeof obj.design !== 'object') continue;
    const design = sanitizeCustomStorefrontDesign(obj.design, store);
    out.push({
      id: safeId(obj.id, `rev-${idx}-${Date.now()}`),
      savedAt: typeof obj.savedAt === 'string' && obj.savedAt ? obj.savedAt.slice(0, 40) : design.updatedAt,
      name: clampStr(obj.name, 90, design.name),
      design
    });
  }
  return out;
}
