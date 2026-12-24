import { Product, Store, TemplateId } from '@/types';
import { TEMPLATES } from '@/lib/templates';
import { getCurrencyForCountry } from '@/lib/countries';
import { normalizePhone } from '@/lib/commerce';
import type { SupportedLanguage } from '@/lib/i18n';
import { formatVisibleControlsForPrompt, type VisibleUiControl } from '@/lib/ui-action-manifest';
import { detectCloseWindowIntent } from '@/lib/ui-window-manager';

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

export type ShareChannel = 'whatsapp_status' | 'whatsapp_chat' | 'copy_link' | 'qr_code';

export type VoiceUiDirective =
  | {
      type: 'navigate';
      path: string;
      storeSlug?: string;
      tab?: 'products' | 'share' | 'settings' | 'template' | 'ai-usage';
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
    }
  | {
      type: 'share_store';
      storeSlug?: string;
      channel: ShareChannel;
    }
  | {
      type: 'click_control';
      targetId: string;
      reason?: string;
    }
  | {
      type: 'close_overlay';
      target?: string;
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
  taskPlan?: TaskPlanItem[];
  pendingDecision?: 'confirm' | 'cancel';
  preferredLocale?: SupportedLanguage;
  ignored?: boolean;
  quotaExhausted?: boolean;
  quotaScope?: 'llm' | 'tts' | 'image';
  retryAfterSeconds?: number;
  aiUnavailable?: boolean;
  manualGuides?: Array<{
    id: string;
    label: string;
    description: string;
    path?: string;
    targetId?: string;
    actionType?: 'navigate_and_point' | 'open_api_key' | 'open_camera' | 'retry_ai';
  }>;
  mode: 'kado' | 'gemini' | 'groq' | 'built-in' | 'quota_exhausted' | 'ai_unavailable';
}

export interface TaskPlanItem {
  title: string;
  status: 'ready' | 'needs_info';
  question?: string;
}

/** Number of distinct pieces of work in a response (used to verify a multi-task request was fully handled). */
export function countWorkUnits(output: Pick<AssistantResponsePayload, 'actions' | 'uiDirectives'>): number {
  const actionKeys = new Set(
    output.actions.map((a) => ('productName' in a ? a.productName : '').toLowerCase()).filter(Boolean)
  );
  let units = output.actions.length;
  for (const d of output.uiDirectives || []) {
    if (d.type === 'share_store' || d.type === 'launch_draft_store' || d.type === 'click_control') units += 1;
    else if ((d.type === 'generate_ai_photo' || d.type === 'open_camera') && !actionKeys.has(d.productName.toLowerCase())) {
      units += 1;
      actionKeys.add(d.productName.toLowerCase());
    }
  }
  return units;
}

const CONFIRM_LEAD = /^(?:y+e+s+|y+e+a+h*|y+e+p+|y+u+p+|y+a+|y+s|o+k+a*y*|ok+e+|sure|definitely|absolutely|alright|fine|confirm(?:ed)?|save|apply|do|go|sheri|athe|h+a+n+|theek|naam|correct|right|done|proceed|please|iss\s+(?:do|save|delete|confirm|apply|launch|go))\b/;
const squash = (w: string) => w.replace(/(.)\1+/g, '$1');
const CONFIRM_FILLER = new Set(['yes','yeah','yep','yup','ya','ys','iss','ok','okay','okke','sure','definitely','absolutely','alright','fine','confirm','confirmed','save','saved','apply','delete','remove','launch','publish','create','do','can','will','it','this','that','these','those','them','all','both','the','now','and','please','changes','change','updates','update','stores','store','go','ahead','sheri','athe','cheyyu','cheyyam','haan','han','haa','kar','karo','theek','hai','naam','correct','right','done','proceed','everything','photos','photo','images','image','edits','kindly','thanks','thank','you','then'].map(squash));
const CANCEL_PHRASE = /^(?:no+(?:\s+(?:thanks|thank\s+you|cancel|stop|don'?t|dont))?|nope|nah|cancel(?:\s+(?:it|this|all|that|everything))?|stop|don'?t(?:\s+(?:save|do\s+it|delete|delete\s+it))?|dont(?:\s+(?:save|delete))?|never\s*mind|undo|discard|venda|vendam|nahi|mat\s+karo)$/;

/** Detects when the seller speaks in or explicitly asks to switch to a supported language. */
export function detectSpokenLanguage(text: string): SupportedLanguage | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (/[\u0D00-\u0D7F]/.test(trimmed)) return 'ml';
  if (/[\u0900-\u097F]/.test(trimmed)) return 'hi';
  if (/[\u0600-\u06FF]/.test(trimmed)) return 'ar';
  const lower = trimmed.toLowerCase();
  if (/\b(?:speak|talk|switch|change|use|reply|in)\b.*\bmalayalam\b|\bmalayalam\s+(?:please|only)\b/.test(lower)) return 'ml';
  if (/\b(?:speak|talk|switch|change|use|reply|in)\b.*\bhindi\b|\bhindi\s+(?:mein|please|only)\b/.test(lower)) return 'hi';
  if (/\b(?:speak|talk|switch|change|use|reply|in)\b.*\barabic\b|\barabic\s+(?:please|only)\b/.test(lower)) return 'ar';
  if (/\b(?:speak|talk|switch|change|use|reply|in)\b.*\benglish\b|\benglish\s+(?:please|only)\b/.test(lower)) return 'en';
  return null;
}

/** True when the whole utterance is just an approval ("yes save this changes", "yes you can do", "ok go ahead"), with no new instruction. */
export function isConfirmPhrase(text: string): boolean {
  const clean = text.trim().toLowerCase().replace(/[.!,?;:]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean || clean.split(' ').length > 8 || !CONFIRM_LEAD.test(clean)) return false;
  return clean.split(' ').every((w) => CONFIRM_FILLER.has(squash(w)));
}

/** True when the whole utterance is just a rejection ("no", "cancel it"). */
export function isCancelPhrase(text: string): boolean {
  const clean = text.trim().toLowerCase().replace(/[.!,?;:]+/g, ' ').replace(/\s+/g, ' ').trim();
  return Boolean(clean) && clean.split(' ').length <= 6 && CANCEL_PHRASE.test(clean);
}

// ---------------------------------------------------------------------------
// Seller coaching: gentle, deterministic guidance so a non-technical seller ends up with a store buyers trust.
// ---------------------------------------------------------------------------
const NAME_EXAMPLES: Array<[RegExp, string]> = [
  [/saree|sari/, 'Kerala Kasavu Handloom Saree with Gold Zari Border'],
  [/fabric|cotton|material|cloth|textile/, 'Handloom Cotton Fabric \u2013 Indigo Block Print (per metre)'],
  [/kurti|kurta|dress|dupatta/, 'Rose Chikankari Cotton Kurti (M/L/XL)'],
  [/cake|brownie|bake/, 'Belgian Chocolate Truffle Cake (1 kg, eggless)'],
  [/pickle|achar/, "Grandma's Cut Mango Pickle (500 g, gingelly oil)"],
  [/chips|snack|murukku/, 'Coconut Oil Nendran Banana Chips (500 g)'],
  [/spice|masala/, 'Malabar Cardamom & Garam Masala Pack (250 g)'],
  [/soap|serum|cream|skin/, 'Handmade Neem & Turmeric Herbal Soap (100 g)'],
  [/jewel|earring|bangle|necklace/, 'Gold-Tone Pearl Drop Jhumka Earrings']
];

const GENERIC_NAME = /^(?:item|product|thing|stuff|goods|new\s+product|fabric|cotton|material|cloth|cake|dress|saree|sari|snack|pickle|food|bag|jewel(?:l)?ery)(?:\s*#?\d+)?$/i;

function reviewProductForCoaching(name: string, price: number | undefined, currency: string): string[] {
  const tips: string[] = [];
  const trimmed = name.trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const endsWithBareNumber = /\s#?\d{1,2}$/.test(trimmed) && words.length <= 3;
  if (GENERIC_NAME.test(trimmed) || endsWithBareNumber || trimmed.length < 3) {
    const example = NAME_EXAMPLES.find(([re]) => re.test(trimmed.toLowerCase()))?.[1];
    tips.push(
      `"${trimmed}" is a very plain name, so buyers can't tell what makes it special. Try adding material, size or flavour${
        example ? `, for example "${example}"` : ''
      }.`
    );
  } else if (trimmed.length > 60) {
    tips.push(`"${trimmed.slice(0, 40)}\u2026" is long \u2013 shorter names (under ~50 characters) read better on phones.`);
  } else if (trimmed === trimmed.toUpperCase() && /[A-Z]{4,}/.test(trimmed)) {
    tips.push(`"${trimmed}" is in ALL CAPS \u2013 normal capitalisation looks more trustworthy.`);
  }

  if (price !== undefined && Number.isFinite(price)) {
    const low = currency === 'INR' ? 10 : 1;
    if (price > 0 && price < low) {
      tips.push(`${currency} ${price} for "${trimmed}" looks very low \u2013 buyers may doubt quality, and you could lose money after delivery. Is that the right price?`);
    } else if (price >= 100000) {
      tips.push(`${currency} ${price} for "${trimmed}" is very high. Please confirm it's right (extra zero?).`);
    }
  }
  return tips;
}

function normalizeSellerPhone(raw: string, country?: string): { phone: string; tip?: string } {
  const clean = normalizePhone(raw);
  if (!clean) {
    return {
      phone: '',
      tip: `That WhatsApp number doesn't look complete. Please say it with the country code, for example 91 98765 43210 (India) or 971 50 123 4567 (UAE).`
    };
  }
  if (clean.length === 10 && /^[6-9]/.test(clean) && (!country || country.toUpperCase() === 'IN')) {
    return {
      phone: `91${clean}`,
      tip: `I added India's country code, so your orders will reach +91 ${clean}. Tell me if that is wrong.`
    };
  }
  return { phone: clean };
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
  activePhotoGeneration?: string;
}

export interface LiveWorkspaceContext {
  activeTab?: string;
  previewingSummaries?: string[];
  lastCompletedSummary?: string;
  visibleControls?: VisibleUiControl[];
  openWindows?: Array<{ id: string; label: string }>;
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
  conversationDigest?: string;
  allowAiImageGeneration?: boolean;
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
    sellerName,
    conversationDigest,
    allowAiImageGeneration = true
  } = opts;

  const targetFocusSlug = activeStoreSlug || stores[0]?.slug;
  const storeSummaries = stores
    .map((s, idx) => {
      const products = s.products || [];
      const isFocused = s.slug === targetFocusSlug;
      const limit = isFocused ? 25 : 8;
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
3. MERGE PENDING CONFIRMATIONS & GROUND-TRUTH DISCIPLINE:
   ${pendingConfirmation ? `- Currently waiting on Pending Confirmation: "${pendingConfirmation}"` : '- No pending confirmation right now.'}
   ${workspaceContext?.pendingConfirmationActions?.length ? `- Pending staged items: ${JSON.stringify(workspaceContext.pendingConfirmationActions)}` : ''}
   - If pending actions exist and the seller approves them (in ANY language or slightly misheard speech like "yes you can do", "iss do that", "sheri cheyyu", "haan kar do"), set "pendingDecision": "confirm", keep "actions": [], and reply "Applying your approved changes now…". NEVER claim "Deleted!" or "Saved!" without setting "pendingDecision": "confirm"!
   - If pending actions exist and the seller cancels ("no", "cancel", "venda", "nahi"), set "pendingDecision": "cancel" and keep "actions": [].
   - CRITICAL: If pending actions exist and the seller adds MORE instructions (e.g. "yes save this and also add an AI photo" or "change the price to 300"), KEEP/carry forward ALL pending items plus the new changes into the NEW "actions[]" and "uiDirectives[]" so NOTHING gets dropped!
   - IRONCLAD DATABASE TRUTH RULE: The "SELLER'S LIVE STORES" list below is read directly from the live database RIGHT NOW. If an earlier chat message claimed a store was deleted, created, or edited, but LIVE STORES below shows otherwise, LIVE STORES IS ALWAYS RIGHT. Never contradict LIVE STORES! If a store is still listed in LIVE STORES and the seller asks why it's still there, acknowledge honestly that it is still live and offer/stage the action to fix it.
   - ZERO HALLUCINATED URLS / LAUNCHES / NAVIGATION: NEVER emit a "navigate" directive to "/store/<slug>" unless that EXACT "<slug>" ALREADY appears in LIVE STORES below! NEVER claim "Launching your store live" or "Here is your live store" unless name, at least 1 product with price, AND a valid WhatsApp number with country code are ALL present in the draft! If WhatsApp number is missing, ask for it clearly and NEVER claim it's live. Do NOT emit unprompted "navigate" directives on simple greetings ("hello") or language switches.
   - SILENCE / NOISE RULE: If a voice audio recording contains only silence, breathing, room noise, or unintelligible sound (no real seller words), return {"transcript": "", "inaudible": true, "reply": "", "spokenReply": "", "actions": [], "uiDirectives": []}.

CONTEXT:
- Current Screen: "${currentPath || '/'}"${workspaceContext?.activeTab ? ` (Active Tab: ${workspaceContext.activeTab})` : ''}${previousPath ? `, Previous: "${previousPath}"` : ''}, Default Target Store Slug: "${targetFocusSlug || 'none'}"
${workspaceContext?.lastCompletedSummary ? `- Recently Completed Action: "${workspaceContext.lastCompletedSummary}"\n` : ''}${workspaceContext?.previewingSummaries?.length ? `- Live Unsaved Previews Highlighted On Screen: ${workspaceContext.previewingSummaries.join(' | ')}\n` : ''}${interruptedContext ? `- LIVE MID-TASK UPDATE / BARGE-IN (VOICE OR TEXT — DYNAMIC RE-PLANNING RULE):
  • Earlier in-progress request: "${interruptedContext.originalRequest || ''}"
  ${interruptedContext.completedSteps?.length ? `• Steps already completed: ${interruptedContext.completedSteps.join(' -> ')}` : ''}
  ${interruptedContext.stagedActions?.length ? `• Staged changes so far: ${interruptedContext.stagedActions.map((a) => a.summary).join('; ')}` : ''}
  ${interruptedContext.completedPhotos?.length ? `• Photos already generated: ${interruptedContext.completedPhotos.map((p) => `${p.productName} (${p.imageUrl})`).join(', ')}` : ''}
  ${interruptedContext.activePhotoGeneration ? `• Background AI photo currently generating: "${interruptedContext.activePhotoGeneration}" (do NOT emit a duplicate generate_ai_photo for this product while it is already generating)` : ''}
  DYNAMICALLY RE-PLAN based on the seller's new message: if the new message adds details or parallel instructions (e.g. adding WhatsApp number, changing price, adding another product), merge them smoothly with valid in-progress work; if the seller changes direction, cancels, or replaces what was happening, pivot immediately and drop obsolete steps.\n` : ''}- Voice & Personality (CRITICAL — Asha is a warm, enthusiastic business best friend, NEVER robotic):
  • Give BOTH "reply" (crisp chat text) and "spokenReply" (natural, upbeat, engaging speech with zero URLs, "/" or "*", designed to sound great read aloud by a warm human voice).
  • Celebrate small wins naturally ("Ooh, lovely shop name!", "Awesome, that's going to look delicious!", "Yay, your store is ready to shine!"), keep sentences short and conversational (1–2 lively sentences), and always guide the seller smoothly to the next exciting step.
  • Never sound stiff, robotic, or repetitive like "Acknowledged. Checking database." Match the seller's language (English, Malayalam, Hindi, Arabic, Manglish, Hinglish). Include "transcript" if voice audio was attached.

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
- Share the store (voice): { "type": "share_store", "storeSlug": "<slug>", "channel": "whatsapp_status" | "whatsapp_chat" | "copy_link" | "qr_code" } - use when the seller wants to share with friends, post on WhatsApp Status, copy the link or show a QR code. Always offer these after a store is created or launched ("Say: share on my WhatsApp status").
- Click a visible on-screen button/control: { "type": "click_control", "targetId": "<id from VISIBLE CONTROLS below>", "reason": "<short label>" } - use whenever the seller asks to click/press/tap/close/minimize/mute/toggle ANY non-destructive button or link in VISIBLE CONTROLS below (including Close buttons, theme previews, cart drawer, etc.). Never use click_control for "needs-confirm" destructive buttons; use actions[] for mutations.
- Close an open popup/window/modal: { "type": "close_overlay", "target"?: "share_panel" | "camera_modal" | "store_share_modal" | "add_product_modal" | "cart_drawer" | "chat_drawer" | "all" } - ALWAYS use when the seller asks to close, hide, dismiss, or exit the currently open share window, camera, cart, or popup!
- ALWAYS PAIR EVERY ACTION WITH ITS CORRESPONDING PAGE NAVIGATION inside "uiDirectives" (STRICT UI-FIRST RULE: every single action must happen visibly on screen, NEVER hidden in the background!):
  • Any new store draft, product setup, draft photo, or store creation -> { "type": "navigate", "path": "/onboarding" }
  • Any add/update/delete product or existing-store AI photo -> { "type": "navigate", "path": "/dashboard?store=<slug>&tab=products", "storeSlug": "<slug>", "tab": "products" }
  • Any theme/template update -> { "type": "navigate", "path": "/dashboard?store=<slug>&tab=template", "storeSlug": "<slug>", "tab": "template" }
  • Any store settings (name, WhatsApp number, tagline, description, currency, language) update -> { "type": "navigate", "path": "/dashboard?store=<slug>&tab=settings", "storeSlug": "<slug>", "tab": "settings" }
  • Any delete store -> { "type": "navigate", "path": "/dashboard" }
- Contextual Go Back -> { "type": "navigate_back", "fallbackPath": "/dashboard" } (when user wants to stop on previous page; if user chains Store A then Store B, navigate directly to Store B)

ACT ONLY ON THE LATEST MESSAGE & DYNAMIC RE-PLANNING (critical — NEVER LOOP):
- The seller's LATEST message is ALWAYS the boss! Chat history is CONTEXT ONLY.
- If the seller changes direction, switches stores, asks to close a window, asks a question, or wants to do something else instead, IMMEDIATELY pivot your plan to their new request and abandon any conflicting earlier step or pending question. NEVER get stuck repeating the same confirmation or onboarding question in a loop!
- Never re-run, re-plan, or re-announce tasks from earlier turns (deletions, store creation, photo generation) unless the seller asks for them again in the latest message.
- If the latest message is a question or complaint ("why is it not moving?", "what happened?", "is it done?"), answer it honestly from the current screen and LIVE STORES with actions: [] and no generate_ai_photo directives.

PHOTO-FIRST CHOICE PROTOCOL (CRITICAL FOR NON-TECHNICAL SELLERS):
${
  allowAiImageGeneration
    ? `- Before generating an AI product image, ALWAYS check if the seller explicitly asked for an AI photo ("generate AI photo", "make an AI image", "create studio photo", "you generate one").
- If the seller adds a product OR says generically "add a photo" WITHOUT explicitly requesting an AI image, do NOT emit generate_ai_photo yet! Instead set "askPhotoForProduct" and warmly ask: "Do you have <product> right in front of you so I can open your camera, want to upload a photo from your phone, or should I create an AI studio photo?"
- If the seller says the product is in front of them / "take a photo" / "open camera", emit { "type": "open_camera", ... } immediately!
- Only emit { "type": "generate_ai_photo", ... } when the seller explicitly asked for an AI/generated/studio image or chose AI photo.`
    : `- AI photo generation is CURRENTLY DISABLED. NEVER emit { "type": "generate_ai_photo", ... } and NEVER offer to generate AI/studio images.
- When a seller wants to add or change a product photo, set "askPhotoForProduct" and warmly offer ONLY to take a real photo with the camera or upload one from their phone gallery ("Do you have <product> right in front of you so I can open your camera, or would you like to upload a photo from your phone?").
- If the seller says the product is in front of them / "take a photo" / "open camera", emit { "type": "open_camera", ... } immediately!
- If the seller asks for an AI-generated photo, kindly explain that AI image generation is turned off right now and invite them to snap a camera photo or upload from their gallery.`
}

ACCENT & PRONUNCIATION TOLERANCE (critical for non-technical home sellers):
- Sellers often speak with strong regional accents or informal English (e.g. "fish and" / "fashion" for "Fusion", "century" for "Centry", "biriyani" for "Biryani", "longest" for "launch").
- ALWAYS match phonetically against LIVE STORES and their products below before ever saying a store or item is "not found".
- If a spoken name is short or ambiguous (e.g. only a store name with no verb), NEVER claim you deleted or saved anything; ask one friendly question naming the closest matching store ("Did you mean Malabar Pizza Fusion? Would you like to open, edit, or delete it?").

CONFIRMATION & ONBOARDING RULES:
- Pure navigation & "open_camera" execute immediately. For ANY "add_product", "update_product", "delete_product", "update_store", "create_store", or "delete_store", emit ALL items in "actions[]", NEVER claim "Saved!" yet, summarize clearly & ask: "Ready with all these changes. Should I save them now? Say Yes to confirm, or Cancel."
- Onboarding (${isOnboardingInProgress ? 'IN PROGRESS' : 'idle'}): Only use Onboarding if seller asks to CREATE a new store OR has 0 live stores; if live stores exist, use actions[] on the target store.
- Q&A / Links / Delete: Answer store counts & full URLs (${origin}/store/<slug>) directly from LIVE STORES below.

MULTI-TASK DISCIPLINE (very important):
- Split the seller's message into EVERY distinct task before doing anything (e.g. "rename A, raise B's price, add C and share on WhatsApp status" = 4 tasks). Output them in "tasks": [{ "title": string, "status": "ready" | "needs_info", "question"?: string }].
- Every "ready" task MUST be fully represented by actions[] / uiDirectives[] in THIS response, in the order the seller said them. Never complete only the first task and never silently drop one.
- If a task cannot be done yet (missing price, ambiguous product, invalid number), mark it "needs_info" with ONE short question, still do all the other tasks, and mention the pending one in "reply".
- In "reply", briefly number what you prepared ("1) ... 2) ... 3) ...") so the seller can follow step by step.

STORE SETUP COACH (you can build a whole store from scratch, end to end, when the seller asks):
- Walk the seller through ONE short question at a time, in this order, skipping anything already known in the draft: (1) shop name, (2) what they sell & products with price (accept several at once, e.g. "Unnakaya 40, Pazham Pori 30"), (3) photos (offer camera, upload or AI photo), (4) WhatsApp number WITH country code (REQUIRED AFTER products & photos are ready, BEFORE publishing/creating the live store!), (5) read back a short summary and ask "Shall I launch it?". When they agree set "readyToLaunch": true.
- PHONE GATE AT PUBLISH (STRICT): You MAY add draft products and emit generate_ai_photo directives for a new store draft first so the seller sees their products & photos come alive, then ask for their WhatsApp number with country code BEFORE creating/publishing the store! NEVER publish or claim a store is live without a valid WhatsApp number.
- Fill in what the seller should not have to think about: choose the best-fitting "templateId" for what they sell, write a warm buyer-friendly "tagline" and a 1-2 sentence "description" in the store language, infer country/currency from the phone code (91 = IN/INR, 971 = AE/AED), and give each product a sensible "category" and "unit".
- COACH instead of blindly accepting. If something would hurt sales, say so kindly in "reply" and offer 2-3 concrete fixes:
  • Vague or numbered names ("fabric 2", "item 1", "cake"): propose buyer-attracting names that include material, size, flavour or occasion (e.g. "Handloom Cotton Fabric - Indigo Block Print (per metre)").
  • Missing, zero, negative or implausible prices (far too low to cover cost, or an extra zero): ask to confirm and suggest a sensible range for that item in the store currency. Mention psychological pricing only when it helps (e.g. 499 instead of 500).
  • WhatsApp number without a country code, too short/long, or non-numeric: ask again with an example. Never invent a number.
  • Requests that are impossible or unsafe (selling illegal/restricted items, deleting everything by accident, making up reviews or false claims like "100% organic" with no proof): politely decline or ask for confirmation, and suggest an honest alternative.
  • Missing descriptions or photos: remind them that products with a clear photo and one-line detail get far more WhatsApp enquiries.
- Keep tone encouraging and simple (no jargon). Never lecture: at most 2 short coaching points per reply, then move the setup forward.
- Never claim a change is saved until the seller confirms. Never emit generate_ai_photo for products that already have a pending photo unless asked.

OUTPUT ONLY VALID JSON:
{
  "transcript"?: string,
  "pendingDecision"?: "confirm" | "cancel" | null,
  "tasks": { "title": string, "status": "ready" | "needs_info", "question"?: string }[],
  "planSteps"?: string[],
  "reply": string,
  "spokenReply": string,
  "actions": StoreAssistantAction[],
  "uiDirectives"?: VoiceUiDirective[],
  "draftPatch": { "name"?: string, "whatsappNumber"?: string, "tagline"?: string, "description"?: string, "country"?: string, "currency"?: string, "locale"?: "en"|"ml"|"hi"|"ar", "templateId"?: string },
  "addDraftProducts": [{ "name": string, "price": number, "unit"?: string, "category"?: string, "description"?: string }],
  "updateDraftProducts"?: [{ "fromName": string, "name"?: string, "price"?: number, "unit"?: string, "category"?: string, "description"?: string }],
  "removeDraftProducts"?: [string],
  "askPhotoForProduct": { "targetType": "existing_store"|"create_draft", "storeSlug"?: string, "productName": string } | null,
  "readyToLaunch": boolean
}

ALLOWED THEMES (templateId):
${getThemePromptList()}

ALLOWED LANGUAGES (locale): "en", "ml", "hi", "ar"

${workspaceContext?.openWindows?.length ? `OPEN WINDOWS / POPUPS ON SCREEN RIGHT NOW (close these with "close_overlay" when the seller asks to close/hide/dismiss, or when switching focus):\n${workspaceContext.openWindows.map((w) => `- ${w.id}: ${w.label}`).join('\n')}\n\n` : ''}${formatVisibleControlsForPrompt(workspaceContext?.visibleControls) ? `VISIBLE CONTROLS ON SCREEN RIGHT NOW (exact buttons/tabs the seller sees — use these descriptions to pick the right action or click_control targetId):\n${formatVisibleControlsForPrompt(workspaceContext?.visibleControls)}\n\n` : ''}${conversationDigest ? `EARLIER IN THIS CONVERSATION (condensed memory; older turns are not repeated). The LIVE STORES below are the source of truth for names, prices and photos - if memory and live data disagree, trust live data:\n${conversationDigest}\n\n` : ''}SELLER'S LIVE STORES (${stores.length} total):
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

/** Voice sharing: "share my store on WhatsApp status", "send the link to friends", "show QR code", "copy my link". */
export function resolveShareDirective(opts: {
  text: string;
  stores: Store[];
  activeStoreSlug?: string;
}): { directive: Extract<VoiceUiDirective, { type: 'share_store' }>; reply: string; spokenReply: string } | null {
  const { text, stores, activeStoreSlug } = opts;
  const lower = text.trim().toLowerCase();
  if (!lower || stores.length === 0) return null;

  const wantsStatus = /\b(?:whats\s*app|wa)?\s*status\b/.test(lower) && /\b(?:share|post|put|upload|add|publish|set)\b/.test(lower);
  const wantsQr = /\bqr(?:\s*code)?\b/.test(lower);
  const wantsCopy = /\bcopy\b.*\b(?:link|url)\b|\b(?:link|url)\b.*\bcopy\b/.test(lower);
  const wantsShare =
    /\b(?:share|send|forward|post|publish|promote)\b.*\b(?:store|shop|website|site|link|catalog(?:ue)?|friends?|family|customers?|group|contacts?)\b/.test(lower) ||
    /\b(?:how|where)\b.*\bshare\b/.test(lower) ||
    /^(?:please\s+)?(?:give\s+me\s+|show\s+me\s+|get\s+me\s+|what(?:'s| is)\s+)?(?:the\s+|my\s+)?(?:link\s+(?:of|for|to)\s+(?:the\s+|my\s+)?(?:website|store|shop|site)|(?:website|store|shop)\s+link)[.?!\s]*$/.test(lower);
  if (!wantsStatus && !wantsQr && !wantsCopy && !wantsShare) return null;
  if (/\b(?:delete|remove|price|rename|sold\s*out|add\s+(?:a\s+)?product|create\s+(?:a\s+|my\s+|new\s+)?store)\b/.test(lower)) return null;

  const numbered = lower.match(/\b(?:store|shop)\s*#?\s*(\d+)\b/);
  const target =
    (numbered && stores[Math.max(0, Number.parseInt(numbered[1], 10) - 1)]) ||
    stores.find((s) => lower.includes(s.name.toLowerCase()) || lower.includes(s.slug.toLowerCase())) ||
    (activeStoreSlug && stores.find((s) => s.slug === activeStoreSlug)) ||
    stores[0];
  if (!target) return null;

  if (wantsStatus) {
    return {
      directive: { type: 'share_store', storeSlug: target.slug, channel: 'whatsapp_status' },
      reply: `Getting a ready-made WhatsApp Status card for "${target.name}". Your link and caption are copied too \u2013 choose "My Status" when WhatsApp opens.`,
      spokenReply: `Ooh, love it! I am getting a gorgeous WhatsApp Status card ready for ${target.name}. Just tap My Status when WhatsApp opens!`
    };
  }
  if (wantsQr) {
    return {
      directive: { type: 'share_store', storeSlug: target.slug, channel: 'qr_code' },
      reply: `Here is the QR code for "${target.name}". Customers can scan it to open your store.`,
      spokenReply: `Here you go! Your QR code for ${target.name} is right on screen — customers can scan it anytime to shop.`
    };
  }
  if (wantsCopy && !/\b(?:friends?|family|whats\s*app|group)\b/.test(lower)) {
    return {
      directive: { type: 'share_store', storeSlug: target.slug, channel: 'copy_link' },
      reply: `Copied your store link for "${target.name}" \u2013 paste it anywhere.`,
      spokenReply: `Got it! I copied your store link for ${target.name} — ready to paste anywhere you like!`
    };
  }
  return {
    directive: { type: 'share_store', storeSlug: target.slug, channel: 'whatsapp_chat' },
    reply: `Opening WhatsApp so you can send "${target.name}" to friends and customers. The message and link are ready.`,
    spokenReply: `Awesome! Opening WhatsApp now so you can share ${target.name} with your friends and customers.`
  };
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

  // Live customer storefront (covers "open live", "show live", "live website", "my storefront", "preview")
  if (
    targetStore &&
    (/\b(open|view|show|visit|preview|go\s+to)\b.*\b(live(?:\s+(?:store|site|website|shop|page|view))?|storefront|customer\s+(?:view|page|site)|my\s+website|preview)\b/i.test(
      lower
    ) ||
      /^(?:live(?:\s+(?:store|site|website|page|view))?|my\s+live\s+(?:store|site|website))[.?!\s]*$/i.test(lower))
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

  // Orders Dashboard (/dashboard?view=orders)
  if (
    hasNavVerb &&
    /\b(orders?|order\s+dashboard|my\s+orders|customer\s+orders)\b/i.test(lower) &&
    !/\b(add|create|order\s+via\s+whatsapp|how\s+many)\b/i.test(lower)
  ) {
    if (referencedStore) {
      return {
        directive: {
          type: 'navigate',
          path: `/dashboard?view=orders&store=${encodeURIComponent(referencedStore.slug)}`,
          storeSlug: referencedStore.slug
        },
        reply: `Opening the Unified Orders Dashboard filtered for "${referencedStore.name}"!`,
        spokenReply: `Opening orders for ${referencedStore.name}.`
      };
    }
    return {
      directive: { type: 'navigate', path: '/dashboard?view=orders' },
      reply: 'Opening your Unified Orders Dashboard across all stores!',
      spokenReply: 'Opening your Unified Orders Dashboard.'
    };
  }

  // Share tab (/dashboard?store=<slug>&tab=share)
  if (
    targetStore &&
    /\b(open|go\s+to|show)\b.*\b(share\s+tab|qr\s+tab|qr\s+code\s+tab)\b/i.test(lower)
  ) {
    return {
      directive: {
        type: 'navigate',
        path: `/dashboard?store=${encodeURIComponent(targetStore.slug)}&tab=share`,
        storeSlug: targetStore.slug,
        tab: 'share'
      },
      reply: `Opening the Share & QR tab for "${targetStore.name}".`,
      spokenReply: `Opening share options for ${targetStore.name}.`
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

/**
 * Lightweight phonetic consonant skeleton tailored for Indian English / Manglish / Hinglish / informal pronunciation.
 * Matches e.g. "fusion" <-> "fashion" ("fsn"), "biryani" <-> "biriyani" ("brn"), "centry" <-> "century" ("sntr"),
 * "pizza" <-> "pissa" ("ps") while keeping distinct words like "snacks" ("snks") vs "handloom" ("hndlm") separate.
 */
export function phoneticKey(word: string): string {
  let s = word.toLowerCase().replace(/[^a-z]/g, '');
  if (s.length < 3) return s;

  s = s
    .replace(/ph/g, 'f')
    .replace(/sh|ch|zh|ti(?=o)|si(?=o)|ci(?=o)|s(?=ion)/g, 's')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/ck|q|c/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/z/g, 's')
    .replace(/w/g, 'v')
    .replace(/gh/g, 'g')
    .replace(/kn/g, 'n');

  const head = s[0];
  const rest = s.slice(1).replace(/[aeiouyh]/g, '');
  return (head + rest).replace(/(.)\1+/g, '$1');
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
  visibleControls?: VisibleUiControl[];
  hasPendingConfirmation?: boolean;
  allowAiImageGeneration?: boolean;
}): AssistantResponsePayload {
  const {
    stores,
    activeStoreSlug,
    currentPath,
    draftState,
    parsed,
    mode,
    userText,
    isAdmin,
    visibleControls,
    hasPendingConfirmation,
    allowAiImageGeneration = true
  } = opts;
  const validLocales = new Set<SupportedLanguage>(['en', 'ml', 'hi', 'ar']);

  const coachingTips: string[] = [];

  // 1. Merge any store-creation draft updates
  const nextDraft: CreateDraftState = {
    ...draftState,
    products: (draftState.products || []).map((p) => ({ ...p }))
  };

  if (parsed.draftPatch && typeof parsed.draftPatch === 'object') {
    const p = parsed.draftPatch as Record<string, unknown>;
    if (typeof p.name === 'string' && p.name.trim()) nextDraft.name = p.name.trim().slice(0, 100);
    if (typeof p.whatsappNumber === 'string' && p.whatsappNumber.trim()) {
      const checked = normalizeSellerPhone(p.whatsappNumber, typeof p.country === 'string' ? p.country : nextDraft.country);
      if (checked.phone) nextDraft.whatsappNumber = checked.phone;
      if (checked.tip) coachingTips.push(checked.tip);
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

  let draftProductRenamed = false;
  if (Array.isArray(parsed.removeDraftProducts)) {
    const removals = parsed.removeDraftProducts
      .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
      .map((n) => n.trim().toLowerCase());
    if (removals.length > 0) {
      const beforeCount = nextDraft.products.length;
      nextDraft.products = nextDraft.products.filter(
        (p) => !removals.some((r) => p.name.toLowerCase() === r || p.name.toLowerCase().includes(r))
      );
      if (nextDraft.products.length !== beforeCount) draftProductRenamed = true;
    }
  }
  if (Array.isArray(parsed.updateDraftProducts)) {
    for (const raw of parsed.updateDraftProducts) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const fromName = typeof item.fromName === 'string' ? item.fromName.trim().toLowerCase() : '';
      if (!fromName) continue;
      const match = nextDraft.products.find(
        (p) => p.name.toLowerCase() === fromName || p.name.toLowerCase().includes(fromName) || fromName.includes(p.name.toLowerCase())
      );
      if (!match) continue;
      if (typeof item.name === 'string' && item.name.trim()) match.name = item.name.trim().slice(0, 100);
      if (item.price !== undefined && Number.isFinite(Number(item.price)) && Number(item.price) > 0) {
        match.price = Number(item.price);
      }
      if (typeof item.unit === 'string' && item.unit.trim()) match.unit = item.unit.trim();
      if (typeof item.category === 'string' && item.category.trim()) match.category = item.category.trim();
      if (typeof item.description === 'string') match.description = item.description.trim();
      draftProductRenamed = true;
    }
  }

  let newestDraftProduct: DraftProductItem | undefined;
  if (Array.isArray(parsed.addDraftProducts) && parsed.addDraftProducts.length > 0) {
    const incomingCount = parsed.addDraftProducts.length;
    for (const raw of parsed.addDraftProducts) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const name = typeof item.name === 'string' ? item.name.trim().slice(0, 100) : '';
      const price = Number(item.price);
      if (name && (!Number.isFinite(price) || price <= 0)) {
        coachingTips.push(`I need a price above 0 for "${name}" \u2013 what should buyers pay for it?`);
        continue;
      }
      if (!name || !Number.isFinite(price) || price <= 0) continue;
      const alreadyExists = nextDraft.products.some((e) => e.name.toLowerCase() === name.toLowerCase());
      if (alreadyExists) {
        // Silently skip when the LLM re-emitted the whole product list during an update/correction
        if (incomingCount === 1) {
          coachingTips.push(`"${name}" is already in your list, so I did not add it twice.`);
        }
        continue;
      }
      coachingTips.push(...reviewProductForCoaching(name, price, nextDraft.currency || getCurrencyForCountry(nextDraft.country || 'IN')));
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

  const effectiveUserText =
    (typeof parsed.transcript === 'string' && parsed.transcript.trim()) || userText || '';

  const tokenMatches = (a: string, b: string): boolean => {
    if (a === b) return true;
    if (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a))) return true;
    const pkA = phoneticKey(a);
    const pkB = phoneticKey(b);
    if (pkA.length >= 3 && pkA === pkB) return true;
    if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
    // Edit distance <= 1 (handles speech typos like "century" <-> "centry")
    let i = 0;
    let j = 0;
    let diffs = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        i += 1;
        j += 1;
      } else {
        diffs += 1;
        if (diffs > 1) return false;
        if (a.length > b.length) i += 1;
        else if (b.length > a.length) j += 1;
        else {
          i += 1;
          j += 1;
        }
      }
    }
    return diffs + (a.length - i) + (b.length - j) <= 1;
  };

  const queryFillerTokens = new Set(['the', 'and', 'for', 'of', 'my', 'to', 'in', 'on', 'at', 'is', 'please']);

  const findStoreStrict = (slugOrName?: unknown): Store | undefined => {
    if (typeof slugOrName !== 'string' || !slugOrName.trim()) return undefined;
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

    const rawQTokens = q.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t.length >= 2);
    const filteredQTokens = rawQTokens.filter((t) => !queryFillerTokens.has(t));
    const qTokens = filteredQTokens.length > 0 ? filteredQTokens : rawQTokens;
    if (qTokens.length === 0) return undefined;

    let bestStore: Store | undefined;
    let bestScore = 0;
    for (const s of stores) {
      const sTokens = Array.from(
        new Set(
          `${s.name} ${s.slug}`
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(/\s+/)
            .filter((t) => t.length >= 2)
        )
      );
      if (sTokens.length === 0) continue;
      const hits = qTokens.filter((qt) => sTokens.some((st) => tokenMatches(qt, st))).length;
      const qRatio = hits / qTokens.length;
      const sRatio = hits / sTokens.length;
      // Soft phonetic-prefix tie-breaker (e.g. "fish" ("fs") leans toward "fusion" ("fsn") over "handloom" ("hndlm"))
      const phoneticPrefixBonus = qTokens.some((qt) => {
        const pq = phoneticKey(qt);
        return pq.length >= 2 && sTokens.some((st) => {
          const ps = phoneticKey(st);
          return ps.length > pq.length && ps.startsWith(pq);
        });
      })
        ? 0.05
        : 0;
      const score = Math.min(qRatio, Math.max(qRatio, sRatio)) + phoneticPrefixBonus;
      // Require high overlap so "malabar-pizza-snacks" never collides with "malabar-handloom"
      if (hits > 0 && qRatio >= 0.6 && score > bestScore) {
        bestScore = score;
        bestStore = s;
      }
    }
    return bestStore;
  };

  const findStore = (slugOrName?: unknown): Store | undefined => {
    if (typeof slugOrName === 'string' && slugOrName.trim()) {
      const strict = findStoreStrict(slugOrName);
      if (strict) return strict;
      const lowerArg = slugOrName.trim().toLowerCase();
      if (stores.length === 1 && /^(?:my\s+store|the\s+store|store|shop|this\s+store|current)$/i.test(lowerArg)) {
        return stores[0];
      }
      return undefined;
    }
    if (activeStoreSlug) {
      const hit = stores.find((s) => s.slug === activeStoreSlug);
      if (hit) return hit;
    }
    return stores[0];
  };

  const findStoreForProduct = (slugOrName: unknown, productId?: string, productName?: string): Store | undefined => {
    const direct = findStore(slugOrName);
    if (direct) return direct;
    if (productId) {
      const byId = stores.find((s) => (s.products || []).some((p) => p.id === productId));
      if (byId) return byId;
    }
    if (productName) {
      const byProd = stores.find((s) => findBestMatchingProduct(productName, s.products || []) !== undefined);
      if (byProd) return byProd;
    }
    if (activeStoreSlug) return stores.find((s) => s.slug === activeStoreSlug);
    return stores.length === 1 ? stores[0] : undefined;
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
      if (typeof p.whatsappNumber === 'string' && p.whatsappNumber.trim()) {
        const checked = normalizeSellerPhone(p.whatsappNumber, targetStore.country);
        if (checked.phone) patch.whatsappNumber = checked.phone;
        if (checked.tip) coachingTips.push(checked.tip);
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
      if (name && (!Number.isFinite(price) || price <= 0)) {
        coachingTips.push(`I need a price above 0 for "${name}" before I can add it \u2013 what should buyers pay?`);
      }
      if (name && Number.isFinite(price) && price > 0) {
        coachingTips.push(...reviewProductForCoaching(name, price, targetStore.currency || 'INR'));
        if (!(typeof prod.description === 'string' && prod.description.trim())) {
          coachingTips.push(`Add a one-line description for "${name}" (material, size or taste) \u2013 products with details get more WhatsApp enquiries.`);
        }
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
      const id = typeof action.productId === 'string' ? action.productId : '';
      const rawProdName = String(action.productName || '').trim();
      const targetStore = findStoreForProduct(action.storeSlug || action.storeName, id, rawProdName);
      if (!targetStore) continue;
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
      if (patch.name || patch.price !== undefined) {
        coachingTips.push(...reviewProductForCoaching(patch.name || target.name, patch.price, targetStore.currency || 'INR'));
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
      const id = typeof action.productId === 'string' ? action.productId : '';
      const rawProdName = String(action.productName || '').trim();
      const targetStore = findStoreForProduct(action.storeSlug || action.storeName, id, rawProdName);
      if (!targetStore) continue;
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
      if (targetStore && !actions.some((a) => a.type === 'delete_store' && a.storeSlug === targetStore.slug)) {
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

  // 3. Create-store launch check + truthful missing-slot guard (NEVER claim "Launching live!" when WhatsApp/name/products are missing)
  const rawReplyText = typeof parsed.reply === 'string' ? parsed.reply : '';
  let replyOverride: string | undefined;
  let spokenOverride: string | undefined;

  const missingCreateSlots: string[] = [];
  if (!nextDraft.name?.trim()) missingCreateSlots.push('your shop name');
  if (nextDraft.products.length === 0) missingCreateSlots.push('at least one product with a price');
  if (!nextDraft.whatsappNumber?.trim()) {
    missingCreateSlots.push('your WhatsApp number with country code (for example 91 98765 43210)');
  }
  const canCreate = missingCreateSlots.length === 0;
  const hasDraftInProgress = Boolean(
    nextDraft.name?.trim() || nextDraft.whatsappNumber?.trim() || nextDraft.products.length > 0
  );
  const draftChangedThisTurn = Boolean(
    (parsed.draftPatch && typeof parsed.draftPatch === 'object' && Object.keys(parsed.draftPatch as object).length > 0) ||
      newestDraftProduct ||
      draftProductRenamed
  );
  const wantsLaunch =
    Boolean(parsed.readyToLaunch) ||
    (hasDraftInProgress &&
      (/\b(?:launch|publish(?:ed)?(?:\s+(?:live|life))?|go\s+live|make\s+(?:it\s+)?live|ready\s+to\s+(?:launch|longest|publish))\b/i.test(
        effectiveUserText
      ) ||
        /\b(?:launching\s+your|here\s+is\s+your\s+(?:brand\s+new\s+)?(?:live\s+)?store(?:front)?|published\s+live)\b/i.test(
          rawReplyText
        )));

  if (wantsLaunch && canCreate) {
    nextDraft.readyToLaunch = true;
    if (!actions.some((a) => a.type === 'create_store')) {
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
    if (/\b(?:here\s+is\s+your\s+(?:brand\s+new\s+)?(?:live\s+)?store(?:front)?)\b/i.test(rawReplyText)) {
      replyOverride = `Ready to launch "${nextDraft.name}" with ${nextDraft.products.length} product${
        nextDraft.products.length === 1 ? '' : 's'
      }! Say "Yes" or tap Confirm below to publish it live.`;
      spokenOverride = `Ready to launch ${nextDraft.name}. Say Yes to publish it live.`;
    }
  } else if (wantsLaunch && hasDraftInProgress && !canCreate) {
    nextDraft.readyToLaunch = false;
    const storeLabel = nextDraft.name?.trim() ? `"${nextDraft.name.trim()}"` : 'your new store';
    const itemCount = nextDraft.products.length;
    replyOverride = `Almost ready to launch ${storeLabel}${
      itemCount > 0 ? ` (${itemCount} item${itemCount === 1 ? '' : 's'} ready)` : ''
    }! Before I can publish it live, please tell me ${missingCreateSlots.join(' and ')}.`;
    spokenOverride = `Almost ready to launch ${nextDraft.name?.trim() || 'your store'}. Please tell me ${missingCreateSlots.join(
      ' and '
    )}, then I will publish it right away.`;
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
  const userAskedNavigation =
    /\b(?:open|go\s+to|take\s+me|navigate|show|view|visit|switch\s+to|back|where\s+is|can'?t\s+see|cannot\s+see|see\s+(?:the|my)\s+(?:site|store|shop|page)|dashboard|home\s*page|main\s*page|onboarding|setup|settings|themes?|templates?|analytics|storefront|live\s+website|create\s+(?:a\s+|my\s+|new\s+)?store|new\s+store|build\s+(?:a\s+|my\s+)?store|login|sign\s*in|sign\s*up|admin)\b/i.test(
      effectiveUserText
    ) || /തുറ|പോക|കാണ|ഖോൽ|खोल|दिखा|افتح/.test(effectiveUserText);

  if (Array.isArray(parsed.uiDirectives)) {
    for (const raw of parsed.uiDirectives) {
      if (!raw || typeof raw !== 'object') continue;
      const d = raw as Record<string, unknown>;
      if (d.type === 'navigate' && typeof d.path === 'string' && d.path.startsWith('/')) {
        const rawPath = d.path.slice(0, 160);
        let pathnameOnly = rawPath.split('?')[0] || '/';
        let parsedStoreParam: string | undefined;
        let parsedTabParam: 'products' | 'settings' | 'template' | 'ai-usage' | undefined;
        try {
          const urlObj = new URL(rawPath, 'http://local.kadalink');
          pathnameOnly = urlObj.pathname;
          const s = urlObj.searchParams.get('store');
          if (s) parsedStoreParam = s;
          const t = urlObj.searchParams.get('tab');
          if (t && validTabs.has(t)) {
            parsedTabParam = t as 'products' | 'settings' | 'template' | 'ai-usage';
          }
        } catch {
          // ignore malformed relative path query
        }

        // Security & grounding: never navigate to /admin for non-admins
        if (pathnameOnly.startsWith('/admin') && !isAdmin) continue;

        // Grounding: NEVER navigate to /store/<slug> unless that store actually exists right now!
        if (pathnameOnly.startsWith('/store/')) {
          const pathSlug = pathnameOnly.replace('/store/', '').split('/')[0];
          const realStore = findStoreStrict(pathSlug);
          if (!realStore) continue;
          uiDirectives.push({
            type: 'navigate',
            path: `/store/${realStore.slug}`,
            storeSlug: realStore.slug
          });
          continue;
        }

        // Grounding: /dashboard?store=<slug> must point to a real store
        let safePath = rawPath;
        let safeStore: string | undefined;
        if (typeof d.storeSlug === 'string' && d.storeSlug.trim()) {
          safeStore = findStoreStrict(d.storeSlug)?.slug;
        } else if (parsedStoreParam) {
          safeStore = findStoreStrict(parsedStoreParam)?.slug;
        }
        if (parsedStoreParam && !safeStore) {
          // Hallucinated store slug on /dashboard -> fall back only if user explicitly asked for dashboard
          if (!userAskedNavigation) continue;
          safePath = '/dashboard';
        }

        // Drop unprompted navigation on greetings / Q&A / language switches when no actions are staged
        if (actions.length === 0 && !Boolean(d.openAddProductModal) && !userAskedNavigation) {
          continue;
        }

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
          path: safePath,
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
        const cleanName = d.productName.trim().slice(0, 100);
        const draftMatch = nextDraft.products.find((p) => p.name.toLowerCase() === cleanName.toLowerCase());
        const targetType =
          d.targetType === 'create_draft' || (draftMatch && !d.storeSlug)
            ? 'create_draft'
            : 'existing_store';
        if (targetType === 'create_draft') {
          if (!draftMatch) continue;
          uiDirectives.push({
            type: 'open_camera',
            targetType: 'create_draft',
            productId: draftMatch.id,
            productName: draftMatch.name
          });
          continue;
        }
        const matchedStore = findStore(d.storeSlug);
        if (!matchedStore) continue;
        const matchingAction = actions.find(
          (a): a is Extract<StoreAssistantAction, { type: 'update_product' }> =>
            a.type === 'update_product' &&
            a.storeSlug === matchedStore.slug &&
            (a.productId === d.productId ||
              a.productName.toLowerCase() === cleanName.toLowerCase() ||
              a.patch.name?.toLowerCase() === cleanName.toLowerCase())
        );
        const matchingAdd = actions.find(
          (a): a is Extract<StoreAssistantAction, { type: 'add_product' }> =>
            a.type === 'add_product' &&
            a.storeSlug === matchedStore.slug &&
            a.product.name.toLowerCase() === cleanName.toLowerCase()
        );
        const existingProd =
          (matchedStore.products || []).find(
            (p) =>
              p.id === d.productId ||
              (matchingAction && p.id === matchingAction.productId) ||
              p.name.toLowerCase() === cleanName.toLowerCase()
          ) || (!matchingAdd ? findBestMatchingProduct(cleanName, matchedStore.products || []) : undefined);
        if (!matchingAction && !matchingAdd && !existingProd) continue;
        uiDirectives.push({
          type: 'open_camera',
          targetType: 'existing_store',
          storeSlug: matchedStore.slug,
          productId:
            (typeof d.productId === 'string' && d.productId.trim()) ||
            matchingAction?.productId ||
            existingProd?.id,
          productName: matchingAction?.patch.name || existingProd?.name || matchingAdd?.product.name || cleanName
        });
      } else if (allowAiImageGeneration && d.type === 'generate_ai_photo' && typeof d.productName === 'string' && d.productName.trim()) {
        const cleanName = d.productName.trim().slice(0, 100);
        const draftMatch = nextDraft.products.find((p) => p.name.toLowerCase() === cleanName.toLowerCase());
        const targetType =
          d.targetType === 'create_draft' || draftChangedThisTurn || (draftMatch && !d.storeSlug)
            ? 'create_draft'
            : 'existing_store';
        if (targetType === 'create_draft') {
          if (!draftMatch) continue;
          uiDirectives.push({
            type: 'generate_ai_photo',
            targetType: 'create_draft',
            productId: draftMatch.id,
            productName: draftMatch.name,
            category: draftMatch.category
          });
          continue;
        }
        const matchedStore = findStore(d.storeSlug);
        if (!matchedStore) continue;
        const matchingUpdate = actions.find(
          (a): a is Extract<StoreAssistantAction, { type: 'update_product' }> =>
            a.type === 'update_product' &&
            a.storeSlug === matchedStore.slug &&
            (a.productId === d.productId ||
              a.productName.toLowerCase() === cleanName.toLowerCase() ||
              a.patch.name?.toLowerCase() === cleanName.toLowerCase())
        );
        const matchingAdd = actions.find(
          (a): a is Extract<StoreAssistantAction, { type: 'add_product' }> =>
            a.type === 'add_product' &&
            a.storeSlug === matchedStore.slug &&
            a.product.name.toLowerCase() === cleanName.toLowerCase()
        );
        const existingProd =
          (matchedStore.products || []).find(
            (p) =>
              p.id === d.productId ||
              (matchingUpdate && p.id === matchingUpdate.productId) ||
              p.name.toLowerCase() === cleanName.toLowerCase()
          ) || (!matchingAdd ? findBestMatchingProduct(cleanName, matchedStore.products || []) : undefined);
        // Never emit orphan photo generation jobs for products that don't exist in any store or draft!
        if (!matchingUpdate && !matchingAdd && !existingProd) continue;
        uiDirectives.push({
          type: 'generate_ai_photo',
          targetType: 'existing_store',
          storeSlug: matchedStore.slug,
          productId:
            (typeof d.productId === 'string' && d.productId.trim()) ||
            matchingUpdate?.productId ||
            existingProd?.id,
          productName: matchingUpdate?.patch.name || existingProd?.name || matchingAdd?.product.name || cleanName,
          category:
            (typeof d.category === 'string' && d.category.trim().slice(0, 50)) ||
            matchingUpdate?.patch.category ||
            existingProd?.category ||
            matchingAdd?.product.category
        });
      } else if (d.type === 'navigate_back') {
        uiDirectives.push({
          type: 'navigate_back',
          fallbackPath: typeof d.fallbackPath === 'string' && d.fallbackPath.startsWith('/') ? d.fallbackPath.slice(0, 160) : '/dashboard',
          fallbackLabel: typeof d.fallbackLabel === 'string' ? d.fallbackLabel.slice(0, 60) : undefined
        });
      } else if (d.type === 'share_store') {
        const channel: ShareChannel = (['whatsapp_status', 'whatsapp_chat', 'copy_link', 'qr_code'] as const).includes(
          d.channel as ShareChannel
        )
          ? (d.channel as ShareChannel)
          : 'whatsapp_chat';
        const shareStore = findStore(d.storeSlug);
        if (shareStore) uiDirectives.push({ type: 'share_store', storeSlug: shareStore.slug, channel });
      } else if (d.type === 'click_control' && typeof d.targetId === 'string' && d.targetId.trim()) {
        const targetId = d.targetId.trim().slice(0, 64);
        const match = (visibleControls || []).find((c) => c.id === targetId && !c.requiresConfirm);
        if (match) {
          uiDirectives.push({
            type: 'click_control',
            targetId: match.id,
            reason:
              (typeof d.reason === 'string' && d.reason.trim().slice(0, 80)) ||
              match.action.slice(0, 80)
          });
        }
      } else if (d.type === 'close_overlay') {
        const validTargets = new Set([
          'share_panel',
          'camera_modal',
          'store_share_modal',
          'add_product_modal',
          'cart_drawer',
          'key_config',
          'chat_drawer',
          'all'
        ]);
        const target = typeof d.target === 'string' && validTargets.has(d.target) ? d.target : undefined;
        uiDirectives.push({ type: 'close_overlay', target });
      } else if (d.type === 'launch_draft_store' && canCreate) {
        uiDirectives.push({ type: 'launch_draft_store' });
      }
    }
  }

  // 1b) Industry-grade safety net: guarantee generate_ai_photo / open_camera directives are NEVER dropped
  // or truncated on update_product, add_product, create_draft products, OR standalone photo requests.
  const photoIntentRegex = /\b(?:image|images|photo|photos|picture|pictures)\b/i;
  const actionPhotoRegex =
    /\b(?:change|update|replace|new|generate|create|refresh|queued|generating|studio|make|better|ai)\b.*\b(?:image|images|photo|photos|picture|pictures)\b|\b(?:image|images|photo|photos|picture|pictures)\b.*\b(?:update|change|for|of|all)\b/i;
  const wantsCamera =
    /\b(?:camera|take\s+(?:a\s+)?(?:photo|picture)|in\s+front\s+of\s+me|snap\s+(?:a\s+)?photo|click\s+(?:a\s+)?photo)\b/i.test(
      effectiveUserText
    );

  const hasDirectiveForTarget = (storeSlug: string | undefined, productId: string | undefined, productName: string) =>
    uiDirectives.some((d) => {
      if (d.type !== 'generate_ai_photo' && d.type !== 'open_camera') return false;
      if (storeSlug && d.storeSlug && d.storeSlug !== storeSlug) return false;
      if (productId && d.productId && d.productId === productId) return true;
      return d.productName.toLowerCase() === productName.toLowerCase();
    });

  const replyOrUserAskedPhoto =
    actionPhotoRegex.test(effectiveUserText) || actionPhotoRegex.test(rawReplyText);

  if (allowAiImageGeneration && (replyOrUserAskedPhoto || actions.some((a) => a.type === 'update_product' || a.type === 'add_product'))) {
    if (actions.some((a) => a.type === 'update_product' || a.type === 'add_product')) {
      for (const act of actions) {
        if (act.type === 'update_product') {
          const summaryMentionsPhoto = photoIntentRegex.test(act.summary);
          if (!summaryMentionsPhoto && !replyOrUserAskedPhoto) continue;
          if (act.patch.imageUrl) continue;
          const st = findStore(act.storeSlug);
          const prod = st?.products?.find((p) => p.id === act.productId);
          const displayName = act.patch.name || act.productName;
          if (hasDirectiveForTarget(act.storeSlug, act.productId, displayName) || hasDirectiveForTarget(act.storeSlug, act.productId, act.productName)) {
            continue;
          }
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
                  category: act.patch.category || prod?.category
                }
          );
        } else if (act.type === 'add_product' && !act.product.imageUrl && replyOrUserAskedPhoto) {
          if (hasDirectiveForTarget(act.storeSlug, undefined, act.product.name)) continue;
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
      if (draftChangedThisTurn || (nextDraft.products.length > 0 && (stores.length === 0 || hasDraftInProgress))) {
        for (const prod of nextDraft.products.filter((p) => !p.imageUrl).slice(0, 6)) {
          if (hasDirectiveForTarget(undefined, prod.id, prod.name)) continue;
          uiDirectives.push(
            wantsCamera
              ? {
                  type: 'open_camera',
                  targetType: 'create_draft',
                  productId: prod.id,
                  productName: prod.name
                }
              : {
                  type: 'generate_ai_photo',
                  targetType: 'create_draft',
                  productId: prod.id,
                  productName: prod.name,
                  category: prod.category
                }
          );
        }
      } else {
        const targetStore = findStoreStrict(effectiveUserText) || findStore(undefined);
        const products = targetStore?.products || [];
        if (targetStore && products.length > 0) {
          const asksAll = /\b(?:all(?:\s+\d+)?|every|each)\b/i.test(
            `${effectiveUserText} ${rawReplyText}`
          );
          const matched = asksAll ? products : findAllMatchingProducts(effectiveUserText, products);
          const targets = matched.length > 0 ? matched : asksAll || products.length === 1 ? products : [];
          for (const prod of targets) {
            if (hasDirectiveForTarget(targetStore.slug, prod.id, prod.name)) continue;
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
  }

  // 1a) Sharing is a deterministic voice command: never let the model forget the directive
  if (actions.length === 0 && effectiveUserText && !uiDirectives.some((d) => d.type === 'share_store')) {
    const shareIntent = resolveShareDirective({ text: effectiveUserText, stores, activeStoreSlug });
    if (shareIntent) uiDirectives.push(shareIntent.directive);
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

  // 2) Canonical Action-to-Route Navigation Enforcer:
  // Every store edit, product action, AI photo, or draft update must navigate accurately to its exact screen/tab
  // (e.g., store theme edits -> tab=template instead of generic /dashboard list).
  const computeCanonicalActionNav = (): Extract<VoiceUiDirective, { type: 'navigate' }> | null => {
    const primaryAction = actions[actions.length - 1] || actions[0];
    if (primaryAction) {
      if (
        primaryAction.type === 'add_product' ||
        primaryAction.type === 'update_product' ||
        primaryAction.type === 'delete_product'
      ) {
        return {
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(primaryAction.storeSlug)}&tab=products`,
          storeSlug: primaryAction.storeSlug,
          tab: 'products'
        };
      }
      if (primaryAction.type === 'update_store') {
        const nextTab = primaryAction.patch.templateId ? 'template' : 'settings';
        return {
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(primaryAction.storeSlug)}&tab=${nextTab}`,
          storeSlug: primaryAction.storeSlug,
          tab: nextTab
        };
      }
      if (primaryAction.type === 'delete_store') {
        return { type: 'navigate', path: '/dashboard' };
      }
      if (primaryAction.type === 'create_store') {
        return { type: 'navigate', path: '/onboarding' };
      }
    }
    const existingPhoto = uiDirectives.find(
      (d): d is Extract<VoiceUiDirective, { type: 'generate_ai_photo' | 'open_camera' }> =>
        (d.type === 'generate_ai_photo' || d.type === 'open_camera') &&
        d.targetType === 'existing_store' &&
        Boolean(d.storeSlug)
    );
    if (existingPhoto?.storeSlug) {
      return {
        type: 'navigate',
        path: `/dashboard?store=${encodeURIComponent(existingPhoto.storeSlug)}&tab=products`,
        storeSlug: existingPhoto.storeSlug,
        tab: 'products'
      };
    }
    const draftPhoto = uiDirectives.some(
      (d) => (d.type === 'generate_ai_photo' || d.type === 'open_camera') && d.targetType === 'create_draft'
    );
    if (draftChangedThisTurn || draftPhoto || (wantsLaunch && hasDraftInProgress)) {
      return { type: 'navigate', path: '/onboarding' };
    }
    return null;
  };

  const canonicalNav = computeCanonicalActionNav();
  if (canonicalNav) {
    const existingNavIdx = uiDirectives.findIndex((d) => d.type === 'navigate');
    const existingBack = uiDirectives.some((d) => d.type === 'navigate_back');
    const asksSpecificOtherPage = /\b(?:live\s+(?:store|site|website)|storefront|home\s*page|admin)\b/i.test(
      effectiveUserText
    );
    if (existingNavIdx === -1 && !existingBack) {
      if (canonicalNav.path !== '/onboarding' || !currentPath?.startsWith('/onboarding')) {
        uiDirectives.push(canonicalNav);
      }
    } else if (existingNavIdx >= 0 && !asksSpecificOtherPage) {
      const existingNav = uiDirectives[existingNavIdx] as Extract<VoiceUiDirective, { type: 'navigate' }>;
      // Upgrade generic /dashboard or mismatched tab (unless opening Add Product modal on products tab)
      if (!existingNav.openAddProductModal && existingNav.path !== canonicalNav.path) {
        uiDirectives[existingNavIdx] = canonicalNav;
      }
    }
  }

  // 2b) Action-Speech Consistency & Live Visual Workspace Sync:
  // Never leave the seller stuck on "/" or "/dashboard" while building a draft store or asking "where is the site?"
  const hasAnyNav = () => uiDirectives.some((d) => d.type === 'navigate' || d.type === 'navigate_back');
  const asksWhereIsSite =
    /\b(?:where\s+is\s+(?:the\s+|my\s+)?(?:live\s+)?(?:site|store|website|shop|that)|i\s+can'?t\s+see|still\s+can'?t\s+see|show\s+(?:me\s+)?(?:the\s+|my\s+)?(?:live(?:\s+(?:site|store|website|page|view))?|(?:site|store|website))|open\s+(?:the\s+|my\s+)?live(?:\s+(?:site|store|website|page|view))?)\b/i.test(
      effectiveUserText
    );
  const replyPromisesLiveStore =
    /\b(?:here\s+is\s+your\s+(?:live\s+)?(?:store|storefront|website|preview)|view\s+and\s+share\s+your\s+storefront)\b/i.test(
      rawReplyText
    );
  const replyPromisesDashboard =
    /\b(?:taking\s+you\s+to\s+your\s+dashboard|opening\s+your\s+dashboard|head\s+right\s+to\s+your\s+dashboard|go\s+straight\s+to\s+your\s+dashboard|open\s+your\s+dashboard)\b/i.test(
      rawReplyText
    );

  if (!hasAnyNav()) {
    if (draftChangedThisTurn || (wantsLaunch && hasDraftInProgress)) {
      if (!currentPath?.startsWith('/onboarding')) {
        uiDirectives.push({ type: 'navigate', path: '/onboarding' });
      }
    } else if (asksWhereIsSite || replyPromisesLiveStore) {
      const liveTarget = (activeStoreSlug && stores.find((s) => s.slug === activeStoreSlug)) || stores[0];
      if (liveTarget) {
        uiDirectives.push({
          type: 'navigate',
          path: `/store/${liveTarget.slug}`,
          storeSlug: liveTarget.slug
        });
      } else if (hasDraftInProgress) {
        uiDirectives.push({ type: 'navigate', path: '/onboarding' });
        if (!replyOverride) {
          const missingText = missingCreateSlots.length
            ? ` Please tell me ${missingCreateSlots.join(' and ')} to publish it live.`
            : ' Say "Yes" to publish it live!';
          replyOverride = `Your store "${nextDraft.name || 'New Store'}" is still a draft (not published yet). Opening Store Setup so you can see all ${nextDraft.products.length} item${
            nextDraft.products.length === 1 ? '' : 's'
          } live on screen!${missingText}`;
          spokenOverride = `Your store is still a draft. Opening Store Setup so you can see it on screen.${missingText}`;
        }
      } else {
        uiDirectives.push({ type: 'navigate', path: '/onboarding' });
        if (!replyOverride) {
          replyOverride =
            "You don't have a live store published yet. Opening Store Setup so we can build and launch your store live on screen!";
          spokenOverride =
            "You don't have a live store yet. Opening Store Setup so we can build it together on screen.";
        }
      }
    } else if (replyPromisesDashboard) {
      if (currentPath === '/dashboard' && stores.length === 0) {
        if (hasDraftInProgress) {
          uiDirectives.push({ type: 'navigate', path: '/onboarding' });
          replyOverride = `You're already on your Dashboard, and "${nextDraft.name || 'your new store'}" hasn't been published yet. Opening Store Setup so you can see it and finish publishing!`;
          spokenOverride = `Your new store isn't published yet. Opening Store Setup so you can see it and publish it.`;
        } else {
          replyOverride =
            "You're already on your Dashboard and don't have any live stores yet. Say \"create a store\" and I'll open Store Setup and build it live with you!";
          spokenOverride =
            "You're already on your dashboard with no live stores yet. Say create a store to build one live with me.";
        }
      } else if (currentPath !== '/dashboard') {
        uiDirectives.push({ type: 'navigate', path: '/dashboard' });
      }
    }
  }

  // 2c) Non-Pending Anti-Hallucination Execution Guard:
  // If there is NO pending confirmation and NO real executable actions/directives were produced,
  // never allow the LLM to falsely tell a seller that a store or change was deleted, saved, or published.
  const claimsMutationCompleted =
    /\b(?:applying\s+your\s+approved\s+changes|has\s+been\s+(?:permanently\s+)?deleted|have\s+been\s+(?:permanently\s+)?deleted|successfully\s+deleted|deleted\s+your\s+store|changes\s+have\s+been\s+saved|successfully\s+saved|is\s+now\s+live|has\s+been\s+published)\b/i.test(
      rawReplyText
    );
  const hasExecutableWork =
    actions.length > 0 ||
    uiDirectives.some(
      (d) =>
        d.type === 'click_control' ||
        d.type === 'share_store' ||
        d.type === 'generate_ai_photo' ||
        d.type === 'open_camera'
    );
  // 2b-bis) Replay guard: a pure question / complaint ("why is it not moving?") must never re-execute earlier
  // requests from chat history (re-deleting stores, re-creating drafts, re-queueing AI photos).
  const latestUtterance = effectiveUserText.trim().toLowerCase();
  const isPureQuestion =
    latestUtterance.length > 0 &&
    /^(?:(?:hello|hi|hey|asha)[,!.\s]+)*(?:why|what|where|how|when|is|are|did|does|do|can't|cant|isn't|isnt|whats)\b/.test(latestUtterance) &&
    !/\b(?:create|make|build|start|add|delete|remove|change|update|rename|set|generate|publish|launch|share|send|post|open|go|show|take|move|edit|upload|put|raise|reduce|increase|decrease|price|photo|photos|image|images|picture|pic)\b/.test(
      latestUtterance
    );
  if (isPureQuestion && !hasPendingConfirmation) {
    const replayedWork =
      actions.length > 0 || uiDirectives.some((d) => d.type === 'generate_ai_photo') || draftChangedThisTurn;
    if (replayedWork) {
      actions.length = 0;
      const kept = uiDirectives.filter(
        (d) =>
          d.type !== 'generate_ai_photo' &&
          (asksWhereIsSite || (d.type !== 'navigate' && d.type !== 'navigate_back'))
      );
      uiDirectives.length = 0;
      uiDirectives.push(...kept);
      nextDraft.products = (draftState.products || []).map((p) => ({ ...p }));
      nextDraft.name = draftState.name;
      photoPrompt = null;
      if (!replyOverride) {
        const draftCount = (draftState.products || []).length;
        const draftLine = draftState.name
          ? ` Your draft "${draftState.name}" has ${draftCount} item${draftCount === 1 ? '' : 's'} and is not published yet.`
          : '';
        replyOverride = `Sorry for the wait! Nothing new was changed just now.${draftLine} Tell me what you'd like me to do next – for example "add a product", "generate photos" or "publish my store".`;
        spokenOverride = `Sorry for the wait. Nothing new was changed.${draftLine} Tell me what you want me to do next.`;
      }
    }
  }

  if (!hasPendingConfirmation && !hasExecutableWork && !replyOverride && claimsMutationCompleted) {
    const phoneticStore = findStoreStrict(effectiveUserText);
    if (phoneticStore) {
      replyOverride = `Nothing has been changed or deleted yet. Did you mean "${phoneticStore.name}"? Tell me if you want to open it, edit products, or delete it.`;
      spokenOverride = `Nothing was changed yet. Did you mean ${phoneticStore.name}? Tell me if you want to open, edit, or delete it.`;
    } else {
      replyOverride =
        "Nothing has been saved or deleted yet. Please tell me which store or product you'd like to open, update, or delete.";
      spokenOverride =
        'Nothing has been saved or deleted yet. Tell me which store or product you want to open, update, or delete.';
    }
  }

  const taskPlan: TaskPlanItem[] = Array.isArray(parsed.tasks)
    ? parsed.tasks
        .filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === 'object')
        .map((t) => ({
          title: typeof t.title === 'string' ? t.title.trim().slice(0, 120) : '',
          status: (t.status === 'needs_info' ? 'needs_info' : 'ready') as TaskPlanItem['status'],
          question: typeof t.question === 'string' ? t.question.trim().slice(0, 160) : undefined
        }))
        .filter((t) => t.title)
        .slice(0, 8)
    : [];

  const uniqueTips = Array.from(new Set(coachingTips)).slice(0, 3);
  const baseReply = replyOverride || (typeof parsed.reply === 'string' && parsed.reply.trim()) || 'Got it!';
  const pendingTasks = taskPlan.filter((t) => t.status === 'needs_info' && t.question);
  const pendingBlock =
    !replyOverride && pendingTasks.length
      ? `\n\n\u23F3 Still needed:\n${pendingTasks.map((t) => `\u2022 ${t.title}: ${t.question}`).join('\n')}`
      : '';
  const replyText =
    baseReply +
    pendingBlock +
    (uniqueTips.length ? `\n\n\u{1F4A1} Quick tips:\n${uniqueTips.map((t) => `\u2022 ${t}`).join('\n')}` : '');
  const spokenText =
    spokenOverride ||
    (typeof parsed.spokenReply === 'string' && parsed.spokenReply.trim()
      ? parsed.spokenReply.trim()
      : baseReply.replace(/https?:\/\/[^\s]+/g, 'your store link'));
  const transcript =
    typeof parsed.transcript === 'string' && parsed.transcript.trim() ? parsed.transcript.trim() : undefined;
  const planSteps = Array.isArray(parsed.planSteps)
    ? parsed.planSteps.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 8)
    : undefined;

  const pendingDecision: 'confirm' | 'cancel' | undefined =
    parsed.pendingDecision === 'confirm' || parsed.pendingDecision === 'cancel'
      ? parsed.pendingDecision
      : undefined;
  const preferredLocale =
    detectSpokenLanguage(effectiveUserText) || detectSpokenLanguage(baseReply) || undefined;

  return {
    mode,
    reply: replyText,
    spokenReply: spokenText,
    transcript,
    planSteps,
    actions,
    uiDirectives,
    draftState: nextDraft,
    photoPrompt,
    taskPlan: taskPlan.length ? taskPlan : undefined,
    pendingDecision,
    preferredLocale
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
      const cleanPatch = { ...action.patch };
      if (!cleanPatch.imageUrl) {
        delete cleanPatch.imageUrl;
      }
      const targetNameLower = action.productName.trim().toLowerCase();
      const hasExactId = Boolean(action.productId) && next.products.some((p) => p.id === action.productId);
      next.products = next.products.map((p) => {
        const matchesById = hasExactId && p.id === action.productId;
        const matchesByName = !hasExactId && Boolean(targetNameLower) && p.name.trim().toLowerCase() === targetNameLower;
        return matchesById || matchesByName ? { ...p, ...cleanPatch } : p;
      });
    } else if (action.type === 'delete_product' && action.storeSlug === next.slug) {
      const targetNameLower = action.productName.trim().toLowerCase();
      const hasExactId = Boolean(action.productId) && next.products.some((p) => p.id === action.productId);
      next.products = next.products.filter((p) =>
        hasExactId ? p.id !== action.productId : p.name.trim().toLowerCase() !== targetNameLower
      );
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
  const textTokens = lower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));
  const textPhonetics = new Set(textTokens.map((w) => phoneticKey(w)).filter((k) => k.length >= 3));

  for (const p of sorted) {
    if (seenIds.has(p.id)) continue;
    const words = p.name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stopWords.has(w));
    if (words.some((w) => lower.includes(w) || textPhonetics.has(phoneticKey(w)))) {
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

  // 1a. Deterministic close window/overlay intent ("close this", "close share window", "hide popup")
  const closeIntent = detectCloseWindowIntent(trimmed);
  if (closeIntent.isClose) {
    const labelMap: Record<string, string> = {
      share_panel: 'share window',
      camera_modal: 'camera window',
      store_share_modal: 'share window',
      add_product_modal: 'product form',
      cart_drawer: 'cart',
      chat_drawer: 'assistant panel',
      all: 'open windows'
    };
    const closedName = closeIntent.target ? labelMap[closeIntent.target] || 'window' : 'window';
    return {
      mode: 'built-in',
      transcript: trimmed,
      reply: `Closed the ${closedName} for you! What would you like to do next?`,
      spokenReply: `Got it! I closed the ${closedName} for you.`,
      actions: [],
      uiDirectives: [{ type: 'close_overlay', target: closeIntent.target }],
      draftState
    };
  }

  // 1b. Sharing (checked before the mutation guard because "WhatsApp" appears in share phrases)
  const shareMatch = resolveShareDirective({ text: trimmed, stores, activeStoreSlug });
  if (shareMatch) {
    return {
      mode: 'built-in',
      transcript: trimmed,
      reply: shareMatch.reply,
      spokenReply: shareMatch.spokenReply,
      actions: [],
      uiDirectives: [shareMatch.directive],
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

  // 0A2. Voice sharing (status card, WhatsApp chat, QR code, copy link)
  const shareMatch = resolveShareDirective({ text: trimmed, stores, activeStoreSlug });
  if (shareMatch) {
    return {
      mode: 'built-in',
      reply: shareMatch.reply,
      spokenReply: shareMatch.spokenReply,
      actions: [],
      uiDirectives: [shareMatch.directive],
      draftState
    };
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
          { type: 'navigate', path: '/dashboard' }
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
