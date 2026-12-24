import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { sniffImageMime } from '@/lib/vault';
import { BLOB_WRITE_TIMEOUT_MS, isBlobAvailable, reportBlobFailure, withBlobTimeout } from '@/lib/blob-health';
import { isPostgresAvailable } from '@/lib/postgres';
import { MAX_MEDIA_BYTES, saveMediaAsset } from '@/lib/media-db';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Sign in to add a picture.' }, { status: 401 });
  }

  const limit = checkRateLimit(`upload:${session.email}:${getClientIp(request)}`, 25, 10 * 60 * 1000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, 'Upload limit reached. Please wait a few minutes.');
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided in form data' }, { status: 400 });
    }

    if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Choose a JPG, PNG, WebP, or GIF picture under 5 MB.' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const verifiedMime = sniffImageMime(buffer);
    if (!verifiedMime) {
      return NextResponse.json({ error: 'Invalid image file. Upload a real JPG, PNG, WebP, or GIF image.' }, { status: 400 });
    }

    const ext = MIME_TO_EXT[verifiedMime] || 'jpg';
    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9-]/g, '_').slice(0, 48) || 'item';
    const filename = `uploads/products/${Date.now()}-${baseName}.${ext}`;

    // 1. Primary: Neon Postgres media storage (returns permanent cached /api/media/<id> URL)
    if (isPostgresAvailable() && buffer.length <= MAX_MEDIA_BYTES) {
      try {
        const asset = await saveMediaAsset({
          ownerEmail: session.email,
          buffer,
          filename: `${baseName}.${ext}`
        });
        return NextResponse.json({ url: asset.path });
      } catch (pgErr) {
        console.warn('Postgres media save failed, trying fallback:', pgErr);
      }
    }

    // 2. If Vercel Blob is healthy, upload to cloud (circuit breaker + timeout skip a suspended / slow store)
    if (isBlobAvailable()) {
      try {
        const blob = await withBlobTimeout(
          put(filename, buffer, {
            access: 'public',
            contentType: verifiedMime,
            addRandomSuffix: true
          }),
          'photo upload',
          BLOB_WRITE_TIMEOUT_MS * 2
        );
        return NextResponse.json({ url: blob.url });
      } catch (blobErr) {
        reportBlobFailure('photo upload', blobErr);
      }
    }

    // 2. Fallback: Convert buffer to data URL so image works in all environments
    const base64Data = buffer.toString('base64');
    const dataUrl = `data:${verifiedMime};base64,${base64Data}`;

    return NextResponse.json({ url: dataUrl });
  } catch (error) {
    console.error('File upload error:', error);
    return NextResponse.json({ error: 'Failed to process file upload' }, { status: 500 });
  }
}
