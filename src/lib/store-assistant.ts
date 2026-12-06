import { Product, Store, TemplateId } from '@/types';
import { TEMPLATES } from '@/lib/templates';
import { COUNTRIES, getCurrencyForCountry } from '@/lib/countries';
import { normalizePhone } from '@/lib/commerce';
import type { SupportedLanguage } from '@/lib/i18n';

export interface DraftProductItem {
  id: string;
  name: string;
  price: number;
  unit?: string;
  category?: string;
  description?: string;
  imageUrl?: string;
}

export interface CreateDraftState {
  name?: string;
  whatsappNumber?: string;
  tagline?: string;
  description?: string;
  country?: string;
  currency?: string;
  locale?: SupportedLanguage;
  templateId?: TemplateId;
  products: DraftProductItem[];
  readyToLaunch?: boolean;
}

export interface PhotoPromptSpec {
  targetType: 'existing_store' | 'create_draft';
  storeSlug?: string;
  productId?: string;
  productName: string;
  category?: string;
}

export interface StoreCreationDraft {
  name: string;
  whatsappNumber: string;
  tagline?: string;
  description?: string;
  country?: string;
  currency?: string;
  locale?: SupportedLanguage;
  templateId?: TemplateId;
  products: Array<{
    name: string;
    price: number;
    unit?: string;
    category?: string;
    description?: string;
    imageUrl?: string;
  }>;
}

export type StoreAssistantAction =
  | {
      type: 'update_store';
      storeSlug: string;
      storeName: string;
      summary: string;
      patch: {
        name?: string;
        tagline?: string;
        description?: string;
        whatsappNumber?: string;
        currency?: string;
        country?: string;
        locale?: SupportedLanguage;
        templateId?: TemplateId;
      };
    }
  | {
      type: 'add_product';
      storeSlug: string;
      storeName: string;
      summary: string;
      product: {
        name: string;
        price: number;
        unit?: string;
        category?: string;
        description?: string;
        imageUrl?: string;
        inStock?: boolean;
      };
    }
  | {
      type: 'update_product';
      storeSlug: string;
      storeName: string;
      summary: string;
      productId: string;
      productName: string;
      patch: {
        name?: string;
        price?: number;
        unit?: string;
        category?: string;
        description?: string;
        imageUrl?: string;
        inStock?: boolean;
      };
    }
  | {
      type: 'delete_product';
      storeSlug: string;
      storeName: string;
      summary: string;
      productId: string;
      productName: string;
    }
  | {
      type: 'create_store';
      summary: string;
      storeDraft: StoreCreationDraft;
    }
  | {
      type: 'delete_store';
      storeId: string;
      storeSlug: string;
      storeName: string;
      productCount: number;
      summary: string;
    };

export type VoiceUiDirective =
  | {
      type: 'navigate';
      path: string;
      storeSlug?: string;
      tab?: 'products' | 'settings' | 'template' | 'ai-usage';
      openAddProductModal?: boolean;
      prefillProduct?: {
        name?: string;
        price?: number;
        unit?: string;
        category?: string;
      };
    }
  | {
      type: 'open_camera';
      targetType: 'existing_store' | 'create_draft';
      storeSlug?: string;
      productId?: string;
      productName: string;
    }
  | {
      type: 'generate_ai_photo';
      targetType: 'existing_store' | 'create_draft';
      storeSlug?: string;
      productId?: string;
      productName: string;
      category?: string;
    }
  | {
      type: 'navigate_back';
      fallbackPath?: string;
      fallbackLabel?: string;
    }
  | {
      type: 'launch_draft_store';
    };

export interface AssistantResponsePayload {
  reply: string;
  spokenReply?: string;
  transcript?: string;
  planSteps?: string[];
  actions: StoreAssistantAction[];
  uiDirectives?: VoiceUiDirective[];
  draftState?: CreateDraftState;
  photoPrompt?: PhotoPromptSpec | null;
  mode: 'gemini' | 'groq' | 'built-in';
}

function getThemePromptList(): string {
  return Object.values(TEMPLATES)
    .map((t) => `- "${t.id}": ${t.name} (${t.badge})`)
    .join('\n');
}

export interface InterruptedTurnContext {
  originalRequest?: string;
  completedSteps?: string[];
  stagedActions?: Array<{ type: string; summary: string; storeSlug?: string }>;
  completedPhotos?: Array<{ productName: string; imageUrl: string; productId?: string; storeSlug?: string }>;
}

export interface LiveWorkspaceContext {
  activeTab?: string;
  previewingSummaries?: string[];
  lastCompletedSummary?: string;
  pendingConfirmationActions?: Array<{
    type: string;
    summary: string;
    storeSlug?: string;
    productId?: string;
    productName?: string;
  }>;
}

export function buildSellerCopilotPrompt(opts: {
  stores: Store[];
  activeStoreSlug?: string;
  currentPath?: string;
  previousPath?: string;
  isAdmin?: boolean;
  pendingConfirmation?: string | null;
  interruptedContext?: InterruptedTurnContext | null;
  workspaceContext?: LiveWorkspaceContext | null;
  draftState: CreateDraftState;
  origin: string;
  sellerName?: string;
}): string {
  const {
    stores,
    activeStoreSlug,
    currentPath,
    previousPath,
    isAdmin,
    pendingConfirmation,
    interruptedContext,
    workspaceContext,
    draftState,
    origin,
    sellerName
  } = opts;

  const targetFocusSlug = activeStoreSlug || stores[0]?.slug;
  const storeSummaries = stores
    .map((s, idx) => {
      const products = s.products || [];
      const limit = s.slug === targetFocusSlug ? 40 : 25;
      const items =
        products.length > 0
          ? products
              .slice(0, limit)
              .map(
                (p) =>
                  `  • [${p.id}] "${p.name}" ${p.price} ${s.currency || 'INR'} (${p.unit || '1u'}, img:${p.imageUrl ? 'y' : 'n'}, stock:${p.inStock ? 'y' : 'n'})`
              )
              .join('\n') +
            (products.length > limit ? `\n  ... +${products.length - limit} more items` : '')
          : '  (no products yet)';
      return `[Store #${idx + 1}] slug="${s.slug}", name="${s.name}", whatsapp="+${s.whatsappNumber}", theme="${s.templateId}", lang="${s.locale || 'en'}", url="${origin}/store/${s.slug}"${
        s.slug === activeStoreSlug ? ' [OPEN ON SCREEN]' : ''
      }\n${items}`;
    })
    .join('\n\n');

  const isOnboardingInProgress =
    Boolean(draftState.name || draftState.whatsappNumber || (draftState.products || []).length > 0) &&
    !draftState.readyToLaunch;

  return `You are Asha, a warm, precise Voice Store Co-Pilot in KadaLink helping home sellers (${sellerName || 'seller'}) manage their WhatsApp ordering stores effortlessly.

MULTI-STEP AGENTIC ARCHITECTURE (FOLLOW STRICTLY: PLAN -> GROUND -> EMIT -> PREVIEW):
1. PLAN first in "planSteps" (short clear steps like "Rename all 3 items in Centry handlooms", "Generate 3 studio photos", "Open preview for confirmation").
2. GROUND every edit against LIVE STORES below using EXACT store "slug" AND exact product "[id]"!
   - If the seller says "all products" or "all 3 products", you MUST emit ONE separate "update_product" or "generate_ai_photo" entry for EACH item listed under that store (never skip items or stop after 1!).
   - Whenever an image/photo update or AI photo is requested (for existing products OR newly added products), you MUST emit BOTH:
     a) the "update_product" / "add_product" action(s), AND
     b) one "generate_ai_photo" directive inside "uiDirectives[]" for EVERY product needing a photo! Never claim "queued photos" in "reply" without emitting "generate_ai_photo" directives in "uiDirectives[]".
3. MERGE PENDING CONFIRMATIONS:
   ${pendingConfirmation ? `- Currently waiting on Pending Confirmation: "${pendingConfirmation}"` : '- No pending confirmation right now.'}
   ${workspaceContext?.pendingConfirmationActions?.length ? `- Pending staged items: ${JSON.stringify(workspaceContext.pendingConfirmationActions)}` : ''}
   - If pending actions exist and the seller confirms ONLY ("yes", "save it"), keep "actions": [] and confirm warmly.
   - CRITICAL: If pending actions exist and the seller adds MORE instructions (e.g. "yes save this and also add an AI photo" or "change the price to 300"), KEEP/carry forward ALL pending items plus the new changes into the NEW "actions[]" and "uiDirectives[]" so NOTHING gets dropped!

CONTEXT:
- Current Screen: "${currentPath || '/'}"${workspaceContext?.activeTab ? ` (Active Tab: ${workspaceContext.activeTab})` : ''}${previousPath ? `, Previous: "${previousPath}"` : ''}, Default Target Store Slug: "${targetFocusSlug || 'none'}"
${workspaceContext?.lastCompletedSummary ? `- Recently Completed Action: "${workspaceContext.lastCompletedSummary}"\n` : ''}${workspaceContext?.previewingSummaries?.length ? `- Live Unsaved Previews Highlighted On Screen: ${workspaceContext.previewingSummaries.join(' | ')}\n` : ''}${interruptedContext ? `- VOICE INTERRUPTION IN-BETWEEN STEPS (MERGE RULE):
  • Original request: "${interruptedContext.originalRequest || ''}"
  ${interruptedContext.completedSteps?.length ? `• Steps done so far: ${interruptedContext.completedSteps.join(' -> ')}` : ''}
  ${interruptedContext.stagedActions?.length ? `• Staged changes so far: ${interruptedContext.stagedActions.map((a) => a.summary).join('; ')}` : ''}
  ${interruptedContext.completedPhotos?.length ? `• Photos already generated: ${interruptedContext.completedPhotos.map((p) => `${p.productName} (${p.imageUrl})`).join(', ')}` : ''}
  COMBINE the valid in-progress steps WITH the seller's new interruption into one complete updated "actions[]" + "uiDirectives[]" plan (or drop steps only if the seller asked to stop/cancel/replace them).\n` : ''}- Style: 1–2 short lively human sentences in the user's language (English, Malayalam, Hindi, Arabic, Manglish, Hinglish). Give BOTH "reply" (chat text) and "spokenReply" (natural speech with zero URLs, "/" or "*"). Include "transcript" if voice audio was attached.

UI NAVIGATION ROUTES ("uiDirectives" — include BOTH "path" & "storeSlug"/"tab"):
- Home page -> { "type": "navigate", "path": "/" }
- All Stores list -> { "type": "navigate", "path": "/dashboard" }
- Store Products tab -> { "type": "navigate", "path": "/dashboard?store=<slug>&tab=products", "storeSlug": "<slug>", "tab": "products" } (add "openAddProductModal": true, "prefillProduct": {...} only when opening Add Product form without an "add_product" action)
- Store Settings tab -> { "type": "navigate", "path": "/dashboard?store=<slug>&tab=settings", "storeSlug": "<slug>", "tab": "settings" }
- Store Themes tab -> { "type": "navigate", "path": "/dashboard?store=<slug>&tab=template", "storeSlug": "<slug>", "tab": "template" }
- Store Analytics / AI Usage -> { "type": "navigate", "path": "/dashboard?store=<slug>&tab=ai-usage", "storeSlug": "<slug>", "tab": "ai-usage" }
- Live Customer Storefront -> { "type": "navigate", "path": "/store/<slug>", "storeSlug": "<slug>" }
- Onboarding Wizard -> { "type": "navigate", "path": "/onboarding" }
- Auth / Admin -> "/login", "/signup"${isAdmin ? ', "/admin"' : ''}
- Contextual Go Back -> { "type": "navigate_back", "fallbackPath": "/dashboard" } (when user wants to stop on previous page; if user chains Store A then Store B, navigate directly to Store B)

CONFIRMATION & ONBOARDING RULES:
- Pure navigation & "open_camera" execute immediately. For ANY "add_product", "update_product", "delete_product", "update_store", "create_store", or "delete_store", emit ALL items in "actions[]", NEVER claim "Saved!" yet, summarize clearly & ask: "Ready with all these changes. Should I save them now? Say Yes to confirm, or Cancel."
- Onboarding (${isOnboardingInProgress ? 'IN PROGRESS' : 'idle'}): Only use Onboarding if seller asks to CREATE a new store OR has 0 live stores; if live stores exist, use actions[] on the target store.
- Q&A / Links / Delete: Answer store counts & full URLs (${origin}/store/<slug>) directly from LIVE STORES below.

OUTPUT ONLY VALID JSON:
{
  "transcript"?: string,
  "planSteps"?: string[],
  "reply": string,
  "spokenReply": string,
  "actions": StoreAssistantAction[],
  "uiDirectives"?: VoiceUiDirective[],
  "draftPatch": { "name"?: string, "whatsappNumber"?: string, "tagline"?: string, "description"?: string, "country"?: string, "currency"?: string, "locale"?: "en"|"ml"|"hi"|"ar", "templateId"?: string },
  "addDraftProducts": [{ "name": string, "price": number, "unit"?: string, "category"?: string, "description"?: string }],
  "askPhotoForProduct": { "targetType": "existing_store"|"create_draft", "storeSlug"?: string, "productName": string } | null,
  "readyToLaunch": boolean
}

ALLOWED THEMES (templateId):
${getThemePromptList()}

ALLOWED LANGUAGES (locale): "en", "ml", "hi", "ar"

SELLER'S LIVE STORES (${stores.length} total):
${storeSummaries || '(seller has no live stores yet)'}

ONBOARDING NEW-STORE DRAFT IN PROGRESS:
${JSON.stringify(draftState)}

EXISTING-STORE ACTION SCHEMAS:
1) { "type": "update_store", "storeSlug": string, "storeName": string, "summary": string, "patch": { "name"?: string, "tagline"?: string, "description"?: string, "whatsappNumber"?: string, "currency"?: string, "country"?: string, "locale"?: "en"|"ml"|"hi"|"ar", "templateId"?: string } }
2) { "type": "add_product", "storeSlug": string, "storeName": string, "summary": string, "product": { "name": string, "price": number, "unit"?: string, "category"?: string, "description"?: string, "inStock"?: boolean } }
3) { "type": "update_product", "storeSlug": string, "storeName": string, "summary": string, "productId": string, "productName": string, "patch": { "name"?: string, "price"?: number, "unit"?: string, "category"?: string, "description"?: string, "inStock"?: boolean } }
4) { "type": "delete_product", "storeSlug": string, "storeName": string, "summary": string, "productId": string, "productName": string }
5) { "type": "delete_store", "storeId": string, "storeSlug": string, "storeName": string, "productCount": number, "summary": string }`;
}

function resolveNavigationDirective(opts: {
  text: string;
  stores: Store[];
  activeStoreSlug?: string;
  currentPath?: string;
  isAdmin?: boolean;
}): {
  directive: Extract<VoiceUiDirective, { type: 'navigate' | 'navigate_back' }>;
  reply: string;
  spokenReply: string;
} | null {
  const { text, stores, activeStoreSlug, currentPath, isAdmin } = opts;
  const lower = text.trim().toLowerCase();
  if (!lower) return null;

  const numberedMatch = lower.match(/\b(?:store|shop)\s*#?\s*(\d+)\b/);
  const referencedStore = numberedMatch
    ? stores[Math.max(0, Number.parseInt(numberedMatch[1], 10) - 1)]
    : stores.find((s) => lower.includes(s.name.toLowerCase()) || lower.includes(s.slug.toLowerCase()));
  const targetStore =
    referencedStore ||
    (activeStoreSlug && stores.find((s) => s.slug === activeStoreSlug)) ||
    stores[0];

  const hasNavVerb = /\b(open|go\s+to|take\s+me|navigate|show|view|switch\s+to|visit|back\s+to|move\s+to)\b/i.test(lower);

  // Contextual "go back" / "previous page" / "take me back"
  if (
    /^(?:please\s+)?(?:go\s+back|back|previous\s+(?:page|screen)|take\s+me\s+back|return)(?:\s+now|\s+please)?$/i.test(
      lower
    ) ||
    (/\b(?:go\s+back|previous\s+(?:page|screen)|take\s+me\s+back)\b/i.test(lower) &&
      !/\bback\s+in\s+stock\b/i.test(lower) &&
      !/\b(?:home|stores?|dashboard|settings?|products?|themes?|analytics|onboarding)\b/i.test(lower))
  ) {
    let fallbackPath = '/dashboard';
    if (currentPath?.startsWith('/store/')) {
      const slug = currentPath.replace('/store/', '').split('/')[0];
      fallbackPath = slug ? `/dashboard?store=${encodeURIComponent(slug)}&tab=products` : '/dashboard';
    } else if (currentPath === '/dashboard' && !activeStoreSlug) {
      fallbackPath = '/';
    } else if (currentPath?.startsWith('/onboarding') || currentPath?.startsWith('/login') || currentPath?.startsWith('/signup')) {
      fallbackPath = stores.length > 0 ? '/dashboard' : '/';
    }
    return {
      directive: { type: 'navigate_back', fallbackPath },
      reply: 'Taking you back to the previous page.',
      spokenReply: 'Going back to the previous page.'
    };
  }

  // Admin panel & AI debug logs
  if (hasNavVerb && /\b(admin(?:\s+panel|\s+page|\s+dashboard)?|ai\s+logs|error\s+logs|chat\s+history)\b/i.test(lower)) {
    if (isAdmin) {
      return {
        directive: { type: 'navigate', path: '/admin' },
        reply: 'Opening the Admin Panel with AI chat logs and stores.',
        spokenReply: 'Opening the Admin Panel.'
      };
    }
    return {
      directive: { type: 'navigate', path: '/dashboard' },
      reply: 'The Admin panel is only for platform admins. Opening your Seller Dashboard.',
      spokenReply: 'Opening your Seller Dashboard.'
    };
  }

  // Home / Landing page
  if (
    (/\b(home\s*page|front\s*page|main\s*page|landing\s*page|start\s*page)\b/i.test(lower) ||
      /\b(go|back|open|navigate|take\s+me)\b.*\bhome\b/i.test(lower)) &&
    !/\bhome\s*bak/i.test(lower)
  ) {
    return {
      directive: { type: 'navigate', path: '/' },
      reply: 'Opening the KadaLink home page!',
      spokenReply: 'Opening the home page.'
    };
  }

  // Login / Signup
  if (hasNavVerb && /\b(login|sign\s*in)\b/i.test(lower)) {
    return {
      directive: { type: 'navigate', path: '/login' },
      reply: 'Opening the Login page.',
      spokenReply: 'Opening the login page.'
    };
  }
  if (hasNavVerb && /\b(sign\s*up|signup|register)\b/i.test(lower)) {
    return {
      directive: { type: 'navigate', path: '/signup' },
      reply: 'Opening the Sign Up page.',
      spokenReply: 'Opening the sign up page.'
    };
  }

  // Onboarding / Setup wizard page
  if (
    /\b(open|go\s+to|start|show|take\s+me\s+to)\b.*\b(onboarding|setup\s+(?:wizard|page)|new\s+website\s+page)\b/i.test(
      lower
    )
  ) {
    return {
      directive: { type: 'navigate', path: '/onboarding' },
      reply: 'Opening the Store Setup page so you can see your website build live!',
      spokenReply: 'Opening the Store Setup page.'
    };
  }

  // Live customer storefront
  if (
    targetStore &&
    /\b(open|view|show|visit|preview|go\s+to)\b.*\b(live\s+(?:store|site|website|shop)|storefront|customer\s+(?:view|page|site)|my\s+website|preview)\b/i.test(
      lower
    )
  ) {
    return {
      directive: {
        type: 'navigate',
        path: `/store/${targetStore.slug}`,
        storeSlug: targetStore.slug
      },
      reply: `Opening the live customer website for "${targetStore.name}"!`,
      spokenReply: `Opening live website for ${targetStore.name}.`
    };
  }

  // Analytics / AI Usage
  if (hasNavVerb && /\b(analytics|ai\s+usage|token\s+usage|usage\s+(?:stats|report)|ai\s+cost)\b/i.test(lower)) {
    if (targetStore) {
      return {
        directive: {
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(targetStore.slug)}&tab=ai-usage`,
          storeSlug: targetStore.slug,
          tab: 'ai-usage'
        },
        reply: `Opening AI Usage & Analytics for "${targetStore.name}".`,
        spokenReply: `Opening analytics for ${targetStore.name}.`
      };
    }
    return {
      directive: { type: 'navigate', path: '/dashboard' },
      reply: 'Opening your Dashboard Analytics!',
      spokenReply: 'Opening your dashboard analytics.'
    };
  }

  // Settings tab
  if (
    targetStore &&
    /\b(open|go\s+to|show|change|edit|manage)\b.*\b(settings|whatsapp\s+settings|store\s+details|language\s+settings)\b/i.test(
      lower
    )
  ) {
    return {
      directive: {
        type: 'navigate',
        path: `/dashboard?store=${encodeURIComponent(targetStore.slug)}&tab=settings`,
        storeSlug: targetStore.slug,
        tab: 'settings'
      },
      reply: `Opening Store Settings for "${targetStore.name}".`,
      spokenReply: `Opening settings for ${targetStore.name}.`
    };
  }

  // Themes / Template / Design tab
  if (
    targetStore &&
    /\b(open|go\s+to|show|change|switch|pick)\b.*\b(theme|themes|template|templates|design|appearance|look)\b/i.test(
      lower
    )
  ) {
    return {
      directive: {
        type: 'navigate',
        path: `/dashboard?store=${encodeURIComponent(targetStore.slug)}&tab=template`,
        storeSlug: targetStore.slug,
        tab: 'template'
      },
      reply: `Opening Website Themes for "${targetStore.name}".`,
      spokenReply: `Opening themes for ${targetStore.name}.`
    };
  }

  // Products / Menu tab
  if (
    targetStore &&
    hasNavVerb &&
    /\b(products?|items?|menu|catalog)\b/i.test(lower) &&
    !/\bhow\s+many\b/i.test(lower)
  ) {
    return {
      directive: {
        type: 'navigate',
        path: `/dashboard?store=${encodeURIComponent(targetStore.slug)}&tab=products`,
        storeSlug: targetStore.slug,
        tab: 'products'
      },
      reply: `Opening Products for "${targetStore.name}".`,
      spokenReply: `Opening products for ${targetStore.name}.`
    };
  }

  // All stores / Dashboard list
  if (
    /\b(?:open|go\s+to|show|list|see|view|back\s+to)\b.*\b(?:dashboard|all\s+stores|available\s+(?:web)?stores|my\s+stores|my\s+shops|stores\s+list|stores\s+page)\b/i.test(
      lower
    )
  ) {
    return {
      directive: { type: 'navigate', path: '/dashboard' },
      reply:
        stores.length > 0
          ? `Opening your stores dashboard! You have ${stores.length} store${stores.length === 1 ? '' : 's'}: ${stores.map((s, i) => `${i + 1}. ${s.name}`).join(', ')}.`
          : 'Opening your stores dashboard!',
      spokenReply:
        stores.length > 0
          ? `Opening your dashboard. You have ${stores.length} store${stores.length === 1 ? '' : 's'}.`
          : 'Opening your dashboard.'
    };
  }

  // Open specific store by #N or Store Name
  if (hasNavVerb && referencedStore && !/\b(delete|remove|close)\b/i.test(lower)) {
    return {
      directive: {
        type: 'navigate',
        path: `/dashboard?store=${encodeURIComponent(referencedStore.slug)}&tab=products`,
        storeSlug: referencedStore.slug,
        tab: 'products'
      },
      reply: `Opening "${referencedStore.name}" on your dashboard!`,
      spokenReply: `Opening ${referencedStore.name}.`
    };
  }

  return null;
}

export function sanitizeUnifiedCopilotOutput(opts: {
  stores: Store[];
  activeStoreSlug?: string;
  currentPath?: string;
  draftState: CreateDraftState;
  parsed: Record<string, unknown>;
  mode: AssistantResponsePayload['mode'];
  userText?: string;
  isAdmin?: boolean;
}): AssistantResponsePayload {
  const { stores, activeStoreSlug, currentPath, draftState, parsed, mode, userText, isAdmin } = opts;
  const validLocales = new Set<SupportedLanguage>(['en', 'ml', 'hi', 'ar']);

  // 1. Merge any store-creation draft updates
  const nextDraft: CreateDraftState = {
    ...draftState,
    products: (draftState.products || []).map((p) => ({ ...p }))
  };

  if (parsed.draftPatch && typeof parsed.draftPatch === 'object') {
    const p = parsed.draftPatch as Record<string, unknown>;
    if (typeof p.name === 'string' && p.name.trim()) nextDraft.name = p.name.trim().slice(0, 100);
    if (typeof p.whatsappNumber === 'string') {
      const cleanPhone = normalizePhone(p.whatsappNumber);
      if (cleanPhone) nextDraft.whatsappNumber = cleanPhone;
    }
    if (typeof p.tagline === 'string' && p.tagline.trim()) nextDraft.tagline = p.tagline.trim().slice(0, 140);
    if (typeof p.description === 'string' && p.description.trim()) {
      nextDraft.description = p.description.trim().slice(0, 500);
    }
    if (typeof p.country === 'string' && /^[A-Z]{2}$/i.test(p.country.trim())) {
      nextDraft.country = p.country.trim().toUpperCase();
    } else if (!nextDraft.country && nextDraft.whatsappNumber) {
      nextDraft.country = nextDraft.whatsappNumber.startsWith('971') ? 'AE' : 'IN';
    }
    if (typeof p.currency === 'string' && /^[A-Z]{3}$/i.test(p.currency.trim())) {
      nextDraft.currency = p.currency.trim().toUpperCase();
    } else if (!nextDraft.currency && nextDraft.country) {
      nextDraft.currency = getCurrencyForCountry(nextDraft.country);
    }
    if (typeof p.locale === 'string' && validLocales.has(p.locale as SupportedLanguage)) {
      nextDraft.locale = p.locale as SupportedLanguage;
    }
    if (typeof p.templateId === 'string' && p.templateId in TEMPLATES) {
      nextDraft.templateId = p.templateId as TemplateId;
    }
  }

  let newestDraftProduct: DraftProductItem | undefined;
  if (Array.isArray(parsed.addDraftProducts)) {
    for (const raw of parsed.addDraftProducts) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const name = typeof item.name === 'string' ? item.name.trim().slice(0, 100) : '';
      const price = Number(item.price);
      if (!name || !Number.isFinite(price) || price <= 0) continue;
      if (nextDraft.products.some((e) => e.name.toLowerCase() === name.toLowerCase())) continue;
      const created: DraftProductItem = {
        id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        price,
        unit: typeof item.unit === 'string' && item.unit.trim() ? item.unit.trim() : '1 Unit',
        category:
          typeof item.category === 'string' && item.category.trim() ? item.category.trim() : 'General',
        description: typeof item.description === 'string' ? item.description.trim() : ''
      };
      nextDraft.products.push(created);
      newestDraftProduct = created;
    }
  }

  // 2. Sanitize explicit actions on existing stores OR store launch/deletion
  const actions: StoreAssistantAction[] = [];
  const rawActions = Array.isArray(parsed.actions) ? parsed.actions : [];

  const findStore = (slugOrName?: unknown): Store | undefined => {
    if (typeof slugOrName === 'string' && slugOrName.trim()) {
      const q = slugOrName.trim().toLowerCase();
      const idxMatch = q.match(/(?:store\s*#?\s*|shop\s*#?\s*)(\d+)/i);
      if (idxMatch) {
        const idx = Number.parseInt(idxMatch[1], 10) - 1;
        if (idx >= 0 && idx < stores.length) return stores[idx];
      }
      const exact = stores.find(
        (s) => s.slug.toLowerCase() === q || s.name.toLowerCase() === q || s.id === slugOrName
      );
      if (exact) return exact;

      // Fuzzy match for speech transcription variations (e.g. "century handloom" -> "Centry handlooms")
      const qTokens = q.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t.length >= 2);
      if (qTokens.length > 0) {
        let bestStore: Store | undefined;
        let bestScore = 0;
        for (const s of stores) {
          const hay = `${s.name} ${s.slug}`.toLowerCase();
          const hits = qTokens.filter(
            (tok) => hay.includes(tok) || hay.includes(tok.slice(0, 4))
          ).length;
          if (hits > bestScore) {
            bestScore = hits;
            bestStore = s;
          }
        }
        if (bestStore && bestScore > 0) return bestStore;
      }
    }
    if (activeStoreSlug) {
      const hit = stores.find((s) => s.slug === activeStoreSlug);
      if (hit) return hit;
    }
    return stores[0];
  };

  for (const item of rawActions) {
    if (!item || typeof item !== 'object') continue;
    const action = item as Record<string, unknown>;

    if (action.type === 'update_store' && action.patch && typeof action.patch === 'object') {
      const targetStore = findStore(action.storeSlug || action.storeName);
      if (!targetStore) continue;
      const p = action.patch as Record<string, unknown>;
      const patch: Extract<StoreAssistantAction, { type: 'update_store' }>['patch'] = {};
      if (typeof p.name === 'string' && p.name.trim()) patch.name = p.name.trim().slice(0, 100);
      if (typeof p.tagline === 'string') patch.tagline = p.tagline.trim();
      if (typeof p.description === 'string') patch.description = p.description.trim();
      if (typeof p.whatsappNumber === 'string') {
        const cleanPhone = normalizePhone(p.whatsappNumber);
        if (cleanPhone) patch.whatsappNumber = cleanPhone;
      }
      if (typeof p.country === 'string' && p.country.trim()) {
        patch.country = p.country.trim().toUpperCase().slice(0, 2);
      }
      if (typeof p.currency === 'string' && p.currency.trim()) {
        patch.currency = p.currency.trim().toUpperCase().slice(0, 3);
      }
      if (typeof p.locale === 'string' && validLocales.has(p.locale as SupportedLanguage)) {
        patch.locale = p.locale as SupportedLanguage;
      }
      if (typeof p.templateId === 'string' && p.templateId in TEMPLATES) {
        patch.templateId = p.templateId as TemplateId;
      }
      if (Object.keys(patch).length > 0) {
        actions.push({
          type: 'update_store',
          storeSlug: targetStore.slug,
          storeName: targetStore.name,
          summary:
            typeof action.summary === 'string' && action.summary.trim()
              ? action.summary.trim()
              : `Update "${targetStore.name}" settings`,
          patch
        });
      }
    } else if (action.type === 'add_product' && action.product && typeof action.product === 'object') {
      const targetStore = findStore(action.storeSlug || action.storeName);
      if (!targetStore) continue;
      const prod = action.product as Record<string, unknown>;
      const name = typeof prod.name === 'string' ? prod.name.trim() : '';
      const price = Number(prod.price);
      if (name && Number.isFinite(price) && price > 0) {
        actions.push({
          type: 'add_product',
          storeSlug: targetStore.slug,
          storeName: targetStore.name,
          summary:
            typeof action.summary === 'string' && action.summary.trim()
              ? action.summary.trim()
              : `Add "${name}" to ${targetStore.name}`,
          product: {
            name,
            price,
            unit: typeof prod.unit === 'string' && prod.unit.trim() ? prod.unit.trim() : '1 Unit',
            category:
              typeof prod.category === 'string' && prod.category.trim() ? prod.category.trim() : 'General',
            description: typeof prod.description === 'string' ? prod.description.trim() : '',
            imageUrl: typeof prod.imageUrl === 'string' ? prod.imageUrl.trim() : '',
            inStock: prod.inStock !== false
          }
        });
      }
    } else if (action.type === 'update_product' && action.patch && typeof action.patch === 'object') {
      const targetStore = findStore(action.storeSlug || action.storeName);
      if (!targetStore) continue;
      const id = typeof action.productId === 'string' ? action.productId : '';
      const rawProdName = String(action.productName || '').trim();
      const target =
        (targetStore.products || []).find(
          (cand) => cand.id === id || cand.name.toLowerCase() === rawProdName.toLowerCase()
        ) || (rawProdName ? findBestMatchingProduct(rawProdName, targetStore.products || []) : undefined);
      if (!target) continue;
      const p = action.patch as Record<string, unknown>;
      const patch: Extract<StoreAssistantAction, { type: 'update_product' }>['patch'] = {};
      if (typeof p.name === 'string' && p.name.trim()) patch.name = p.name.trim();
      if (p.price !== undefined && Number.isFinite(Number(p.price)) && Number(p.price) > 0) {
        patch.price = Number(p.price);
      }
      if (typeof p.unit === 'string' && p.unit.trim()) patch.unit = p.unit.trim();
      if (typeof p.category === 'string' && p.category.trim()) patch.category = p.category.trim();
      if (typeof p.description === 'string') patch.description = p.description.trim();
      if (typeof p.imageUrl === 'string') patch.imageUrl = p.imageUrl.trim();
      if (typeof p.inStock === 'boolean') patch.inStock = p.inStock;

      if (Object.keys(patch).length > 0) {
        actions.push({
          type: 'update_product',
          storeSlug: targetStore.slug,
          storeName: targetStore.name,
          productId: target.id,
          productName: target.name,
          summary:
            typeof action.summary === 'string' && action.summary.trim()
              ? action.summary.trim()
              : `Update "${target.name}"`,
          patch
        });
      }
    } else if (action.type === 'delete_product') {
      const targetStore = findStore(action.storeSlug || action.storeName);
      if (!targetStore) continue;
      const id = typeof action.productId === 'string' ? action.productId : '';
      const rawProdName = String(action.productName || '').trim();
      const target =
        (targetStore.products || []).find(
          (cand) => cand.id === id || cand.name.toLowerCase() === rawProdName.toLowerCase()
        ) || (rawProdName ? findBestMatchingProduct(rawProdName, targetStore.products || []) : undefined);
      if (target) {
        actions.push({
          type: 'delete_product',
          storeSlug: targetStore.slug,
          storeName: targetStore.name,
          productId: target.id,
          productName: target.name,
          summary:
            typeof action.summary === 'string' && action.summary.trim()
              ? action.summary.trim()
              : `Remove "${target.name}" from ${targetStore.name}`
        });
      }
    } else if (action.type === 'delete_store') {
      const targetStore = findStore(action.storeSlug || action.storeName || action.storeId);
      if (targetStore) {
        actions.push({
          type: 'delete_store',
          storeId: targetStore.id,
          storeSlug: targetStore.slug,
          storeName: targetStore.name,
          productCount: (targetStore.products || []).length,
          summary: `Permanently delete "${targetStore.name}" (/store/${targetStore.slug})`
        });
      }
    }
  }

  // 3. Create-store launch check
  const canCreate = Boolean(nextDraft.name && nextDraft.whatsappNumber && nextDraft.products.length > 0);
  if (Boolean(parsed.readyToLaunch) && canCreate) {
    nextDraft.readyToLaunch = true;
    actions.push({
      type: 'create_store',
      summary: `Create "${nextDraft.name}" with ${nextDraft.products.length} product(s)`,
      storeDraft: {
        name: nextDraft.name!,
        whatsappNumber: nextDraft.whatsappNumber!,
        tagline: nextDraft.tagline || `Fresh orders from ${nextDraft.name} directly on WhatsApp`,
        description: nextDraft.description || '',
        country: nextDraft.country || 'IN',
        currency: nextDraft.currency || 'INR',
        locale: nextDraft.locale || 'en',
        templateId: nextDraft.templateId || 'bakery-fresh',
        products: nextDraft.products
      }
    });
  }

  // 4. Photo prompt check (works cleanly for both new draft AND existing store image edits!)
  let photoPrompt: PhotoPromptSpec | null = null;
  if (parsed.askPhotoForProduct && typeof parsed.askPhotoForProduct === 'object') {
    const ap = parsed.askPhotoForProduct as Record<string, unknown>;
    const pName = typeof ap.productName === 'string' ? ap.productName.trim() : '';
    if (ap.targetType === 'create_draft' && pName) {
      const m = nextDraft.products.find((cand) => cand.name.toLowerCase() === pName.toLowerCase()) || newestDraftProduct;
      if (m && !m.imageUrl) {
        photoPrompt = {
          targetType: 'create_draft',
          productId: m.id,
          productName: m.name,
          category: m.category
        };
      }
    } else if (pName) {
      const targetStore = findStore(ap.storeSlug);
      const existing = targetStore?.products?.find((cand) => cand.name.toLowerCase() === pName.toLowerCase());
      photoPrompt = {
        targetType: 'existing_store',
        storeSlug: targetStore?.slug,
        productId: existing?.id,
        productName: existing?.name || pName,
        category: existing?.category || 'General'
      };
    }
  } else if (newestDraftProduct && !newestDraftProduct.imageUrl) {
    photoPrompt = {
      targetType: 'create_draft',
      productId: newestDraftProduct.id,
      productName: newestDraftProduct.name,
      category: newestDraftProduct.category
    };
  } else {
    const addedExisting = actions.find((a) => a.type === 'add_product');
    if (addedExisting && addedExisting.type === 'add_product' && !addedExisting.product.imageUrl) {
      photoPrompt = {
        targetType: 'existing_store',
        storeSlug: addedExisting.storeSlug,
        productName: addedExisting.product.name,
        category: addedExisting.product.category
      };
    }
  }

  // 5. Sanitize UI Directives (route navigation, camera launch, AI photo generation)
  const uiDirectives: VoiceUiDirective[] = [];
  const validTabs = new Set(['products', 'settings', 'template', 'ai-usage']);
  if (Array.isArray(parsed.uiDirectives)) {
    for (const raw of parsed.uiDirectives) {
      if (!raw || typeof raw !== 'object') continue;
      const d = raw as Record<string, unknown>;
      if (d.type === 'navigate' && typeof d.path === 'string' && d.path.startsWith('/')) {
        let parsedStoreParam: string | undefined;
        let parsedTabParam: 'products' | 'settings' | 'template' | 'ai-usage' | undefined;
        try {
          const urlObj = new URL(d.path, 'http://local.kadalink');
          const s = urlObj.searchParams.get('store');
          if (s) parsedStoreParam = s;
          const t = urlObj.searchParams.get('tab');
          if (t && validTabs.has(t)) {
            parsedTabParam = t as 'products' | 'settings' | 'template' | 'ai-usage';
          }
        } catch {
          // ignore malformed relative path query
        }

        const safeStore =
          typeof d.storeSlug === 'string' && d.storeSlug.trim()
            ? findStore(d.storeSlug)?.slug || d.storeSlug.trim()
            : parsedStoreParam
            ? findStore(parsedStoreParam)?.slug || parsedStoreParam
            : undefined;
        const safeTab =
          typeof d.tab === 'string' && validTabs.has(d.tab)
            ? (d.tab as 'products' | 'settings' | 'template' | 'ai-usage')
            : parsedTabParam;
        const prefillRaw =
          d.prefillProduct && typeof d.prefillProduct === 'object'
            ? (d.prefillProduct as Record<string, unknown>)
            : undefined;
        uiDirectives.push({
          type: 'navigate',
          path: d.path.slice(0, 160),
          storeSlug: safeStore,
          tab: safeTab,
          openAddProductModal: Boolean(d.openAddProductModal),
          prefillProduct: prefillRaw
            ? {
                name: typeof prefillRaw.name === 'string' ? prefillRaw.name.slice(0, 100) : undefined,
                price: Number.isFinite(Number(prefillRaw.price)) ? Number(prefillRaw.price) : undefined,
                unit: typeof prefillRaw.unit === 'string' ? prefillRaw.unit.slice(0, 40) : undefined,
                category: typeof prefillRaw.category === 'string' ? prefillRaw.category.slice(0, 50) : undefined
              }
            : undefined
        });
      } else if (d.type === 'open_camera' && typeof d.productName === 'string' && d.productName.trim()) {
        const targetType = d.targetType === 'create_draft' ? 'create_draft' : 'existing_store';
        const matchedStore = targetType === 'existing_store' ? findStore(d.storeSlug) : undefined;
        const cleanName = d.productName.trim().slice(0, 100);
        const existingProd = matchedStore?.products?.find(
          (p) => p.id === d.productId || p.name.toLowerCase() === cleanName.toLowerCase()
        );
        uiDirectives.push({
          type: 'open_camera',
          targetType,
          storeSlug: matchedStore?.slug,
          productId:
            typeof d.productId === 'string' && d.productId.trim() ? d.productId : existingProd?.id,
          productName: existingProd?.name || cleanName
        });
      } else if (d.type === 'generate_ai_photo' && typeof d.productName === 'string' && d.productName.trim()) {
        const targetType = d.targetType === 'create_draft' ? 'create_draft' : 'existing_store';
        const matchedStore = targetType === 'existing_store' ? findStore(d.storeSlug) : undefined;
        const cleanName = d.productName.trim().slice(0, 100);
        const existingProd = matchedStore?.products?.find(
          (p) => p.id === d.productId || p.name.toLowerCase() === cleanName.toLowerCase()
        );
        uiDirectives.push({
          type: 'generate_ai_photo',
          targetType,
          storeSlug: matchedStore?.slug,
          productId:
            typeof d.productId === 'string' && d.productId.trim() ? d.productId : existingProd?.id,
          productName: existingProd?.name || cleanName,
          category:
            (typeof d.category === 'string' && d.category.trim().slice(0, 50)) || existingProd?.category
        });
      } else if (d.type === 'navigate_back') {
        uiDirectives.push({
          type: 'navigate_back',
          fallbackPath: typeof d.fallbackPath === 'string' && d.fallbackPath.startsWith('/') ? d.fallbackPath.slice(0, 160) : '/dashboard',
          fallbackLabel: typeof d.fallbackLabel === 'string' ? d.fallbackLabel.slice(0, 60) : undefined
        });
      } else if (d.type === 'launch_draft_store' && canCreate) {
        uiDirectives.push({ type: 'launch_draft_store' });
      }
    }
  }

  // 1b) Industry-grade safety net: guarantee generate_ai_photo / open_camera directives are NEVER dropped
  // on update_product, add_product, OR standalone "change images of all products" requests.
  const effectiveUserText =
    (typeof parsed.transcript === 'string' && parsed.transcript.trim()) || userText || '';
  const rawReplyText = typeof parsed.reply === 'string' ? parsed.reply : '';
  const hasPhotoDirective = uiDirectives.some(
    (d) => d.type === 'generate_ai_photo' || d.type === 'open_camera'
  );
  const photoIntentRegex = /\b(?:image|images|photo|photos|picture|pictures)\b/i;
  const actionPhotoRegex =
    /\b(?:change|update|replace|new|generate|add|create|refresh|queued|generating|studio)\b.*\b(?:image|images|photo|photos|picture|pictures)\b/i;
  const wantsCamera = /\b(?:camera|take\s+(?:a\s+)?photo)\b/i.test(effectiveUserText);

  if (!hasPhotoDirective) {
    const replyOrUserAskedPhoto =
      actionPhotoRegex.test(effectiveUserText) || actionPhotoRegex.test(rawReplyText);

    if (actions.some((a) => a.type === 'update_product' || a.type === 'add_product')) {
      for (const act of actions) {
        if (act.type === 'update_product') {
          const summaryMentionsPhoto = photoIntentRegex.test(act.summary);
          if (!summaryMentionsPhoto && !replyOrUserAskedPhoto) continue;
          if (act.patch.imageUrl) continue;
          const st = findStore(act.storeSlug);
          const prod = st?.products?.find((p) => p.id === act.productId);
          const displayName = act.patch.name || act.productName;
          uiDirectives.push(
            wantsCamera
              ? {
                  type: 'open_camera',
                  targetType: 'existing_store',
                  storeSlug: act.storeSlug,
                  productId: act.productId,
                  productName: displayName
                }
              : {
                  type: 'generate_ai_photo',
                  targetType: 'existing_store',
                  storeSlug: act.storeSlug,
                  productId: act.productId,
                  productName: displayName,
                  category: prod?.category
                }
          );
        } else if (act.type === 'add_product' && !act.product.imageUrl && replyOrUserAskedPhoto) {
          uiDirectives.push({
            type: 'generate_ai_photo',
            targetType: 'existing_store',
            storeSlug: act.storeSlug,
            productName: act.product.name,
            category: act.product.category
          });
          photoPrompt = null;
        }
      }
    } else if (replyOrUserAskedPhoto) {
      const targetStore = findStore(effectiveUserText);
      const products = targetStore?.products || [];
      if (targetStore && products.length > 0) {
        const asksAll = /\b(?:all(?:\s+\d+)?|every|each)\b/i.test(
          `${effectiveUserText} ${rawReplyText}`
        );
        const matched = asksAll ? products : findAllMatchingProducts(effectiveUserText, products);
        const targets = matched.length > 0 ? matched : products;
        for (const prod of targets) {
          uiDirectives.push(
            wantsCamera
              ? {
                  type: 'open_camera',
                  targetType: 'existing_store',
                  storeSlug: targetStore.slug,
                  productId: prod.id,
                  productName: prod.name
                }
              : {
                  type: 'generate_ai_photo',
                  targetType: 'existing_store',
                  storeSlug: targetStore.slug,
                  productId: prod.id,
                  productName: prod.name,
                  category: prod.category
                }
          );
        }
      }
    }
  }

  // 1) If explicit unambiguous navigation / go-back phrase was spoken and no store edit action is pending,
  // enforce deterministic target route so the LLM never lands on the wrong page (e.g. /dashboard vs /).
  if (actions.length === 0 && effectiveUserText) {
    const resolvedNav = resolveNavigationDirective({
      text: effectiveUserText,
      stores,
      activeStoreSlug,
      currentPath,
      isAdmin
    });
    if (resolvedNav) {
      const hasOpenModal = uiDirectives.some(
        (d) => d.type === 'navigate' && d.openAddProductModal
      );
      if (!hasOpenModal) {
        const nonNavDirectives = uiDirectives.filter(
          (d) => d.type !== 'navigate' && d.type !== 'navigate_back'
        );
        uiDirectives.length = 0;
        uiDirectives.push(resolvedNav.directive, ...nonNavDirectives);
      }
    }
  }

  // 2) Ensure edit workflows navigate cleanly to their target destination if no navigate directive was supplied
  if (!uiDirectives.some((d) => d.type === 'navigate' || d.type === 'navigate_back')) {
    const primaryAction = actions[actions.length - 1] || actions[0];
    if (primaryAction) {
      if (
        primaryAction.type === 'add_product' ||
        primaryAction.type === 'update_product' ||
        primaryAction.type === 'delete_product'
      ) {
        uiDirectives.push({
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(primaryAction.storeSlug)}&tab=products`,
          storeSlug: primaryAction.storeSlug,
          tab: 'products'
        });
      } else if (primaryAction.type === 'update_store') {
        const nextTab = primaryAction.patch.templateId ? 'template' : 'settings';
        uiDirectives.push({
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(primaryAction.storeSlug)}&tab=${nextTab}`,
          storeSlug: primaryAction.storeSlug,
          tab: nextTab
        });
      } else if (primaryAction.type === 'delete_store') {
        uiDirectives.push({
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(primaryAction.storeSlug)}`,
          storeSlug: primaryAction.storeSlug
        });
      }
    }
  }

  const replyText = (typeof parsed.reply === 'string' && parsed.reply.trim()) || 'Got it!';
  const spokenText =
    typeof parsed.spokenReply === 'string' && parsed.spokenReply.trim()
      ? parsed.spokenReply.trim()
      : replyText.replace(/https?:\/\/[^\s]+/g, 'your store link');
  const transcript =
    typeof parsed.transcript === 'string' && parsed.transcript.trim() ? parsed.transcript.trim() : undefined;
  const planSteps = Array.isArray(parsed.planSteps)
    ? parsed.planSteps.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 8)
    : undefined;

  return {
    mode,
    reply: replyText,
    spokenReply: spokenText,
    transcript,
    planSteps,
    actions,
    uiDirectives,
    draftState: nextDraft,
    photoPrompt
  };
}

export function applyAssistantActions(store: Store, actions: StoreAssistantAction[]): Store {
  let next: Store = {
    ...store,
    products: (store.products || []).map((p) => ({ ...p }))
  };

  for (const action of actions) {
    if (action.type === 'update_store' && action.storeSlug === next.slug) {
      next = { ...next, ...action.patch };
    } else if (action.type === 'add_product' && action.storeSlug === next.slug) {
      const newProd: Product = {
        id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: action.product.name,
        description: action.product.description || '',
        price: Number(action.product.price),
        unit: action.product.unit || '1 Unit',
        imageUrl: action.product.imageUrl || '',
        inStock: action.product.inStock !== false,
        category: action.product.category || 'General'
      };
      next.products = [newProd, ...next.products];
    } else if (action.type === 'update_product' && action.storeSlug === next.slug) {
      next.products = next.products.map((p) =>
        p.id === action.productId ? { ...p, ...action.patch } : p
      );
    } else if (action.type === 'delete_product' && action.storeSlug === next.slug) {
      next.products = next.products.filter((p) => p.id !== action.productId);
    }
  }

  return next;
}

function findAllMatchingProducts(text: string, products: Product[]): Product[] {
  const lower = text.toLowerCase();
  const matched: Product[] = [];
  const seenIds = new Set<string>();
  const sorted = [...products].sort((a, b) => b.name.length - a.name.length);

  for (const p of sorted) {
    if (lower.includes(p.name.toLowerCase())) {
      matched.push(p);
      seenIds.add(p.id);
    }
  }
  if (matched.length > 0) return matched;

  const stopWords = new Set(['cake', 'pack', 'item', 'product', 'the', 'and', 'for', 'with', 'photo', 'image']);
  for (const p of sorted) {
    if (seenIds.has(p.id)) continue;
    const words = p.name
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stopWords.has(w));
    if (words.some((w) => lower.includes(w))) {
      matched.push(p);
      seenIds.add(p.id);
    }
  }
  return matched;
}

function findBestMatchingProduct(text: string, products: Product[]): Product | undefined {
  return findAllMatchingProducts(text, products)[0];
}

function inferThemeFromText(text: string): TemplateId {
  const lower = text.toLowerCase();
  if (/cake|bake|bakery|brownie|cupcake|dessert|pastry|sweet tooth/.test(lower)) return 'bakery-fresh';
  if (/pickle|masala|spice|chips|snack|heritage|malabar|food|kitchen/.test(lower)) return 'kerala-heritage';
  if (/saree|kurti|dress|abaya|fashion|boutique|skincare|serum|organic/.test(lower)) return 'boutique-elegance';
  if (/jewel|jhumka|bangle|earring|necklace|gold|zari/.test(lower)) return 'jewel-luxe';
  if (/paint|canvas|art|portrait|gallery|mural/.test(lower)) return 'artisan-gallery';
  return 'modern-minimal';
}

/**
 * Ultra-fast deterministic path (~10ms) for clear greetings, navigation, "go back", and basic catalog stats.
 * Returns null whenever LLM reasoning / regional speech transcription / complex edits are needed.
 */
export function tryInstantCopilotFastPath(opts: {
  message: string;
  stores: Store[];
  activeStoreSlug?: string;
  currentPath?: string;
  draftState: CreateDraftState;
  origin: string;
  sellerName?: string;
  isAdmin?: boolean;
  pendingConfirmation?: string | null;
  interruptedContext?: InterruptedTurnContext | null;
}): AssistantResponsePayload | null {
  const {
    message,
    stores,
    activeStoreSlug,
    currentPath,
    draftState,
    origin,
    sellerName,
    isAdmin,
    pendingConfirmation,
    interruptedContext
  } = opts;
  const trimmed = message.trim();
  if (!trimmed || pendingConfirmation || interruptedContext) return null;
  const lower = trimmed.toLowerCase();

  // 1. Simple greetings (avoid 8–10s Gemini roundtrip)
  if (
    /^(?:hi+|hello+|hey+|good\s+(?:morning|afternoon|evening)|namaskaram|as-?salamu\s+alaikum|salam)(?:\s+asha)?[.!?\s]*$/i.test(
      lower
    )
  ) {
    const active = (activeStoreSlug && stores.find((s) => s.slug === activeStoreSlug)) || stores[0];
    const reply = active
      ? `Hi ${sellerName || 'there'}! I can hear you clearly. Ready to help with ${active.name} or open any page — what would you like to do?`
      : `Hi ${sellerName || 'there'}! I can hear you clearly. Would you like to open a page or create your WhatsApp store?`;
    return {
      mode: 'built-in',
      transcript: trimmed,
      reply,
      spokenReply: reply,
      actions: [],
      uiDirectives: [],
      draftState
    };
  }

  // 2. Skip fast-path when edits, products, prices, or store setup details appear
  const looksLikeMutation =
    /\b(add|price|rate|cost|rupees|rs\.?|inr|aed|sold\s*out|in\s*stock|rename|delete|remove|photo|image|camera|picture|tagline|whatsapp|create\s+(?:a\s+|my\s+|new\s+)?store)\b/i.test(
      lower
    ) || /\d{2,}/.test(trimmed.replace(/\b(?:store|shop)\s*#?\s*\d+\b/gi, ''));
  if (looksLikeMutation) return null;

  const navMatch = resolveNavigationDirective({
    text: trimmed,
    stores,
    activeStoreSlug,
    currentPath,
    isAdmin
  });
  if (navMatch) {
    return {
      mode: 'built-in',
      transcript: trimmed,
      reply: navMatch.reply,
      spokenReply: navMatch.spokenReply,
      actions: [],
      uiDirectives: [navMatch.directive],
      draftState
    };
  }

  // 3. Direct catalog count / link queries
  if (/^(?:how\s+many\s+(?:products|items|stores)|what(?:'s| is)\s+my\s+store\s+link|show\s+my\s+store\s+link)\b/i.test(lower)) {
    const out = runLocalCopilotFallback({
      message: trimmed,
      stores,
      activeStoreSlug,
      currentPath,
      draftState,
      origin,
      isAdmin
    });
    return { ...out, transcript: trimmed };
  }

  return null;
}

/**
 * Unified local fallback parser ($0 cost) supporting Q&A stats, full navigation, multi-item edits, photos & store delete.
 */
export function runLocalCopilotFallback(opts: {
  message: string;
  stores: Store[];
  activeStoreSlug?: string;
  currentPath?: string;
  draftState: CreateDraftState;
  origin: string;
  isAdmin?: boolean;
}): AssistantResponsePayload {
  const { message, stores, activeStoreSlug, currentPath, draftState, origin, isAdmin } = opts;
  const trimmed = message.trim();
  const lower = trimmed.toLowerCase();

  if (!trimmed) {
    return {
      mode: 'built-in',
      reply: 'I could not catch that clearly — please say what you would like to open or update.',
      spokenReply: 'I could not catch that clearly. Please tell me what page to open or change.',
      actions: [],
      uiDirectives: [],
      draftState
    };
  }

  const numberedMatch = lower.match(/\b(?:store|shop)\s*#?\s*(\d+)\b/);
  const referencedStore = numberedMatch
    ? stores[Math.max(0, Number.parseInt(numberedMatch[1], 10) - 1)]
    : stores.find((s) => lower.includes(s.name.toLowerCase()) || lower.includes(s.slug.toLowerCase()));

  const currentStore =
    referencedStore ||
    (activeStoreSlug && stores.find((s) => s.slug === activeStoreSlug)) ||
    stores[0];

  // 0A. Multi-product camera / AI photo directives BEFORE pure navigation
  if (/\b(take\s+(?:a\s+)?photo|open\s+camera|turn\s+on\s+(?:the\s+)?camera|use\s+camera|click\s+(?:a\s+)?photo)\b/i.test(lower)) {
    const emptyDraftProducts = draftState.products.filter((p) => !p.imageUrl);
    if (emptyDraftProducts.length > 0 && currentStore?.slug === undefined) {
      const targets = emptyDraftProducts.slice(0, 5);
      return {
        mode: 'built-in',
        reply: `Turning on your camera for ${targets.map((p) => `"${p.name}"`).join(' and ')}!`,
        spokenReply: `Turning on your camera for ${targets.map((p) => p.name).join(' and ')}.`,
        actions: [],
        uiDirectives: targets.map((p) => ({
          type: 'open_camera',
          targetType: 'create_draft',
          productId: p.id,
          productName: p.name
        })),
        draftState
      };
    }
    if (currentStore) {
      const matched = findAllMatchingProducts(trimmed, currentStore.products || []);
      const targets = matched.length > 0 ? matched : currentStore.products?.slice(0, 1) || [];
      if (targets.length > 0) {
        return {
          mode: 'built-in',
          reply: `Opening your camera for ${targets.map((p) => `"${p.name}"`).join(' and ')} in ${currentStore.name}!`,
          spokenReply: `Opening your camera for ${targets.map((p) => p.name).join(' and ')}.`,
          actions: [],
          uiDirectives: targets.map((p) => ({
            type: 'open_camera',
            targetType: 'existing_store',
            storeSlug: currentStore.slug,
            productId: p.id,
            productName: p.name
          })),
          draftState
        };
      }
    }
  }

  if (
    /\b(generate|create|update|change|make|refresh)\b.*\b(?:ai\s+)?(?:photos?|images?|pictures?)\b|\bai\s+(?:photos?|images?)\b/i.test(
      lower
    )
  ) {
    const matchedDrafts = findAllMatchingProducts(trimmed, draftState.products as unknown as Product[]);
    if (draftState.products.length > 0 && (matchedDrafts.length > 0 || !currentStore)) {
      const targets =
        matchedDrafts.length > 0
          ? matchedDrafts
          : [draftState.products[draftState.products.length - 1]];
      return {
        mode: 'built-in',
        reply: `Generating AI photos for ${targets.map((p) => `"${p.name}"`).join(' and ')} now…`,
        spokenReply: `Generating photos for ${targets.map((p) => p.name).join(' and ')}.`,
        actions: [],
        uiDirectives: targets.map((p) => ({
          type: 'generate_ai_photo',
          targetType: 'create_draft',
          productId: p.id,
          productName: p.name,
          category: p.category
        })),
        draftState
      };
    }
    if (currentStore) {
      const matched = findAllMatchingProducts(trimmed, currentStore.products || []);
      const targets = matched.length > 0 ? matched : currentStore.products?.slice(0, 1) || [];
      if (targets.length > 0) {
        return {
          mode: 'built-in',
          reply: `Creating new photo previews for ${targets.map((p) => `"${p.name}"`).join(' and ')} in ${currentStore.name}. I will ask you to confirm before saving!`,
          spokenReply: `Creating photo previews for ${targets.map((p) => p.name).join(' and ')}. You can review before saving.`,
          actions: [],
          uiDirectives: [
            {
              type: 'navigate',
              path: `/dashboard?store=${encodeURIComponent(currentStore.slug)}&tab=products`,
              storeSlug: currentStore.slug,
              tab: 'products'
            },
            ...targets.map((p) => ({
              type: 'generate_ai_photo' as const,
              targetType: 'existing_store' as const,
              storeSlug: currentStore.slug,
              productId: p.id,
              productName: p.name,
              category: p.category
            }))
          ],
          draftState
        };
      }
    }
  }

  // 0B. Exhaustive Page Navigation (/ , /dashboard , /dashboard?store=...&tab=... , /onboarding , /store/... , /login , /signup , /admin)
  const navMatch = resolveNavigationDirective({
    text: trimmed,
    stores,
    activeStoreSlug,
    currentPath,
    isAdmin
  });
  if (navMatch && !/\badd\s+(?:a\s+|new\s+)?(?:product|item)\b/i.test(lower)) {
    return {
      mode: 'built-in',
      reply: navMatch.reply,
      spokenReply: navMatch.spokenReply,
      actions: [],
      uiDirectives: [navMatch.directive],
      draftState
    };
  }

  // 0C. Open Add Product Modal visually
  if (
    currentStore &&
    /\badd\s+(?:a\s+|new\s+)?(?:product|item)\b/i.test(lower) &&
    !/\b\d+\b/.test(trimmed.replace(/\b(?:store|shop)\s*#?\s*\d+\b/gi, ''))
  ) {
    return {
      mode: 'built-in',
      reply: `Opening the Add Product screen for "${currentStore.name}". Tell me the item name and price (for example: Unnakaya 40 rupees).`,
      spokenReply: `Opening Add Product for ${currentStore.name}. Tell me the product name and price.`,
      actions: [],
      uiDirectives: [
        {
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(currentStore.slug)}&tab=products`,
          storeSlug: currentStore.slug,
          tab: 'products',
          openAddProductModal: true
        }
      ],
      draftState
    };
  }

  // 1. Q&A: Product count
  if (/\bhow\s+many\s+(?:products|items|stores)\b|\btotal\s+products\b|\bmy\s+products\b/.test(lower)) {
    if (stores.length === 0) {
      return {
        mode: 'built-in',
        reply: 'You don’t have a live store yet! Would you like me to help you create your first store?',
        actions: [],
        draftState
      };
    }
    const breakdown = stores
      .map((s) => `${s.name} (${(s.products || []).length} items)`)
      .join(', ');
    const total = stores.reduce((sum, s) => sum + (s.products || []).length, 0);
    return {
      mode: 'built-in',
      reply: `You currently have ${total} product${total === 1 ? '' : 's'} across ${stores.length} store${
        stores.length === 1 ? '' : 's'
      }: ${breakdown}. Would you like to open any store or update an item?`,
      actions: [],
      draftState
    };
  }

  // 2. Q&A: Store link
  if (/\b(?:store|website|web|shop)\s*link\b|\bmy\s+link\b|\burl\b|\bshare\b/.test(lower)) {
    if (stores.length === 0) {
      return {
        mode: 'built-in',
        reply: 'Once we create your store, I will give you your permanent link! Tell me your shop name to start.',
        actions: [],
        draftState
      };
    }
    const links = stores.map((s) => `${s.name}: ${origin}/store/${s.slug}`).join('\n');
    return {
      mode: 'built-in',
      reply: `Here ${stores.length === 1 ? 'is your live store link' : 'are your live store links'}:\n${links}`,
      spokenReply: `Here are your store links shown in the chat. Would you like me to open one for you?`,
      actions: [],
      draftState
    };
  }

  // 3. Delete Store request
  if (/\b(delete|remove|close)\b.*\bstore\b|\bdelete\b/.test(lower) && stores.length > 0) {
    const matchedStore =
      stores.find((s) => lower.includes(s.name.toLowerCase()) || lower.includes(s.slug.toLowerCase())) ||
      (/\bstore\b/.test(lower) ? currentStore : undefined);
    if (matchedStore && /\bstore\b/.test(lower)) {
      return {
        mode: 'built-in',
        reply: `Please confirm: do you want to permanently delete "${matchedStore.name}"? Say "Yes" or tap Confirm below, or say "Cancel".`,
        spokenReply: `Are you sure you want to permanently delete ${matchedStore.name}? Say Yes to delete or Cancel.`,
        actions: [
          {
            type: 'delete_store',
            storeId: matchedStore.id,
            storeSlug: matchedStore.slug,
            storeName: matchedStore.name,
            productCount: (matchedStore.products || []).length,
            summary: `Delete "${matchedStore.name}" (/store/${matchedStore.slug})`
          }
        ],
        uiDirectives: [
          {
            type: 'navigate',
            path: `/dashboard?store=${encodeURIComponent(matchedStore.slug)}`,
            storeSlug: matchedStore.slug
          }
        ],
        draftState
      };
    }
  }

  // 4. Create new store questionnaire (strict verb match: never trigger on "open store")
  const isOnboardingActive =
    Boolean(draftState.name || draftState.whatsappNumber || draftState.products.length > 0) &&
    !draftState.readyToLaunch;
  if (
    isOnboardingActive ||
    /\b(create|new|setup|set\s*up|start|build|make)\b.*\b(store|shop|bakery|website)\b/.test(lower)
  ) {
    const next: CreateDraftState = {
      ...draftState,
      products: (draftState.products || []).map((p) => ({ ...p }))
    };

    const wantsFinish =
      /\b(no\s*more|done|launch|publish|finish|ready)\b|^no$/i.test(lower) &&
      Boolean(next.name && next.whatsappNumber && next.products.length > 0);
    if (wantsFinish) {
      return sanitizeUnifiedCopilotOutput({
        stores,
        activeStoreSlug,
        draftState: next,
        parsed: {
          reply: `Everything is ready for "${next.name}". Should I create and launch your website now? Say "Yes" to confirm or tap below!`,
          spokenReply: `Everything is ready for ${next.name}. Should I create and launch your website now? Say Yes to confirm.`,
          readyToLaunch: true
        },
        mode: 'built-in'
      });
    }

    const phoneMatch = trimmed.match(/\+?\d[\d\s-]{8,16}\d/);
    const patch: Record<string, unknown> = {};
    if (phoneMatch) {
      const digits = phoneMatch[0].replace(/\D/g, '');
      if (digits.length >= 10 && digits.length <= 15) patch.whatsappNumber = digits;
    }

    const namedMatch = trimmed.match(
      /(?:store\s*name|shop\s*name|bakery\s*name|called|named)\s*[:=-]?\s*["']?([^,\n.!?]+?)["']?(?:,|\n|whatsapp|phone|selling|items?|products?|$)/i
    );
    if (namedMatch?.[1]) {
      patch.name = namedMatch[1].trim();
    } else if (
      isOnboardingActive &&
      !next.name &&
      !phoneMatch &&
      !/\d{2,}/.test(trimmed) &&
      trimmed.length >= 2
    ) {
      patch.name = trimmed;
    }

    if (next.name || patch.name) {
      patch.templateId = inferThemeFromText(`${next.name || ''} ${patch.name || ''} ${trimmed}`);
    }

    const added: Array<{ name: string; price: number; unit: string }> = [];
    const textWithoutPhone = phoneMatch ? trimmed.replace(phoneMatch[0], '') : trimmed;
    for (const seg of textWithoutPhone.split(/[,;\n]+|\band\b/i)) {
      const cleaned = seg.replace(/^(?:items?|products?|selling|add|yes[,!]?\s*)\s*/i, '').trim();
      if (!cleaned || /^(?:store|shop|whatsapp|phone)\b/i.test(cleaned)) continue;
      const m = cleaned.match(/^(.+?)\s+(?:for|at|rs\.?|inr|aed|₹|-|:)?\s*(\d{2,6}(?:\.\d+)?)\s*(?:rs\.?|inr|aed|₹|rupees)?$/i);
      if (m?.[1] && Number(m[2]) > 0) {
        added.push({ name: m[1].trim(), price: Number(m[2]), unit: '1 Unit' });
      }
    }

    const res = sanitizeUnifiedCopilotOutput({
      stores,
      activeStoreSlug,
      draftState: next,
      parsed: { draftPatch: patch, addDraftProducts: added },
      mode: 'built-in'
    });
    const d = res.draftState!;
    if (!d.name) res.reply = 'I would love to help set that up! What would you like to name your store?';
    else if (!d.whatsappNumber)
      res.reply = `"${d.name}" sounds great! What is your business WhatsApp number (including country code like 91 or 971)?`;
    else if (d.products.length === 0)
      res.reply = `Got it! Now tell me your product(s) with price (for example: Unnakaya 40 and Pazham Pori 30).`;
    else if (res.photoPrompt)
      res.reply = `Prepared "${res.photoPrompt.productName}"! Would you like me to turn on your camera or create an AI photo?`;
    else
      res.reply = `All noted for "${d.name}". Would you like to add another product, or should I prepare to launch?`;

    return res;
  }

  // 5. Existing store multi-task edits
  if (currentStore) {
    if (/\b(?:add|new)\b/i.test(lower)) {
      const stripped = trimmed
        .replace(/\b(?:in|to|on|for)\s+(?:the\s+)?(?:store|shop)\s*#?\s*\d+\b/gi, '')
        .replace(/^\s*(?:please\s+)?(?:add|new)\s+(?:product|item)?\s*/i, '')
        .trim();

      const segments = stripped.split(/[,;\n]+|\band\b/i).map((s) => s.trim()).filter(Boolean);
      const pendingAdds: StoreAssistantAction[] = [];
      for (const seg of segments) {
        const cleanSeg = seg.replace(/^(?:add|new|product|item)\s+/i, '').trim();
        const priceMatch = cleanSeg.match(/(?:(?:for|at|price|rs\.?|inr|aed|₹)\s*)?(\d+(?:\.\d+)?)\s*(?:rs\.?|inr|aed|₹|rupees)?\s*$/i);
        if (!priceMatch) continue;
        const price = Number(priceMatch[1]);
        const itemText = cleanSeg.slice(0, priceMatch.index).replace(/\s+(?:for|at|in|to)$/i, '').trim();
        if (itemText && price > 0) {
          pendingAdds.push({
            type: 'add_product',
            storeSlug: currentStore.slug,
            storeName: currentStore.name,
            summary: `Add "${itemText}" (${currentStore.currency || 'INR'} ${price}) to ${currentStore.name}`,
            product: { name: itemText, price, unit: '1 Unit', category: 'General', inStock: true }
          });
        }
      }

      if (pendingAdds.length > 0) {
        const namesLabel = pendingAdds
          .map((a) => (a.type === 'add_product' ? a.product.name : ''))
          .filter(Boolean)
          .join(' and ');
        return sanitizeUnifiedCopilotOutput({
          stores,
          activeStoreSlug: currentStore.slug,
          draftState,
          parsed: {
            reply: `Ready to add ${namesLabel} to "${currentStore.name}". Should I save this now? Say "Yes" to confirm, or tap Cancel.`,
            spokenReply: `Ready to add ${namesLabel} to ${currentStore.name}. Should I save this now? Say Yes to confirm.`,
            uiDirectives: [
              {
                type: 'navigate',
                path: `/dashboard?store=${encodeURIComponent(currentStore.slug)}&tab=products`,
                storeSlug: currentStore.slug,
                tab: 'products'
              }
            ],
            actions: pendingAdds
          },
          mode: 'built-in'
        });
      }
    }

    const matchedProducts = findAllMatchingProducts(trimmed, currentStore.products || []);
    if (matchedProducts.length > 0) {
      if (/\b(sold\s*out|out\s*of\s*stock|unavailable)\b/.test(lower)) {
        const actions: StoreAssistantAction[] = matchedProducts.map((m) => ({
          type: 'update_product',
          storeSlug: currentStore.slug,
          storeName: currentStore.name,
          productId: m.id,
          productName: m.name,
          summary: `Mark "${m.name}" Sold Out`,
          patch: { inStock: false }
        }));
        return {
          mode: 'built-in',
          reply: `Ready to mark ${matchedProducts.map((m) => `"${m.name}"`).join(' and ')} as Sold Out. Say "Yes" to save, or Cancel.`,
          spokenReply: `Ready to mark ${matchedProducts.map((m) => m.name).join(' and ')} as sold out. Say Yes to confirm.`,
          actions,
          uiDirectives: [
            {
              type: 'navigate',
              path: `/dashboard?store=${encodeURIComponent(currentStore.slug)}&tab=products`,
              storeSlug: currentStore.slug,
              tab: 'products'
            }
          ],
          draftState
        };
      }
      if (/\b(in\s*stock|available|restock)\b/.test(lower)) {
        const actions: StoreAssistantAction[] = matchedProducts.map((m) => ({
          type: 'update_product',
          storeSlug: currentStore.slug,
          storeName: currentStore.name,
          productId: m.id,
          productName: m.name,
          summary: `Mark "${m.name}" In Stock`,
          patch: { inStock: true }
        }));
        return {
          mode: 'built-in',
          reply: `Ready to mark ${matchedProducts.map((m) => `"${m.name}"`).join(' and ')} back In Stock. Say "Yes" to save, or Cancel.`,
          spokenReply: `Ready to mark ${matchedProducts.map((m) => m.name).join(' and ')} back in stock. Say Yes to confirm.`,
          actions,
          uiDirectives: [
            {
              type: 'navigate',
              path: `/dashboard?store=${encodeURIComponent(currentStore.slug)}&tab=products`,
              storeSlug: currentStore.slug,
              tab: 'products'
            }
          ],
          draftState
        };
      }
      const matched = matchedProducts[0];
      const priceNum = trimmed.match(/(?:to|at|price|rs\.?|₹)\s*(\d+(?:\.\d+)?)/i) || trimmed.match(/\b(\d+(?:\.\d+)?)\b/);
      if (priceNum && /\b(price|rate|cost|change|set|update|make)\b/.test(lower)) {
        const nextPrice = Number(priceNum[1]);
        if (nextPrice > 0) {
          return {
            mode: 'built-in',
            reply: `Ready to change "${matched.name}" price from ${matched.price} to ${nextPrice}. Say "Yes" to confirm, or Cancel.`,
            spokenReply: `Ready to change ${matched.name} price from ${matched.price} to ${nextPrice}. Say Yes to confirm.`,
            actions: [
              {
                type: 'update_product',
                storeSlug: currentStore.slug,
                storeName: currentStore.name,
                productId: matched.id,
                productName: matched.name,
                summary: `Update "${matched.name}" price: ${matched.price} → ${nextPrice}`,
                patch: { price: nextPrice }
              }
            ],
            uiDirectives: [
              {
                type: 'navigate',
                path: `/dashboard?store=${encodeURIComponent(currentStore.slug)}&tab=products`,
                storeSlug: currentStore.slug,
                tab: 'products'
              }
            ],
            draftState
          };
        }
      }
    }
  }

  return {
    mode: 'built-in',
    reply:
      'I’m here to help navigate to any page (Home, Stores Dashboard, Settings, Themes, Analytics, Live Website) or prepare changes to confirm before saving. What would you like to do?',
    spokenReply: 'I can open any page on your store or update your products and ask you to confirm. What would you like to do?',
    actions: [],
    draftState
  };
}
