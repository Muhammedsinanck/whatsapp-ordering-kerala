import McpPhotoUploadClient from '@/components/McpPhotoUploadClient';
import { isAdminEmail } from '@/lib/accounts';
import { getStoreBySlug } from '@/lib/db';
import { verifyMediaUploadToken } from '@/lib/media-db';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function McpUploadPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const rawToken = sp.token;
  const token = typeof rawToken === 'string' ? rawToken.trim() : Array.isArray(rawToken) ? (rawToken[0] || '').trim() : '';
  const payload = verifyMediaUploadToken(token);

  if (!payload) {
    return <McpPhotoUploadClient valid={false} />;
  }

  const store = await getStoreBySlug(payload.storeSlug);
  const isOwner = store?.ownerEmail.toLowerCase() === payload.email.toLowerCase();
  const isAdmin = payload.role === 'admin' && isAdminEmail(payload.email);
  if (!store || store.closed || (!isOwner && !isAdmin)) {
    return <McpPhotoUploadClient valid={false} />;
  }

  return (
    <McpPhotoUploadClient
      valid
      token={token}
      storeName={store.name}
      storeSlug={store.slug}
      currency={store.currency || 'INR'}
      requestedProductIds={payload.productIds || []}
      products={store.products.map((p) => ({
        id: p.id,
        name: p.name,
        price: p.price,
        unit: p.unit || '',
        imageUrl: p.imageUrl || ''
      }))}
    />
  );
}
