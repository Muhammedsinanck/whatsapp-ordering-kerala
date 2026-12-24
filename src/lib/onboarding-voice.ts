import { COUNTRIES } from '@/lib/countries';
import type { SupportedLanguage } from '@/lib/i18n';

/**
 * Shared contract + rule-based parser for filling the onboarding form by voice.
 * The server asks the model first (handles free-form, multilingual speech); this parser is the always-available
 * fallback so voice still works with no API key, and it also validates / normalizes whatever the model returns.
 */
export type OnboardingVoiceCommand =
  | 'next'
  | 'back'
  | 'preview'
  | 'publish'
  | 'add_another'
  | 'toggle_details'
  | 'none';

export interface OnboardingVoiceOps {
  name?: string;
  country?: string; // ISO-3166 alpha-2
  /** Digits only; may include the country calling code. */
  phone?: string;
  tagline?: string;
  description?: string;
  /** Product name spoken without a price yet (fills the form so the next turn's bare price saves it). */
  productName?: string;
  /** Products to add. One product fills the on-screen form; several are added directly. */
  products?: Array<{ name: string; price: number }>;
  /** Seller asked to generate an AI photo for the current or latest onboarding product. */
  generatePhoto?: boolean;
  /** Seller asked to switch spoken/UI language during onboarding. */
  switchLanguage?: SupportedLanguage;
  /** Seller asked to leave onboarding for Home or Dashboard. */
  exitTo?: '/' | '/dashboard';
  command?: OnboardingVoiceCommand;
  /** The seller seemed to say a phone number but it was incomplete/invalid: ask again instead of guessing. */
  phoneUnclear?: boolean;
}

export interface OnboardingVoiceContext {
  step: string;
  signedIn: boolean;
  name?: string;
  country?: string;
  productsCount: number;
  productName?: string;
  productPrice?: string;
  hasPhone: boolean;
}

export interface OnboardingVoiceResult {
  ops: OnboardingVoiceOps;
  reply: string;
  spokenReply: string;
  transcript?: string;
  preferredLocale?: SupportedLanguage;
  handoffToAssistant?: boolean;
  source: 'llm' | 'rules';
}

const COUNTRY_ALIASES: Array<[RegExp, string]> = [
  [/\b(?:india|indian|bharat)\b/i, 'IN'],
  [/\b(?:uae|u\.a\.e|emirates|dubai|abu\s*dhabi|sharjah)\b/i, 'AE'],
  [/\b(?:saudi|ksa|riyadh|jeddah)\b/i, 'SA'],
  [/\boman|muscat\b/i, 'OM'],
  [/\bqatar|doha\b/i, 'QA'],
  [/\bkuwait\b/i, 'KW'],
  [/\bbahrain\b/i, 'BH'],
  [/\b(?:usa|united\s+states|america)\b/i, 'US'],
  [/\b(?:uk|united\s+kingdom|britain|england)\b/i, 'GB']
];

const NUMBER_WORDS: Record<string, string> = {
  zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9'
};

/** "nine eight seven six" -> "9876" so spoken phone numbers survive transcription. */
function wordsToDigits(text: string): string {
  return text
    .toLowerCase()
    .split(/\s+/)
    .map((w) => NUMBER_WORDS[w] ?? w)
    .join(' ');
}

const SMALL: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/** "two fifty" -> 250, "one thousand five hundred" -> 1500, "forty" -> 40. Returns undefined if not a number phrase. */
export function spokenNumber(text: string): number | undefined {
  const tokens = text
    .toLowerCase()
    .replace(/\b(?:rupees?|rs|rupee|dirhams?|only|please)\b/g, ' ')
    .replace(/-/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((t) => t && t !== 'and');
  if (!tokens.length || !tokens.every((t) => t in SMALL || t in TENS || t === 'hundred' || t === 'thousand')) return undefined;
  // "two fifty" / "three twenty" (digit then tens, no "hundred") means hundreds in everyday price talk
  if (tokens.length === 2 && tokens[0] in SMALL && SMALL[tokens[0]] > 0 && SMALL[tokens[0]] < 10 && tokens[1] in TENS) {
    return SMALL[tokens[0]] * 100 + TENS[tokens[1]];
  }
  let total = 0;
  let current = 0;
  for (const t of tokens) {
    if (t in SMALL) current += SMALL[t];
    else if (t in TENS) current += TENS[t];
    else if (t === 'hundred') current = (current || 1) * 100;
    else if (t === 'thousand') {
      total += (current || 1) * 1000;
      current = 0;
    }
  }
  const value = total + current;
  return value > 0 ? value : undefined;
}

/**
 * True when the seller clearly tried to give a phone number (mentioned number/phone/WhatsApp, or spoke many digits)
 * but we could not get a valid one. Used to ask again rather than silently ignoring it.
 */
export function phoneAttemptedButInvalid(text: string, parsedPhone: string | undefined, step: string): boolean {
  if (parsedPhone) return false;
  const digits = wordsToDigits(text).replace(/\D/g, '');
  const mentionsPhone = /\b(?:whats\s*app|number|phone|mobile|contact|call)\b/i.test(text);
  return digits.length >= 4 && (mentionsPhone || (step === 'review' && digits.length >= 6));
}

export function countryFromText(text: string): string | undefined {
  for (const [re, code] of COUNTRY_ALIASES) if (re.test(text)) return code;
  const lower = text.toLowerCase();
  return COUNTRIES.find((c) => lower.includes(c.name.toLowerCase()))?.code;
}

function cleanName(raw: string): string {
  return raw
    .replace(/\b(?:and|my|whatsapp|number|phone|country|selling|sell|price)\b[\s\S]*$/i, '')
    .replace(/["'`.!?,]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

function titleCase(s: string): string {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export function detectCommand(text: string): OnboardingVoiceCommand {
  const t = text.toLowerCase();
  if (/\b(?:publish|launch|go\s+live|make\s+it\s+live|create\s+my\s+(?:store|website))\b/.test(t)) return 'publish';
  if (/\b(?:add\s+another|another\s+(?:product|item)|one\s+more\s+(?:product|item)|next\s+(?:product|item))\b/.test(t)) return 'add_another';
  if (/\b(?:preview|show\s+(?:me\s+)?(?:my\s+)?(?:store|website|shop))\b/.test(t)) return 'preview';
  if (/\b(?:more\s+details|edit\s+details|add\s+details)\b/.test(t)) return 'toggle_details';
  if (/\b(?:go\s+back|previous|back)\b/.test(t)) return 'back';
  if (/\b(?:next|continue|proceed|go\s+ahead|done|that'?s\s+all|save\s+(?:it|this))\b/.test(t)) return 'next';
  return 'none';
}

/** Deterministic extraction. Understands the common spoken shapes; anything fancier goes to the model. */
export function parseOnboardingRules(text: string, ctx: OnboardingVoiceContext): OnboardingVoiceOps {
  const ops: OnboardingVoiceOps = {};
  const spoken = wordsToDigits(text);

  const country = countryFromText(text);
  if (country) ops.country = country;

  const phoneMatch = spoken.match(/\+?\d[\d\s().-]{7,18}\d/);
  if (phoneMatch) {
    const digits = phoneMatch[0].replace(/\D/g, '');
    if (digits.length >= 8 && digits.length <= 15) ops.phone = digits;
  }

  const nameSource = text
    .replace(/\b(?:in|from|based\s+in)\s+(?:india|indian|uae|dubai|abu\s*dhabi|sharjah|saudi|oman|muscat|qatar|doha|kuwait|bahrain|usa|uk)\b/gi, ' ')
    .replace(/\b(?:next|continue|proceed|done)\s*[.!]*\s*$/i, ' ');
  const nameMatch = nameSource.match(
    /(?:shop|store|business|bakery|boutique|brand)\s*(?:name)?\s*(?:is|called|named|:|=)\s+([^,.\n]+)|(?:called|named|name\s+it)\s+([^,.\n]+)/i
  );
  if (nameMatch) {
    const candidate = cleanName(nameMatch[1] || nameMatch[2] || '');
    if (candidate.length >= 2) ops.name = titleCase(candidate);
  }

  const tagline = text.match(/\btag\s*line\s*(?:is|:)?\s+([^.\n]{3,140})/i);
  if (tagline) ops.tagline = tagline[1].trim();
  const about = text.match(/\b(?:description|about\s+(?:my\s+)?(?:shop|store))\s*(?:is|:)?\s+([^.\n]{5,300})/i);
  if (about) ops.description = about[1].trim();

  // Products: "chocolate cake 500", "add brownies for 250 rupees", "name X price Y"
  const withoutPhone = phoneMatch ? spoken.replace(phoneMatch[0], ' ') : spoken;
  const explicit = withoutPhone.match(
    /(?:product\s*)?name\s*(?:is|:)?\s+(.+?)\s+price\s*(?:is|:)?\s*(?:rs\.?|rupees?|\u20B9|inr|aed)?\s*(\d+(?:\.\d+)?)/i
  );
  const products: Array<{ name: string; price: number }> = [];
  if (explicit) {
    products.push({ name: titleCase(cleanName(explicit[1])), price: Number(explicit[2]) });
  } else if (ctx.step === 'products' || ctx.step === 'review' || /\badd\b/i.test(text)) {
    const segments = withoutPhone
      .replace(/\b(?:rupees?|rs\.?|inr|aed|dirhams?)\b/gi, ' ')
      .replace(/\u20B9/g, ' ')
      .split(/\s*(?:,|;|\band\b|\bthen\b)\s*/i);
    for (const seg of segments) {
      const m = seg
        .replace(/^(?:please\s+)?(?:add|new|product|item|i\s+sell|selling)\s+/i, '')
        .match(/^([a-z][a-z\s'&-]{1,60}?)\s+(?:for|at|price|is|@|-|:)?\s*(\d{1,7}(?:\.\d+)?)\s*$/i);
      if (m && !/\b(?:store|shop|number|whatsapp|country|tagline|description)\b/i.test(m[1])) {
        products.push({ name: titleCase(m[1].trim()), price: Number(m[2]) });
      }
    }
  }
  if (products.length) ops.products = products.filter((p) => p.name && Number.isFinite(p.price) && p.price > 0);

  // Bare price while a product name is already on screen ("two fifty", "250")
  if (!ops.products?.length && ctx.step === 'products' && ctx.productName && !ctx.productPrice) {
    const bare = withoutPhone.trim().match(/^(?:rs\.?|\u20B9)?\s*(\d{1,7}(?:\.\d+)?)\s*(?:rupees?|rs)?$/i);
    const words = spokenNumber(text);
    if (bare) ops.products = [{ name: ctx.productName, price: Number(bare[1]) }];
    else if (words) ops.products = [{ name: ctx.productName, price: words }];
  }

  // Product name spoken without a price yet on step 2 (e.g. "Chicken Tikka Pizza" or "add chocolate cake")
  if (!ops.products?.length && ctx.step === 'products' && !ctx.productName && !ops.phone) {
    const prodOnly = withoutPhone
      .replace(/^(?:please\s+)?(?:add|new|product|item|i\s+sell|selling)\s+/i, '')
      .trim();
    if (
      prodOnly.length >= 2 &&
      prodOnly.split(/\s+/).length <= 6 &&
      !/\d/.test(prodOnly) &&
      detectCommand(prodOnly) === 'none' &&
      !/\b(?:photo|image|picture|camera|dashboard|home|malayalam|hindi|arabic|english)\b/i.test(prodOnly)
    ) {
      ops.productName = titleCase(cleanName(prodOnly));
    }
  }

  if (/\b(?:ai\s+)?(?:photo|photos|image|images|picture|pictures)\b/i.test(text) && /\b(?:add|generate|create|make|new|get|put)\b/i.test(text)) {
    ops.generatePhoto = true;
  }

  if (/\b(?:go\s+back\s+to\s+(?:the\s+)?(?:main|home)|home\s*page|main\s*page|go\s+home)\b/i.test(text)) {
    ops.exitTo = '/';
  } else if (/\b(?:dashboard|my\s+stores?|all\s+stores?)\b/i.test(text) && /\b(?:go|open|back|show|view|take)\b/i.test(text)) {
    ops.exitTo = '/dashboard';
  }

  // A lone phrase on the shop-name screen is almost certainly the shop name
  if (!ops.name && (ctx.step === 'country' || ctx.step === 'name') && !ctx.name) {
    const lone = nameSource.trim();
    if (lone && lone.split(/\s+/).length <= 5 && !/\d/.test(lone) && detectCommand(lone) === 'none' && !country) {
      ops.name = titleCase(cleanName(lone));
    }
  }

  const command = detectCommand(text);
  if (command !== 'none') ops.command = command;
  if (phoneAttemptedButInvalid(text, ops.phone, ctx.step)) ops.phoneUnclear = true;
  return ops;
}

/** Keeps model output safe: only known fields, sane lengths, validated numbers. */
export function sanitizeOnboardingOps(raw: unknown): OnboardingVoiceOps {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ops: OnboardingVoiceOps = {};
  if (typeof o.name === 'string' && o.name.trim()) ops.name = o.name.trim().slice(0, 100);
  if (typeof o.country === 'string' && COUNTRIES.some((c) => c.code === o.country!.toString().toUpperCase())) {
    ops.country = o.country.toString().toUpperCase();
  }
  if (typeof o.phone === 'string' || typeof o.phone === 'number') {
    const digits = String(o.phone).replace(/\D/g, '');
    if (digits.length >= 8 && digits.length <= 15) ops.phone = digits;
  }
  if (typeof o.tagline === 'string' && o.tagline.trim()) ops.tagline = o.tagline.trim().slice(0, 140);
  if (typeof o.description === 'string' && o.description.trim()) ops.description = o.description.trim().slice(0, 500);
  if (typeof o.productName === 'string' && o.productName.trim()) ops.productName = o.productName.trim().slice(0, 100);
  if (o.generatePhoto === true) ops.generatePhoto = true;
  if (o.switchLanguage === 'en' || o.switchLanguage === 'ml' || o.switchLanguage === 'hi' || o.switchLanguage === 'ar') {
    ops.switchLanguage = o.switchLanguage;
  }
  if (o.exitTo === '/' || o.exitTo === '/dashboard') {
    ops.exitTo = o.exitTo;
  }
  if (Array.isArray(o.products)) {
    const products = o.products
      .map((p) => {
        const item = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
        return {
          name: typeof item.name === 'string' ? item.name.trim().slice(0, 100) : '',
          price: Number(item.price)
        };
      })
      .filter((p) => p.name && Number.isFinite(p.price) && p.price > 0 && p.price < 100_000_000)
      .slice(0, 10);
    if (products.length) {
      ops.products = products;
    } else if (!ops.productName) {
      // Preserve a product name even if the model returned price 0 / null so the seller only has to say the price next!
      const namedWithoutPrice = o.products
        .map((p) => (p && typeof p === 'object' ? String((p as Record<string, unknown>).name || '').trim() : ''))
        .find((n) => n.length >= 2);
      if (namedWithoutPrice) ops.productName = namedWithoutPrice.slice(0, 100);
    }
  }
  const commands: OnboardingVoiceCommand[] = ['next', 'back', 'preview', 'publish', 'add_another', 'toggle_details'];
  if (typeof o.command === 'string' && commands.includes(o.command as OnboardingVoiceCommand)) {
    ops.command = o.command as OnboardingVoiceCommand;
  }
  return ops;
}

/** One friendly next question, based on what is still missing. Used for the rule-based path. */
export function nextOnboardingPrompt(ctx: OnboardingVoiceContext, ops: OnboardingVoiceOps): string {
  const hasName = Boolean(ops.name || ctx.name);
  if (!ctx.signedIn) return 'Please sign in with Google first, then I can fill everything by voice.';
  if (!hasName) return 'What is your shop called?';
  if (ctx.step === 'country' || ctx.step === 'name') return 'Great! Say "next" and tell me your first product with its price.';
  const productsAfter = ctx.productsCount + (ops.products?.length || 0);
  if (ops.productName && !ops.products?.length) {
    return `Got "${ops.productName}"! What price would you like to set for it?`;
  }
  if (productsAfter === 0) return 'Tell me your first product and price, for example "chocolate cake 500".';
  if (!ctx.hasPhone && !ops.phone && ctx.step === 'review') return 'Last step: say your WhatsApp number with the country code.';
  if (ctx.step === 'products') return 'Say "add another" for one more product, or "preview" to see your store.';
  if (ctx.step === 'review') return ops.phone || ctx.hasPhone ? 'Say "publish" to go live!' : 'Please say your WhatsApp number.';
  return 'What would you like to do next?';
}
