import { getCallingCodeForCountry, getCurrencyForCountry } from '@/lib/countries';
import type { SupportedLanguage } from '@/lib/i18n';
import type { OnboardingVoiceOps } from '@/lib/onboarding-voice';

/**
 * Pure decision logic for "what should the setup page do with this utterance?".
 *
 * The page (StoreSetup) only EXECUTES the plan; every rule about when to fill, save, advance or ask again lives
 * here, where it can be unit-tested without a browser. This keeps the large UI component free of branching bugs.
 */

/** A product is saved automatically after the seller has spoken this many (then the preview opens). */
export const AUTO_PREVIEW_AFTER_PRODUCTS = 3;

export type SetupStep = 'country' | 'products' | 'review';

export interface OnboardingSnapshot {
  step: string;
  name: string;
  country: string;
  productName: string;
  productPrice: string;
  productsCount: number;
  hasPhone: boolean;
}

export interface VoiceFieldChanges {
  country?: string;
  currency?: string;
  callingCode?: string;
  name?: string;
  tagline?: string;
  description?: string;
  productName?: string;
  productPrice?: string;
}

export type VoicePlanStep =
  | { type: 'switch_language'; locale: SupportedLanguage }
  | { type: 'set_fields'; changes: VoiceFieldChanges }
  | { type: 'set_phone'; national: string; callingCode?: string }
  | { type: 'add_products'; products: Array<{ name: string; price: number }> }
  | { type: 'generate_photo'; productName?: string }
  | { type: 'go'; step: SetupStep }
  | { type: 'save_product'; thenPreview: boolean }
  | { type: 'preview' }
  | { type: 'publish' }
  | { type: 'toggle_details' }
  | { type: 'say'; message: string; error: boolean };

export function normalizeSetupStep(step: string): SetupStep {
  if (step === 'review') return 'review';
  if (step === 'products' || step === 'productName' || step === 'productPrice' || step === 'productPhoto') return 'products';
  return 'country';
}

export const ASK_PHONE_AGAIN =
  'I could not catch the full WhatsApp number. Please say it again slowly with the country code, for example 91 98765 43210.';
export const ASK_PHONE =
  'Please tell me your WhatsApp number with the country code, so customers can send you orders.';

export function planOnboardingVoice(ops: OnboardingVoiceOps, snapshot: OnboardingSnapshot): VoicePlanStep[] {
  const plan: VoicePlanStep[] = [];
  const sim = { ...snapshot, step: normalizeSetupStep(snapshot.step) as SetupStep };
  const command = ops.command ?? 'none';
  const say = (message: string, error = false) => plan.push({ type: 'say', message, error });

  if (ops.switchLanguage) {
    plan.push({ type: 'switch_language', locale: ops.switchLanguage });
  }

  // -------- navigation backwards never mixes with filling
  if (command === 'back') {
    if (sim.step === 'review') plan.push({ type: 'go', step: 'products' });
    else if (sim.step === 'products') plan.push({ type: 'go', step: 'country' });
    return plan;
  }

  // -------- fields
  const fields: VoiceFieldChanges = {};
  if (ops.country) {
    fields.country = ops.country;
    fields.currency = getCurrencyForCountry(ops.country);
    fields.callingCode = getCallingCodeForCountry(ops.country);
    sim.country = ops.country;
  }
  if (ops.name) {
    fields.name = ops.name;
    sim.name = ops.name;
  }
  if (ops.tagline) fields.tagline = ops.tagline;
  if (ops.description) fields.description = ops.description;

  const list = ops.products ?? [];
  if (list.length === 1) {
    fields.productName = list[0].name;
    fields.productPrice = String(list[0].price);
    sim.productName = list[0].name;
    sim.productPrice = String(list[0].price);
  } else if (list.length === 0 && ops.productName) {
    fields.productName = ops.productName;
    sim.productName = ops.productName;
  }
  if (Object.keys(fields).length) plan.push({ type: 'set_fields', changes: fields });

  // -------- WhatsApp number (split a full spoken number into calling code + national part)
  if (ops.phone) {
    const code = getCallingCodeForCountry(sim.country || 'IN').replace('+', '');
    if (ops.phone.startsWith(code) && ops.phone.length >= code.length + 6) {
      plan.push({ type: 'set_phone', callingCode: `+${code}`, national: ops.phone.slice(code.length) });
    } else {
      plan.push({ type: 'set_phone', national: ops.phone });
    }
    sim.hasPhone = true;
  } else if (ops.phoneUnclear) {
    say(ASK_PHONE_AGAIN, true);
  }

  // -------- step 1: shop name + country -> products (moves on by itself once the name is known)
  if (sim.step === 'country') {
    const wantsForward =
      command !== 'toggle_details' &&
      (command !== 'none' || Boolean(ops.name) || list.length > 0 || Boolean(ops.productName));
    if (wantsForward) {
      if (!sim.name.trim()) {
        say('Tell me your shop name first, then we can add products.', true);
        return plan;
      }
      plan.push({ type: 'go', step: 'products' });
      sim.step = 'products';
    }
  }

  // -------- step 2: products
  let savedThisTurn = false;
  if (sim.step === 'products') {
    if (list.length > 1) {
      plan.push({ type: 'add_products', products: list });
      sim.productsCount += list.length;
    }
    const hasCompleteInput = sim.productName.trim().length > 0 && Number(sim.productPrice) > 0;
    const savableCommand = command === 'none' || command === 'next' || command === 'add_another' || command === 'preview';
    if (hasCompleteInput && savableCommand) {
      const reachesPreview = command === 'preview' || sim.productsCount + 1 >= AUTO_PREVIEW_AFTER_PRODUCTS;
      plan.push({ type: 'save_product', thenPreview: reachesPreview });
      sim.productsCount += 1;
      savedThisTurn = true;
      if (reachesPreview) sim.step = 'review';
    } else if (ops.productName && !hasCompleteInput) {
      say(`Got "${ops.productName}"! What price would you like to set for it?`);
    } else if (hasCompleteInput === false && (command === 'add_another' || (command === 'next' && !list.length))) {
      if (sim.productsCount === 0) say('Now tell me your first product and its price, for example "chocolate cake 500".');
    }

    if (ops.generatePhoto) {
      plan.push({ type: 'generate_photo', productName: sim.productName || undefined });
    }

    if (sim.step === 'products') {
      const wantsPreview =
        command === 'preview' ||
        command === 'publish' ||
        (command === 'next' && !savedThisTurn && sim.productsCount > 0 && !hasCompleteInput) ||
        (list.length > 1 && sim.productsCount >= AUTO_PREVIEW_AFTER_PRODUCTS);
      if (wantsPreview) {
        if (sim.productsCount > 0) {
          plan.push({ type: 'preview' });
          sim.step = 'review';
        } else {
          say('Add at least one product with a price before we preview your store.', true);
        }
      }
    }

    if (sim.step === 'review' && !sim.hasPhone && !ops.phoneUnclear && command !== 'publish') say(ASK_PHONE);
  }

  // -------- step 3: review -> publish
  if (sim.step === 'review') {
    if (ops.generatePhoto && snapshot.step === 'review') {
      plan.push({ type: 'generate_photo' });
    }
    if (command === 'publish' || (snapshot.step === 'review' && command === 'next')) {
      if (!sim.hasPhone) say(ops.phoneUnclear ? ASK_PHONE_AGAIN : ASK_PHONE, true);
      else plan.push({ type: 'publish' });
    } else if (snapshot.step === 'review' && sim.hasPhone && command === 'none' && ops.phone) {
      say('Number saved. Say "publish" when you are ready to go live!');
    }
  }

  if (command === 'toggle_details') plan.push({ type: 'toggle_details' });
  return plan;
}
