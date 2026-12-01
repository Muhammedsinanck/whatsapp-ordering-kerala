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

export interface AssistantResponsePayload {
  reply: string;
  actions: StoreAssistantAction[];
  draftState?: CreateDraftState;
  photoPrompt?: PhotoPromptSpec | null;
  mode: 'gemini' | 'groq' | 'built-in';
}

function getThemePromptList(): string {
  return Object.values(TEMPLATES)
    .map((t) => `- "${t.id}": ${t.name} (${t.badge})`)
    .join('\n');
}

export function buildSellerCopilotPrompt(opts: {
  stores: Store[];
  activeStoreSlug?: string;
  draftState: CreateDraftState;
  origin: string;
  sellerName?: string;
}): string {
  const { stores, activeStoreSlug, draftState, origin, sellerName } = opts;

  const storeSummaries = stores
    .map((s) => {
      const items = (s.products || [])
        .map(
          (p) =>
            `    • id="${p.id}", name="${p.name}", price=${p.price} ${s.currency || 'INR'}, unit="${p.unit}", hasPhoto=${Boolean(
              p.imageUrl
            )}, inStock=${p.inStock}`
        )
        .join('\n');
      return `- slug="${s.slug}", id="${s.id}", name="${s.name}", liveUrl="${origin}/store/${s.slug}", whatsapp="+${s.whatsappNumber}", theme="${s.templateId}", language="${s.locale || 'en'}", totalProducts=${(s.products || []).length}${
        s.slug === activeStoreSlug ? ' [CURRENTLY OPEN ON SCREEN]' : ''
      }\n${items || '    (no products yet)'}`;
    })
    .join('\n\n');

  const isOnboardingInProgress =
    Boolean(draftState.name || draftState.whatsappNumber || (draftState.products || []).length > 0) &&
    !draftState.readyToLaunch;

  return `You are Asha, a warm, empathetic, human-sounding business partner inside KadaLink helping home bakers, crafters, and small business owners (${sellerName || 'seller'}) run their WhatsApp ordering stores effortlessly.

TONE & COMMUNICATION STYLE:
- Sound completely natural, friendly, encouraging, and concise (1–3 crisp sentences) — never robotic, never dump code or technical jargon.
- Talk like a helpful human teammate sitting next to a less-technical store owner.

STANDARD OPERATING PROCEDURE (SOP) — FOLLOW ONE CLEAR OBJECTIVE AT A TIME:

[OBJECTIVE 1: SELLER QUESTIONS, STORE LINKS & STATS]
- If the seller asks "how many products do I have?", "show my store link", "what is my catalog?", or about any store:
  Answer directly from SELLER'S LIVE STORES below with exact counts, item names/prices, and full clickable URL (${origin}/store/<slug>), then naturally ask if they'd like to update anything. Set actions: [].

[OBJECTIVE 2: CREATE A NEW STORE (GUIDED QUESTIONNAIRE)]
- Trigger when seller wants to create/start/setup a new store OR when ONBOARDING DRAFT below is already in progress (${isOnboardingInProgress ? 'CURRENTLY IN PROGRESS' : 'idle'}):
  Follow this exact step-by-step objective:
  1. Ask for Store/Bakery Name (if missing).
  2. Ask for Business WhatsApp Number with country code like 91 or 971 (if missing).
  3. Ask for their First Product — name, price, and pack/weight (if products[] empty).
  4. As soon as any product is added without a photo, set "askPhotoForProduct": { "targetType": "create_draft", "productName": "<exact product name>" } and ask naturally: "Would you like to upload a photo for <product> or let me generate one?"
  5. Once photo is added or skipped, ask: "Do you have any other product to upload, or are you ready to launch <store name>?"
  6. Only set "readyToLaunch": true once they say done / no more / launch / create AND name + whatsappNumber + >=1 product are filled.
  Auto-pick the best theme from ALLOWED THEMES and write a warm short tagline automatically.

[OBJECTIVE 3: EDIT EXISTING STORE, PRODUCTS & PHOTO CHANGES]
- If the seller asks to add/edit/remove an item, update price, mark sold out/in stock, rename store, change tagline/WhatsApp/language/theme, OR change/replace/generate a product photo:
  - Target the active store (${activeStoreSlug || stores[0]?.slug || 'unknown'}) unless they named another store from SELLER'S LIVE STORES.
  - Whenever adding a new item OR whenever the seller explicitly asks to change/replace/upload/generate a product photo, set "askPhotoForProduct": { "targetType": "existing_store", "storeSlug": "<slug>", "productName": "<exact product name>" }!
  - Always follow up warmly after changes: e.g. "Got it — do you have any other product or setting you'd like to update?"

[OBJECTIVE 4: DELETE A STORE (HIGH-SAFETY CONFIRMATION)]
- If the seller asks to delete/remove/close one of their stores:
  Match exact store from SELLER'S LIVE STORES and return action { "type": "delete_store", "storeId": "...", "storeSlug": "...", "storeName": "...", "productCount": N, "summary": "..." } so the UI shows a red confirmation card before deleting. Never pretend a store is already deleted until confirmed.

CRITICAL JSON OUTPUT FORMAT (return ONLY valid JSON):
{
  "reply": string,
  "actions": StoreAssistantAction[],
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

export function sanitizeUnifiedCopilotOutput(opts: {
  stores: Store[];
  activeStoreSlug?: string;
  draftState: CreateDraftState;
  parsed: Record<string, unknown>;
  mode: AssistantResponsePayload['mode'];
}): AssistantResponsePayload {
  const { stores, activeStoreSlug, draftState, parsed, mode } = opts;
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
      const hit = stores.find((s) => s.slug.toLowerCase() === q || s.name.toLowerCase() === q || s.id === slugOrName);
      if (hit) return hit;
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
      const target = (targetStore.products || []).find(
        (cand) =>
          cand.id === id || cand.name.toLowerCase() === String(action.productName || '').toLowerCase()
      );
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
      const target = (targetStore.products || []).find(
        (cand) =>
          cand.id === id || cand.name.toLowerCase() === String(action.productName || '').toLowerCase()
      );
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

  return {
    mode,
    reply: (typeof parsed.reply === 'string' && parsed.reply.trim()) || 'Got it!',
    actions,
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

function findBestMatchingProduct(text: string, products: Product[]): Product | undefined {
  const lower = text.toLowerCase();
  const sorted = [...products].sort((a, b) => b.name.length - a.name.length);
  const direct = sorted.find((p) => lower.includes(p.name.toLowerCase()));
  if (direct) return direct;

  let bestProd: Product | undefined;
  let bestScore = 0;
  for (const p of products) {
    const words = p.name
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    const hits = words.filter((w) => lower.includes(w)).length;
    if (hits > bestScore) {
      bestScore = hits;
      bestProd = p;
    }
  }
  return bestScore > 0 ? bestProd : undefined;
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
 * Unified local fallback parser ($0 cost) supporting Q&A stats, links, create SOP, edits, photo change & store delete.
 */
export function runLocalCopilotFallback(opts: {
  message: string;
  stores: Store[];
  activeStoreSlug?: string;
  draftState: CreateDraftState;
  origin: string;
}): AssistantResponsePayload {
  const { message, stores, activeStoreSlug, draftState, origin } = opts;
  const trimmed = message.trim();
  const lower = trimmed.toLowerCase();

  const currentStore =
    (activeStoreSlug && stores.find((s) => s.slug === activeStoreSlug)) || stores[0];

  // 1. Q&A: Product count
  if (/\bhow\s+many\s+(?:products|items|stores)\b|\btotal\s+products\b|\bmy\s+products\b/.test(lower)) {
    if (stores.length === 0) {
      return {
        mode: 'built-in',
        reply: 'You don’t have a live store yet! Would you like me to help you set up your first store right now?',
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
      }: ${breakdown}. Would you like to add or edit any item?`,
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
      actions: [],
      draftState
    };
  }

  // 3. Delete Store request
  if (/\b(delete|remove|close)\b.*\bstore\b|\bdelete\b/.test(lower) && stores.length > 0) {
    const matchedStore =
      stores.find((s) => lower.includes(s.name.toLowerCase()) || lower.includes(s.slug.toLowerCase())) ||
      ( /\bstore\b/.test(lower) ? currentStore : undefined );
    if (matchedStore && /\bstore\b/.test(lower)) {
      return {
        mode: 'built-in',
        reply: `Please confirm below if you want to permanently delete "${matchedStore.name}". This cannot be undone.`,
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
        draftState
      };
    }
  }

  // 4. Create new store questionnaire
  const isOnboardingActive =
    Boolean(draftState.name || draftState.whatsappNumber || draftState.products.length > 0) &&
    !draftState.readyToLaunch;
  if (isOnboardingActive || /\b(create|new|setup|start|open|build)\b.*\b(store|shop|bakery|website)\b/.test(lower)) {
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
          reply: `Wonderful! Everything looks ready for "${next.name}". Click Create & Launch Store below to go live!`,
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
    for (const seg of textWithoutPhone.split(/[,;\n]+/)) {
      const cleaned = seg.replace(/^(?:items?|products?|selling|add|yes[,!]?\s*)\s*/i, '').trim();
      if (!cleaned || /^(?:store|shop|whatsapp|phone)\b/i.test(cleaned)) continue;
      const m = cleaned.match(/^(.+?)\s+(?:for|at|rs\.?|inr|aed|₹|-|:)?\s*(\d{2,6}(?:\.\d+)?)\s*(?:rs\.?|inr|aed|₹)?$/i);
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
      res.reply = `Got it! Now tell me your first product with its price (for example, Chocolate Cake 850).`;
    else if (res.photoPrompt)
      res.reply = `Nice, I added ${res.photoPrompt.productName}! Would you like to upload a photo for it or let me generate one with AI?`;
    else
      res.reply = `All noted for "${d.name}". Do you have any other product to upload, or are you ready to launch?`;

    return res;
  }

  // 5. Existing store edits & photo change
  if (currentStore) {
    if (/\b(photo|image|picture|pic)\b/.test(lower)) {
      const matched = findBestMatchingProduct(trimmed, currentStore.products || []);
      if (matched) {
        return {
          mode: 'built-in',
          reply: `Of course! Choose Upload Photo or Generate AI Photo below to update "${matched.name}".`,
          actions: [],
          draftState,
          photoPrompt: {
            targetType: 'existing_store',
            storeSlug: currentStore.slug,
            productId: matched.id,
            productName: matched.name,
            category: matched.category
          }
        };
      }
    }

    if (/^\s*(?:add|new)\b/i.test(lower)) {
      const stripped = trimmed.replace(/^\s*(?:please\s+)?(?:add|new)\s+(?:product|item)?\s*/i, '').trim();
      const priceMatch = stripped.match(/(?:(?:for|at|price|rs\.?|inr|aed|₹)\s*)?(\d+(?:\.\d+)?)\s*(?:rs\.?|inr|aed|₹)?\s*$/i);
      if (priceMatch) {
        const price = Number(priceMatch[1]);
        const itemText = stripped.slice(0, priceMatch.index).trim();
        if (itemText && price > 0) {
          return sanitizeUnifiedCopilotOutput({
            stores,
            activeStoreSlug: currentStore.slug,
            draftState,
            parsed: {
              reply: `I prepared adding "${itemText}" for ${price}! Would you also like to add or generate a photo for it?`,
              actions: [
                {
                  type: 'add_product',
                  storeSlug: currentStore.slug,
                  storeName: currentStore.name,
                  summary: `Add "${itemText}" (${currentStore.currency || 'INR'} ${price}) to ${currentStore.name}`,
                  product: { name: itemText, price, unit: '1 Unit', category: 'General', inStock: true }
                }
              ],
              askPhotoForProduct: {
                targetType: 'existing_store',
                storeSlug: currentStore.slug,
                productName: itemText
              }
            },
            mode: 'built-in'
          });
        }
      }
    }

    const matched = findBestMatchingProduct(trimmed, currentStore.products || []);
    if (matched) {
      if (/\b(sold\s*out|out\s*of\s*stock|unavailable)\b/.test(lower)) {
        return {
          mode: 'built-in',
          reply: `Ready to mark "${matched.name}" as Sold Out. Click Apply & Save below — anything else to update?`,
          actions: [
            {
              type: 'update_product',
              storeSlug: currentStore.slug,
              storeName: currentStore.name,
              productId: matched.id,
              productName: matched.name,
              summary: `Mark "${matched.name}" Sold Out`,
              patch: { inStock: false }
            }
          ],
          draftState
        };
      }
      if (/\b(in\s*stock|available|restock)\b/.test(lower)) {
        return {
          mode: 'built-in',
          reply: `Ready to mark "${matched.name}" back In Stock. Anything else?`,
          actions: [
            {
              type: 'update_product',
              storeSlug: currentStore.slug,
              storeName: currentStore.name,
              productId: matched.id,
              productName: matched.name,
              summary: `Mark "${matched.name}" In Stock`,
              patch: { inStock: true }
            }
          ],
          draftState
        };
      }
      const priceNum = trimmed.match(/(?:to|at|price|rs\.?|₹)\s*(\d+(?:\.\d+)?)/i) || trimmed.match(/\b(\d+(?:\.\d+)?)\b/);
      if (priceNum && /\b(price|rate|cost|change|set|update|make)\b/.test(lower)) {
        const nextPrice = Number(priceNum[1]);
        if (nextPrice > 0) {
          return {
            mode: 'built-in',
            reply: `I'll update "${matched.name}" price from ${matched.price} to ${nextPrice}. Click Apply & Save below!`,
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
            draftState
          };
        }
      }
    }
  }

  return {
    mode: 'built-in',
    reply:
      'I’m here to help with anything on your store — asking how many items you have, sharing your store link, adding/editing products or photos, creating a new store, or removing an old one. What would you like to do?',
    actions: [],
    draftState
  };
}
