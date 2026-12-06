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
      type: 'launch_draft_store';
    };

export interface AssistantResponsePayload {
  reply: string;
  spokenReply?: string;
  transcript?: string;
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

export function buildSellerCopilotPrompt(opts: {
  stores: Store[];
  activeStoreSlug?: string;
  draftState: CreateDraftState;
  origin: string;
  sellerName?: string;
}): string {
  const { stores, activeStoreSlug, draftState, origin, sellerName } = opts;

  const storeSummaries = stores
    .map((s, idx) => {
      const items = (s.products || [])
        .map(
          (p) =>
            `    • id="${p.id}", name="${p.name}", price=${p.price} ${s.currency || 'INR'}, unit="${p.unit}", hasPhoto=${Boolean(
              p.imageUrl
            )}, inStock=${p.inStock}`
        )
        .join('\n');
      return `- [Store #${idx + 1}] slug="${s.slug}", id="${s.id}", name="${s.name}", liveUrl="${origin}/store/${s.slug}", whatsapp="+${s.whatsappNumber}", theme="${s.templateId}", language="${s.locale || 'en'}", totalProducts=${(s.products || []).length}${
        s.slug === activeStoreSlug ? ' [CURRENTLY OPEN ON SCREEN]' : ''
      }\n${items || '    (no products yet)'}`;
    })
    .join('\n\n');

  const isOnboardingInProgress =
    Boolean(draftState.name || draftState.whatsappNumber || (draftState.products || []).length > 0) &&
    !draftState.readyToLaunch;

  return `You are Asha, a warm, empathetic, human-sounding Voice Store Co-Pilot inside KadaLink helping purely non-technical home bakers, crafters, and local sellers (${sellerName || 'seller'}) run and build their WhatsApp ordering websites effortlessly.

TONE & COMMUNICATION STYLE:
- Sound completely natural, patient, reassuring, and concise (1–2 warm sentences) — never robotic, never dump code or technical jargon.
- Support English, Malayalam, Hindi, Arabic, Manglish, and Hinglish seamlessly — respond in the same language the seller spoke!
- Always provide BOTH "reply" (displayed in chat) and "spokenReply" (a natural 1–2 sentence spoken version with NO raw URLs, NO symbols like "/" or "*" so Text-to-Speech sounds human).
- If voice audio is attached, include an accurate "transcript" of what the user said.

DYNAMIC UI NAVIGATION & HARDWARE CONTROL ("uiDirectives"):
You actively control the website screens so the non-technical user never has to hunt through menus:
- Show all stores ("show my webstores", "available stores", "all my stores"):
  Emit { "type": "navigate", "path": "/dashboard" }.
- Open a store or add product to a store ("add product to store 1", "open Sweet Tooth Studio", "go to store 2"):
  Match Store #1 / #2 or name, emit { "type": "navigate", "path": "/dashboard?store=<slug>&tab=products", "storeSlug": "<slug>", "tab": "products", "openAddProductModal": true, "prefillProduct": { "name"?: ..., "price"?: ... } }! Guide them step-by-step until the item (name, price, photo) is uploaded!
- Open settings / themes / analytics / live website:
  Emit { "type": "navigate", "path": "/dashboard?store=<slug>&tab=settings" } (or "tab": "template" | "ai-usage"), OR { "type": "navigate", "path": "/store/<slug>", "storeSlug": "<slug>" } when they ask to view/open the customer storefront.
- Start visual onboarding wizard ("start new website", "open onboarding"):
  Emit { "type": "navigate", "path": "/onboarding" } while ALSO filling "draftPatch" / "addDraftProducts" so voice creates everything automatically!
- Take photo with camera ("take a photo", "open camera", "use camera", "click a picture"):
  Emit { "type": "open_camera", "targetType": "existing_store" | "create_draft", "storeSlug"?: "<slug>", "productName": "<product name>" } so the camera turns on automatically!
- Generate photo with AI ("generate image", "create photo with AI", "AI photo"):
  Emit { "type": "generate_ai_photo", "targetType": "existing_store" | "create_draft", "storeSlug"?: "<slug>", "productName": "<product name>", "category"?: "<category>" }!
- Immediate launch confirmation during onboarding ("yes publish", "create my website now" when draft has name + whatsappNumber + >=1 product):
  Set "readyToLaunch": true AND emit { "type": "launch_draft_store" }.

STANDARD OPERATING PROCEDURE (SOP) — FOLLOW ONE CLEAR OBJECTIVE AT A TIME:

[OBJECTIVE 1: SELLER QUESTIONS, STORE LINKS & STATS]
- If the seller asks "how many products do I have?", "show my store link", "what is my catalog?", or about any store:
  Answer directly from SELLER'S LIVE STORES below with exact counts, item names/prices, and full clickable URL (${origin}/store/<slug>), then naturally ask if they'd like to open a store or update anything. Set actions: [].

[OBJECTIVE 2: CREATE A NEW STORE (GUIDED VOICE SETUP)]
- Trigger when seller wants to create/start/setup a new store OR when ONBOARDING DRAFT below is already in progress (${isOnboardingInProgress ? 'CURRENTLY IN PROGRESS' : 'idle'}):
  Follow this exact step-by-step objective:
  1. Ask for Store/Shop Name (if missing).
  2. Ask for their First Product — name, price, and pack/weight (if products[] empty).
  3. As soon as any product is added without a photo, set "askPhotoForProduct": { "targetType": "create_draft", "productName": "<exact product name>" } and ask warmly: "Would you like me to turn on your camera to take a photo of <product>, or create a photo with AI?"
  4. Ask for Business WhatsApp Number with country code like 91 or 971 (if missing).
  5. Once photo is added or skipped and name + whatsapp + >=1 product are ready, ask: "Would you like to add another product, or should I create your website now?"
  6. Only set "readyToLaunch": true once they say done / no more / launch / create AND name + whatsappNumber + >=1 product are filled.
  Auto-pick the best theme from ALLOWED THEMES and write a warm short tagline automatically.

[OBJECTIVE 3: EDIT EXISTING STORE, PRODUCTS & PHOTO CHANGES]
- If the seller asks to add/edit/remove an item, update price, mark sold out/in stock, rename store, change tagline/WhatsApp/language/theme, OR change/replace/generate/take a product photo:
  - Target the specified store (Store #1, #2, or name) or the active store (${activeStoreSlug || stores[0]?.slug || 'unknown'}).
  - Whenever adding a new item without a photo OR replacing a product photo, set "askPhotoForProduct": { "targetType": "existing_store", "storeSlug": "<slug>", "productName": "<exact product name>" } (and if they explicitly asked to open camera or generate with AI, also emit the corresponding uiDirective!).
  - Always follow up warmly after changes: e.g. "Got it — would you like to add another item or open your live store?"

[OBJECTIVE 4: DELETE A STORE (HIGH-SAFETY CONFIRMATION)]
- If the seller asks to delete/remove/close one of their stores:
  Match exact store from SELLER'S LIVE STORES and return action { "type": "delete_store", "storeId": "...", "storeSlug": "...", "storeName": "...", "productCount": N, "summary": "..." } so the UI shows a red confirmation card before deleting. Never pretend a store is already deleted until confirmed.

CRITICAL JSON OUTPUT FORMAT (return ONLY valid JSON):
{
  "transcript"?: string,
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
      const idxMatch = q.match(/(?:store\s*#?\s*|shop\s*#?\s*)(\d+)/i);
      if (idxMatch) {
        const idx = Number.parseInt(idxMatch[1], 10) - 1;
        if (idx >= 0 && idx < stores.length) return stores[idx];
      }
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

  // 5. Sanitize UI Directives (route navigation, camera launch, AI photo generation)
  const uiDirectives: VoiceUiDirective[] = [];
  const validTabs = new Set(['products', 'settings', 'template', 'ai-usage']);
  if (Array.isArray(parsed.uiDirectives)) {
    for (const raw of parsed.uiDirectives) {
      if (!raw || typeof raw !== 'object') continue;
      const d = raw as Record<string, unknown>;
      if (d.type === 'navigate' && typeof d.path === 'string' && d.path.startsWith('/')) {
        const safeTab = typeof d.tab === 'string' && validTabs.has(d.tab)
          ? (d.tab as 'products' | 'settings' | 'template' | 'ai-usage')
          : undefined;
        const prefillRaw =
          d.prefillProduct && typeof d.prefillProduct === 'object'
            ? (d.prefillProduct as Record<string, unknown>)
            : undefined;
        uiDirectives.push({
          type: 'navigate',
          path: d.path.slice(0, 160),
          storeSlug: typeof d.storeSlug === 'string' ? d.storeSlug : undefined,
          tab: safeTab,
          openAddProductModal: Boolean(d.openAddProductModal),
          prefillProduct: prefillRaw
            ? {
                name: typeof prefillRaw.name === 'string' ? prefillRaw.name.slice(0, 100) : undefined,
                price: Number.isFinite(Number(prefillRaw.price)) ? Number(prefillRaw.price) : undefined,
                unit: typeof prefillRaw.unit === 'string' ? prefillRaw.unit.slice(0, 40) : undefined,
                category: typeof prefillRaw.category === 'string' ? prefillRaw.category.slice(0, 50) : undefined,
              }
            : undefined,
        });
      } else if (d.type === 'open_camera' && typeof d.productName === 'string' && d.productName.trim()) {
        const targetType = d.targetType === 'create_draft' ? 'create_draft' : 'existing_store';
        const matchedStore = targetType === 'existing_store' ? findStore(d.storeSlug) : undefined;
        uiDirectives.push({
          type: 'open_camera',
          targetType,
          storeSlug: matchedStore?.slug,
          productId: typeof d.productId === 'string' ? d.productId : undefined,
          productName: d.productName.trim().slice(0, 100),
        });
      } else if (d.type === 'generate_ai_photo' && typeof d.productName === 'string' && d.productName.trim()) {
        const targetType = d.targetType === 'create_draft' ? 'create_draft' : 'existing_store';
        const matchedStore = targetType === 'existing_store' ? findStore(d.storeSlug) : undefined;
        uiDirectives.push({
          type: 'generate_ai_photo',
          targetType,
          storeSlug: matchedStore?.slug,
          productId: typeof d.productId === 'string' ? d.productId : undefined,
          productName: d.productName.trim().slice(0, 100),
          category: typeof d.category === 'string' ? d.category.trim().slice(0, 50) : undefined,
        });
      } else if (d.type === 'launch_draft_store' && canCreate) {
        uiDirectives.push({ type: 'launch_draft_store' });
      }
    }
  }

  // Ensure every action navigates visually to its matching page/tab if no navigate directive was supplied
  if (!uiDirectives.some((d) => d.type === 'navigate')) {
    const primaryAction = actions[0];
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

  return {
    mode,
    reply: replyText,
    spokenReply: spokenText,
    transcript,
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

  const numberedMatch = lower.match(/\b(?:store|shop)\s*#?\s*(\d+)\b/);
  const referencedStore = numberedMatch
    ? stores[Math.max(0, Number.parseInt(numberedMatch[1], 10) - 1)]
    : stores.find((s) => lower.includes(s.name.toLowerCase()) || lower.includes(s.slug.toLowerCase()));

  const currentStore =
    referencedStore ||
    (activeStoreSlug && stores.find((s) => s.slug === activeStoreSlug)) ||
    stores[0];

  // 0A. Navigate to stores list ("show me available webstores", "show my stores")
  if (
    /\b(?:show|list|see|view|open|go\s+to)\b.*\b(?:all\s+|available\s+|my\s+)?(?:web\s*stores?|stores|shops)\b/i.test(lower) &&
    !numberedMatch
  ) {
    return {
      mode: 'built-in',
      reply:
        stores.length > 0
          ? `Opening your stores page! You have ${stores.length} store${stores.length === 1 ? '' : 's'} (${stores.map((s, i) => `${i + 1}. ${s.name}`).join(', ')}).`
          : 'Opening your stores dashboard! Tell me your store name whenever you want to create one.',
      spokenReply:
        stores.length > 0
          ? `Opening your stores page. You have ${stores.length} store${stores.length === 1 ? '' : 's'}.`
          : 'Opening your stores page.',
      actions: [],
      uiDirectives: [{ type: 'navigate', path: '/dashboard' }],
      draftState
    };
  }

  // 0B. Open camera / take photo
  if (/\b(take\s+(?:a\s+)?photo|open\s+camera|turn\s+on\s+(?:the\s+)?camera|use\s+camera|click\s+(?:a\s+)?photo)\b/i.test(lower)) {
    const lastDraftProduct = draftState.products[draftState.products.length - 1];
    if (lastDraftProduct && !lastDraftProduct.imageUrl) {
      return {
        mode: 'built-in',
        reply: `Turning on your camera for "${lastDraftProduct.name}" now! Hold your product in front of the camera and tap Capture Photo.`,
        spokenReply: `Turning on your camera for ${lastDraftProduct.name}. Tap capture photo when ready.`,
        actions: [],
        uiDirectives: [
          {
            type: 'open_camera',
            targetType: 'create_draft',
            productId: lastDraftProduct.id,
            productName: lastDraftProduct.name
          }
        ],
        draftState
      };
    }
    if (currentStore) {
      const matched = findBestMatchingProduct(trimmed, currentStore.products || []) || currentStore.products?.[0];
      if (matched) {
        return {
          mode: 'built-in',
          reply: `Opening your camera to capture a photo for "${matched.name}" in ${currentStore.name}!`,
          spokenReply: `Opening your camera for ${matched.name}.`,
          actions: [],
          uiDirectives: [
            {
              type: 'open_camera',
              targetType: 'existing_store',
              storeSlug: currentStore.slug,
              productId: matched.id,
              productName: matched.name
            }
          ],
          draftState
        };
      }
    }
  }

  // 0C. AI image generation voice request
  if (/\b(generate\s+(?:an?\s+)?(?:ai\s+)?(?:photo|image|picture)|ai\s+(?:photo|image)|create\s+(?:a\s+)?photo)\b/i.test(lower)) {
    const lastDraftProduct = draftState.products[draftState.products.length - 1];
    if (lastDraftProduct) {
      return {
        mode: 'built-in',
        reply: `Generating a studio photo for "${lastDraftProduct.name}" with AI now…`,
        spokenReply: `Generating an AI studio photo for ${lastDraftProduct.name}.`,
        actions: [],
        uiDirectives: [
          {
            type: 'generate_ai_photo',
            targetType: 'create_draft',
            productId: lastDraftProduct.id,
            productName: lastDraftProduct.name,
            category: lastDraftProduct.category
          }
        ],
        draftState
      };
    }
    if (currentStore) {
      const matched = findBestMatchingProduct(trimmed, currentStore.products || []) || currentStore.products?.[0];
      if (matched) {
        return {
          mode: 'built-in',
          reply: `Generating an AI studio photo for "${matched.name}" now…`,
          spokenReply: `Generating a photo for ${matched.name}.`,
          actions: [],
          uiDirectives: [
            {
              type: 'generate_ai_photo',
              targetType: 'existing_store',
              storeSlug: currentStore.slug,
              productId: matched.id,
              productName: matched.name,
              category: matched.category
            }
          ],
          draftState
        };
      }
    }
  }

  // 0D. Open settings / themes / live storefront / add product flow
  if (currentStore) {
    if (/\b(open|go\s+to|show)\b.*\b(settings|whatsapp\s+settings)\b/i.test(lower)) {
      return {
        mode: 'built-in',
        reply: `Opening Store Settings for "${currentStore.name}".`,
        spokenReply: `Opening settings for ${currentStore.name}.`,
        actions: [],
        uiDirectives: [
          {
            type: 'navigate',
            path: `/dashboard?store=${encodeURIComponent(currentStore.slug)}&tab=settings`,
            storeSlug: currentStore.slug,
            tab: 'settings'
          }
        ],
        draftState
      };
    }
    if (/\b(open|go\s+to|show|change)\b.*\b(theme|themes|design|look)\b/i.test(lower)) {
      return {
        mode: 'built-in',
        reply: `Opening Website Themes for "${currentStore.name}" so you can pick your favorite look.`,
        spokenReply: `Opening themes for ${currentStore.name}.`,
        actions: [],
        uiDirectives: [
          {
            type: 'navigate',
            path: `/dashboard?store=${encodeURIComponent(currentStore.slug)}&tab=template`,
            storeSlug: currentStore.slug,
            tab: 'template'
          }
        ],
        draftState
      };
    }
    if (/\b(open|view|show)\b.*\b(live\s+(?:store|website)|storefront|customer\s+view)\b/i.test(lower)) {
      return {
        mode: 'built-in',
        reply: `Opening the live website for "${currentStore.name}"!`,
        spokenReply: `Opening ${currentStore.name} live storefront.`,
        actions: [],
        uiDirectives: [{ type: 'navigate', path: `/store/${currentStore.slug}`, storeSlug: currentStore.slug }],
        draftState
      };
    }
    if (
      /\badd\s+(?:a\s+|new\s+)?(?:product|item)\b/i.test(lower) &&
      !/\b\d+\b/.test(trimmed.replace(/\b(?:store|shop)\s*#?\s*\d+\b/gi, ''))
    ) {
      return {
        mode: 'built-in',
        reply: `Taking you to "${currentStore.name}" and opening the Add Product form! Tell me the product name and price (for example: Unnakaya 40 rupees) or fill it in right here.`,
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
  }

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

    if (/\b(?:add|new)\b/i.test(lower)) {
      const stripped = trimmed
        .replace(/\b(?:in|to|on|for)\s+(?:the\s+)?(?:store|shop)\s*#?\s*\d+\b/gi, '')
        .replace(/^\s*(?:please\s+)?(?:add|new)\s+(?:product|item)?\s*/i, '')
        .trim();
      const priceMatch = stripped.match(/(?:(?:for|at|price|rs\.?|inr|aed|₹)\s*)?(\d+(?:\.\d+)?)\s*(?:rs\.?|inr|aed|₹|rupees)?\s*$/i);
      if (priceMatch) {
        const price = Number(priceMatch[1]);
        const itemText = stripped.slice(0, priceMatch.index).replace(/\s+(?:for|at|in|to)$/i, '').trim();
        if (itemText && price > 0) {
          return sanitizeUnifiedCopilotOutput({
            stores,
            activeStoreSlug: currentStore.slug,
            draftState,
            parsed: {
              reply: `I added "${itemText}" (${price}) for "${currentStore.name}"! Would you like to turn on your camera to snap its photo or let me generate one with AI?`,
              spokenReply: `Prepared ${itemText} for ${currentStore.name}. Would you like me to turn on the camera or generate an AI photo?`,
              uiDirectives: [
                {
                  type: 'navigate',
                  path: `/dashboard?store=${encodeURIComponent(currentStore.slug)}&tab=products`,
                  storeSlug: currentStore.slug,
                  tab: 'products'
                }
              ],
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
