import fs from 'node:fs';
import path from 'node:path';
import { list, put } from '@vercel/blob';
import { decryptVaultPayload, encryptVaultPayload, getVaultBlobPath } from '@/lib/vault';
import { BLOB_WRITE_TIMEOUT_MS, isBlobAvailable, reportBlobFailure, withBlobTimeout } from '@/lib/blob-health';

export type AiUsageKind = 'assistant' | 'image';

export type AiProviderId =
  | 'kado'
  | 'gemini'
  | 'groq'
  | 'built-in'
  | 'cloudflare-flux'
  | 'pollinations-flux';

export interface AiUsageEvent {
  id: string;
  userEmail: string;
  storeSlug?: string;
  kind: AiUsageKind;
  provider: AiProviderId;
  model: string;
  keySource: 'platform' | 'custom' | 'free';
  promptTokens: number;
  completionTokens: number;
  thoughtsTokens?: number;
  totalTokens: number;
  imageCount: number;
  latencyMs: number;
  estimatedUsd: number;
  estimatedInr: number;
  estimatedTokens?: boolean;
  createdAt: string;
}

export interface ProviderBreakdownItem {
  provider: AiProviderId;
  model: string;
  kind: AiUsageKind;
  requests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  images: number;
  estimatedUsd: number;
  estimatedInr: number;
  avgLatencyMs: number;
  tokenSharePct: number;
}

export interface DailyUsageBucket {
  date: string;
  label: string;
  requests: number;
  assistantRequests: number;
  imageRequests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedUsd: number;
  estimatedInr: number;
}

export interface StoreUsageItem {
  storeSlug: string;
  requests: number;
  assistantRequests: number;
  imageRequests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedUsd: number;
  estimatedInr: number;
}

export interface AiUsageAnalysis {
  summary: {
    totalRequests: number;
    assistantRequests: number;
    imageRequests: number;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    estimatedUsd: number;
    estimatedInr: number;
    avgTokensPerAssistantRequest: number;
    avgLatencyMs: number;
    zeroCostRequests: number;
    customKeyRequests: number;
    platformKeyRequests: number;
    todayRequests: number;
    todayTokens: number;
    todayInr: number;
  };
  byProvider: ProviderBreakdownItem[];
  daily: DailyUsageBucket[];
  byStore: StoreUsageItem[];
  recent: AiUsageEvent[];
  pricingRef: {
    usdToInr: number;
    models: Array<{
      id: string;
      label: string;
      unit: string;
      inputUsd: number;
      outputUsd: number;
      perImageUsd?: number;
      note: string;
    }>;
  };
}

export const USD_TO_INR = 85;
const MAX_STORED_EVENTS = 2500;
const CACHE_TTL_MS = 10_000;

const MODEL_PRICING_USD_PER_1M: Record<string, { input: number; output: number }> = {
  kado: { input: 0, output: 0 }, // Kado ad-subsidized / workspace gateway
  groq: { input: 0.59, output: 0.79 }, // llama-3.3-70b-versatile standard rate
  'gemini-lite': { input: 0.1, output: 0.4 }, // Gemini Flash-Lite
  gemini: { input: 0.3, output: 2.5 }, // Gemini Flash
  'built-in': { input: 0, output: 0 },
};

const CLOUDFLARE_FLUX_USD_PER_IMAGE = 0.00063;

/** Computes estimated USD and INR cost for an AI chat completion or image call. */
export function calculateAiCost(params: {
  provider: AiProviderId;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
  imageCount?: number;
}): { estimatedUsd: number; estimatedInr: number } {
  const promptTokens = Math.max(0, Number(params.promptTokens) || 0);
  const completionTokens = Math.max(0, Number(params.completionTokens) || 0);
  const imageCount = Math.max(0, Number(params.imageCount) || 0);

  let usd = 0;
  if (params.provider === 'cloudflare-flux') {
    usd = imageCount * CLOUDFLARE_FLUX_USD_PER_IMAGE;
  } else if (
    params.provider === 'pollinations-flux' ||
    params.provider === 'built-in' ||
    params.provider === 'kado'
  ) {
    usd = 0;
  } else if (params.provider === 'gemini') {
    const isLite = params.model.toLowerCase().includes('lite');
    const rate = isLite ? MODEL_PRICING_USD_PER_1M['gemini-lite'] : MODEL_PRICING_USD_PER_1M.gemini;
    usd = (promptTokens * rate.input + completionTokens * rate.output) / 1_000_000;
  } else if (params.provider === 'groq') {
    const rate = MODEL_PRICING_USD_PER_1M.groq;
    usd = (promptTokens * rate.input + completionTokens * rate.output) / 1_000_000;
  }

  return {
    estimatedUsd: Number(usd.toFixed(6)),
    estimatedInr: Number((usd * USD_TO_INR).toFixed(4)),
  };
}

/** Estimates token count conservatively when a provider omits usage metadata (~4 chars/token). */
export function estimateTokensFromText(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  return Math.max(1, Math.ceil(clean.length / 4));
}

const BUNDLED_DATA_DIR = path.join(process.cwd(), 'data');
const isVercel = Boolean(process.env.VERCEL);
const DATA_DIR =
  process.env.KADALINK_DATA_DIR || (isVercel ? path.join('/tmp', 'kadalink-data') : BUNDLED_DATA_DIR);
const AI_USAGE_FILE = path.join(DATA_DIR, 'ai-usage.json');

let memoryEvents: AiUsageEvent[] | null = null;
let lastSync = 0;
let usageWriteQueue = Promise.resolve();

function hasBlobToken(): boolean {
  return isBlobAvailable();
}

function ensureLocalDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readLocalEvents(): AiUsageEvent[] {
  ensureLocalDir();
  try {
    if (fs.existsSync(AI_USAGE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AI_USAGE_FILE, 'utf8'));
      return Array.isArray(parsed) ? (parsed as AiUsageEvent[]) : [];
    }
  } catch (err) {
    console.warn('Could not read local AI usage log:', err);
  }
  return [];
}

function writeLocalEvents(events: AiUsageEvent[]): void {
  ensureLocalDir();
  try {
    fs.writeFileSync(AI_USAGE_FILE, JSON.stringify(events, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not write local AI usage log:', err);
  }
}

async function writeEncryptedAiUsageBlob(events: AiUsageEvent[]): Promise<void> {
  const vaultPath = getVaultBlobPath('ai-usage');
  await put(vaultPath, encryptVaultPayload(events), {
    access: 'public',
    contentType: 'application/octet-stream',
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

/** Loads persisted AI usage events from encrypted Vercel Blob or local disk. */
export async function getAllAiUsageEvents(): Promise<AiUsageEvent[]> {
  const now = Date.now();
  if (memoryEvents && now - lastSync < CACHE_TTL_MS) {
    return memoryEvents;
  }

  if (hasBlobToken()) {
    try {
      const vaultPath = getVaultBlobPath('ai-usage');
      const { blobs } = await withBlobTimeout(list({ prefix: vaultPath }), 'ai-usage list');
      const encryptedBlob = blobs.find((b) => b.pathname === vaultPath);
      if (encryptedBlob) {
        const res = await withBlobTimeout(fetch(encryptedBlob.url, { cache: 'no-store' }), 'ai-usage fetch');
        if (res.ok) {
          const decrypted = decryptVaultPayload<AiUsageEvent[]>(await res.text());
          if (Array.isArray(decrypted)) {
            writeLocalEvents(decrypted);
            memoryEvents = decrypted;
            lastSync = now;
            return decrypted;
          }
        }
      }
    } catch (err) {
      reportBlobFailure('ai-usage read', err);
    }
  }

  const local = readLocalEvents();
  memoryEvents = local;
  lastSync = now;
  return local;
}

/** Records a new AI token or image generation event asynchronously in the serialized write queue. */
export async function recordAiUsageEvent(
  input: Omit<AiUsageEvent, 'id' | 'estimatedUsd' | 'estimatedInr' | 'createdAt'> & {
    createdAt?: string;
  }
): Promise<AiUsageEvent> {
  const { estimatedUsd, estimatedInr } = calculateAiCost({
    provider: input.provider,
    model: input.model,
    promptTokens: input.promptTokens,
    completionTokens: input.completionTokens,
    imageCount: input.imageCount,
  });

  const event: AiUsageEvent = {
    ...input,
    userEmail: input.userEmail.trim().toLowerCase(),
    id: `aiu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    estimatedUsd,
    estimatedInr,
    createdAt: input.createdAt || new Date().toISOString(),
  };

  const operation = async () => {
    const current = await getAllAiUsageEvents();
    const updated = [...current, event].slice(-MAX_STORED_EVENTS);
    memoryEvents = updated;
    lastSync = Date.now();
    writeLocalEvents(updated);

    if (hasBlobToken()) {
      try {
        await withBlobTimeout(writeEncryptedAiUsageBlob(updated), 'ai-usage write', BLOB_WRITE_TIMEOUT_MS);
      } catch (err) {
        reportBlobFailure('ai-usage write', err);
      }
    }
  };

  const chained = usageWriteQueue.then(operation);
  usageWriteQueue = chained.then(
    () => undefined,
    () => undefined
  );
  await chained;
  return event;
}

function formatDayLabel(isoDay: string): string {
  const [y, m, d] = isoDay.split('-').map(Number);
  if (!y || !m || !d) return isoDay;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Filters events and computes complete KPI, daily, provider, and store breakdowns. */
export function buildAiUsageAnalysis(
  events: AiUsageEvent[],
  options: { days?: number | null; storeSlug?: string | null } = {}
): AiUsageAnalysis {
  const now = Date.now();
  const days = options.days && options.days > 0 ? options.days : null;
  const cutoffMs = days ? now - days * 24 * 60 * 60 * 1000 : null;
  const storeFilter = options.storeSlug && options.storeSlug !== 'all' ? options.storeSlug.trim() : null;

  const filtered = events.filter((e) => {
    if (storeFilter && (e.storeSlug || '') !== storeFilter) return false;
    if (cutoffMs) {
      const ts = Date.parse(e.createdAt);
      if (Number.isFinite(ts) && ts < cutoffMs) return false;
    }
    return true;
  });

  const todayKey = new Date().toISOString().slice(0, 10);

  let assistantRequests = 0;
  let imageRequests = 0;
  let promptTokens = 0;
  let completionTokens = 0;
  let totalTokens = 0;
  let estimatedUsd = 0;
  let estimatedInr = 0;
  let totalLatency = 0;
  let zeroCostRequests = 0;
  let customKeyRequests = 0;
  let platformKeyRequests = 0;
  let todayRequests = 0;
  let todayTokens = 0;
  let todayInr = 0;

  const providerMap = new Map<
    string,
    {
      provider: AiProviderId;
      model: string;
      kind: AiUsageKind;
      requests: number;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      images: number;
      estimatedUsd: number;
      estimatedInr: number;
      latencySum: number;
    }
  >();

  const dailyMap = new Map<string, DailyUsageBucket>();
  const storeMap = new Map<string, StoreUsageItem>();

  // Pre-seed continuous daily buckets for 7D or 14D / 30D charts so timeline has no gaps
  const chartDays = days ? Math.min(days, 30) : 14;
  for (let i = chartDays - 1; i >= 0; i--) {
    const dt = new Date(now - i * 24 * 60 * 60 * 1000);
    const key = dt.toISOString().slice(0, 10);
    dailyMap.set(key, {
      date: key,
      label: formatDayLabel(key),
      requests: 0,
      assistantRequests: 0,
      imageRequests: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      estimatedUsd: 0,
      estimatedInr: 0,
    });
  }

  for (const ev of filtered) {
    if (ev.kind === 'assistant') assistantRequests++;
    else imageRequests++;

    promptTokens += ev.promptTokens;
    completionTokens += ev.completionTokens;
    totalTokens += ev.totalTokens;
    estimatedUsd += ev.estimatedUsd;
    estimatedInr += ev.estimatedInr;
    totalLatency += ev.latencyMs || 0;

    if (ev.estimatedUsd === 0) zeroCostRequests++;
    if (ev.keySource === 'custom') customKeyRequests++;
    else if (ev.keySource === 'platform') platformKeyRequests++;

    const dayKey = (ev.createdAt || '').slice(0, 10) || todayKey;
    if (dayKey === todayKey) {
      todayRequests++;
      todayTokens += ev.totalTokens;
      todayInr += ev.estimatedInr;
    }

    const pKey = `${ev.provider}::${ev.model}::${ev.kind}`;
    const existingProvider = providerMap.get(pKey) || {
      provider: ev.provider,
      model: ev.model,
      kind: ev.kind,
      requests: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      images: 0,
      estimatedUsd: 0,
      estimatedInr: 0,
      latencySum: 0,
    };
    existingProvider.requests += 1;
    existingProvider.promptTokens += ev.promptTokens;
    existingProvider.completionTokens += ev.completionTokens;
    existingProvider.totalTokens += ev.totalTokens;
    existingProvider.images += ev.imageCount;
    existingProvider.estimatedUsd += ev.estimatedUsd;
    existingProvider.estimatedInr += ev.estimatedInr;
    existingProvider.latencySum += ev.latencyMs || 0;
    providerMap.set(pKey, existingProvider);

    const existingDay = dailyMap.get(dayKey) || {
      date: dayKey,
      label: formatDayLabel(dayKey),
      requests: 0,
      assistantRequests: 0,
      imageRequests: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      estimatedUsd: 0,
      estimatedInr: 0,
    };
    existingDay.requests += 1;
    if (ev.kind === 'assistant') existingDay.assistantRequests += 1;
    else existingDay.imageRequests += 1;
    existingDay.promptTokens += ev.promptTokens;
    existingDay.completionTokens += ev.completionTokens;
    existingDay.totalTokens += ev.totalTokens;
    existingDay.estimatedUsd += ev.estimatedUsd;
    existingDay.estimatedInr += ev.estimatedInr;
    dailyMap.set(dayKey, existingDay);

    const sSlug = ev.storeSlug?.trim() || 'general-workspace';
    const existingStore = storeMap.get(sSlug) || {
      storeSlug: sSlug,
      requests: 0,
      assistantRequests: 0,
      imageRequests: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      estimatedUsd: 0,
      estimatedInr: 0,
    };
    existingStore.requests += 1;
    if (ev.kind === 'assistant') existingStore.assistantRequests += 1;
    else existingStore.imageRequests += 1;
    existingStore.promptTokens += ev.promptTokens;
    existingStore.completionTokens += ev.completionTokens;
    existingStore.totalTokens += ev.totalTokens;
    existingStore.estimatedUsd += ev.estimatedUsd;
    existingStore.estimatedInr += ev.estimatedInr;
    storeMap.set(sSlug, existingStore);
  }

  const totalRequests = filtered.length;
  const byProvider: ProviderBreakdownItem[] = Array.from(providerMap.values())
    .map((p) => ({
      provider: p.provider,
      model: p.model,
      kind: p.kind,
      requests: p.requests,
      promptTokens: p.promptTokens,
      completionTokens: p.completionTokens,
      totalTokens: p.totalTokens,
      images: p.images,
      estimatedUsd: Number(p.estimatedUsd.toFixed(6)),
      estimatedInr: Number(p.estimatedInr.toFixed(4)),
      avgLatencyMs: p.requests > 0 ? Math.round(p.latencySum / p.requests) : 0,
      tokenSharePct: totalTokens > 0 ? Math.round((p.totalTokens / totalTokens) * 100) : 0,
    }))
    .sort((a, b) => b.totalTokens - a.totalTokens || b.requests - a.requests);

  const daily = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-chartDays)
    .map((d) => ({
      ...d,
      estimatedUsd: Number(d.estimatedUsd.toFixed(6)),
      estimatedInr: Number(d.estimatedInr.toFixed(4)),
    }));

  const byStore = Array.from(storeMap.values())
    .map((s) => ({
      ...s,
      estimatedUsd: Number(s.estimatedUsd.toFixed(6)),
      estimatedInr: Number(s.estimatedInr.toFixed(4)),
    }))
    .sort((a, b) => b.totalTokens - a.totalTokens || b.requests - a.requests);

  const recent = [...filtered].reverse().slice(0, 15);

  return {
    summary: {
      totalRequests,
      assistantRequests,
      imageRequests,
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedUsd: Number(estimatedUsd.toFixed(6)),
      estimatedInr: Number(estimatedInr.toFixed(4)),
      avgTokensPerAssistantRequest:
        assistantRequests > 0 ? Math.round(totalTokens / assistantRequests) : 0,
      avgLatencyMs: totalRequests > 0 ? Math.round(totalLatency / totalRequests) : 0,
      zeroCostRequests,
      customKeyRequests,
      platformKeyRequests,
      todayRequests,
      todayTokens,
      todayInr: Number(todayInr.toFixed(4)),
    },
    byProvider,
    daily,
    byStore,
    recent,
    pricingRef: {
      usdToInr: USD_TO_INR,
      models: [
        {
          id: 'kado',
          label: 'Kado AI Gateway',
          unit: '1M tokens',
          inputUsd: 0,
          outputUsd: 0,
          note: 'Ad-subsidized / free daily tier via api.kado.so (₹0 platform token cost)',
        },
        {
          id: 'gemini-lite',
          label: 'Gemini Flash-Lite',
          unit: '1M tokens',
          inputUsd: 0.1,
          outputUsd: 0.4,
          note: 'Free tier up to quota; ₹8.50 in / ₹34.00 out per 1M tokens paid',
        },
        {
          id: 'groq',
          label: 'Groq Llama 3.3 70B',
          unit: '1M tokens',
          inputUsd: 0.59,
          outputUsd: 0.79,
          note: 'Free dev tier; ₹50.15 in / ₹67.15 out per 1M tokens paid',
        },
        {
          id: 'cloudflare-flux',
          label: 'Cloudflare Flux Schnell',
          unit: 'per image',
          inputUsd: 0,
          outputUsd: 0,
          perImageUsd: CLOUDFLARE_FLUX_USD_PER_IMAGE,
          note: '10,000 neurons/day free; ~₹0.054 per generated image beyond free quota',
        },
        {
          id: 'built-in',
          label: 'Built-in Copilot & Pollinations',
          unit: 'unlimited',
          inputUsd: 0,
          outputUsd: 0,
          perImageUsd: 0,
          note: 'Local rule-based copilot & free Flux fallback (₹0 platform cost)',
        },
      ],
    },
  };
}
