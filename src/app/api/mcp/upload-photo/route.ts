import { NextRequest, NextResponse } from 'next/server';
import { isAdminEmail } from '@/lib/accounts';
import { getStoreBySlug, saveStore, withStoreWrite } from '@/lib/db';
import { MAX_MEDIA_BYTES, saveMediaAsset, verifyMediaUploadToken } from '@/lib/media-db';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { sniffImageMime } from '@/lib/vault';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`mcp-upload:${ip}`, 40, 10 * 60 * 1000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, 'Too many uploads. Please wait a moment.');
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid upload form data.' }, { status: 400 });
  }

  const token = String(formData.get('token') || '').trim();
  const payload = verifyMediaUploadToken(token);
  if (!payload) {
    return NextResponse.json({ error: 'Upload link is invalid or expired.' }, { status: 401 });
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_MEDIA_BYTES) {
    return NextResponse.json({ error: 'Choose a JPG, PNG, WebP, or GIF image under 4 MB.' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!sniffImageMime(buffer)) {
    return NextResponse.json({ error: 'File must be a valid JPG, PNG, WebP, or GIF image.' }, { status: 400 });
  }

  const target = String(formData.get('target') || 'product').trim();
  const productId = String(formData.get('productId') || '').trim();

  try {
    return await withStoreWrite(async () => {
      const store = await getStoreBySlug(payload.storeSlug);
      const isOwner = store?.ownerEmail.toLowerCase() === payload.email.toLowerCase();
      const isAdmin = payload.role === 'admin' && isAdminEmail(payload.email);
      if (!store || store.closed || (!isOwner && !isAdmin)) {
        return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
      }

      const asset = await saveMediaAsset({
        ownerEmail: store.ownerEmail,
        buffer,
        filename: file.name || 'product-image'
      });

      if (target === 'logo') {
        await saveStore({ ...store, logoUrl: asset.path });
        return NextResponse.json({ ok: true, imageUrl: asset.path, target: 'logo' });
      }
      if (target === 'banner') {
        await saveStore({ ...store, bannerUrl: asset.path });
        return NextResponse.json({ ok: true, imageUrl: asset.path, target: 'banner' });
      }

      const idx = store.products.findIndex((p) => p.id === productId);
      if (idx < 0) {
        return NextResponse.json({ error: 'Product not found in this store.' }, { status: 404 });
      }

      const nextProducts = [...store.products];
      nextProducts[idx] = { ...nextProducts[idx], imageUrl: asset.path };
      await saveStore({ ...store, products: nextProducts });

      return NextResponse.json({
        ok: true,
        imageUrl: asset.path,
        productId: nextProducts[idx].id,
        mediaId: asset.id
      });
    });
  } catch (err) {
    console.error('MCP photo upload failed:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to upload photo.' },
      { status: 500 }
    );
  }
}
