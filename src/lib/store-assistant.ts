import { Product, Store, TemplateId } from '@/types';
import { TEMPLATES } from '@/lib/templates';
import { COUNTRIES, getCurrencyForCountry } from '@/lib/countries';
import { normalizePhone } from '@/lib/commerce';
import type { SupportedLanguage } from '@/lib/i18n';

export type StoreAssistantAction =
  | {
      type: 'update_store';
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
      summary: string;
      product: {
        name: string;
        price: number;
        unit?: string;
        category?: string;
        description?: string;
        inStock?: boolean;
      };
    }
  | {
      type: 'update_product';
      summary: string;
      productId: string;
      productName: string;
      patch: {
        name?: string;
        price?: number;
        unit?: string;
        category?: string;
        description?: string;
        inStock?: boolean;
      };
    }
  | {
      type: 'delete_product';
      summary: string;
      productId: string;
      productName: string;
    };

export interface AssistantResponsePayload {
  reply: string;
  actions: StoreAssistantAction[];
  mode: 'gemini' | 'groq' | 'built-in';
}

export const ASSISTANT_CAPABILITIES_SUMMARY = `
Available KadaLink Store Actions & Settings:
1. STORE IDENTITY & CONTACT:
   - Update store name (max 100 chars)
   - Update tagline (short subtitle under store name)
   - Update store description (about the shop)
   - Update WhatsApp ordering number (digits + country code, e.g. 919876543210 or 971501234567)
   - Update country & currency (IN/INR, AE/AED, SA/SAR, US/USD, GB/GBP, etc.)
   - Update default storefront language: en (English), ml (Malayalam), hi (Hindi), ar (Arabic)
2. WEBSITE THEMES (templateId):
   - "kerala-heritage" (Malabar Heritage — Pickles, Chips & Spices)
   - "boutique-elegance" (Boutique Elegance — Sarees, Boutiques & Skincare)
   - "bakery-fresh" (Sweet Tooth Studio — Home Bakers & Desserts)
   - "modern-minimal" (Kerala Modern — Clean Emerald & General/Bags/Crafts)
   - "artisan-gallery" (Artisan Gallery — Paintings & Wall Art)
   - "jewel-luxe" (Royal Zari & Gold — Handmade Jewellery)
3. PRODUCT CATALOG:
   - Add a new product (name, price, optional unit like "500 gm" / "1 Kg", optional category, optional description, inStock default true)
   - Update an existing product's price, name, unit, category, description, or stock status (inStock: true/false for Sold Out vs Available)
   - Delete a product from the catalog
`;

export function buildStoreSystemPrompt(store: Store): string {
  const themeList = Object.values(TEMPLATES)
    .map((t) => `- "${t.id}": ${t.name} (${t.badge})`)
    .join('\n');

  const productList = (store.products || [])
    .map((p) => `- id="${p.id}", name="${p.name}", price=${p.price}, unit="${p.unit}", category="${p.category}", inStock=${p.inStock}`)
    .join('\n');

  return `You are KadaLink Store Voice Assistant, helping home bakers and small business owners edit their WhatsApp ordering storefront using plain spoken English, Malayalam, Hindi, or Arabic.

CRITICAL RULES:
- Respond ONLY with valid JSON matching: { "reply": string, "actions": StoreAssistantAction[] }.
- Never invent productIds that are not listed below. For updates/deletes, match the closest existing productId and include its current name in "productName".
- Keep "reply" warm, concise (1-3 short sentences), and easy for a non-technical baker to understand. Respond in the same language the user spoke/wrote when practical.
- If the user asks what you can do or how a setting works, return actions: [] and explain clearly in "reply".

ALLOWED THEMES:
${themeList}

ALLOWED LANGUAGES (locale): "en", "ml", "hi", "ar"

CURRENT STORE STATE:
- name: ${JSON.stringify(store.name)}
- tagline: ${JSON.stringify(store.tagline)}
- description: ${JSON.stringify(store.description)}
- whatsappNumber: ${JSON.stringify(store.whatsappNumber)}
- country: ${JSON.stringify(store.country || 'IN')}
- currency: ${JSON.stringify(store.currency || 'INR')}
- locale: ${JSON.stringify(store.locale || 'en')}
- templateId: ${JSON.stringify(store.templateId)}
- products:
${productList || '(no products yet)'}

ACTION SCHEMAS:
1) { "type": "update_store", "summary": "human readable change", "patch": { "name"?: string, "tagline"?: string, "description"?: string, "whatsappNumber"?: string, "currency"?: string, "country"?: string, "locale"?: "en"|"ml"|"hi"|"ar", "templateId"?: string } }
2) { "type": "add_product", "summary": "human readable change", "product": { "name": string, "price": number, "unit"?: string, "category"?: string, "description"?: string, "inStock"?: boolean } }
3) { "type": "update_product", "summary": "human readable change", "productId": string, "productName": string, "patch": { "name"?: string, "price"?: number, "unit"?: string, "category"?: string, "description"?: string, "inStock"?: boolean } }
4) { "type": "delete_product", "summary": "human readable change", "productId": string, "productName": string }`;
}

export function sanitizeAssistantActions(store: Store, rawActions: unknown): StoreAssistantAction[] {
  if (!Array.isArray(rawActions)) return [];
  const validActions: StoreAssistantAction[] = [];
  const validLocales = new Set<SupportedLanguage>(['en', 'ml', 'hi', 'ar']);

  for (const item of rawActions) {
    if (!item || typeof item !== 'object') continue;
    const action = item as Record<string, unknown>;

    if (action.type === 'update_store' && action.patch && typeof action.patch === 'object') {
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
        patch.country = p.country.trim().toUpperCase().slice(0, 3);
      }
      if (typeof p.currency === 'string' && p.currency.trim()) {
        patch.currency = p.currency.trim().toUpperCase().slice(0, 4);
      }
      if (typeof p.locale === 'string' && validLocales.has(p.locale as SupportedLanguage)) {
        patch.locale = p.locale as SupportedLanguage;
      }
      if (typeof p.templateId === 'string' && p.templateId in TEMPLATES) {
        patch.templateId = p.templateId as TemplateId;
      }

      if (Object.keys(patch).length > 0) {
        validActions.push({
          type: 'update_store',
          summary: typeof action.summary === 'string' && action.summary.trim() ? action.summary.trim() : 'Update store settings',
          patch
        });
      }
    } else if (action.type === 'add_product' && action.product && typeof action.product === 'object') {
      const prod = action.product as Record<string, unknown>;
      const name = typeof prod.name === 'string' ? prod.name.trim() : '';
      const price = Number(prod.price);
      if (name && Number.isFinite(price) && price > 0) {
        validActions.push({
          type: 'add_product',
          summary: typeof action.summary === 'string' && action.summary.trim() ? action.summary.trim() : `Add "${name}" (${price})`,
          product: {
            name,
            price,
            unit: typeof prod.unit === 'string' && prod.unit.trim() ? prod.unit.trim() : '1 Unit',
            category: typeof prod.category === 'string' && prod.category.trim() ? prod.category.trim() : 'General',
            description: typeof prod.description === 'string' ? prod.description.trim() : '',
            inStock: prod.inStock !== false
          }
        });
      }
    } else if (action.type === 'update_product' && action.patch && typeof action.patch === 'object') {
      const id = typeof action.productId === 'string' ? action.productId : '';
      const target = (store.products || []).find(
        (cand) => cand.id === id || cand.name.toLowerCase() === String(action.productName || '').toLowerCase()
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
      if (typeof p.inStock === 'boolean') patch.inStock = p.inStock;

      if (Object.keys(patch).length > 0) {
        validActions.push({
          type: 'update_product',
          productId: target.id,
          productName: target.name,
          summary:
            typeof action.summary === 'string' && action.summary.trim()
              ? action.summary.trim()
              : `Update ${target.name}`,
          patch
        });
      }
    } else if (action.type === 'delete_product') {
      const id = typeof action.productId === 'string' ? action.productId : '';
      const target = (store.products || []).find(
        (cand) => cand.id === id || cand.name.toLowerCase() === String(action.productName || '').toLowerCase()
      );
      if (target) {
        validActions.push({
          type: 'delete_product',
          productId: target.id,
          productName: target.name,
          summary:
            typeof action.summary === 'string' && action.summary.trim()
              ? action.summary.trim()
              : `Remove "${target.name}"`
        });
      }
    }
  }

  return validActions;
}

export function applyAssistantActions(store: Store, actions: StoreAssistantAction[]): Store {
  let next: Store = {
    ...store,
    products: (store.products || []).map((p) => ({ ...p }))
  };

  for (const action of actions) {
    if (action.type === 'update_store') {
      next = {
        ...next,
        ...action.patch
      };
    } else if (action.type === 'add_product') {
      const newProd: Product = {
        id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: action.product.name,
        description: action.product.description || '',
        price: Number(action.product.price),
        unit: action.product.unit || '1 Unit',
        imageUrl: '',
        inStock: action.product.inStock !== false,
        category: action.product.category || 'General'
      };
      next.products = [newProd, ...next.products];
    } else if (action.type === 'update_product') {
      next.products = next.products.map((p) =>
        p.id === action.productId ? { ...p, ...action.patch } : p
      );
    } else if (action.type === 'delete_product') {
      next.products = next.products.filter((p) => p.id !== action.productId);
    }
  }

  return next;
}

function findBestMatchingProduct(text: string, products: Product[]): Product | undefined {
  const lower = text.toLowerCase();
  // Exact substring match first (longest product name first)
  const sorted = [...products].sort((a, b) => b.name.length - a.name.length);
  const direct = sorted.find((p) => lower.includes(p.name.toLowerCase()));
  if (direct) return direct;

  // Token overlap fallback ("tote bag" -> "Stride Tote Bag")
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

/**
 * Deterministic built-in natural-language command parser ($0 API cost fallback)
 * so sellers can test voice & text store edits out of the box even before configuring Gemini/Groq keys.
 */
export function parseCommandLocally(rawMessage: string, store: Store): AssistantResponsePayload {
  const message = rawMessage.trim();
  const lower = message.toLowerCase();
  const actions: StoreAssistantAction[] = [];

  if (!message || /\b(help|what can you do|guide|teach|how|commands?)\b/.test(lower)) {
    return {
      mode: 'built-in',
      reply:
        'I can edit your store by voice or text! Try saying: "Add Belgian Chocolate Brownie 500gm for 350", "Change Stride Tote Bag price to 199", "Mark [item] sold out", "Change theme to Sweet Tooth Studio", "Change language to Malayalam", or "Change WhatsApp number to 919876543210".',
      actions: []
    };
  }

  // 1. Theme change
  if (/\b(theme|template|style|look|design)\b/.test(lower)) {
    const themeAliases: Array<[RegExp, TemplateId]> = [
      [/bakery|sweet tooth|cake|pink|dessert/, 'bakery-fresh'],
      [/heritage|kerala|malabar|spice|pickle|amber/, 'kerala-heritage'],
      [/boutique|elegance|fashion|rose|saree|skincare|organic/, 'boutique-elegance'],
      [/jewel|gold|zari|bridal/, 'jewel-luxe'],
      [/artisan|gallery|paint|art|indigo/, 'artisan-gallery'],
      [/modern|minimal|emerald|clean|bag/, 'modern-minimal']
    ];
    for (const [rx, tplId] of themeAliases) {
      if (rx.test(lower)) {
        const tpl = TEMPLATES[tplId];
        actions.push({
          type: 'update_store',
          summary: `Switch website theme to "${tpl.name}"`,
          patch: { templateId: tplId }
        });
        return {
          mode: 'built-in',
          reply: `Got it! Ready to switch your storefront theme to ${tpl.name}. Tap Apply & Save to update your live site.`,
          actions
        };
      }
    }
  }

  // 2. Store default language
  if (/\b(language|locale)\b/.test(lower)) {
    const langMap: Array<[RegExp, SupportedLanguage, string]> = [
      [/malayalam|മലയാളം/, 'ml', 'Malayalam (മലയാളം)'],
      [/hindi|हिन्दी/, 'hi', 'Hindi (हिन्दी)'],
      [/arabic|العربية/, 'ar', 'Arabic (العربية)'],
      [/english/, 'en', 'English']
    ];
    for (const [rx, code, label] of langMap) {
      if (rx.test(lower)) {
        actions.push({
          type: 'update_store',
          summary: `Set storefront language to ${label}`,
          patch: { locale: code }
        });
        return {
          mode: 'built-in',
          reply: `Ready to change your store default language to ${label}.`,
          actions
        };
      }
    }
  }

  // 3. Currency / Country
  const currMatch = lower.match(/\b(inr|aed|sar|usd|gbp|eur|omr|qar|kwd|bhd|sgd)\b/i);
  if (currMatch && /\b(currency|country|price|to|use)\b/.test(lower)) {
    const code = currMatch[1].toUpperCase();
    const matchedCountry = COUNTRIES.find((c) => c.currency === code);
    actions.push({
      type: 'update_store',
      summary: `Update currency to ${code}`,
      patch: {
        currency: code,
        ...(matchedCountry ? { country: matchedCountry.code } : {})
      }
    });
    return {
      mode: 'built-in',
      reply: `Prepared currency update to ${code}.`,
      actions
    };
  }

  // 4. WhatsApp number update
  if (/\b(whatsapp|phone|number|contact)\b/.test(lower)) {
    const digits = message.replace(/[^0-9]/g, '');
    if (digits.length >= 8) {
      actions.push({
        type: 'update_store',
        summary: `Update WhatsApp number to +${digits}`,
        patch: { whatsappNumber: digits }
      });
      return {
        mode: 'built-in',
        reply: `Prepared WhatsApp number update to +${digits}.`,
        actions
      };
    }
  }

  // 5. Store name / tagline
  const nameMatch = message.match(/(?:change|rename|set|update)\s+(?:my\s+)?store\s+name\s+(?:to|as)\s+["']?(.+?)["']?$/i);
  if (nameMatch?.[1]) {
    const nextName = nameMatch[1].trim();
    actions.push({
      type: 'update_store',
      summary: `Rename store to "${nextName}"`,
      patch: { name: nextName }
    });
    return {
      mode: 'built-in',
      reply: `Prepared to rename your store to "${nextName}".`,
      actions
    };
  }

  const taglineMatch = message.match(/(?:change|set|update)\s+(?:my\s+)?(?:store\s+)?tagline\s+(?:to|as)\s+["']?(.+?)["']?$/i);
  if (taglineMatch?.[1]) {
    const nextTagline = taglineMatch[1].trim();
    actions.push({
      type: 'update_store',
      summary: `Update tagline to "${nextTagline}"`,
      patch: { tagline: nextTagline }
    });
    return {
      mode: 'built-in',
      reply: `Prepared new tagline: "${nextTagline}".`,
      actions
    };
  }

  // 6. Add new product ("add chocolate brownie 500gm 350" / "add honey cake for ₹850")
  if (/^\s*(?:add|create|new)\b/i.test(lower)) {
    const stripped = message
      .replace(/^\s*(?:please\s+)?(?:add|create|new)\s+(?:a\s+)?(?:product|item)?\s*/i, '')
      .trim();
    const priceMatch = stripped.match(/(?:(?:for|at|price|rs\.?|inr|aed|₹)\s*)?(\d+(?:\.\d+)?)\s*(?:rs\.?|inr|aed|₹)?\s*$/i);
    if (priceMatch) {
      const price = Number(priceMatch[1]);
      let itemText = stripped.slice(0, priceMatch.index).trim();
      let unit = '1 Unit';
      const unitMatch = itemText.match(/\b(\d+\s*(?:gm|g|kg|ml|l|pcs?|pieces?|box|pack|unit|units))\b/i);
      if (unitMatch) {
        unit = unitMatch[1].trim();
        itemText = itemText.replace(unitMatch[0], '').replace(/\s+/g, ' ').trim();
      }
      if (itemText && price > 0) {
        actions.push({
          type: 'add_product',
          summary: `Add product "${itemText}" (${unit}) at ${store.currency || 'INR'} ${price}`,
          product: {
            name: itemText,
            price,
            unit,
            category: 'General',
            inStock: true
          }
        });
        return {
          mode: 'built-in',
          reply: `Ready to add "${itemText}" (${unit}) for ${price}. Tap Apply & Save to publish it to your catalog.`,
          actions
        };
      }
    }
  }

  // 7. Match existing product for stock / price / delete
  const matched = findBestMatchingProduct(message, store.products || []);
  if (matched) {
    if (/\b(delete|remove)\b/.test(lower)) {
      actions.push({
        type: 'delete_product',
        productId: matched.id,
        productName: matched.name,
        summary: `Delete product "${matched.name}"`
      });
      return {
        mode: 'built-in',
        reply: `Prepared to remove "${matched.name}" from your store. Tap Apply & Save to confirm.`,
        actions
      };
    }

    if (/\b(sold\s*out|out\s*of\s*stock|unavailable|hide)\b/.test(lower)) {
      actions.push({
        type: 'update_product',
        productId: matched.id,
        productName: matched.name,
        summary: `Mark "${matched.name}" as Sold Out`,
        patch: { inStock: false }
      });
      return {
        mode: 'built-in',
        reply: `Got it — marking "${matched.name}" as Sold Out.`,
        actions
      };
    }

    if (/\b(in\s*stock|available|restock|enable)\b/.test(lower)) {
      actions.push({
        type: 'update_product',
        productId: matched.id,
        productName: matched.name,
        summary: `Mark "${matched.name}" as In Stock`,
        patch: { inStock: true }
      });
      return {
        mode: 'built-in',
        reply: `Got it — marking "${matched.name}" as In Stock again.`,
        actions
      };
    }

    const priceNum = message.match(/(?:to|at|price|rs\.?|₹)\s*(\d+(?:\.\d+)?)/i) || message.match(/\b(\d+(?:\.\d+)?)\b/);
    if (priceNum && /\b(price|rate|cost|change|set|update|make)\b/.test(lower)) {
      const nextPrice = Number(priceNum[1]);
      if (nextPrice > 0) {
        actions.push({
          type: 'update_product',
          productId: matched.id,
          productName: matched.name,
          summary: `Update "${matched.name}" price: ${matched.price} → ${nextPrice}`,
          patch: { price: nextPrice }
        });
        return {
          mode: 'built-in',
          reply: `Ready to update "${matched.name}" price from ${matched.price} to ${nextPrice}.`,
          actions
        };
      }
    }
  }

  return {
    mode: 'built-in',
    reply:
      'I couldn\'t match that exact command with the built-in parser yet. Try a phrasing like "Add Truffle Cake 500gm 650", "Change [product name] price to 299", "Mark [product name] sold out", or "Change theme to Bakery Fresh" — or add a free Google Gemini / Groq key above for full conversational understanding in any language!',
    actions: []
  };
}

export function getCurrencyHint(country: string): string {
  return getCurrencyForCountry(country);
}
