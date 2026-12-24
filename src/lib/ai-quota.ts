/**
 * Centralized AI Quota Circuit Breaker & Guided Manual Action Builder for KadaLink.
 *
 * Design rules:
 * 1. Never silently fall back to brittle heuristic regexes when ALL AI models are exhausted.
 * 2. Track quotas PER KEY + PER MODEL (`markModelQuotaExhausted` / `getModelQuotaCooldown`):
 *    Google enforces Free Tier RPM/RPD limits per model (`GenerateRequestsPerDayPerProjectPerModel-FreeTier`).
 *    One model hitting 429 (e.g. gemini-3.5-flash 20/day or flash-lite-tts 10/day) MUST NOT poison
 *    healthy sibling models like gemini-3.5-flash-lite or gemini-3.8-flash-tts!
 * 3. Only mark the entire scope exhausted when ALL candidate models in that scope are in cooldown.
 * 4. Isolate custom user API keys from the platform key so pasting a fresh key resumes AI immediately.
 * 5. Guide non-technical sellers through manual actions on screen with exact navigation routes
 *    and `data-ai-target` selectors so the visual pointer shows them exactly where to tap.
 */

import type { Store } from '@/types';
import type { CreateDraftState } from '@/lib/store-assistant';

export type AiQuotaScope = 'llm' | 'tts' | 'image';

export interface ManualGuideAction {
  id: string;
  label: string;
  description: string;
  path?: string;
  targetId?: string;
  actionType?: 'navigate_and_point' | 'open_api_key' | 'open_camera' | 'retry_ai';
}

export interface QuotaCooldownInfo {
  exhausted: boolean;
  retryAfterSeconds: number;
  resetAt: number;
  reason?: string;
}

const DEFAULT_QUOTA_COOLDOWN_SEC = 60;
const MIN_QUOTA_COOLDOWN_SEC = 5;
const MAX_QUOTA_COOLDOWN_SEC = 1800; // cap at 30 minutes

interface QuotaEntry {
  resetAt: number;
  reason: string;
  keyFp: string;
  scope: AiQuotaScope;
  model?: string;
}

const quotaBuckets = new Map<string, QuotaEntry>();

/** Lightweight non-reversible fingerprint so raw API keys are never stored as map keys or logged. */
export function fingerprintApiKey(apiKey: string): string {
  const clean = String(apiKey || '').trim();
  if (!clean) return 'none';
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}-${clean.length}`;
}

function bucketKey(apiKey: string, scope: AiQuotaScope, model?: string): string {
  const fp = fingerprintApiKey(apiKey);
  return model ? `${scope}:${fp}:${model}` : `${scope}:${fp}`;
}

/** Detects whether an HTTP status or provider error body represents quota / rate-limit exhaustion. */
export function isQuotaExhaustedError(status?: number, bodyOrMessage?: string): boolean {
  if (status === 429) return true;
  const text = String(bodyOrMessage || '');
  if (!text) return false;
  return /resource_exhausted|quota\s*exceeded|exceeded\s+your\s+current\s+quota|rate[_\s-]*limit|too\s+many\s+requests|insufficient[_\s-]*quota|billing\s+details|limit:\s*0/i.test(
    text
  );
}

/**
 * Extracts a sensible retry-after duration (in seconds) from HTTP headers or Gemini error bodies
 * (supports `15h54m51.2s`, `2m30s`, `12.4s`, and numeric Retry-After headers).
 */
export function parseRetryAfterSeconds(retryAfterHeader?: string | null, errorBody?: string): number {
  if (retryAfterHeader) {
    const numeric = Number(retryAfterHeader.trim());
    if (Number.isFinite(numeric) && numeric > 0) {
      return Math.min(MAX_QUOTA_COOLDOWN_SEC, Math.max(MIN_QUOTA_COOLDOWN_SEC, Math.ceil(numeric)));
    }
  }
  if (errorBody) {
    const hmsMatch = /retry\s*(?:in|after)\s*(?:(\d+)h)?(?:(\d+)m)?(\d+(?:\.\d+)?)s/i.exec(errorBody);
    if (hmsMatch) {
      const hours = Number(hmsMatch[1] || 0);
      const mins = Number(hmsMatch[2] || 0);
      const secs = Number(hmsMatch[3] || 0);
      const total = hours * 3600 + mins * 60 + secs;
      if (Number.isFinite(total) && total > 0) {
        return Math.min(MAX_QUOTA_COOLDOWN_SEC, Math.max(MIN_QUOTA_COOLDOWN_SEC, Math.ceil(total)));
      }
    }
    const isoResetMatch = /resets\s+at\s+(\d{4}-\d{2}-\d{2}T[\d:.]+Z)/i.exec(errorBody);
    if (isoResetMatch) {
      const targetMs = Date.parse(isoResetMatch[1]);
      if (Number.isFinite(targetMs)) {
        const diffSec = Math.ceil((targetMs - Date.now()) / 1000);
        if (diffSec > 0) {
          return Math.min(MAX_QUOTA_COOLDOWN_SEC, Math.max(MIN_QUOTA_COOLDOWN_SEC, diffSec));
        }
      }
    }
  }
  return DEFAULT_QUOTA_COOLDOWN_SEC;
}

export function markQuotaExhausted(
  apiKey: string,
  scope: AiQuotaScope,
  opts?: { retryAfterSeconds?: number; reason?: string }
): QuotaCooldownInfo {
  const retrySec = Math.min(
    MAX_QUOTA_COOLDOWN_SEC,
    Math.max(MIN_QUOTA_COOLDOWN_SEC, Math.ceil(opts?.retryAfterSeconds || DEFAULT_QUOTA_COOLDOWN_SEC))
  );
  const resetAt = Date.now() + retrySec * 1000;
  const reason = (opts?.reason || 'AI usage quota reached.').slice(0, 180);
  const keyFp = fingerprintApiKey(apiKey);
  quotaBuckets.set(bucketKey(apiKey, scope), { resetAt, reason, keyFp, scope });
  return { exhausted: true, retryAfterSeconds: retrySec, resetAt, reason };
}

export function markModelQuotaExhausted(
  apiKey: string,
  scope: AiQuotaScope,
  model: string,
  opts?: { retryAfterSeconds?: number; reason?: string }
): QuotaCooldownInfo {
  const retrySec = Math.min(
    MAX_QUOTA_COOLDOWN_SEC,
    Math.max(MIN_QUOTA_COOLDOWN_SEC, Math.ceil(opts?.retryAfterSeconds || DEFAULT_QUOTA_COOLDOWN_SEC))
  );
  const resetAt = Date.now() + retrySec * 1000;
  const reason = (opts?.reason || `${model} quota reached.`).slice(0, 180);
  const keyFp = fingerprintApiKey(apiKey);
  quotaBuckets.set(bucketKey(apiKey, scope, model), { resetAt, reason, keyFp, scope, model });
  return { exhausted: true, retryAfterSeconds: retrySec, resetAt, reason };
}

function readBucket(key: string): QuotaCooldownInfo {
  const entry = quotaBuckets.get(key);
  if (!entry) return { exhausted: false, retryAfterSeconds: 0, resetAt: 0 };
  const remainingMs = entry.resetAt - Date.now();
  if (remainingMs <= 0) {
    quotaBuckets.delete(key);
    return { exhausted: false, retryAfterSeconds: 0, resetAt: 0 };
  }
  return {
    exhausted: true,
    retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
    resetAt: entry.resetAt,
    reason: entry.reason
  };
}

export function getQuotaCooldown(apiKey: string, scope: AiQuotaScope): QuotaCooldownInfo {
  return readBucket(bucketKey(apiKey, scope));
}

export function getModelQuotaCooldown(apiKey: string, scope: AiQuotaScope, model: string): QuotaCooldownInfo {
  return readBucket(bucketKey(apiKey, scope, model));
}

export function clearQuotaState(apiKey?: string, scope?: AiQuotaScope): void {
  if (!apiKey) {
    quotaBuckets.clear();
    return;
  }
  const fp = fingerprintApiKey(apiKey);
  for (const [k, entry] of quotaBuckets.entries()) {
    if (entry.keyFp === fp && (!scope || entry.scope === scope)) {
      quotaBuckets.delete(k);
    }
  }
}

/**
 * Generates clear, screen-aware manual action guides when AI quota is exhausted.
 * Each guide points the visual cursor straight to the manual button or form field so
 * non-technical sellers can finish every task effortlessly without AI.
 */
export function buildManualGuidesForContext(opts: {
  currentPath?: string;
  activeStoreSlug?: string;
  stores?: Array<Pick<Store, 'slug' | 'name' | 'products'>>;
  draftState?: CreateDraftState;
}): ManualGuideAction[] {
  const path = opts.currentPath || '/';
  const stores = opts.stores || [];
  const activeStore =
    (opts.activeStoreSlug && stores.find((s) => s.slug === opts.activeStoreSlug)) || stores[0];
  const guides: ManualGuideAction[] = [];

  if (path.startsWith('/onboarding')) {
    const hasName = Boolean(opts.draftState?.name?.trim());
    const hasProducts = Boolean(opts.draftState?.products?.length);
    if (!hasName) {
      guides.push({
        id: 'guide-onb-name',
        label: 'Enter Shop Name',
        description: 'Type your shop name and tap Continue',
        path: '/onboarding',
        targetId: 'onb-name',
        actionType: 'navigate_and_point'
      });
    }
    guides.push({
      id: 'guide-onb-product',
      label: hasProducts ? 'Add Another Product' : 'Add Your First Product',
      description: 'Enter product name, price, and take or upload a photo',
      path: '/onboarding',
      targetId: 'onb-product-name',
      actionType: 'navigate_and_point'
    });
    if (hasProducts) {
      guides.push({
        id: 'guide-onb-publish',
        label: 'Enter WhatsApp & Publish Live',
        description: 'Add your WhatsApp number below your store preview and tap Publish',
        path: '/onboarding',
        targetId: 'onb-phone',
        actionType: 'navigate_and_point'
      });
    }
    if (stores.length > 0) {
      guides.push({
        id: 'guide-dashboard',
        label: 'View My Stores',
        description: 'Go to your dashboard to manage existing stores',
        path: '/dashboard',
        targetId: 'nav-dashboard',
        actionType: 'navigate_and_point'
      });
    }
  } else if (activeStore) {
    const encodedSlug = encodeURIComponent(activeStore.slug);
    guides.push(
      {
        id: 'guide-add-product',
        label: `Add Product to ${activeStore.name}`,
        description: 'Open Products tab and tap Upload New Product',
        path: `/dashboard?store=${encodedSlug}&tab=products`,
        targetId: 'btn-editor-add-product',
        actionType: 'navigate_and_point'
      },
      {
        id: 'guide-edit-settings',
        label: `Edit ${activeStore.name} Details`,
        description: 'Change store name, WhatsApp number, or tagline',
        path: `/dashboard?store=${encodedSlug}&tab=settings`,
        targetId: 'tab-settings',
        actionType: 'navigate_and_point'
      },
      {
        id: 'guide-themes',
        label: 'Change Store Theme',
        description: 'Preview and select a design theme for your website',
        path: `/dashboard?store=${encodedSlug}&tab=template`,
        targetId: 'tab-template',
        actionType: 'navigate_and_point'
      },
      {
        id: 'guide-share',
        label: `Share ${activeStore.name} on WhatsApp`,
        description: 'Open Share options to copy link or post on WhatsApp',
        path: `/dashboard?store=${encodedSlug}&tab=products`,
        targetId: 'btn-editor-share-store',
        actionType: 'navigate_and_point'
      },
      {
        id: 'guide-new-store',
        label: 'Create a New Store',
        description: 'Open step-by-step Store Setup wizard',
        path: '/onboarding',
        targetId: 'page-onboarding',
        actionType: 'navigate_and_point'
      }
    );
  } else {
    guides.push(
      {
        id: 'guide-start-setup',
        label: 'Start Creating Your Store',
        description: 'Open the 3-step guided setup form manually',
        path: '/onboarding',
        targetId: 'page-onboarding',
        actionType: 'navigate_and_point'
      },
      {
        id: 'guide-open-dashboard',
        label: 'Open My Stores Dashboard',
        description: 'See and manage all your stores',
        path: '/dashboard',
        targetId: 'page-dashboard',
        actionType: 'navigate_and_point'
      }
    );
  }

  return [
    ...guides.slice(0, 4),
    {
      id: 'guide-add-api-key',
      label: 'Use Another Gemini API Key',
      description: 'Paste a fresh Gemini API key to re-enable full AI voice control right away',
      actionType: 'open_api_key'
    }
  ];
}

export function buildQuotaExhaustedReply(scope: AiQuotaScope, retryAfterSeconds?: number): {
  reply: string;
  spokenReply: string;
} {
  const waitHint =
    retryAfterSeconds && retryAfterSeconds >= 60
      ? `in about ${Math.ceil(retryAfterSeconds / 60)} minute${Math.ceil(retryAfterSeconds / 60) === 1 ? '' : 's'}`
      : retryAfterSeconds && retryAfterSeconds > 0
      ? `in about ${retryAfterSeconds} seconds`
      : 'in a few moments';

  if (scope === 'image') {
    return {
      reply: `AI photo generation limit is reached right now (resets ${waitHint}). You can snap a real photo with your Camera or upload from your phone gallery right now, or paste another Gemini API key!`,
      spokenReply: `Our AI photo limit is reached right now. No worries — you can tap Camera to snap a real product photo or upload one from your phone!`
    };
  }

  return {
    reply: `AI assistant limit is exhausted for now (try again ${waitHint} or add another Gemini API key). To keep things accurate, I switched to Manual Guide Mode — tap any guided action below and I'll point you right to where to click!`,
    spokenReply: `Our AI limit is reached for now, so I switched to Manual Guide Mode. Tap any highlighted option on screen and I will guide you step by step!`
  };
}
