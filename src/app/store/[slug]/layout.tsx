import type { Metadata } from 'next';
import { getStoreBySlug } from '@/lib/db';
import { resolvePublicOrigin } from '@/lib/share-store';

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const store = await getStoreBySlug(slug).catch(() => null);
  if (!store || store.closed) {
    return {
      title: 'Storefront | KadaLink',
      description: 'Browse items and order directly on WhatsApp.'
    };
  }

  const origin = resolvePublicOrigin(process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');
  const title = `${store.name} | Order on WhatsApp`;
  const description =
    store.tagline?.trim() ||
    store.description?.trim() ||
    `Browse ${store.products.length} item${store.products.length === 1 ? '' : 's'} from ${store.name} and order directly on WhatsApp.`;
  const rawImg = store.products.find((p) => p.imageUrl && !p.imageUrl.startsWith('data:'))?.imageUrl;
  const ogImage = rawImg
    ? rawImg.startsWith('http')
      ? rawImg
      : `${origin}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`
    : undefined;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${origin}/store/${store.slug}`,
      type: 'website',
      ...(ogImage ? { images: [{ url: ogImage, alt: store.name }] } : {})
    },
    twitter: {
      card: ogImage ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(ogImage ? { images: [ogImage] } : {})
    }
  };
}

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return children;
}
