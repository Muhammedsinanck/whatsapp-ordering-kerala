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

let geminiImageCooldownUntil = 0;

async function tryGeminiNativeImage(apiKey: string, prompt: string): Promise<{ buffer: ArrayBuffer; mimeType: string; model: string } | null> {
  if (Date.now() < geminiImageCooldownUntil) return null;
  const model = 'gemini-2.5-flash-image';
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ['IMAGE', 'TEXT']
          }
        })
      }
    );
    if (!res.ok) {
      if (res.status === 429 || res.status === 404 || res.status === 403) {
        geminiImageCooldownUntil = Date.now() + 10 * 60 * 1000;
      }
      return null;
    }
    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts as Array<{ inlineData?: { mimeType?: string; data?: string } }> | undefined;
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
    // Fall back seamlessly
  }
  return null;
}

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required to generate product photos.' }, { status: 401 });
  }

  const ip = getClientIp(request);
  const burstLimit = checkRateLimit(`ai:image:10m:${session.email}:${ip}`, 12, 10 * 60 * 1000);
  if (!burstLimit.allowed) {
    return rateLimitResponse(
      burstLimit.retryAfterSeconds,
      'Image generation limit reached. Wait a few minutes or upload a photo.'
    );
  }
  const dailyLimit = checkRateLimit(`ai:image:24h:${session.email}`, 40, 24 * 60 * 60 * 1000);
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

    const storeSlug =
      typeof body.storeSlug === 'string' ? body.storeSlug.trim().slice(0, 100) : undefined;
    const customPrompt =
      typeof body.customPrompt === 'string' ? body.customPrompt.trim().slice(0, 400) : '';
    const safeCategory =
      typeof body.category === 'string' ? body.category.trim().slice(0, 60) : '';

    const geminiKey = process.env.GEMINI_API_KEY || '';
    const { prompt, enhancedBy } = await buildEnhancedProductPhotoPrompt({
      productName,
      category: safeCategory,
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
        model: modelName || (provider === 'cloudflare-flux' ? '@cf/black-forest-labs/flux-1-schnell' : 'pollinations-flux'),
        keySource: provider === 'cloudflare-flux' ? 'platform' : 'free',
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        imageCount: 1,
        latencyMs: Date.now() - requestStartMs
      }).catch(() => {});
      return NextResponse.json({ url, provider, enhancedBy });
    };

    // Option 1: Gemini Native Image Generation (best accuracy for complex ethnic/regional Indian foods like Unnakaya)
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

    // Option 2: Cloudflare Workers AI (@cf/black-forest-labs/flux-1-schnell)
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
          body: JSON.stringify({ prompt, steps: 6 })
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

    // Option 3: Pollinations Flux with high-res + prompt enhancement
    const encodedPrompt = encodeURIComponent(prompt);
    const seed = Math.floor(Math.random() * 100000);
    const pollUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=800&height=800&model=flux&enhance=true&seed=${seed}&nologo=true`;
    const pollRes = await fetch(pollUrl, { cache: 'no-store' });

    if (!pollRes.ok) {
      return NextResponse.json(
        { error: `Image generator returned ${pollRes.status}. You can still upload a photo directly.` },
        { status: 502 }
      );
    }

    const mimeType = pollRes.headers.get('content-type') || 'image/jpeg';
    const imgBuffer = await pollRes.arrayBuffer();
    if (!imgBuffer.byteLength) {
      return NextResponse.json({ error: 'Generated image was empty. Please retry.' }, { status: 502 });
    }

    return await finishImageResponse(imgBuffer, mimeType, 'pollinations-flux');
  } catch (error) {
    console.error('AI image generation error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate image.' },
      { status: 500 }
    );
  }
}
