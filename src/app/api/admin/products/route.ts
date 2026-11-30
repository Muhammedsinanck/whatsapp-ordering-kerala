import { NextRequest, NextResponse } from 'next/server';
import { getAllStores, saveStore, withStoreWrite } from '@/lib/db';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import { Product } from '@/types';

function checkAdminAuth(request: NextRequest): boolean {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  return session?.role === 'admin' && isAdminEmail(session.email);
}

export async function POST(request: NextRequest) {
  if (!checkAdminAuth(request)) {
    return NextResponse.json(
      { error: 'Admin access is restricted to approved accounts.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { storeId, product } = body as { storeId: string; product: Partial<Product> };

    if (!storeId) {
      return NextResponse.json({ error: 'Target storeId is required' }, { status: 400 });
    }

    const name = product?.name?.trim();
    const price = Number(product?.price);
    if (!product || !name || !Number.isFinite(price) || price <= 0) {
      return NextResponse.json({ error: 'Product name and price are required' }, { status: 400 });
    }

    return await withStoreWrite(async () => {
      const stores = await getAllStores();
      const targetStore = stores.find((s) => !s.closed && (s.id === storeId || s.slug === storeId));

      if (!targetStore) {
        return NextResponse.json({ error: 'Target store not found' }, { status: 404 });
      }

      const newProduct: Product = {
        id: product.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        description: product.description?.trim() || '',
        price,
        unit: product.unit?.trim() || 'Piece',
        imageUrl: product.imageUrl || 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=600&auto=format&fit=crop&q=80',
        inStock: product.inStock !== false,
        category: product.category?.trim() || 'General'
      };

      const updatedStore = {
        ...targetStore,
        products: [newProduct, ...(targetStore.products || [])],
        updatedAt: new Date().toISOString()
      };

      await saveStore(updatedStore);

      return NextResponse.json({
        success: true,
        message: `Product added to ${targetStore.name}`,
        product: newProduct,
        store: updatedStore
      });
    });
  } catch (error) {
    console.error('Admin product add error:', error);
    return NextResponse.json({ error: 'Failed to add product' }, { status: 500 });
  }
}
