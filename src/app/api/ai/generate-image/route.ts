import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { SESSION_COOKIE, readSession } from '@/lib/session';

async function persistImageBuffer(
  buffer: ArrayBuffer,
  mimeType: string,
  productName: string
): Promise<string> {
  const safeName = productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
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

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required to generate product photos.' }, { status: 401 });
  }

  const ip = getClientIp(request);
  const burstLimit = checkRateLimit(`ai:image:10m:${session.email}:${ip}`, 10, 10 * 60 * 1000);
  if (!burstLimit.allowed) {
    return rateLimitResponse(burstLimit.retryAfterSeconds, 'Image generation limit reached. Wait a few minutes or upload a photo.');
  }
  const dailyLimit = checkRateLimit(`ai:image:24h:${session.email}`, 40, 24 * 60 * 60 * 1000);
  if (!dailyLimit.allowed) {
    return rateLimitResponse(dailyLimit.retryAfterSeconds, 'Daily AI image limit reached. Please upload photos directly.');
  }

  try {
    const body = (await request.json()) as {
      productName?: string;
      storeName?: string;
      category?: string;
      customPrompt?: string;
    };

    const productName = typeof body.productName === 'string' ? body.productName.trim().slice(0, 120) : '';
    if (!productName) {
      return NextResponse.json({ error: 'Product name is required to generate an image.' }, { status: 400 });
    }

    const customPrompt = typeof body.customPrompt === 'string' ? body.customPrompt.trim().slice(0, 400) : '';
    const safeCategory = typeof body.category === 'string' ? body.category.trim().slice(0, 60) : '';
    const prompt =
      customPrompt ||
      `Clean appetizing studio product photograph of homemade ${productName}${
        safeCategory ? ` (${safeCategory})` : ''
      }, artisanal warm lighting, aesthetic minimal background, sharp focus, square composition`;

    // Option 1: Cloudflare Workers AI (@cf/black-forest-labs/flux-1-schnell — ~$0.00063/img, 10,000 free neurons/day)
    const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const cfApiToken = process.env.CLOUDFLARE_API_TOKEN;
    if (cfAccountId && cfApiToken) {
      const cfRes = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfApiToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ prompt, steps: 4 })
        }
      );

      if (cfRes.ok) {
        const contentType = cfRes.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const cfJson = (await cfRes.json()) as { result?: { image?: string } };
          if (cfJson.result?.image) {
            const buf = Buffer.from(cfJson.result.image, 'base64');
            const url = await persistImageBuffer(
              buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
              'image/jpeg',
              productName
            );
            return NextResponse.json({ url, provider: 'cloudflare-flux' });
          }
        } else {
          const buf = await cfRes.arrayBuffer();
          const url = await persistImageBuffer(buf, contentType || 'image/png', productName);
          return NextResponse.json({ url, provider: 'cloudflare-flux' });
        }
      }
    }

    // Option 2: Pollinations Flux ($0 zero-key prototyping default)
    const encodedPrompt = encodeURIComponent(prompt);
    const seed = Math.floor(Math.random() * 100000);
    const pollUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=640&height=640&model=flux&seed=${seed}&nologo=true`;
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

    const url = await persistImageBuffer(imgBuffer, mimeType, productName);
    return NextResponse.json({ url, provider: 'pollinations-flux' });
  } catch (error) {
    console.error('AI image generation error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate image.' },
      { status: 500 }
    );
  }
}
