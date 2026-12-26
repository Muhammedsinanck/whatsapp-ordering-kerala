import { NextRequest, NextResponse } from 'next/server';
import { getAllStores, deleteStore, getAllUsers, saveStore, withStoreWrite } from '@/lib/db';
import { getAllStoreReports, summarizeStoreReports } from '@/lib/reports-db';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import { normalizePhone } from '@/lib/commerce';
import { TEMPLATES } from '@/lib/templates';
import type { Product, Store, TemplateId } from '@/types';
import type { SupportedLanguage } from '@/lib/i18n';

function getAdminSession(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (session?.role === 'admin' && isAdminEmail(session.email)) return session;
  return null;
}

function checkAdminAuth(request: NextRequest): boolean {
  return Boolean(getAdminSession(request));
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
  const reports = await getAllStoreReports();
  const reportSummary = summarizeStoreReports(reports);

  const totalProducts = stores.reduce((sum, s) => sum + (s.products?.length || 0), 0);
  const uniqueOwners = new Set(stores.map((s) => s.ownerEmail.toLowerCase())).size;
  const suspendedStores = stores.filter((s) => Boolean(s.suspended)).length;

  return NextResponse.json({
    stats: {
      totalStores: stores.length,
      totalProducts,
      totalSellers: uniqueOwners,
      totalUsers: users.length,
      suspendedStores,
      totalReports: reportSummary.totalReports,
      reportedStores: reportSummary.reportedStores,
      hasBlobStorage: Boolean(!process.env.KADALINK_DATA_DIR && process.env.BLOB_READ_WRITE_TOKEN)
    },
    stores,
    users: users.map(({ password: _password, onboardingDraft: _draft, ...safe }) => safe),
    reports,
    reportCountsByStoreId: reportSummary.countByStoreId,
    reportsByStoreId: reportSummary.reportsByStoreId
  });
}

export async function PATCH(request: NextRequest) {
  const adminSession = getAdminSession(request);
  if (!adminSession) {
    return NextResponse.json(
      { error: 'Admin access is restricted to approved accounts.' },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      storeId?: string;
      action?: 'suspend' | 'unsuspend';
      reason?: string;
      updates?: Partial<Store>;
    };

    const storeId = body.storeId?.trim();
    const action = body.action;
    const updates = body.updates;

    if (!storeId || (!action && !updates)) {
      return NextResponse.json({ error: 'storeId and action or updates are required.' }, { status: 400 });
    }

    return await withStoreWrite(async () => {
      const stores = await getAllStores();
      const target = stores.find((s) => !s.closed && (s.id === storeId || s.slug === storeId));

      if (!target) {
        return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
      }

      if (action === 'suspend') {
        const cleanReason =
          typeof body.reason === 'string' && body.reason.trim()
            ? body.reason.trim().slice(0, 300)
            : 'Suspended by KadaLink Trust & Safety';
        const saved = await saveStore({
          ...target,
          suspended: true,
          suspendedAt: new Date().toISOString(),
          suspendedReason: cleanReason,
          suspendedBy: adminSession.email,
          updatedAt: new Date().toISOString()
        });
        return NextResponse.json({
          success: true,
          message: `Suspended store "${saved.name}"`,
          store: saved
        });
      }

      if (action === 'unsuspend') {
        const saved = await saveStore({
          ...target,
          suspended: false,
          suspendedAt: undefined,
          suspendedReason: undefined,
          suspendedBy: undefined,
          updatedAt: new Date().toISOString()
        });
        return NextResponse.json({
          success: true,
          message: `Restored store "${saved.name}"`,
          store: saved
        });
      }

      if (!updates) {
        return NextResponse.json({ error: 'updates are required.' }, { status: 400 });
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
