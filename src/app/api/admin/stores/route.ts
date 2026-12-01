import { NextRequest, NextResponse } from 'next/server';
import { getAllStores, deleteStore, getAllUsers, saveStore, withStoreWrite } from '@/lib/db';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import { normalizePhone } from '@/lib/commerce';
import { TEMPLATES } from '@/lib/templates';
import type { Product, Store, TemplateId } from '@/types';
import type { SupportedLanguage } from '@/lib/i18n';

function checkAdminAuth(request: NextRequest): boolean {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  return session?.role === 'admin' && isAdminEmail(session.email);
}

const VALID_LOCALES = new Set<SupportedLanguage>(['en', 'ml', 'hi', 'ar']);

export async function GET(request: NextRequest) {
  if (!checkAdminAuth(request)) {
    return NextResponse.json(
      { error: 'Admin access is restricted to approved accounts.' },
      { status: 403 }
    );
  }

  const stores = (await getAllStores()).filter((store) => !store.closed);
  const users = await getAllUsers();

  const totalProducts = stores.reduce((sum, s) => sum + (s.products?.length || 0), 0);
  const uniqueOwners = new Set(stores.map((s) => s.ownerEmail.toLowerCase())).size;

  return NextResponse.json({
    stats: {
      totalStores: stores.length,
      totalProducts,
      totalSellers: uniqueOwners,
      totalUsers: users.length,
      hasBlobStorage: Boolean(!process.env.KADALINK_DATA_DIR && process.env.BLOB_READ_WRITE_TOKEN)
    },
    stores,
    users: users.map(({ password: _password, onboardingDraft: _draft, ...safe }) => safe)
  });
}

export async function PATCH(request: NextRequest) {
  if (!checkAdminAuth(request)) {
    return NextResponse.json(
      { error: 'Admin access is restricted to approved accounts.' },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      storeId?: string;
      updates?: Partial<Store>;
    };

    const storeId = body.storeId?.trim();
    const updates = body.updates;

    if (!storeId || !updates) {
      return NextResponse.json({ error: 'storeId and updates are required.' }, { status: 400 });
    }

    return await withStoreWrite(async () => {
      const stores = await getAllStores();
      const target = stores.find((s) => !s.closed && (s.id === storeId || s.slug === storeId));

      if (!target) {
        return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
      }

      const nextName = typeof updates.name === 'string' ? updates.name.trim() : target.name;
      if (!nextName || nextName.length > 100) {
        return NextResponse.json({ error: 'Enter a valid store name (1–100 characters).' }, { status: 400 });
      }

      const nextOwnerEmail =
        typeof updates.ownerEmail === 'string' ? updates.ownerEmail.trim().toLowerCase() : target.ownerEmail;
      if (!nextOwnerEmail || !nextOwnerEmail.includes('@')) {
        return NextResponse.json({ error: 'Enter a valid owner email address.' }, { status: 400 });
      }

      const nextOwnerName =
        typeof updates.ownerName === 'string' ? updates.ownerName.trim() || nextOwnerEmail : target.ownerName;

      const nextPhone =
        typeof updates.whatsappNumber === 'string'
          ? normalizePhone(updates.whatsappNumber)
          : target.whatsappNumber;
      if (!nextPhone) {
        return NextResponse.json(
          { error: 'Enter a valid business WhatsApp number including country code.' },
          { status: 400 }
        );
      }

      const nextTemplateId: TemplateId =
        updates.templateId && updates.templateId in TEMPLATES ? updates.templateId : target.templateId;

      const nextLocale: SupportedLanguage | undefined =
        updates.locale && VALID_LOCALES.has(updates.locale) ? updates.locale : target.locale;

      let nextProducts: Product[] = target.products || [];
      if (Array.isArray(updates.products)) {
        nextProducts = updates.products.map((p, idx) => {
          const pName = typeof p.name === 'string' ? p.name.trim() : '';
          const pPrice = Number(p.price);
          if (!pName || !Number.isFinite(pPrice) || pPrice <= 0) {
            throw new Error(`Invalid product details at item #${idx + 1}`);
          }
          return {
            id: p.id || `prod-${Date.now()}-${idx}`,
            name: pName,
            description: typeof p.description === 'string' ? p.description.trim() : '',
            price: pPrice,
            unit: typeof p.unit === 'string' && p.unit.trim() ? p.unit.trim() : 'Piece',
            imageUrl:
              typeof p.imageUrl === 'string' && p.imageUrl.trim()
                ? p.imageUrl.trim()
                : 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=600&auto=format&fit=crop&q=80',
            inStock: p.inStock !== false,
            category: typeof p.category === 'string' && p.category.trim() ? p.category.trim() : 'General'
          };
        });
      }

      const updatedStore: Store = {
        ...target,
        name: nextName,
        ownerEmail: nextOwnerEmail,
        ownerName: nextOwnerName,
        whatsappNumber: nextPhone,
        tagline: typeof updates.tagline === 'string' ? updates.tagline.trim() : target.tagline,
        description: typeof updates.description === 'string' ? updates.description.trim() : target.description,
        country: typeof updates.country === 'string' && updates.country.trim() ? updates.country.trim() : target.country,
        currency:
          typeof updates.currency === 'string' && updates.currency.trim()
            ? updates.currency.trim().toUpperCase()
            : target.currency,
        templateId: nextTemplateId,
        locale: nextLocale,
        deliverySettings: updates.deliverySettings || target.deliverySettings,
        products: nextProducts,
        updatedAt: new Date().toISOString()
      };

      const saved = await saveStore(updatedStore);
      return NextResponse.json({
        success: true,
        message: `Updated store "${saved.name}"`,
        store: saved
      });
    });
  } catch (error) {
    console.error('Admin store update error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update store.' },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!checkAdminAuth(request)) {
    return NextResponse.json(
      { error: 'Admin access is restricted to approved accounts.' },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const storeId = searchParams.get('id');

  if (!storeId) {
    return NextResponse.json({ error: 'Store ID is required' }, { status: 400 });
  }

  const success = await withStoreWrite(() => deleteStore(storeId));
  if (!success) {
    return NextResponse.json({ error: 'Store not found or could not be deleted' }, { status: 404 });
  }

  return NextResponse.json({ success: true, message: 'Store successfully removed by admin' });
}
