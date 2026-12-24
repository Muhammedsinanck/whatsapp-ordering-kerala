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
import { getQuotaCooldown, isQuotaExhaustedError, markQuotaExhausted, parseRetryAfterSeconds } from '@/lib/ai-quota';
import { sniffImageMime } from '@/lib/vault';

export interface GeneratedProductImage {
  buffer: Buffer;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  model: string;
  qualityTier: ImageQualityTier;
}

function toVerifiedBuffer(raw: ArrayBuffer | Buffer): {
  buffer: Buffer;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
} | null {
  const buffer = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
  if (buffer.length < 2000) return null;
  const mimeType = sniffImageMime(buffer);
  if (!mimeType) return null;
  return { buffer, mimeType };
}

async function tryGemini(apiKey: string, prompt: string): Promise<GeneratedProductImage | null> {
  if (!apiKey || getQuotaCooldown(apiKey, 'image').exhausted) return null;
  for (const model of GEMINI_IMAGE_MODELS.slice(0, 3)) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(18_000),
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseModalities: ['IMAGE', 'TEXT'], imageConfig: { aspectRatio: '1:1' } }
          })
        }
      );
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        if (isQuotaExhaustedError(res.status, errText)) {
          markQuotaExhausted(apiKey, 'image', {
            retryAfterSeconds: parseRetryAfterSeconds(res.headers.get('retry-after'), errText),
            reason: errText.slice(0, 120)
          });
          return null;
        }
        continue;
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string } }> } }>;
      };
      const b64 = data?.candidates?.[0]?.content?.parts?.find((p) => p?.inlineData?.data)?.inlineData?.data;
      if (!b64) continue;
      const verified = toVerifiedBuffer(Buffer.from(b64, 'base64'));
      if (verified) return { ...verified, model, qualityTier: 'studio' };
    } catch {
      // Try next model
    }
  }
  return null;
}

async function tryOpenAi(apiKey: string, prompt: string): Promise<GeneratedProductImage | null> {
  if (!apiKey) return null;
  for (const model of OPENAI_IMAGE_MODELS) {
    try {
      const res = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(25_000),
        body: JSON.stringify({ model, prompt, n: 1, size: '1024x1024', quality: 'high', output_format: 'webp' })
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 429) return null;
        continue;
      }
      const data = (await res.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
      const first = data?.data?.[0];
      if (first?.b64_json) {
        const verified = toVerifiedBuffer(Buffer.from(first.b64_json, 'base64'));
        if (verified) return { ...verified, model, qualityTier: 'studio' };
      }
      if (first?.url) {
        const imgRes = await fetch(first.url, { signal: AbortSignal.timeout(12_000) });
        if (imgRes.ok) {
          const verified = toVerifiedBuffer(await imgRes.arrayBuffer());
          if (verified) return { ...verified, model, qualityTier: 'studio' };
        }
      }
    } catch {
      // Try next model
    }
  }
  return null;
}

async function tryPollinationsStudio(apiKey: string, prompt: string, negative: string): Promise<GeneratedProductImage | null> {
  if (!apiKey) return null;
  for (const model of POLLINATIONS_STUDIO_MODELS) {
    try {
      const url =
        `https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}` +
        `?model=${encodeURIComponent(model)}&width=1024&height=1024&nologo=true&negative_prompt=${encodeURIComponent(negative)}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(22_000)
      });
      if (!res.ok) continue;
      const verified = toVerifiedBuffer(await res.arrayBuffer());
      if (verified) return { ...verified, model: `pollinations-${model}`, qualityTier: 'studio' };
    } catch {
      // Try next model
    }
  }
  return null;
}

async function tryCloudflare(accountId: string, apiToken: string, prompt: string): Promise<GeneratedProductImage | null> {
  if (!accountId || !apiToken) return null;
  for (const model of CLOUDFLARE_IMAGE_MODELS) {
    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(20_000),
          body: JSON.stringify({ prompt, width: 1024, height: 1024 })
        }
      );
      if (!res.ok) continue;
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = (await res.json()) as { result?: { image?: string } };
        if (json.result?.image) {
          const verified = toVerifiedBuffer(Buffer.from(json.result.image, 'base64'));
          if (verified) return { ...verified, model, qualityTier: 'studio' };
        }
      } else {
        const verified = toVerifiedBuffer(await res.arrayBuffer());
        if (verified) return { ...verified, model, qualityTier: 'studio' };
      }
    } catch {
      // Try next model
    }
  }
  return null;
}

async function tryHfRouter(hfToken: string, prompt: string, negative: string): Promise<GeneratedProductImage | null> {
  if (!hfToken) return null;
  for (const model of HF_ROUTER_IMAGE_MODELS) {
    try {
      const res = await fetch(`https://router.huggingface.co/hf-inference/models/${model}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${hfToken}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(22_000),
        body: JSON.stringify({
          inputs: prompt,
          parameters: { negative_prompt: negative, width: 1024, height: 1024 }
        })
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 402) return null;
        continue;
      }
      const verified = toVerifiedBuffer(await res.arrayBuffer());
      if (verified) return { ...verified, model: `hf-${model}`, qualityTier: 'studio' };
    } catch {
      // Try next model
    }
  }
  return null;
}

async function trySpace(backend: HfSpaceBackend, prompt: string, negative: string, hfToken?: string): Promise<GeneratedProductImage | null> {
  const baseUrl = `https://${backend.host}.hf.space`;
  const authHeaders: Record<string, string> = hfToken ? { Authorization: `Bearer ${hfToken}` } : {};
  try {
    const submitRes = await fetch(`${baseUrl}/gradio_api/call/${backend.endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      signal: AbortSignal.timeout(9_000),
      body: JSON.stringify({ data: backend.buildArgs(prompt, negative) })
    });
    if (!submitRes.ok) return null;
    const { event_id } = (await submitRes.json()) as { event_id?: string };
    if (!event_id) return null;

    const sseRes = await fetch(
      `${baseUrl}/gradio_api/call/${backend.endpoint}/${encodeURIComponent(event_id)}`,
      { headers: authHeaders, signal: AbortSignal.timeout(20_000) }
    );
    if (!sseRes.ok) return null;
    const sseText = await sseRes.text();

    let fileUrl = '';
    for (const block of sseText.split('\n\n')) {
      let eventName = '';
      let dataLine = '';
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
      }
      if (eventName === 'complete' && dataLine) {
        const parsed = JSON.parse(dataLine) as unknown;
        const extractUrl = (node: unknown): string => {
          if (!node || typeof node !== 'object') return '';
          if (Array.isArray(node)) {
            for (const item of node) {
              const found = extractUrl(item);
              if (found) return found;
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
      }
    }
    if (!fileUrl) return null;
    const imgRes = await fetch(fileUrl, { cache: 'no-store', signal: AbortSignal.timeout(12_000) });
    if (!imgRes.ok) return null;
    const verified = toVerifiedBuffer(await imgRes.arrayBuffer());
    if (verified) return { ...verified, model: `hf-space-${backend.id}`, qualityTier: 'studio' };
  } catch {
    // Try next backend
  }
  return null;
}

async function tryPollinationsDraft(prompt: string): Promise<GeneratedProductImage | null> {
  try {
    const seed = Math.floor(Math.random() * 1_000_000);
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true&seed=${seed}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(18_000) });
    if (!res.ok) return null;
    const verified = toVerifiedBuffer(await res.arrayBuffer());
    if (verified) return { ...verified, model: 'pollinations-draft', qualityTier: 'draft' };
  } catch {
    // Ignore
  }
  return null;
}

export async function generateProductImageBuffer(input: {
  productName: string;
  storeName?: string;
  category?: string;
  description?: string;
  customPrompt?: string;
}): Promise<GeneratedProductImage | null> {
  const { prompt, negativePrompt } = await buildEnhancedProductPhotoPrompt({
    productName: input.productName,
    storeName: input.storeName,
    category: input.category,
    description: input.description,
    customPrompt: input.customPrompt,
    geminiApiKey: process.env.GEMINI_API_KEY
  });

  const openAiKey = process.env.OPENAI_API_KEY?.trim() || '';
  const pollKey = process.env.POLLINATIONS_API_KEY?.trim() || '';
  const cfAccount = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || '';
  const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim() || '';
  const hfToken = process.env.HF_TOKEN?.trim() || '';
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';

  if (geminiKey) {
    const res = await tryGemini(geminiKey, prompt);
    if (res) return res;
  }
  if (openAiKey) {
    const res = await tryOpenAi(openAiKey, prompt);
    if (res) return res;
  }
  if (pollKey) {
    const res = await tryPollinationsStudio(pollKey, prompt, negativePrompt);
    if (res) return res;
  }
  if (cfAccount && cfToken) {
    const res = await tryCloudflare(cfAccount, cfToken, prompt);
    if (res) return res;
  }
  if (hfToken) {
    const res = await tryHfRouter(hfToken, prompt, negativePrompt);
    if (res) return res;
  }
  for (const backend of HF_SOTA_SPACE_BACKENDS.slice(0, 2)) {
    const res = await trySpace(backend, prompt, negativePrompt, hfToken || undefined);
    if (res) return res;
  }
  return await tryPollinationsDraft(prompt);
}
