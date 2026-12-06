import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { buildEnhancedProductPhotoPrompt } from '@/lib/ai-image-prompt';
import { recordAiUsageEvent } from '@/lib/ai-usage';

async function persistImageBuffer(
  buffer: ArrayBuffer,
  mimeType: string,
  productName: string
): Promise<string> {
  const safeName =
    productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
  const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
  const filename = `uploads/ai-products/${Date.now()}-${safeName}.${ext}`;

  if (!process.env.KADALINK_DATA_DIR && process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const blob = await put(filename, Buffer.from(buffer), {
        access: 'public',
        contentType: mimeType,
        addRandomSuffix: true
      });
      return blob.url;
    } catch (err) {
      console.warn('Blob store failed for AI image, falling back to data URL:', err);
    }
  }

  return `data:${mimeType};base64,${Buffer.from(buffer).toString('base64')}`;
}

const geminiModelCooldownUntil = new Map<string, number>();

async function tryGeminiNativeImage(
  apiKey: string,
  prompt: string
): Promise<{ buffer: ArrayBuffer; mimeType: string; model: string } | null> {
  const models = ['gemini-3.1-flash-image', 'gemini-2.5-flash-image', 'gemini-3-pro-image'];
  for (const model of models) {
    const cooldown = geminiModelCooldownUntil.get(model) || 0;
    if (Date.now() < cooldown) continue;
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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
        if ([403, 404, 429].includes(res.status)) {
          geminiModelCooldownUntil.set(model, Date.now() + 10 * 60 * 1000);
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

async function fetchPollinationsWithRetry(prompt: string): Promise<{
  buffer: ArrayBuffer;
  mimeType: string;
} | null> {
  const pollKey = process.env.POLLINATIONS_API_KEY?.trim();
  const encodedPrompt = encodeURIComponent(prompt);
  const attempts = [0, 1400, 3000];

  for (let i = 0; i < attempts.length; i++) {
    if (attempts[i] > 0) {
      await new Promise((r) => setTimeout(r, attempts[i]));
    }
    const seed = Math.floor(Math.random() * 900_000) + 100_000;
    // CRITICAL: enhance=false keeps our ecommerce studio prompt intact instead of rewriting into abstract blobs!
    const url = pollKey
      ? `https://gen.pollinations.ai/image/${encodedPrompt}?width=1024&height=1024&model=flux&seed=${seed}&nologo=true`
      : `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1024&height=1024&model=flux&enhance=false&seed=${seed}&nologo=true`;

    try {
      const headers: Record<string, string> = {};
      if (pollKey) headers.Authorization = `Bearer ${pollKey}`;
      const res = await fetch(url, { cache: 'no-store', headers });
      if (res.ok) {
        const ct = res.headers.get('content-type') || 'image/jpeg';
        if (ct.startsWith('image/')) {
          const buf = await res.arrayBuffer();
          if (buf.byteLength > 4000) {
            return { buffer: buf, mimeType: ct };
          }
        }
      }
      if (![402, 429, 502, 503, 504].includes(res.status)) {
        break;
      }
    } catch {
      // Retry on transient error
    }
  }

  return null;
}

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required to generate product photos.' }, { status: 401 });
  }

  const ip = getClientIp(request);
  const burstLimit = checkRateLimit(`ai:image:10m:${session.email}:${ip}`, 16, 10 * 60 * 1000);
  if (!burstLimit.allowed) {
    return rateLimitResponse(
      burstLimit.retryAfterSeconds,
      'Image generation limit reached. Wait a few minutes or upload a photo.'
    );
  }
  const dailyLimit = checkRateLimit(`ai:image:24h:${session.email}`, 60, 24 * 60 * 60 * 1000);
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
      storeName?: string;
      storeSlug?: string;
      category?: string;
      description?: string;
      customPrompt?: string;
    };

    const productName =
      typeof body.productName === 'string' ? body.productName.trim().slice(0, 120) : '';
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

    const geminiKey = process.env.GEMINI_API_KEY || '';
    const { prompt, enhancedBy } = await buildEnhancedProductPhotoPrompt({
      productName,
      storeName,
      category: safeCategory,
      description: safeDescription,
      customPrompt,
      geminiApiKey: geminiKey
    });

    const finishImageResponse = async (
      buffer: ArrayBuffer,
      mimeType: string,
      provider: 'cloudflare-flux' | 'pollinations-flux',
      modelName?: string
    ) => {
      const url = await persistImageBuffer(buffer, mimeType, productName);
      await recordAiUsageEvent({
        userEmail: session.email,
        storeSlug,
        kind: 'image',
        provider,
        model:
          modelName ||
          (provider === 'cloudflare-flux' ? '@cf/black-forest-labs/flux-1-schnell' : 'flux-1024-studio'),
        keySource: provider === 'cloudflare-flux' ? 'platform' : 'free',
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        imageCount: 1,
        latencyMs: Date.now() - requestStartMs
      }).catch(() => {});
      return NextResponse.json({ url, provider, enhancedBy });
    };

    // Tier 1: Gemini Native Image Generation (when billed/custom quota allows)
    if (geminiKey) {
      const gemImg = await tryGeminiNativeImage(geminiKey, prompt);
      if (gemImg) {
        const url = await persistImageBuffer(gemImg.buffer, gemImg.mimeType, productName);
        await recordAiUsageEvent({
          userEmail: session.email,
          storeSlug,
          kind: 'image',
          provider: 'gemini',
          model: gemImg.model,
          keySource: 'platform',
          promptTokens: 120,
          completionTokens: 1290,
          totalTokens: 1410,
          imageCount: 1,
          latencyMs: Date.now() - requestStartMs
        }).catch(() => {});
        return NextResponse.json({ url, provider: 'gemini-image', enhancedBy });
      }
    }

    // Tier 2: Cloudflare Workers AI (@cf/black-forest-labs/flux-1-schnell)
    const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const cfApiToken = process.env.CLOUDFLARE_API_TOKEN;
    if (cfAccountId && cfApiToken) {
      const cfRes = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
          cfAccountId
        )}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfApiToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ prompt, steps: 8 })
        }
      );

      if (cfRes.ok) {
        const contentType = cfRes.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const cfJson = (await cfRes.json()) as { result?: { image?: string } };
          if (cfJson.result?.image) {
            const buf = Buffer.from(cfJson.result.image, 'base64');
            return await finishImageResponse(
              buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
              'image/jpeg',
              'cloudflare-flux'
            );
          }
        } else {
          const buf = await cfRes.arrayBuffer();
          return await finishImageResponse(buf, contentType || 'image/png', 'cloudflare-flux');
        }
      }
    }

    // Tier 3: HuggingFace Free Router (FLUX.1-schnell) if token is configured
    const hfToken = process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY;
    if (hfToken) {
      try {
        const hfRes = await fetch(
          'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${hfToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ inputs: prompt })
          }
        );
        if (hfRes.ok) {
          const hfMime = hfRes.headers.get('content-type') || 'image/jpeg';
          const buf = await hfRes.arrayBuffer();
          if (buf.byteLength > 4000) {
            return await finishImageResponse(buf, hfMime, 'cloudflare-flux', 'hf-flux-1-schnell');
          }
        }
      } catch {
        // Fall through smoothly
      }
    }

    // Tier 4: High-Res 1024x1024 Flux with enhance=false & backoff retry
    const pollResult = await fetchPollinationsWithRetry(prompt);
    if (pollResult) {
      return await finishImageResponse(pollResult.buffer, pollResult.mimeType, 'pollinations-flux');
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
