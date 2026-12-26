import { isAdminEmail } from '@/lib/accounts';
import { availableStoreSlug, filterOrdersByDateRange, normalizePhone } from '@/lib/commerce';
import { getCurrencyForCountry } from '@/lib/countries';
import {
  deleteStore,
  getAllStores,
  getStoreBySlug,
  getStoresByOwner,
  getUserByEmail,
  saveStore,
  withStoreWrite
} from '@/lib/db';
import {
  getAllOrders,
  getOrderById,
  getOrdersByOwner,
  summarizeOrders,
  updateOrder,
  withOrderWrite
} from '@/lib/orders-db';
import type { OAuthScope } from '@/lib/oauth21';
import {
  decodeBase64Image,
  fetchExternalImageSafely,
  issueMediaUploadToken,
  saveMediaAsset
} from '@/lib/media-db';
import { TEMPLATES } from '@/lib/templates';
import {
  CUSTOM_FONT_PRESETS,
  CUSTOM_ICON_NAMES,
  CUSTOM_SECTION_TYPES,
  CUSTOM_STOREFRONT_PRESETS,
  KADALINK_BRIDGE_DOCS,
  buildPresetDesign,
  pushCustomDesignRevision,
  sanitizeCustomStorefrontCode,
  sanitizeCustomStorefrontDesign,
  type CustomPresetId
} from '@/lib/custom-storefront';
import { sanitizeImageUrl } from '@/lib/vault';
import type { SupportedLanguage } from '@/lib/i18n';
import type { Order, OrderStatus, Product, Store, StoreDeliverySettings, TemplateId } from '@/types';

export const MCP_SUPPORTED_PROTOCOL_VERSIONS = [
  '2025-11-25',
  '2025-06-18',
  '2025-03-26',
  '2024-11-05'
] as const;

export const MCP_SERVER_INFO = {
  name: 'kadalink-seller-mcp',
  version: '1.0.0'
};

const VALID_LOCALES = new Set<SupportedLanguage>(['en', 'ml', 'hi', 'ar']);
const VALID_ORDER_STATUSES = new Set<OrderStatus>(['pending', 'delivered', 'cancelled']);
const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];

export interface McpAuthContext {
  email: string;
  role: 'admin' | 'seller';
  scopes: OAuthScope[];
  origin: string;
}

export class InsufficientScopeError extends Error {
  readonly requiredScope: OAuthScope;
  constructor(requiredScope: OAuthScope, message?: string) {
    super(message || `Missing required scope: ${requiredScope}`);
    this.name = 'InsufficientScopeError';
    this.requiredScope = requiredScope;
  }
}

interface McpToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: boolean;
}

export type McpRequiredScope = OAuthScope | 'none';

export interface McpToolDefinition {
  name: string;
  title: string;
  description: string;
  requiredScope: McpRequiredScope;
  inputSchema: Record<string, unknown>;
  annotations: McpToolAnnotations;
}

export const SELLER_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'list_store_themes',
    title: 'List Store Themes',
    description: 'Lists available KadaLink storefront themes (public, no sign-in required).',
    requiredScope: 'none',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_seller_profile',
    title: 'Get Seller Profile',
    description: 'Returns the authenticated KadaLink seller profile and store count summary.',
    requiredScope: 'seller:read',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'list_my_stores',
    title: 'List My Stores',
    description: 'Lists all active WhatsApp storefronts owned by the authenticated seller.',
    requiredScope: 'seller:read',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_store',
    title: 'Get Store Details',
    description: 'Fetches full details and products for a specific store owned by the seller.',
    requiredScope: 'seller:read',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string', description: 'Unique store URL slug.' }
      },
      required: ['storeSlug'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'create_store',
    title: 'Create Store',
    description: 'Creates and publishes a live public KadaLink storefront with at least one product. The seller’s business WhatsApp number and catalog will be visible to visitors. Obtain explicit approval before publishing.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Store display name.' },
        whatsappNumber: { type: 'string', description: 'Business WhatsApp number including country code (e.g. 919876543210).' },
        tagline: { type: 'string', description: 'Short storefront tagline.' },
        description: { type: 'string', description: 'Store description.' },
        country: { type: 'string', description: 'Two-letter ISO country code (e.g. IN, AE, SA).' },
        currency: { type: 'string', description: 'Three-letter ISO currency code (e.g. INR, AED, SAR).' },
        locale: { type: 'string', enum: ['en', 'ml', 'hi', 'ar'], description: 'Default storefront language.' },
        templateId: { type: 'string', enum: TEMPLATE_IDS, description: 'Visual storefront template.' },
        products: {
          type: 'array',
          minItems: 1,
          maxItems: 20,
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              price: { type: 'number', exclusiveMinimum: 0 },
              unit: { type: 'string' },
              description: { type: 'string' },
              category: { type: 'string' },
              imageUrl: { type: 'string', description: 'Optional public HTTPS image URL or /api/media/... path. To attach photos you generate or the seller supplies, use upload_product_image or create_photo_upload_link.' },
              inStock: { type: 'boolean' }
            },
            required: ['name', 'price'],
            additionalProperties: false
          }
        }
      },
      required: ['name', 'whatsappNumber', 'products'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true }
  },
  {
    name: 'update_store',
    title: 'Update Store',
    description: 'Updates settings for an existing live public storefront (name, tagline, description, WhatsApp number, theme, locale, currency, UPI, or delivery settings). Changes are immediately visible to visitors.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string' },
        name: { type: 'string' },
        tagline: { type: 'string' },
        description: { type: 'string' },
        whatsappNumber: { type: 'string' },
        templateId: { type: 'string', enum: TEMPLATE_IDS },
        locale: { type: 'string', enum: ['en', 'ml', 'hi', 'ar'] },
        country: { type: 'string' },
        currency: { type: 'string' },
        upiId: { type: 'string' },
        upiName: { type: 'string' },
        deliverySettings: {
          type: 'object',
          properties: {
            method: { type: 'string', enum: ['delivery', 'pickup', 'both'] },
            feeMode: { type: 'string', enum: ['flat', 'free', 'chat'] },
            flatFee: { type: 'number', minimum: 0 },
            freeAboveThreshold: { type: 'number', minimum: 0 },
            deliveryNotes: { type: 'string' },
            paymentMethods: {
              type: 'array',
              items: { type: 'string', enum: ['upi', 'cod', 'chat'] }
            }
          },
          additionalProperties: false
        }
      },
      required: ['storeSlug'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true }
  },
  {
    name: 'delete_store',
    title: 'Delete Store',
    description: 'Closes a storefront owned by the seller and hides it from visitors. The store record is retained. Requires confirm: true after the seller approves closing it.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string' },
        confirm: { type: 'boolean', description: 'Must be true to confirm closing the store.' }
      },
      required: ['storeSlug', 'confirm'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true }
  },
  {
    name: 'add_product',
    title: 'Add Product',
    description: 'Adds a new product to a live public storefront owned by the seller. The product becomes visible to visitors immediately.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string' },
        name: { type: 'string' },
        price: { type: 'number', exclusiveMinimum: 0 },
        unit: { type: 'string' },
        description: { type: 'string' },
        category: { type: 'string' },
        imageUrl: { type: 'string', description: 'Optional public HTTPS image URL or /api/media/... path. To attach photos you generate or the seller supplies, use upload_product_image or create_photo_upload_link.' },
        inStock: { type: 'boolean' }
      },
      required: ['storeSlug', 'name', 'price'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true }
  },
  {
    name: 'update_product',
    title: 'Update Product',
    description: 'Updates an existing product on a live public storefront identified by productId or productName (case-insensitive). Changes are immediately visible to visitors.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string' },
        productId: { type: 'string' },
        productName: { type: 'string' },
        name: { type: 'string' },
        price: { type: 'number', exclusiveMinimum: 0 },
        unit: { type: 'string' },
        description: { type: 'string' },
        category: { type: 'string' },
        imageUrl: { type: 'string', description: 'Optional public HTTPS image URL or /api/media/... path. Prefer upload_product_image to host and attach directly without duplicates.' },
        inStock: { type: 'boolean' }
      },
      required: ['storeSlug'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true }
  },
  {
    name: 'delete_product',
    title: 'Delete Product',
    description: 'Removes a product from the public catalog by exact productId or case-insensitive productName. Requires confirm: true after the seller approves the removal.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string' },
        productId: { type: 'string' },
        productName: { type: 'string' },
        confirm: { type: 'boolean', description: 'Must be true after the seller confirms removal.' }
      },
      required: ['storeSlug', 'confirm'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true }
  },
  {
    name: 'list_orders',
    title: 'List Orders',
    description: 'Lists incoming orders for the seller with optional filters for storeSlug, status, date range (YYYY-MM-DD), and limit.',
    requiredScope: 'seller:read',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string' },
        status: { type: 'string', enum: ['pending', 'delivered', 'cancelled'] },
        fromDate: { type: 'string', description: 'Inclusive start date in YYYY-MM-DD format.' },
        toDate: { type: 'string', description: 'Inclusive end date in YYYY-MM-DD format.' },
        limit: { type: 'integer', minimum: 1, maximum: 100 }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'update_order',
    title: 'Update Order',
    description: 'Updates an order status (pending, delivered, cancelled) and/or internal sellerNote. Lookup by orderId or orderNumber.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        orderId: { type: 'string' },
        orderNumber: { type: 'string' },
        status: { type: 'string', enum: ['pending', 'delivered', 'cancelled'] },
        sellerNote: { type: 'string' }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'upload_product_image',
    title: 'Upload & Attach Product Image',
    description: 'Uploads and hosts an image permanently on KadaLink (/api/media/<id>) from either imageBase64 (raw or data URL) or a public https:// sourceImageUrl, and attaches it directly to an existing product (or store logo/banner) without creating duplicates.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string' },
        productId: { type: 'string', description: 'Existing product ID (optional if productName is given or target is logo/banner).' },
        productName: { type: 'string', description: 'Existing product name (case-insensitive match).' },
        target: { type: 'string', enum: ['product', 'logo', 'banner'], description: 'Defaults to "product".' },
        imageBase64: { type: 'string', description: 'Base64-encoded JPG/PNG/WebP/GIF image bytes or data:image/...;base64,... URL (max 4 MB).' },
        sourceImageUrl: { type: 'string', description: 'Public https:// URL of an image to download, verify, host on KadaLink, and attach.' },
        filename: { type: 'string', description: 'Optional original filename.' }
      },
      required: ['storeSlug'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true }
  },
  {
    name: 'create_photo_upload_link',
    title: 'Create 1-Tap Photo Upload Link',
    description: 'Creates a temporary 30-minute signed HTTPS upload page link for a store (optionally highlighting specific products). Best when the seller has generated images in ChatGPT viewer or photos on their device to attach directly.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string' },
        productIds: { type: 'array', items: { type: 'string' } },
        productNames: { type: 'array', items: { type: 'string' } }
      },
      required: ['storeSlug'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_store_share_links',
    title: 'Get Store Share Links',
    description: 'Returns the live storefront URL, seller dashboard URL, WhatsApp link, and ready-to-share promotional message for a store.',
    requiredScope: 'seller:read',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string' }
      },
      required: ['storeSlug'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'get_storefront_design',
    title: 'Get Storefront Design & Customization Schema',
    description: 'Returns a store’s current storefrontMode (default or custom), saved customDesign (structured or full HTML/CSS/JS code summary), revision history, full KADALINK_BRIDGE_DOCS for unconstrained custom HTML/CSS/JS websites via publish_custom_website, 4 D2C presets for quick customize_storefront calls, and product list (IDs/names/images).',
    requiredScope: 'seller:read',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string', description: 'Unique store URL slug.' },
        includeCode: { type: 'boolean', description: 'If true, include full saved customCode HTML/CSS/JS even if large.' }
      },
      required: ['storeSlug'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'customize_storefront',
    title: 'Customize Entire Storefront Design',
    description: 'Applies a full custom D2C storefront design (colors, typography, ordered sections, hero, promo/bundle banners, trust badges, lookbook gallery, brand story, how-to-order, FAQ, footer, and global/per-product image framing) to a store in one call while keeping KadaLink’s native cart and WhatsApp ordering backend intact. Saves the previous custom design into rollback history and activates custom mode unless activate: false. Sellers can always switch back to KadaLink default via set_storefront_mode or the dashboard UI.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string', description: 'Unique store URL slug.' },
        preset: {
          type: 'string',
          enum: ['bold-d2c', 'organic-direct', 'luxury-editorial', 'minimal-artisan'],
          description: 'Blueprint preset to start from (bold-d2c = Jumping Cliff urban D2C style, organic-direct = Mama Leeba warm organic/bundle style, luxury-editorial, minimal-artisan).'
        },
        designName: { type: 'string', description: 'Friendly name shown in the seller’s revision history (e.g. "Jumping Cliff Bold Drop").' },
        theme: {
          type: 'object',
          description: 'Optional color, typography, shape, and global product image framing overrides (hex/rgb colors only).',
          properties: {
            bg: { type: 'string' },
            surface: { type: 'string' },
            surfaceAlt: { type: 'string' },
            text: { type: 'string' },
            mutedText: { type: 'string' },
            primary: { type: 'string' },
            primaryText: { type: 'string' },
            accent: { type: 'string' },
            accentText: { type: 'string' },
            border: { type: 'string' },
            headerBg: { type: 'string' },
            headerText: { type: 'string' },
            footerBg: { type: 'string' },
            footerText: { type: 'string' },
            fontPreset: { type: 'string', enum: [...CUSTOM_FONT_PRESETS] },
            radius: { type: 'string', enum: ['none', 'sm', 'md', 'lg', 'xl', 'pill'] },
            cardStyle: { type: 'string', enum: ['elevated', 'bordered', 'minimal', 'glass', 'editorial'] },
            buttonStyle: { type: 'string', enum: ['solid', 'outline', 'pill', 'sharp'] },
            density: { type: 'string', enum: ['compact', 'comfortable', 'airy'] },
            imageStyle: {
              type: 'object',
              description: 'Global product image framing so photos fit the new design cleanly (e.g. fit="contain" + padding="sm" for pouches, fit="cover" + aspectRatio="4:5" for fashion/bags).',
              properties: {
                aspectRatio: { type: 'string', enum: ['1:1', '4:5', '3:4', '4:3', '16:9'] },
                fit: { type: 'string', enum: ['cover', 'contain'] },
                focalPoint: { type: 'string', enum: ['center', 'top', 'bottom', 'left', 'right'] },
                imageBg: { type: 'string' },
                padding: { type: 'string', enum: ['none', 'sm', 'md'] },
                filter: { type: 'string', enum: ['none', 'warm', 'crisp', 'vivid', 'editorial'] },
                hoverEffect: { type: 'string', enum: ['zoom', 'lift', 'none'] }
              }
            }
          }
        },
        sections: {
          type: 'array',
          description: 'Optional ordered list of up to 14 sections. Each section requires { type } and supports announcement_bar, hero, promo_banner, trust_badges, category_showcase, product_grid, brand_story, feature_grid, gallery, how_to_order, testimonials, faq, cta_banner, custom_footer.',
          items: { type: 'object' }
        },
        productImageStyles: {
          type: 'object',
          description: 'Optional per-product image framing & badge map keyed by product ID OR exact product name (case-insensitive): { fit, focalPoint, aspectRatio, imageBg, padding, badge, compareAtPrice }.'
        },
        logoUrl: { type: 'string', description: 'Optional safe https:// or /api/media/... logo URL.' },
        bannerUrl: { type: 'string', description: 'Optional safe https:// or /api/media/... hero banner URL.' },
        activate: { type: 'boolean', description: 'Defaults to true (switches live storefront to custom mode immediately).' }
      },
      required: ['storeSlug'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true }
  },
  {
    name: 'set_storefront_mode',
    title: 'Switch Custom/Default Storefront or Rollback',
    description: 'Switches a store between its saved custom storefront design and the standard KadaLink default template (preserving the custom design unless resetCustomDesign: true and confirm: true), or rolls back to a previous saved custom revision.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string', description: 'Unique store URL slug.' },
        mode: { type: 'string', enum: ['default', 'custom'], description: 'Target storefront display mode.' },
        templateId: { type: 'string', enum: TEMPLATE_IDS, description: 'Optional KadaLink default template ID when switching to default mode.' },
        rollbackToPrevious: { type: 'boolean', description: 'If true, restores the most recent saved revision from customDesignHistory and activates custom mode.' },
        revisionId: { type: 'string', description: 'Optional specific revision ID from get_storefront_design to restore.' },
        resetCustomDesign: { type: 'boolean', description: 'If true (with confirm: true), permanently removes the saved custom design and history and switches to default.' },
        confirm: { type: 'boolean', description: 'Required to be true when resetCustomDesign is true.' }
      },
      required: ['storeSlug'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true }
  },
  {
    name: 'publish_custom_website',
    title: 'Publish Any Custom HTML/CSS/JS Website',
    description: 'Publishes an unconstrained custom storefront built with arbitrary HTML, CSS, and vanilla JavaScript — allowing you to clone or create ANY website design/layout in the world (with zero fixed section restrictions) while running securely inside a zero-trust sandboxed iframe (no allow-same-origin) wired directly to KadaLink’s real cart and WhatsApp checkout via window.KADALINK_STORE, window.KadaLink, and data-kadalink-* attributes. Saves the previous custom design to rollback history and activates custom mode unless activate: false. Sellers can always switch back to KadaLink default via set_storefront_mode or the UI.',
    requiredScope: 'seller:write',
    inputSchema: {
      type: 'object',
      properties: {
        storeSlug: { type: 'string', description: 'Unique store URL slug.' },
        designName: { type: 'string', description: 'Friendly name shown in the seller’s revision history (e.g. "Jumping Cliff Full Clone").' },
        html: {
          type: 'string',
          description: 'Full HTML5 document or body markup (max 140 KB). Wire add-to-cart buttons with data-kadalink-add="<productId or exact name>", cart openers with data-kadalink-open-cart, WhatsApp buttons with data-kadalink-whatsapp, and live counters with data-kadalink-cart-count / data-kadalink-cart-subtotal.'
        },
        css: {
          type: 'string',
          description: 'Optional stylesheet injected cleanly into <head> (max 60 KB). Use responsive mobile-first CSS (360px+) and object-fit: cover/contain to frame photos perfectly.'
        },
        js: {
          type: 'string',
          description: 'Optional vanilla JavaScript injected at end of <body> (max 60 KB). Read live products from window.KADALINK_STORE.products and interact with KadaLink cart/checkout via window.KadaLink.addToCart / updateQuantity / openCart / openWhatsApp / onCartChange.'
        },
        logoUrl: { type: 'string', description: 'Optional safe https:// or /api/media/... logo URL.' },
        bannerUrl: { type: 'string', description: 'Optional safe https:// or /api/media/... hero banner URL.' },
        activate: { type: 'boolean', description: 'Defaults to true (switches live storefront to custom mode immediately).' }
      },
      required: ['storeSlug', 'html'],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true }
  }
];

function hasScope(scopes: OAuthScope[], required: OAuthScope): boolean {
  if (required === 'seller:read') {
    return scopes.includes('seller:read') || scopes.includes('seller:write');
  }
  return scopes.includes('seller:write');
}

function isAdminAuth(auth: McpAuthContext): boolean {
  return auth.role === 'admin' && isAdminEmail(auth.email);
}

function canManageStore(store: Store, auth: McpAuthContext): boolean {
  return (
    store.ownerEmail.toLowerCase() === auth.email.toLowerCase() ||
    isAdminAuth(auth)
  );
}

function canManageOrder(order: Order, auth: McpAuthContext): boolean {
  return (
    order.ownerEmail.toLowerCase() === auth.email.toLowerCase() ||
    isAdminAuth(auth)
  );
}

function formatStoreSummary(store: Store, origin: string) {
  return {
    id: store.id,
    slug: store.slug,
    name: store.name,
    tagline: store.tagline,
    whatsappNumber: store.whatsappNumber,
    templateId: store.templateId,
    storefrontMode: store.storefrontMode || 'default',
    hasCustomDesign: Boolean(store.customDesign),
    customDesignName: store.customDesign?.name || null,
    locale: store.locale || 'en',
    country: store.country || 'IN',
    currency: store.currency || 'INR',
    productCount: store.products.length,
    liveUrl: `${origin}/store/${store.slug}`,
    updatedAt: store.updatedAt
  };
}

function sanitizeDeliverySettings(input: unknown, fallback: StoreDeliverySettings): StoreDeliverySettings {
  if (!input || typeof input !== 'object') return fallback;
  const raw = input as Partial<StoreDeliverySettings>;
  const method = raw.method && ['delivery', 'pickup', 'both'].includes(raw.method) ? raw.method : fallback.method;
  const feeMode = raw.feeMode && ['flat', 'free', 'chat'].includes(raw.feeMode) ? raw.feeMode : fallback.feeMode;
  const flatFee =
    raw.flatFee !== undefined && Number.isFinite(Number(raw.flatFee)) && Number(raw.flatFee) >= 0
      ? Number(raw.flatFee)
      : fallback.flatFee;
  const freeAboveThreshold =
    raw.freeAboveThreshold !== undefined &&
    Number.isFinite(Number(raw.freeAboveThreshold)) &&
    Number(raw.freeAboveThreshold) >= 0
      ? Number(raw.freeAboveThreshold)
      : fallback.freeAboveThreshold;
  const paymentMethods = Array.isArray(raw.paymentMethods)
    ? raw.paymentMethods.filter(
        (m): m is 'upi' | 'cod' | 'chat' => typeof m === 'string' && ['upi', 'cod', 'chat'].includes(m)
      )
    : fallback.paymentMethods;

  return {
    ...fallback,
    method,
    feeMode,
    flatFee,
    freeAboveThreshold,
    paymentMethods: paymentMethods && paymentMethods.length > 0 ? paymentMethods : fallback.paymentMethods,
    deliveryNotes:
      typeof raw.deliveryNotes === 'string' ? raw.deliveryNotes.trim().slice(0, 400) : fallback.deliveryNotes
  };
}

function findProductIndex(products: Product[], productId?: string, productName?: string): number {
  if (productId && productId.trim()) {
    const idx = products.findIndex((p) => p.id === productId.trim());
    if (idx >= 0) return idx;
  }
  if (productName && productName.trim()) {
    const lower = productName.trim().toLowerCase();
    const exact = products.findIndex((p) => p.name.trim().toLowerCase() === lower);
    if (exact >= 0) return exact;
    return products.findIndex((p) => p.name.trim().toLowerCase().includes(lower));
  }
  return -1;
}

function toolSuccess(data: Record<string, unknown>) {
  return {
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
    isError: false
  };
}

function toolError(message: string) {
  return {
    content: [{ type: 'text', text: message }],
    isError: true
  };
}

function buildAuthChallengeResult(origin: string, resourceMetadataPath: string, requiredScope: OAuthScope) {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanMeta = resourceMetadataPath.startsWith('/') ? resourceMetadataPath : `/${resourceMetadataPath}`;
  const scope = requiredScope === 'seller:write' ? 'seller:read seller:write' : requiredScope;
  return {
    content: [
      {
        type: 'text',
        text: 'Sign in with Google to connect your KadaLink seller account and continue.'
      }
    ],
    _meta: {
      'mcp/www_authenticate': [
        `Bearer resource_metadata="${cleanOrigin}${cleanMeta}", error="insufficient_scope", scope="${scope}", error_description="Connect your KadaLink account with Google to continue"`
      ]
    },
    isError: true
  };
}

function getPublicThemes() {
  return Object.values(TEMPLATES).map((t) => ({
    id: t.id,
    name: t.name,
    tagline: t.tagline,
    badge: t.badge,
    accentColor: t.accentColor,
    description: t.description
  }));
}

async function executeTool(
  toolName: string,
  args: Record<string, unknown>,
  auth: McpAuthContext
) {
  const origin = auth.origin.replace(/\/+$/, '');

  switch (toolName) {
    case 'list_store_themes':
      return toolSuccess({ themes: getPublicThemes() });

    case 'get_seller_profile': {
      const user = await getUserByEmail(auth.email);
      const stores = isAdminAuth(auth)
        ? (await getAllStores()).filter((s) => !s.closed)
        : await getStoresByOwner(auth.email);
      return toolSuccess({
        email: auth.email,
        name: user?.name || auth.email.split('@')[0],
        role: auth.role,
        businessWhatsapp: user?.businessWhatsapp || '',
        locale: user?.locale || 'en',
        storeCount: stores.length,
        scopes: auth.scopes
      });
    }

    case 'list_my_stores': {
      const stores = isAdminAuth(auth)
        ? (await getAllStores()).filter((s) => !s.closed)
        : await getStoresByOwner(auth.email);
      return toolSuccess({
        count: stores.length,
        stores: stores.map((s) => formatStoreSummary(s, origin))
      });
    }

    case 'get_store': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      if (!slug) return toolError('storeSlug is required.');
      const store = await getStoreBySlug(slug);
      if (!store || store.closed || !canManageStore(store, auth)) {
        return toolError(`Store "${slug}" was not found in your account.`);
      }
      return toolSuccess({
        store: {
          ...store,
          liveUrl: `${origin}/store/${store.slug}`
        }
      });
    }

    case 'create_store': {
      const name = typeof args.name === 'string' ? args.name.trim().slice(0, 100) : '';
      const whatsappNumber = normalizePhone(typeof args.whatsappNumber === 'string' ? args.whatsappNumber : '');
      if (!name || !whatsappNumber) {
        return toolError('Store name and a valid WhatsApp number (including country code) are required.');
      }

      const rawProducts = Array.isArray(args.products) ? args.products : [];
      const products: Product[] = rawProducts
        .slice(0, 20)
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
        .map((p, idx): Product | null => {
          const pName = typeof p.name === 'string' ? p.name.trim().slice(0, 100) : '';
          const price = Number(p.price);
          if (!pName || !Number.isFinite(price) || price <= 0 || price > 100_000_000) return null;
          return {
            id: `prod-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            name: pName,
            description: typeof p.description === 'string' ? p.description.trim().slice(0, 300) : '',
            price,
            unit: typeof p.unit === 'string' && p.unit.trim() ? p.unit.trim().slice(0, 40) : '1 Unit',
            imageUrl: sanitizeImageUrl(p.imageUrl, ''),
            inStock: p.inStock !== false,
            category: typeof p.category === 'string' && p.category.trim() ? p.category.trim().slice(0, 50) : 'General'
          };
        })
        .filter((p): p is Product => p !== null);

      if (products.length === 0) {
        return toolError('Provide at least one product with a name and positive price.');
      }

      const rawCountry = typeof args.country === 'string' ? args.country.trim().toUpperCase() : '';
      const country = /^[A-Z]{2}$/.test(rawCountry)
        ? rawCountry
        : whatsappNumber.startsWith('971')
        ? 'AE'
        : 'IN';
      const rawCurrency = typeof args.currency === 'string' ? args.currency.trim().toUpperCase() : '';
      const currency = /^[A-Z]{3}$/.test(rawCurrency) ? rawCurrency : getCurrencyForCountry(country);
      const locale: SupportedLanguage =
        typeof args.locale === 'string' && VALID_LOCALES.has(args.locale as SupportedLanguage)
          ? (args.locale as SupportedLanguage)
          : 'en';
      const templateId: TemplateId =
        typeof args.templateId === 'string' && args.templateId in TEMPLATES
          ? (args.templateId as TemplateId)
          : 'modern-minimal';

      const user = await getUserByEmail(auth.email);
      const saved = await withStoreWrite(async () => {
        const stores = await getAllStores();
        const storeId = `store-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const slug = availableStoreSlug(name, storeId, stores);
        const now = new Date().toISOString();
        const store: Store = {
          id: storeId,
          slug,
          name,
          tagline: typeof args.tagline === 'string' ? args.tagline.trim().slice(0, 140) : '',
          description: typeof args.description === 'string' ? args.description.trim().slice(0, 500) : '',
          whatsappNumber,
          ownerEmail: auth.email,
          ownerName: user?.name || auth.email.split('@')[0],
          ownerAvatar: user?.avatar,
          templateId,
          country,
          currency,
          locale,
          deliverySettings: {
            method: 'both',
            feeMode: 'chat',
            flatFee: 0,
            freeAboveThreshold: 0,
            paymentMethods: ['chat']
          },
          products,
          createdAt: now,
          updatedAt: now
        };
        return saveStore(store);
      });

      return toolSuccess({
        store: formatStoreSummary(saved, origin),
        liveUrl: `${origin}/store/${saved.slug}`,
        dashboardUrl: `${origin}/dashboard?store=${encodeURIComponent(saved.slug)}`
      });
    }

    case 'update_store': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      if (!slug) return toolError('storeSlug is required.');

      return await withStoreWrite(async () => {
        const store = await getStoreBySlug(slug);
        if (!store || store.closed || !canManageStore(store, auth)) {
          return toolError(`Store "${slug}" was not found in your account.`);
        }
        if (store.suspended && auth.role !== 'admin') {
          return toolError('This store is currently suspended by KadaLink Trust & Safety.');
        }

        const nextName =
          typeof args.name === 'string' && args.name.trim()
            ? args.name.trim().slice(0, 100)
            : store.name;
        let nextPhone = store.whatsappNumber;
        if (typeof args.whatsappNumber === 'string') {
          const normalized = normalizePhone(args.whatsappNumber);
          if (!normalized) {
            return toolError('Invalid whatsappNumber. Include country code (digits only, 8-15 chars).');
          }
          nextPhone = normalized;
        }
        const nextTemplateId: TemplateId =
          typeof args.templateId === 'string' && args.templateId in TEMPLATES
            ? (args.templateId as TemplateId)
            : store.templateId;
        const nextLocale: SupportedLanguage =
          typeof args.locale === 'string' && VALID_LOCALES.has(args.locale as SupportedLanguage)
            ? (args.locale as SupportedLanguage)
            : (store.locale || 'en');
        const nextCountry =
          typeof args.country === 'string' && /^[A-Z]{2}$/i.test(args.country.trim())
            ? args.country.trim().toUpperCase()
            : store.country;
        const nextCurrency =
          typeof args.currency === 'string' && /^[A-Z]{3}$/i.test(args.currency.trim())
            ? args.currency.trim().toUpperCase()
            : store.currency;

        const updated = await saveStore({
          ...store,
          name: nextName,
          whatsappNumber: nextPhone,
          tagline: typeof args.tagline === 'string' ? args.tagline.trim().slice(0, 160) : store.tagline,
          description: typeof args.description === 'string' ? args.description.trim().slice(0, 1000) : store.description,
          templateId: nextTemplateId,
          locale: nextLocale,
          country: nextCountry,
          currency: nextCurrency,
          upiId: typeof args.upiId === 'string' ? args.upiId.trim().slice(0, 120) : store.upiId,
          upiName: typeof args.upiName === 'string' ? args.upiName.trim().slice(0, 100) : store.upiName,
          deliverySettings: sanitizeDeliverySettings(args.deliverySettings, store.deliverySettings)
        });

        return toolSuccess({
          store: formatStoreSummary(updated, origin),
          deliverySettings: updated.deliverySettings
        });
      });
    }

    case 'delete_store': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      if (!slug) return toolError('storeSlug is required.');
      if (args.confirm !== true) {
        return toolError('Refusing to close store without confirm: true.');
      }

      return await withStoreWrite(async () => {
        const store = await getStoreBySlug(slug);
        if (!store || store.closed || !canManageStore(store, auth)) {
          return toolError(`Store "${slug}" was not found in your account.`);
        }
        const deleted = await deleteStore(store.id);
        return toolSuccess({ deleted, storeSlug: store.slug, storeId: store.id });
      });
    }

    case 'add_product': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      const name = typeof args.name === 'string' ? args.name.trim().slice(0, 100) : '';
      const price = Number(args.price);
      if (!slug || !name || !Number.isFinite(price) || price <= 0 || price > 100_000_000) {
        return toolError('storeSlug, product name, and a positive price are required.');
      }

      return await withStoreWrite(async () => {
        const store = await getStoreBySlug(slug);
        if (!store || store.closed || !canManageStore(store, auth)) {
          return toolError(`Store "${slug}" was not found in your account.`);
        }
        if (store.suspended && auth.role !== 'admin') {
          return toolError('This store is currently suspended by KadaLink Trust & Safety.');
        }
        if (store.products.length >= 200) {
          return toolError('Store has reached the maximum of 200 products.');
        }

        const product: Product = {
          id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name,
          price,
          unit: typeof args.unit === 'string' && args.unit.trim() ? args.unit.trim().slice(0, 40) : '1 Unit',
          description: typeof args.description === 'string' ? args.description.trim().slice(0, 500) : '',
          category: typeof args.category === 'string' && args.category.trim() ? args.category.trim().slice(0, 60) : 'General',
          imageUrl: sanitizeImageUrl(args.imageUrl, ''),
          inStock: args.inStock !== false
        };

        const updated = await saveStore({
          ...store,
          products: [...store.products, product]
        });

        return toolSuccess({
          storeSlug: updated.slug,
          product,
          productCount: updated.products.length
        });
      });
    }

    case 'update_product': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      const productId = typeof args.productId === 'string' ? args.productId : undefined;
      const productName = typeof args.productName === 'string' ? args.productName : undefined;
      if (!slug || (!productId && !productName)) {
        return toolError('storeSlug and either productId or productName are required.');
      }

      return await withStoreWrite(async () => {
        const store = await getStoreBySlug(slug);
        if (!store || store.closed || !canManageStore(store, auth)) {
          return toolError(`Store "${slug}" was not found in your account.`);
        }
        if (store.suspended && auth.role !== 'admin') {
          return toolError('This store is currently suspended by KadaLink Trust & Safety.');
        }

        const idx = findProductIndex(store.products, productId, productName);
        if (idx < 0) {
          return toolError('Product not found in this store.');
        }

        const existing = store.products[idx];
        let nextPrice = existing.price;
        if (args.price !== undefined) {
          const parsed = Number(args.price);
          if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100_000_000) {
            return toolError('Price must be a positive number.');
          }
          nextPrice = parsed;
        }

        const updatedProduct: Product = {
          ...existing,
          name: typeof args.name === 'string' && args.name.trim() ? args.name.trim().slice(0, 100) : existing.name,
          price: nextPrice,
          unit: typeof args.unit === 'string' ? args.unit.trim().slice(0, 40) : existing.unit,
          description: typeof args.description === 'string' ? args.description.trim().slice(0, 500) : existing.description,
          category: typeof args.category === 'string' ? args.category.trim().slice(0, 60) : existing.category,
          imageUrl: args.imageUrl !== undefined ? sanitizeImageUrl(args.imageUrl, '') : existing.imageUrl,
          inStock: typeof args.inStock === 'boolean' ? args.inStock : existing.inStock
        };

        const nextProducts = [...store.products];
        nextProducts[idx] = updatedProduct;
        const updated = await saveStore({ ...store, products: nextProducts });

        return toolSuccess({
          storeSlug: updated.slug,
          product: updatedProduct
        });
      });
    }

    case 'delete_product': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      const productId = typeof args.productId === 'string' ? args.productId : undefined;
      const productName = typeof args.productName === 'string' ? args.productName : undefined;
      if (!slug || (!productId && !productName)) {
        return toolError('storeSlug and either productId or productName are required.');
      }

      if (args.confirm !== true) {
        return toolError('Refusing to delete product without confirm: true.');
      }

      return await withStoreWrite(async () => {
        const store = await getStoreBySlug(slug);
        if (!store || store.closed || !canManageStore(store, auth)) {
          return toolError(`Store "${slug}" was not found in your account.`);
        }
        if (store.suspended && auth.role !== 'admin') {
          return toolError('This store is currently suspended by KadaLink Trust & Safety.');
        }

        const matches = store.products.map((p, i) => ({ p, i })).filter(({ p }) =>
          productId?.trim()
            ? p.id === productId.trim()
            : p.name.trim().toLowerCase() === productName?.trim().toLowerCase()
        );
        if (matches.length > 1) return toolError('More than one product matches. Use the exact productId.');
        const idx = matches[0]?.i ?? -1;
        if (idx < 0) {
          return toolError('Product not found in this store.');
        }

        const [removed] = store.products.slice(idx, idx + 1);
        const nextProducts = store.products.filter((_, i) => i !== idx);
        const updated = await saveStore({ ...store, products: nextProducts });

        return toolSuccess({
          deleted: true,
          storeSlug: updated.slug,
          removedProduct: removed,
          remainingCount: updated.products.length
        });
      });
    }

    case 'list_orders': {
      const all = isAdminAuth(auth) ? await getAllOrders() : await getOrdersByOwner(auth.email);
      let filtered = [...all];

      if (typeof args.storeSlug === 'string' && args.storeSlug.trim()) {
        const slug = args.storeSlug.trim().toLowerCase();
        filtered = filtered.filter((o) => o.storeSlug.toLowerCase() === slug);
      }

      if (typeof args.status === 'string' && VALID_ORDER_STATUSES.has(args.status as OrderStatus)) {
        filtered = filtered.filter((o) => o.status === args.status);
      }

      const fromDate = typeof args.fromDate === 'string' ? args.fromDate.trim() : undefined;
      const toDate = typeof args.toDate === 'string' ? args.toDate.trim() : undefined;
      if (fromDate || toDate) {
        filtered = filterOrdersByDateRange(filtered, { from: fromDate, to: toDate });
      }

      filtered.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      const rawLimit = typeof args.limit === 'number' && Number.isFinite(args.limit) ? Math.floor(args.limit) : 50;
      const limit = Math.max(1, Math.min(100, rawLimit));
      const sliced = filtered.slice(0, limit);
      const totalRevenue = Number(
        filtered
          .filter((o) => o.status !== 'cancelled')
          .reduce((sum, o) => sum + Number(o.total || 0), 0)
          .toFixed(2)
      );

      return toolSuccess({
        summary: summarizeOrders(filtered),
        totalRevenue,
        returnedCount: sliced.length,
        orders: sliced
      });
    }

    case 'update_order': {
      const orderId = typeof args.orderId === 'string' ? args.orderId.trim() : '';
      const orderNumber = typeof args.orderNumber === 'string' ? args.orderNumber.trim().toUpperCase() : '';
      if (!orderId && !orderNumber) {
        return toolError('Provide orderId or orderNumber.');
      }

      const status = typeof args.status === 'string' ? (args.status.trim() as OrderStatus) : undefined;
      if (status !== undefined && !VALID_ORDER_STATUSES.has(status)) {
        return toolError('status must be pending, delivered, or cancelled.');
      }

      const sellerNote = typeof args.sellerNote === 'string' ? args.sellerNote : undefined;
      if (status === undefined && sellerNote === undefined) {
        return toolError('Provide status and/or sellerNote to update.');
      }

      return await withOrderWrite(async () => {
        let existing: Order | undefined;
        if (orderId) {
          existing = await getOrderById(orderId);
        } else {
          const pool = isAdminAuth(auth) ? await getAllOrders() : await getOrdersByOwner(auth.email);
          existing = pool.find((o) => o.orderNumber.toUpperCase() === orderNumber);
        }

        if (!existing || !canManageOrder(existing, auth)) {
          return toolError('Order not found in your account.');
        }

        const updated = await updateOrder(existing.id, { status, sellerNote });
        if (!updated) {
          return toolError('Order not found.');
        }

        return toolSuccess({ order: updated });
      });
    }

    case 'upload_product_image': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      if (!slug) return toolError('storeSlug is required.');
      const target =
        args.target === 'logo' || args.target === 'banner' ? args.target : 'product';
      const productId = typeof args.productId === 'string' ? args.productId : undefined;
      const productName = typeof args.productName === 'string' ? args.productName : undefined;
      if (target === 'product' && !productId && !productName) {
        return toolError('Provide productId or productName (or set target to "logo" or "banner").');
      }

      const imageBase64 = typeof args.imageBase64 === 'string' ? args.imageBase64.trim() : '';
      const sourceImageUrl = typeof args.sourceImageUrl === 'string' ? args.sourceImageUrl.trim() : '';
      if (!imageBase64 && !sourceImageUrl) {
        return toolError('Provide either imageBase64 or sourceImageUrl.');
      }

      let buffer: Buffer;
      if (imageBase64) {
        const decoded = decodeBase64Image(imageBase64);
        if (!decoded) {
          return toolError('imageBase64 is invalid or exceeds the 4 MB limit.');
        }
        buffer = decoded;
      } else {
        try {
          buffer = await fetchExternalImageSafely(sourceImageUrl);
        } catch (err) {
          return toolError(err instanceof Error ? err.message : 'Could not fetch sourceImageUrl.');
        }
      }

      const filename = typeof args.filename === 'string' ? args.filename.trim() : undefined;

      return await withStoreWrite(async () => {
        const store = await getStoreBySlug(slug);
        if (!store || store.closed || !canManageStore(store, auth)) {
          return toolError(`Store "${slug}" was not found in your account.`);
        }
        if (store.suspended && auth.role !== 'admin') {
          return toolError('This store is currently suspended by KadaLink Trust & Safety.');
        }

        let targetProductIdx = -1;
        if (target === 'product') {
          targetProductIdx = findProductIndex(store.products, productId, productName);
          if (targetProductIdx < 0) {
            return toolError('Product not found in this store.');
          }
        }

        let asset;
        try {
          asset = await saveMediaAsset({
            ownerEmail: store.ownerEmail,
            buffer,
            filename: filename || (target === 'product' ? store.products[targetProductIdx].name : target)
          });
        } catch (err) {
          return toolError(err instanceof Error ? err.message : 'Could not save image.');
        }

        const absoluteUrl = `${origin}${asset.path}`;

        if (target === 'logo') {
          await saveStore({ ...store, logoUrl: asset.path });
          return toolSuccess({
            mediaId: asset.id,
            imageUrl: absoluteUrl,
            relativeUrl: asset.path,
            mimeType: asset.mimeType,
            bytes: asset.byteSize,
            attachedTo: { type: 'logo', storeSlug: store.slug }
          });
        }
        if (target === 'banner') {
          await saveStore({ ...store, bannerUrl: asset.path });
          return toolSuccess({
            mediaId: asset.id,
            imageUrl: absoluteUrl,
            relativeUrl: asset.path,
            mimeType: asset.mimeType,
            bytes: asset.byteSize,
            attachedTo: { type: 'banner', storeSlug: store.slug }
          });
        }

        const nextProducts = [...store.products];
        nextProducts[targetProductIdx] = {
          ...nextProducts[targetProductIdx],
          imageUrl: asset.path
        };
        await saveStore({ ...store, products: nextProducts });
        return toolSuccess({
          mediaId: asset.id,
          imageUrl: absoluteUrl,
          relativeUrl: asset.path,
          mimeType: asset.mimeType,
          bytes: asset.byteSize,
          attachedTo: {
            type: 'product',
            storeSlug: store.slug,
            productId: nextProducts[targetProductIdx].id,
            productName: nextProducts[targetProductIdx].name
          }
        });
      });
    }

    case 'create_photo_upload_link': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      if (!slug) return toolError('storeSlug is required.');
      const store = await getStoreBySlug(slug);
      if (!store || store.closed || !canManageStore(store, auth)) {
        return toolError(`Store "${slug}" was not found in your account.`);
      }
      if (store.suspended && auth.role !== 'admin') {
        return toolError('This store is currently suspended by KadaLink Trust & Safety.');
      }

      const matchedIds: string[] = [];
      const rawIds = Array.isArray(args.productIds) ? args.productIds : [];
      const rawNames = Array.isArray(args.productNames) ? args.productNames : [];

      for (const id of rawIds) {
        if (typeof id === 'string') {
          const idx = findProductIndex(store.products, id);
          if (idx >= 0 && !matchedIds.includes(store.products[idx].id)) {
            matchedIds.push(store.products[idx].id);
          }
        }
      }
      for (const name of rawNames) {
        if (typeof name === 'string') {
          const idx = findProductIndex(store.products, undefined, name);
          if (idx >= 0 && !matchedIds.includes(store.products[idx].id)) {
            matchedIds.push(store.products[idx].id);
          }
        }
      }

      const { token, expiresAt } = issueMediaUploadToken({
        email: auth.email,
        role: auth.role,
        storeSlug: store.slug,
        productIds: matchedIds
      });

      const selectedProducts = matchedIds.length > 0
        ? store.products.filter((p) => matchedIds.includes(p.id))
        : store.products;

      return toolSuccess({
        storeSlug: store.slug,
        uploadUrl: `${origin}/mcp-upload?token=${encodeURIComponent(token)}`,
        expiresAt,
        products: selectedProducts.map((p) => ({
          id: p.id,
          name: p.name,
          hasPhoto: Boolean(p.imageUrl)
        }))
      });
    }

    case 'get_store_share_links': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      if (!slug) return toolError('storeSlug is required.');
      const store = await getStoreBySlug(slug);
      if (!store || store.closed || !canManageStore(store, auth)) {
        return toolError(`Store "${slug}" was not found in your account.`);
      }
      const liveUrl = `${origin}/store/${store.slug}`;
      const dashboardUrl = `${origin}/dashboard?store=${encodeURIComponent(store.slug)}`;
      const promoMessage = store.tagline
        ? `Check out ${store.name} — ${store.tagline}. Order directly on WhatsApp: ${liveUrl}`
        : `Order directly from ${store.name} on WhatsApp: ${liveUrl}`;
      const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(promoMessage)}`;
      const whatsappChatUrl = `https://wa.me/${store.whatsappNumber}`;
      return toolSuccess({
        storeSlug: store.slug,
        storeName: store.name,
        liveUrl,
        dashboardUrl,
        whatsappChatUrl,
        whatsappShareUrl,
        promoMessage
      });
    }

    case 'get_storefront_design': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      if (!slug) return toolError('storeSlug is required.');
      const store = await getStoreBySlug(slug);
      if (!store || store.closed || !canManageStore(store, auth)) {
        return toolError(`Store "${slug}" was not found in your account.`);
      }
      const includeCode = args.includeCode === true;
      const savedDesign = store.customDesign || null;
      const isCode = savedDesign?.kind === 'code' && Boolean(savedDesign.customCode);
      const htmlBytes = isCode ? savedDesign!.customCode!.html.length : 0;
      const cssBytes = isCode ? (savedDesign!.customCode!.css || '').length : 0;
      const jsBytes = isCode ? (savedDesign!.customCode!.js || '').length : 0;
      const exposedDesign = isCode
        ? {
            version: savedDesign!.version,
            kind: 'code',
            name: savedDesign!.name,
            updatedAt: savedDesign!.updatedAt,
            htmlBytes,
            cssBytes,
            jsBytes,
            ...(includeCode || htmlBytes <= 40_000 ? { customCode: savedDesign!.customCode } : { codeOmitted: 'Pass includeCode: true to fetch full HTML/CSS/JS.' })
          }
        : savedDesign;

      return toolSuccess({
        storeSlug: store.slug,
        storeName: store.name,
        liveUrl: `${origin}/store/${store.slug}`,
        storefrontMode: store.storefrontMode === 'custom' && store.customDesign ? 'custom' : 'default',
        templateId: store.templateId,
        customDesign: exposedDesign,
        bridgeGuide: KADALINK_BRIDGE_DOCS,
        revisions: (store.customDesignHistory || []).map((r) => ({
          id: r.id,
          name: r.name,
          kind: r.design?.kind || 'structured',
          savedAt: r.savedAt
        })),
        presets: Object.values(CUSTOM_STOREFRONT_PRESETS),
        supportedSectionTypes: [...CUSTOM_SECTION_TYPES],
        fontPresets: [...CUSTOM_FONT_PRESETS],
        iconNames: [...CUSTOM_ICON_NAMES],
        imageStyleOptions: {
          aspectRatio: ['1:1', '4:5', '3:4', '4:3', '16:9'],
          fit: ['cover', 'contain'],
          focalPoint: ['center', 'top', 'bottom', 'left', 'right'],
          padding: ['none', 'sm', 'md'],
          filter: ['none', 'warm', 'crisp', 'vivid', 'editorial'],
          hoverEffect: ['zoom', 'lift', 'none']
        },
        products: store.products.map((p) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          category: p.category || '',
          imageUrl: p.imageUrl || ''
        }))
      });
    }

    case 'publish_custom_website': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      if (!slug) return toolError('storeSlug is required.');
      const checked = sanitizeCustomStorefrontCode({
        html: args.html,
        css: args.css,
        js: args.js
      });
      if (!checked.code) {
        return toolError(checked.error);
      }

      return await withStoreWrite(async () => {
        const store = await getStoreBySlug(slug);
        if (!store || store.closed || !canManageStore(store, auth)) {
          return toolError(`Store "${slug}" was not found in your account.`);
        }
        if (store.suspended && auth.role !== 'admin') {
          return toolError('This store is currently suspended by KadaLink Trust & Safety.');
        }

        const nextLogoUrl = args.logoUrl !== undefined ? sanitizeImageUrl(args.logoUrl, store.logoUrl || '') : store.logoUrl;
        const nextBannerUrl = args.bannerUrl !== undefined ? sanitizeImageUrl(args.bannerUrl, store.bannerUrl || '') : store.bannerUrl;
        const storeForSanitize = { ...store, logoUrl: nextLogoUrl, bannerUrl: nextBannerUrl };

        const nextDesign = sanitizeCustomStorefrontDesign(
          {
            kind: 'code',
            name:
              typeof args.designName === 'string' && args.designName.trim()
                ? args.designName.trim()
                : `${store.name} — Custom Website`,
            customCode: checked.code
          },
          storeForSanitize,
          store.customDesign?.preset || 'bold-d2c'
        );

        const nextHistory = store.customDesign
          ? pushCustomDesignRevision(store.customDesignHistory, store.customDesign)
          : (store.customDesignHistory || []);
        const nextMode = args.activate === false ? (store.storefrontMode || 'default') : 'custom';

        const saved = await saveStore({
          ...storeForSanitize,
          storefrontMode: nextMode,
          customDesign: nextDesign,
          customDesignHistory: nextHistory
        });

        return toolSuccess({
          storeSlug: saved.slug,
          storefrontUrl: `${origin}/store/${saved.slug}`,
          dashboardThemesUrl: `${origin}/dashboard?store=${encodeURIComponent(saved.slug)}`,
          storefrontMode: saved.storefrontMode,
          kind: 'code',
          designName: nextDesign.name,
          htmlBytes: checked.code.html.length,
          cssBytes: (checked.code.css || '').length,
          jsBytes: (checked.code.js || '').length,
          revisionCount: nextHistory.length
        });
      });
    }

    case 'customize_storefront': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      if (!slug) return toolError('storeSlug is required.');

      return await withStoreWrite(async () => {
        const store = await getStoreBySlug(slug);
        if (!store || store.closed || !canManageStore(store, auth)) {
          return toolError(`Store "${slug}" was not found in your account.`);
        }
        if (store.suspended && auth.role !== 'admin') {
          return toolError('This store is currently suspended by KadaLink Trust & Safety.');
        }

        const presetArg =
          typeof args.preset === 'string' && args.preset in CUSTOM_STOREFRONT_PRESETS
            ? (args.preset as CustomPresetId)
            : undefined;
        const basePreset: CustomPresetId = presetArg || store.customDesign?.preset || 'bold-d2c';
        const baseDesign = presetArg
          ? buildPresetDesign(presetArg, store)
          : store.customDesign || buildPresetDesign(basePreset, store);

        const themePatch = args.theme && typeof args.theme === 'object' ? (args.theme as Record<string, unknown>) : {};
        const mergedTheme = {
          ...baseDesign.theme,
          ...themePatch,
          imageStyle: {
            ...baseDesign.theme.imageStyle,
            ...(themePatch.imageStyle && typeof themePatch.imageStyle === 'object'
              ? (themePatch.imageStyle as Record<string, unknown>)
              : {})
          }
        };

        const mergedProductImageStyles = {
          ...(baseDesign.productImageStyles || {}),
          ...(args.productImageStyles && typeof args.productImageStyles === 'object'
            ? (args.productImageStyles as Record<string, unknown>)
            : {})
        };

        const nextLogoUrl = args.logoUrl !== undefined ? sanitizeImageUrl(args.logoUrl, store.logoUrl || '') : store.logoUrl;
        const nextBannerUrl = args.bannerUrl !== undefined ? sanitizeImageUrl(args.bannerUrl, store.bannerUrl || '') : store.bannerUrl;
        const storeForSanitize = { ...store, logoUrl: nextLogoUrl, bannerUrl: nextBannerUrl };

        const rawCandidate = {
          preset: basePreset,
          name:
            typeof args.designName === 'string' && args.designName.trim()
              ? args.designName.trim()
              : presetArg
              ? baseDesign.name
              : baseDesign.name,
          theme: mergedTheme,
          sections: Array.isArray(args.sections) ? args.sections : baseDesign.sections,
          productImageStyles: mergedProductImageStyles
        };

        const nextDesign = sanitizeCustomStorefrontDesign(rawCandidate, storeForSanitize, basePreset);
        const nextHistory = store.customDesign
          ? pushCustomDesignRevision(store.customDesignHistory, store.customDesign)
          : (store.customDesignHistory || []);
        const nextMode = args.activate === false ? (store.storefrontMode || 'default') : 'custom';

        const saved = await saveStore({
          ...storeForSanitize,
          storefrontMode: nextMode,
          customDesign: nextDesign,
          customDesignHistory: nextHistory
        });

        return toolSuccess({
          storeSlug: saved.slug,
          storefrontUrl: `${origin}/store/${saved.slug}`,
          dashboardThemesUrl: `${origin}/dashboard?store=${encodeURIComponent(saved.slug)}`,
          storefrontMode: saved.storefrontMode,
          designName: nextDesign.name,
          preset: nextDesign.preset,
          sectionCount: nextDesign.sections.filter((s) => s.enabled !== false).length,
          revisionCount: nextHistory.length,
          customDesign: nextDesign
        });
      });
    }

    case 'set_storefront_mode': {
      const slug = typeof args.storeSlug === 'string' ? args.storeSlug.trim() : '';
      if (!slug) return toolError('storeSlug is required.');

      return await withStoreWrite(async () => {
        const store = await getStoreBySlug(slug);
        if (!store || store.closed || !canManageStore(store, auth)) {
          return toolError(`Store "${slug}" was not found in your account.`);
        }
        if (store.suspended && auth.role !== 'admin') {
          return toolError('This store is currently suspended by KadaLink Trust & Safety.');
        }

        if (args.resetCustomDesign === true) {
          if (args.confirm !== true) {
            return toolError('Permanently clearing customDesign requires confirm: true.');
          }
          const nextTemplateId =
            typeof args.templateId === 'string' && args.templateId in TEMPLATES
              ? (args.templateId as TemplateId)
              : store.templateId;
          const saved = await saveStore({
            ...store,
            templateId: nextTemplateId,
            storefrontMode: 'default',
            customDesign: undefined,
            customDesignHistory: undefined
          });
          return toolSuccess({
            storeSlug: saved.slug,
            storefrontUrl: `${origin}/store/${saved.slug}`,
            storefrontMode: 'default',
            templateId: saved.templateId,
            customDesignCleared: true
          });
        }

        const requestedRevisionId = typeof args.revisionId === 'string' ? args.revisionId.trim() : '';
        if (args.rollbackToPrevious === true || requestedRevisionId) {
          const history = store.customDesignHistory || [];
          if (history.length === 0) {
            return toolError('No previous custom design revision is available to roll back to.');
          }
          const target = requestedRevisionId
            ? history.find((r) => r.id === requestedRevisionId)
            : history[0];
          if (!target) {
            return toolError(`Revision "${requestedRevisionId}" was not found.`);
          }
          const remaining = history.filter((r) => r.id !== target.id);
          const nextHistory = pushCustomDesignRevision(remaining, store.customDesign);
          const restoredDesign = { ...target.design, updatedAt: new Date().toISOString() };
          const saved = await saveStore({
            ...store,
            storefrontMode: 'custom',
            customDesign: restoredDesign,
            customDesignHistory: nextHistory
          });
          return toolSuccess({
            storeSlug: saved.slug,
            storefrontUrl: `${origin}/store/${saved.slug}`,
            storefrontMode: 'custom',
            restoredRevisionId: target.id,
            designName: restoredDesign.name,
            revisionCount: nextHistory.length
          });
        }

        const mode = args.mode === 'custom' ? 'custom' : args.mode === 'default' ? 'default' : undefined;
        if (!mode) {
          return toolError('Provide mode ("default" or "custom"), rollbackToPrevious: true, revisionId, or resetCustomDesign: true.');
        }
        if (mode === 'custom' && !store.customDesign) {
          return toolError('No saved custom design exists yet for this store. Call customize_storefront first.');
        }
        const nextTemplateId =
          typeof args.templateId === 'string' && args.templateId in TEMPLATES
            ? (args.templateId as TemplateId)
            : store.templateId;
        const saved = await saveStore({
          ...store,
          templateId: nextTemplateId,
          storefrontMode: mode
        });
        return toolSuccess({
          storeSlug: saved.slug,
          storefrontUrl: `${origin}/store/${saved.slug}`,
          storefrontMode: saved.storefrontMode,
          templateId: saved.templateId,
          hasCustomDesign: Boolean(saved.customDesign),
          customDesignName: saved.customDesign?.name || null
        });
      });
    }

    default:
      return toolError(`Unknown tool: ${toolName}`);
  }
}

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

function negotiateProtocolVersion(requested?: unknown): string {
  if (typeof requested === 'string') {
    if ((MCP_SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)) {
      return requested;
    }
  }
  return MCP_SUPPORTED_PROTOCOL_VERSIONS[0];
}

export async function handleMcpJsonRpc(
  message: JsonRpcRequest,
  auth: McpAuthContext | null,
  opts?: { origin?: string; resourceMetadataPath?: string }
): Promise<{ response: JsonRpcResponse | null; protocolVersion?: string }> {
  if (!message || typeof message !== 'object' || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    return {
      response: {
        jsonrpc: '2.0',
        id: message?.id ?? null,
        error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' }
      }
    };
  }

  const isNotification = message.id === undefined;
  const id = message.id ?? null;
  const params = message.params && typeof message.params === 'object' ? message.params : {};

  switch (message.method) {
    case 'initialize': {
      const protocolVersion = negotiateProtocolVersion(params.protocolVersion);
      return {
        protocolVersion,
        response: {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion,
            capabilities: {
              tools: { listChanged: false }
            },
            serverInfo: MCP_SERVER_INFO,
            instructions:
              'KadaLink Seller MCP allows authenticated sellers to manage their WhatsApp storefronts, products, images, full unconstrained storefront websites, delivery settings, share links, and incoming orders. To clone ANY website or create a totally custom unconstrained layout/design (HTML/CSS/JS running safely inside a sandboxed iframe wired directly to KadaLink’s live cart & WhatsApp checkout), call get_storefront_design first to inspect live products and bridgeGuide, then call publish_custom_website. Render products dynamically from window.KADALINK_STORE.products and wire buttons using data-kadalink-add / data-kadalink-open-cart / data-kadalink-whatsapp or window.KadaLink.* so future price/stock edits update automatically. For quick curated presets without writing HTML, use customize_storefront. Sellers can switch between custom and default layouts or roll back revisions anytime with set_storefront_mode. For seller-approved product photos, attach supplied images using upload_product_image, or offer create_photo_upload_link. Only act on the connected seller’s stores. Explain the effects of writes and obtain explicit approval before publishing a new store, changing payment details, or removing products or stores. Do not initiate subscription purchases or send WhatsApp messages.'
          }
        }
      };
    }

    case 'notifications/initialized':
    case 'notifications/cancelled':
      return { response: null };

    case 'ping':
      return {
        response: {
          jsonrpc: '2.0',
          id,
          result: {}
        }
      };

    case 'tools/list': {
      const tools = SELLER_MCP_TOOLS.map(({ requiredScope, ...publicTool }) => ({
        ...publicTool,
        securitySchemes:
          requiredScope === 'none'
            ? [{ type: 'noauth' }]
            : [{ type: 'oauth2', scopes: [requiredScope] }]
      }));
      return {
        response: {
          jsonrpc: '2.0',
          id,
          result: { tools }
        }
      };
    }

    case 'resources/list':
      return {
        response: {
          jsonrpc: '2.0',
          id,
          result: { resources: [] }
        }
      };

    case 'prompts/list':
      return {
        response: {
          jsonrpc: '2.0',
          id,
          result: { prompts: [] }
        }
      };

    case 'tools/call': {
      const toolName = typeof params.name === 'string' ? params.name.trim() : '';
      const def = SELLER_MCP_TOOLS.find((t) => t.name === toolName);
      if (!def) {
        return {
          response: {
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: `Unknown tool: ${toolName}` }
          }
        };
      }

      const args =
        params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
          ? (params.arguments as Record<string, unknown>)
          : {};

      if (def.requiredScope === 'none') {
        const result = toolSuccess({ themes: getPublicThemes() });
        return {
          response: {
            jsonrpc: '2.0',
            id,
            result
          }
        };
      }

      if (!auth) {
        const challengeOrigin = opts?.origin || '';
        const metaPath = opts?.resourceMetadataPath || '/.well-known/oauth-protected-resource/api/mcp/public';
        return {
          response: {
            jsonrpc: '2.0',
            id,
            result: buildAuthChallengeResult(challengeOrigin, metaPath, def.requiredScope)
          }
        };
      }

      if (!hasScope(auth.scopes, def.requiredScope)) {
        if (opts?.resourceMetadataPath) {
          return {
            response: {
              jsonrpc: '2.0',
              id,
              result: buildAuthChallengeResult(auth.origin, opts.resourceMetadataPath, def.requiredScope)
            }
          };
        }
        throw new InsufficientScopeError(def.requiredScope);
      }

      const result = await executeTool(toolName, args, auth);
      return {
        response: {
          jsonrpc: '2.0',
          id,
          result
        }
      };
    }

    default:
      if (isNotification) return { response: null };
      return {
        response: {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Method not found: ${message.method}` }
        }
      };
  }
}
