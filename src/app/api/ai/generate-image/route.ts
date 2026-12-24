import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAiImageGeneratorEnabled } from '@/lib/feature-flags';
import { isAdminEmail } from '@/lib/accounts';
import { getStoreBySlug, saveStore, withStoreWrite } from '@/lib/db';
import { buildEnhancedProductPhotoPrompt } from '@/lib/ai-image-prompt';
import {
  CLOUDFLARE_IMAGE_MODELS,
  GEMINI_IMAGE_MODELS,
  HF_ROUTER_IMAGE_MODELS,
  HF_SOTA_SPACE_BACKENDS,
  OPENAI_IMAGE_MODELS,
  POLLINATIONS_STUDIO_MODELS,
  type HfSpaceBackend,
  type ImageQualityTier
} from '@/lib/ai-image-models';
import type { Store } from '@/types';
import { recordAiUsageEvent } from '@/lib/ai-usage';
import { BLOB_WRITE_TIMEOUT_MS, isBlobAvailable, reportBlobFailure, withBlobTimeout } from '@/lib/blob-health';
import {
  getQuotaCooldown,
  isQuotaExhaustedError,
  markQuotaExhausted,
  parseRetryAfterSeconds as parseQuotaRetrySec
} from '@/lib/ai-quota';

const DRAFT_UPGRADE_HINT =
  'Generated with the free draft fallback because no studio image key is active (Gemini free-tier keys have 0 image quota). Add HF_TOKEN, POLLINATIONS_API_KEY, OPENAI_API_KEY, or enable billing on GEMINI_API_KEY for FLUX.3.1 / FLUX.2 / Gemini 3.1 studio photos.';

async function persistImageBuffer(
  buffer: ArrayBuffer,
  mimeType: string,
  productName: string
): Promise<string> {
  const safeName =
    productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
  const ext = mimeType.includes('webp') ? 'webp' : mimeType.includes('png') ? 'png' : 'jpg';
  const filename = `uploads/ai-products/${Date.now()}-${safeName}.${ext}`;

  if (isBlobAvailable()) {
    try {
      const blob = await withBlobTimeout(
        put(filename, Buffer.from(buffer), {
          access: 'public',
          contentType: mimeType,
          addRandomSuffix: true
        }),
        'ai-image write',
        BLOB_WRITE_TIMEOUT_MS * 2
      );
      return blob.url;
    } catch (err) {
      reportBlobFailure('ai-image write', err);
    }
  }

  if (!process.env.VERCEL && process.env.NODE_ENV !== 'production') {
    try {
      const diskPath = path.join(process.cwd(), 'public', filename);
      fs.mkdirSync(path.dirname(diskPath), { recursive: true });
      fs.writeFileSync(diskPath, Buffer.from(buffer));
      return `/${filename}`;
    } catch (err) {
      console.warn('Local public upload write failed, falling back to data URL:', err);
    }
  }

  return `data:${mimeType};base64,${Buffer.from(buffer).toString('base64')}`;
}

const geminiModelCooldownUntil = new Map<string, number>();

async function tryGeminiNativeImage(
  apiKey: string,
  prompt: string
): Promise<{ buffer: ArrayBuffer; mimeType: string; model: string } | null> {
  if (getQuotaCooldown(apiKey, 'image').exhausted) {
    return null;
  }
  const keyTag = apiKey.slice(-8);
  for (const model of GEMINI_IMAGE_MODELS) {
    const cacheKey = `${keyTag}:${model}`;
    const cooldown = geminiModelCooldownUntil.get(cacheKey) || 0;
    if (Date.now() < cooldown) continue;
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(25_000),
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseModalities: ['IMAGE', 'TEXT'],
              imageConfig: { aspectRatio: '1:1' }
            }
          })
        }
      );
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        if (isQuotaExhaustedError(res.status, errText)) {
          markQuotaExhausted(apiKey, 'image', {
            retryAfterSeconds: parseQuotaRetrySec(res.headers.get('retry-after'), errText),
            reason: errText.slice(0, 140)
          });
          return null;
        }
        if ([400, 403, 404].includes(res.status)) {
          geminiModelCooldownUntil.set(cacheKey, Date.now() + 10 * 60 * 1000);
        }
        continue;
      }
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts as
        | Array<{ inlineData?: { mimeType?: string; data?: string } }>
        | undefined;
      const imgPart = parts?.find((p) => p?.inlineData?.data);
      if (imgPart?.inlineData?.data) {
        const buf = Buffer.from(imgPart.inlineData.data, 'base64');
        return {
          buffer: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
          mimeType: imgPart.inlineData.mimeType || 'image/png',
          model
        };
      }
    } catch {
      // Try next tier smoothly
    }
  }
  return null;
}

async function tryOpenAiImage(
  apiKey: string,
  prompt: string
): Promise<{ buffer: ArrayBuffer; mimeType: string; model: string } | null> {
  if (!apiKey) return null;
  for (const model of OPENAI_IMAGE_MODELS) {
    try {
      const res = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({
          model,
          prompt,
          n: 1,
          size: '1024x1024',
          quality: 'high',
          output_format: 'webp'
        })
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 429) return null;
        continue;
      }
      const data = (await res.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
      const first = data?.data?.[0];
      if (first?.b64_json) {
        const buf = Buffer.from(first.b64_json, 'base64');
        return {
          buffer: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
          mimeType: 'image/webp',
          model
        };
      }
      if (first?.url) {
        const imgRes = await fetch(first.url, { signal: AbortSignal.timeout(15_000) });
        if (imgRes.ok) {
          const buf = await imgRes.arrayBuffer();
          if (buf.byteLength > 4000) {
            return {
              buffer: buf,
              mimeType: imgRes.headers.get('content-type') || 'image/webp',
              model
            };
          }
        }
      }
    } catch {
      // Try next OpenAI model
    }
  }
  return null;
}

async function tryCloudflareImage(
  accountId: string,
  apiToken: string,
  prompt: string
): Promise<{ buffer: ArrayBuffer; mimeType: string; model: string } | null> {
  for (const model of CLOUDFLARE_IMAGE_MODELS) {
    try {
      const payload =
        model === '@cf/black-forest-labs/flux-2-dev'
          ? { prompt, width: 1024, height: 1024, steps: 20 }
          : model === '@cf/leonardo/lucid-origin'
          ? { prompt, width: 1024, height: 1024 }
          : { prompt, steps: 8 };
      const cfRes = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json'
          },
          signal: AbortSignal.timeout(25_000),
          body: JSON.stringify(payload)
        }
      );
      if (!cfRes.ok) {
        if (cfRes.status === 401 || cfRes.status === 403) return null;
        continue;
      }
      const contentType = cfRes.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const cfJson = (await cfRes.json()) as { result?: { image?: string } };
        if (cfJson.result?.image) {
          const buf = Buffer.from(cfJson.result.image, 'base64');
          return {
            buffer: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
            mimeType: 'image/jpeg',
            model
          };
        }
      } else {
        const buf = await cfRes.arrayBuffer();
        if (buf.byteLength > 4000) {
          return { buffer: buf, mimeType: contentType || 'image/png', model };
        }
      }
    } catch {
      // Try next Cloudflare model
    }
  }
  return null;
}

async function tryHfRouterImage(
  hfToken: string,
  prompt: string,
  negativePrompt: string
): Promise<{ buffer: ArrayBuffer; mimeType: string; model: string } | null> {
  for (const model of HF_ROUTER_IMAGE_MODELS) {
    try {
      const hfRes = await fetch(`https://router.huggingface.co/hf-inference/models/${model}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hfToken}`,
          'Content-Type': 'application/json'
        },
        signal: AbortSignal.timeout(28_000),
        body: JSON.stringify({
          inputs: prompt,
          parameters: {
            negative_prompt: negativePrompt,
            width: 1024,
            height: 1024
          }
        })
      });
      if (!hfRes.ok) {
        if (hfRes.status === 401 || hfRes.status === 402) return null;
        continue;
      }
      const hfMime = hfRes.headers.get('content-type') || 'image/jpeg';
      if (!hfMime.startsWith('image/')) continue;
      const buf = await hfRes.arrayBuffer();
      if (buf.byteLength > 4000) {
        return { buffer: buf, mimeType: hfMime, model: `hf-${model}` };
      }
    } catch {
      // Try next HF Router model
    }
  }
  return null;
}

const spaceCooldownUntil = new Map<string, number>();
let anonymousZeroGpuCooldownUntil = 0;
let spaceRotation = 0;

async function runSpaceBackend(
  backend: HfSpaceBackend,
  prompt: string,
  negative: string,
  hfToken?: string
): Promise<{ buffer: ArrayBuffer; mimeType: string } | null> {
  const baseUrl = `https://${backend.host}.hf.space`;
  const authHeaders: Record<string, string> = hfToken ? { Authorization: `Bearer ${hfToken}` } : {};
  try {
    const submitRes = await fetch(`${baseUrl}/gradio_api/call/${backend.endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ data: backend.buildArgs(prompt, negative) })
    });
    if (!submitRes.ok) {
      spaceCooldownUntil.set(backend.id, Date.now() + 180_000);
      return null;
    }
    const { event_id } = (await submitRes.json()) as { event_id?: string };
    if (!event_id) return null;

    const sseRes = await fetch(
      `${baseUrl}/gradio_api/call/${backend.endpoint}/${encodeURIComponent(event_id)}`,
      {
        headers: authHeaders,
        signal: AbortSignal.timeout(22_000)
      }
    );
    if (!sseRes.ok) return null;
    const sseText = await sseRes.text();

    let fileUrl = '';
    let failed = false;
    let hitZeroGpuQuota = false;
    for (const block of sseText.split('\n\n')) {
      let eventName = '';
      let dataLine = '';
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
      }
      if (eventName === 'error') {
        failed = true;
        if (/zerogpu|quota exceeded/i.test(dataLine)) {
          hitZeroGpuQuota = true;
        }
      } else if (eventName === 'complete' && dataLine) {
        try {
          const parsed = JSON.parse(dataLine) as unknown[];
          const extractUrl = (node: unknown): string => {
            if (!node || typeof node !== 'object') return '';
            if (Array.isArray(node)) {
              for (const item of node) {
                const u = extractUrl(item);
                if (u) return u;
              }
              return '';
            }
            const rec = node as { url?: string; path?: string; image?: unknown };
            if (typeof rec.url === 'string' && rec.url.startsWith('https://')) return rec.url;
            if (typeof rec.path === 'string' && rec.path) return `${baseUrl}/gradio_api/file=${rec.path}`;
            if (rec.image) return extractUrl(rec.image);
            return '';
          };
          fileUrl = extractUrl(parsed);
        } catch {
          failed = true;
        }
      }
    }
    if (failed || !fileUrl) {
      if (hitZeroGpuQuota && !hfToken) {
        anonymousZeroGpuCooldownUntil = Date.now() + 5 * 60 * 1000;
      }
      spaceCooldownUntil.set(backend.id, Date.now() + 3 * 60 * 1000);
      return null;
    }
    const imgRes = await fetch(fileUrl, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (!imgRes.ok) return null;
    const buf = await imgRes.arrayBuffer();
    if (buf.byteLength < 4000) return null;
    return { buffer: buf, mimeType: imgRes.headers.get('content-type') || 'image/webp' };
  } catch {
    spaceCooldownUntil.set(backend.id, Date.now() + 90_000);
    return null;
  }
}

/** Rotates across latest 2026 SOTA Spaces (FLUX.2 Klein 9B, Z-Image-Turbo, FLUX.2 Dev, Qwen-Image). */
async function trySotaSpaceBackends(
  prompt: string,
  negative: string,
  hfToken?: string
): Promise<{ buffer: ArrayBuffer; mimeType: string; model: string } | null> {
  if (!hfToken && Date.now() < anonymousZeroGpuCooldownUntil) {
    return null;
  }
  const start = spaceRotation++;
  const maxTries = Math.min(2, HF_SOTA_SPACE_BACKENDS.length);
  for (let i = 0; i < maxTries; i++) {
    if (!hfToken && Date.now() < anonymousZeroGpuCooldownUntil) break;
    const backend = HF_SOTA_SPACE_BACKENDS[(start + i) % HF_SOTA_SPACE_BACKENDS.length];
    if (Date.now() < (spaceCooldownUntil.get(backend.id) || 0)) continue;
    const out = await runSpaceBackend(backend, prompt, negative, hfToken);
    if (out) return { ...out, model: `hf-space-${backend.id}-1024` };
  }
  return null;
}

/** Last-resort: a clearly-labelled category-matched sample photo so the seller is never left with a blank card. */
function pickPlaceholderImage(productName: string, category: string): string {
  const blob = `${productName} ${category}`.toLowerCase();
  const rules: Array<[RegExp, string]> = [
    [/cake|brownie|bake|pastry|dessert/, '/images/demos/bakery-chocolate-cake.jpg'],
    [/saree|sari|kasavu|kanchipuram|banarasi/, '/images/demos/dress-kasavu-saree.jpg'],
    [/kurti|kurta|dress|dupatta|apparel/, '/images/demos/dress-chikankari-kurti.jpg'],
    [/fabric|cotton|handloom|material|cloth|textile/, '/images/demos/dress-silk-dupatta.jpg'],
    [/pickle|achar/, '/images/demos/food-mango-pickle.jpg'],
    [/chips|snack/, '/images/demos/food-banana-chips.jpg'],
    [/masala|spice/, '/images/demos/food-garam-masala.jpg'],
    [/jewel|bangle|earring|necklace|gold/, '/images/demos/jewel-gold-set.jpg'],
    [/paint|canvas|art/, '/images/demos/painting-watercolor-floral.jpg'],
    [/soap|serum|skin|aloe|mask/, '/images/demos/skin-herbal-soap.jpg'],
    [/basket|planter|macrame|craft/, '/images/demos/craft-woven-basket.jpg']
  ];
  return rules.find(([re]) => re.test(blob))?.[1] || '/images/demos/craft-woven-basket.jpg';
}

type PollinationsResult =
  | { ok: true; buffer: ArrayBuffer; mimeType: string; model: string; qualityTier: ImageQualityTier }
  | { ok: false; rateLimited: true; retryAfterSeconds: number }
  | { ok: false; rateLimited: false };

function parseRetryAfterSeconds(res: Response, bodyText: string): number {
  const headerVal = Number.parseInt(res.headers.get('retry-after') || '', 10);
  if (Number.isFinite(headerVal) && headerVal > 0) return headerVal;
  const textMatch = bodyText.match(/retry\s+after\s+(\d+)\s*s/i);
  if (textMatch) {
    const parsed = Number.parseInt(textMatch[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 20;
}

/** Authenticated gen.pollinations.ai studio tier using latest 2026 models (FLUX.3.1, Gemini 3.1 Image, Z-Image Turbo, FLUX.2 Klein). */
async function tryPollinationsStudio(
  pollKey: string,
  prompt: string,
  negativePrompt: string
): Promise<PollinationsResult> {
  const encodedPrompt = encodeURIComponent(prompt);
  const encodedNeg = encodeURIComponent(negativePrompt);
  const pinnedModel = process.env.POLLINATIONS_IMAGE_MODEL?.trim();
  const candidates = pinnedModel
    ? [pinnedModel, ...POLLINATIONS_STUDIO_MODELS.filter((m) => m !== pinnedModel)]
    : [...POLLINATIONS_STUDIO_MODELS];

  let lastRateLimitSeconds = 0;
  for (const model of candidates) {
    const seed = Math.floor(Math.random() * 900_000) + 100_000;
    const url = `https://gen.pollinations.ai/image/${encodedPrompt}?width=1024&height=1024&model=${encodeURIComponent(
      model
    )}&enhance=false&negative_prompt=${encodedNeg}&seed=${seed}&nologo=true`;
    try {
      const res = await fetch(url, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${pollKey}` },
        signal: AbortSignal.timeout(28_000)
      });
      if (res.ok) {
        const ct = res.headers.get('content-type') || 'image/jpeg';
        if (ct.startsWith('image/')) {
          const buf = await res.arrayBuffer();
          if (buf.byteLength > 4000) {
            return { ok: true, buffer: buf, mimeType: ct, model, qualityTier: 'studio' };
          }
        }
      }
      if (res.status === 401) {
        return { ok: false, rateLimited: false };
      }
      if (res.status === 402 || res.status === 429) {
        const errText = await res.text().catch(() => '');
        lastRateLimitSeconds = parseRetryAfterSeconds(res, errText);
        continue;
      }
    } catch {
      // Try next studio model
    }
  }
  if (lastRateLimitSeconds > 0) {
    return { ok: false, rateLimited: true, retryAfterSeconds: lastRateLimitSeconds };
  }
  return { ok: false, rateLimited: false };
}

/** Last-resort anonymous fallback (Pollinations serves draft sana model when unauthenticated). */
async function tryPollinationsAnonymousDraft(
  prompt: string,
  negativePrompt: string
): Promise<PollinationsResult> {
  const encodedPrompt = encodeURIComponent(prompt);
  const encodedNeg = encodeURIComponent(negativePrompt);
  const delays = [0, 1400];
  let lastRateLimitSeconds = 0;

  for (let i = 0; i < delays.length; i++) {
    if (delays[i] > 0) {
      await new Promise((r) => setTimeout(r, delays[i]));
    }
    const seed = Math.floor(Math.random() * 900_000) + 100_000;
    const url = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1024&height=1024&model=flux&enhance=false&nofeed=true&negative_prompt=${encodedNeg}&seed=${seed}&nologo=true`;
    try {
      const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(25_000) });
      if (res.ok) {
        const ct = res.headers.get('content-type') || 'image/jpeg';
        if (ct.startsWith('image/')) {
          const buf = await res.arrayBuffer();
          if (buf.byteLength > 4000) {
            return {
              ok: true,
              buffer: buf,
              mimeType: ct,
              model: 'pollinations-sana-draft',
              qualityTier: 'draft'
            };
          }
        }
      }
      if (res.status === 402 || res.status === 429) {
        const errText = await res.text().catch(() => '');
        const retrySec = parseRetryAfterSeconds(res, errText);
        lastRateLimitSeconds = retrySec;
        if (retrySec > 10) {
          return { ok: false, rateLimited: true, retryAfterSeconds: retrySec };
        }
        if (i < delays.length - 1) {
          await new Promise((r) => setTimeout(r, retrySec * 1000 + 400));
          continue;
        }
      }
      if (![402, 429, 502, 503, 504].includes(res.status)) {
        break;
      }
    } catch {
      // Transient error
    }
  }

  if (lastRateLimitSeconds > 0) {
    return { ok: false, rateLimited: true, retryAfterSeconds: lastRateLimitSeconds };
  }
  return { ok: false, rateLimited: false };
}

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required to generate product photos.' }, { status: 401 });
  }

  if (!isAiImageGeneratorEnabled()) {
    return NextResponse.json(
      {
        error: 'AI image generation is currently disabled. Please take a photo or upload one from your gallery.',
        disabled: true
      },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  const burstLimit = checkRateLimit(`ai:image:10m:${session.email}:${ip}`, 24, 10 * 60 * 1000);
  if (!burstLimit.allowed) {
    return rateLimitResponse(
      burstLimit.retryAfterSeconds,
      'Image generation limit reached. Wait a few minutes or upload a photo.'
    );
  }
  const dailyLimit = checkRateLimit(`ai:image:24h:${session.email}`, 80, 24 * 60 * 60 * 1000);
  if (!dailyLimit.allowed) {
    return rateLimitResponse(
      dailyLimit.retryAfterSeconds,
      'Daily AI image limit reached. Please upload photos directly.'
    );
  }

  const requestStartMs = Date.now();
  try {
    const body = (await request.json()) as {
      productName?: string;
      productId?: string;
      storeName?: string;
      storeSlug?: string;
      whatsappNumber?: string;
      category?: string;
      description?: string;
      customPrompt?: string;
      customApiKey?: string;
      autoSaveToStore?: boolean;
      allowPlaceholder?: boolean;
    };

    const productName =
      typeof body.productName === 'string' ? body.productName.trim().slice(0, 120) : '';
    const productId =
      typeof body.productId === 'string' ? body.productId.trim().slice(0, 80) : '';
    const autoSaveToStore = Boolean(body.autoSaveToStore);
    if (!productName) {
      return NextResponse.json(
        { error: 'Product name is required to generate an image.' },
        { status: 400 }
      );
    }

    const storeName =
      typeof body.storeName === 'string' ? body.storeName.trim().slice(0, 100) : undefined;
    const storeSlug =
      typeof body.storeSlug === 'string' ? body.storeSlug.trim().slice(0, 100) : undefined;
    const customPrompt =
      typeof body.customPrompt === 'string' ? body.customPrompt.trim().slice(0, 400) : '';
    const safeCategory =
      typeof body.category === 'string' ? body.category.trim().slice(0, 60) : '';
    const safeDescription =
      typeof body.description === 'string' ? body.description.trim().slice(0, 240) : '';
    const customKey = typeof body.customApiKey === 'string' ? body.customApiKey.trim() : '';

    const isGeminiCustomKey = customKey.startsWith('AIza') || customKey.startsWith('AQ.');
    const isHfCustomKey = customKey.startsWith('hf_');
    const isPollinationsCustomKey = customKey.startsWith('pk_') || customKey.startsWith('sk_');
    const isOpenAiCustomKey = customKey.startsWith('sk-') && !customKey.startsWith('sk_');

    const geminiKey = isGeminiCustomKey ? customKey : process.env.GEMINI_API_KEY || '';
    const openAiKey = isOpenAiCustomKey ? customKey : process.env.OPENAI_API_KEY?.trim() || '';
    const pollKey = isPollinationsCustomKey ? customKey : process.env.POLLINATIONS_API_KEY?.trim() || '';
    const hfToken = isHfCustomKey
      ? customKey
      : process.env.HF_TOKEN?.trim() || process.env.HUGGINGFACE_API_KEY?.trim() || '';

    const { prompt, negativePrompt, enhancedBy } = await buildEnhancedProductPhotoPrompt({
      productName,
      storeName,
      category: safeCategory,
      description: safeDescription,
      customPrompt,
      geminiApiKey: geminiKey
    });

    const normalizeName = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

    /**
     * Atomically attaches the generated photo straight onto the seller's live store on the server
     * so images never get lost on tab switches, reloads, or multi-photo batches.
     */
    const persistPhotoToLiveStore = async (url: string): Promise<Store | null> => {
      if (!autoSaveToStore || !storeSlug) return null;
      try {
        return await withStoreWrite(async () => {
          const store = await getStoreBySlug(storeSlug);
          if (!store || store.closed) return null;
          const canManage =
            store.ownerEmail.toLowerCase() === session.email.toLowerCase() ||
            (session.role === 'admin' && isAdminEmail(session.email));
          if (!canManage) return null;

          const targetNorm = normalizeName(productName);
          const hasExactId = Boolean(productId) && store.products.some((p) => p.id === productId);
          let matched = false;
          const nextProducts = store.products.map((p) => {
            if (matched) return p;
            const idHit = hasExactId && p.id === productId;
            const nameHit = !hasExactId && normalizeName(p.name) === targetNorm;
            const includesHit =
              !hasExactId &&
              !nameHit &&
              targetNorm.length >= 4 &&
              (normalizeName(p.name).includes(targetNorm) || targetNorm.includes(normalizeName(p.name)));
            if (idHit || nameHit || includesHit) {
              matched = true;
              return { ...p, imageUrl: url };
            }
            return p;
          });
          if (!matched) return null;
          return await saveStore({ ...store, products: nextProducts });
        });
      } catch (err) {
        console.warn('Auto-save generated photo to store failed:', err);
        return null;
      }
    };

    const finishImageResponse = async (
      buffer: ArrayBuffer,
      mimeType: string,
      provider: 'cloudflare-flux' | 'pollinations-flux',
      modelName: string,
      qualityTier: ImageQualityTier,
      keySource: 'platform' | 'custom' | 'free' = provider === 'cloudflare-flux' ? 'platform' : 'free'
    ) => {
      const url = await persistImageBuffer(buffer, mimeType, productName);
      const savedStore = await persistPhotoToLiveStore(url);
      await recordAiUsageEvent({
        userEmail: session.email,
        storeSlug,
        kind: 'image',
        provider,
        model: modelName,
        keySource,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        imageCount: 1,
        latencyMs: Date.now() - requestStartMs
      }).catch(() => {});
      return NextResponse.json({
        url,
        savedStore: savedStore || undefined,
        provider,
        model: modelName,
        qualityTier,
        enhancedBy,
        upgradeHint: qualityTier === 'draft' ? DRAFT_UPGRADE_HINT : undefined
      });
    };

    // Tier 1: Gemini Latest Native Image Generation (gemini-3.1-flash-image / gemini-3-pro-image)
    if (geminiKey) {
      const gemImg = await tryGeminiNativeImage(geminiKey, prompt);
      if (gemImg) {
        const url = await persistImageBuffer(gemImg.buffer, gemImg.mimeType, productName);
        const savedStore = await persistPhotoToLiveStore(url);
        await recordAiUsageEvent({
          userEmail: session.email,
          storeSlug,
          kind: 'image',
          provider: 'gemini',
          model: gemImg.model,
          keySource: isGeminiCustomKey ? 'custom' : 'platform',
          promptTokens: 120,
          completionTokens: 1290,
          totalTokens: 1410,
          imageCount: 1,
          latencyMs: Date.now() - requestStartMs
        }).catch(() => {});
        return NextResponse.json({
          url,
          savedStore: savedStore || undefined,
          provider: 'gemini-image',
          model: gemImg.model,
          qualityTier: 'studio' satisfies ImageQualityTier,
          enhancedBy
        });
      }
    }

    // Tier 2: OpenAI Latest Image Generation (gpt-image-1.5 / gpt-image-1)
    if (openAiKey) {
      const oaiImg = await tryOpenAiImage(openAiKey, prompt);
      if (oaiImg) {
        return await finishImageResponse(
          oaiImg.buffer,
          oaiImg.mimeType,
          'cloudflare-flux',
          oaiImg.model,
          'studio',
          isOpenAiCustomKey ? 'custom' : 'platform'
        );
      }
    }

    // Tier 3: Authenticated Pollinations SOTA (FLUX.3.1 / Gemini 3.1 Image / Z-Image Turbo / FLUX.2 Klein 4B)
    if (pollKey) {
      const pollStudio = await tryPollinationsStudio(pollKey, prompt, negativePrompt);
      if (pollStudio.ok) {
        return await finishImageResponse(
          pollStudio.buffer,
          pollStudio.mimeType,
          'pollinations-flux',
          `pollinations-${pollStudio.model}`,
          'studio',
          isPollinationsCustomKey ? 'custom' : 'platform'
        );
      }
    }

    // Tier 4: Cloudflare Workers AI Latest (FLUX.2 Dev -> Lucid Origin -> FLUX.1 Schnell)
    const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const cfApiToken = process.env.CLOUDFLARE_API_TOKEN;
    if (cfAccountId && cfApiToken) {
      const cfImg = await tryCloudflareImage(cfAccountId, cfApiToken, prompt);
      if (cfImg) {
        return await finishImageResponse(
          cfImg.buffer,
          cfImg.mimeType,
          'cloudflare-flux',
          cfImg.model,
          'studio',
          'platform'
        );
      }
    }

    // Tier 5: HuggingFace Inference Router Latest (FLUX.1-dev / Qwen-Image / FLUX.1-schnell)
    if (hfToken) {
      const hfImg = await tryHfRouterImage(hfToken, prompt, negativePrompt);
      if (hfImg) {
        return await finishImageResponse(
          hfImg.buffer,
          hfImg.mimeType,
          'cloudflare-flux',
          hfImg.model,
          'studio',
          isHfCustomKey ? 'custom' : 'platform'
        );
      }
    }

    // Tier 6: Latest 2026 SOTA HuggingFace Spaces (FLUX.2 Klein 9B / Z-Image-Turbo / FLUX.2 Dev / Qwen-Image)
    // Prioritized BEFORE anonymous Pollinations draft so fresh IPs / HF_TOKEN get crisp 1024x1024 studio quality.
    const spaceResult = await trySotaSpaceBackends(prompt, negativePrompt, hfToken || undefined);
    if (spaceResult) {
      return await finishImageResponse(
        spaceResult.buffer,
        spaceResult.mimeType,
        'pollinations-flux',
        spaceResult.model,
        'studio',
        hfToken ? (isHfCustomKey ? 'custom' : 'platform') : 'free'
      );
    }

    // Tier 7: Last-resort anonymous Pollinations draft fallback (tagged transparently as qualityTier='draft')
    const pollDraft = await tryPollinationsAnonymousDraft(prompt, negativePrompt);
    if (pollDraft.ok) {
      return await finishImageResponse(
        pollDraft.buffer,
        pollDraft.mimeType,
        'pollinations-flux',
        pollDraft.model,
        pollDraft.qualityTier,
        'free'
      );
    }

    // If Pollinations had a short per-IP cooldown (<= 22s), wait it out cleanly once so multi-photo batches finish
    if (pollDraft.rateLimited && pollDraft.retryAfterSeconds <= 22) {
      await new Promise((r) => setTimeout(r, pollDraft.retryAfterSeconds * 1000 + 500));
      const retryDraft = await tryPollinationsAnonymousDraft(prompt, negativePrompt);
      if (retryDraft.ok) {
        return await finishImageResponse(
          retryDraft.buffer,
          retryDraft.mimeType,
          'pollinations-flux',
          retryDraft.model,
          retryDraft.qualityTier,
          'free'
        );
      }
    }

    if (body.allowPlaceholder) {
      const phUrl = pickPlaceholderImage(productName, safeCategory);
      const savedStore = await persistPhotoToLiveStore(phUrl);
      return NextResponse.json({
        url: phUrl,
        savedStore: savedStore || undefined,
        provider: 'placeholder',
        model: 'category-sample',
        qualityTier: 'placeholder' satisfies ImageQualityTier,
        placeholder: true,
        enhancedBy
      });
    }
    if (pollDraft.rateLimited) {
      return NextResponse.json(
        {
          error: `AI image limit reached right now (${pollDraft.retryAfterSeconds}s cooldown). Use your Camera or Upload a photo directly, or add an HF_TOKEN / POLLINATIONS_API_KEY / billed Gemini key for instant studio photos.`,
          quotaExhausted: true,
          retryAfterSeconds: pollDraft.retryAfterSeconds
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: 'Image generator is momentarily busy. Wait a moment or upload a photo.' },
      { status: 502 }
    );
  } catch (error) {
    console.error('AI image generation error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate image.' },
      { status: 500 }
    );
  }
}
