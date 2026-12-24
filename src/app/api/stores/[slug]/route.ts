import { NextRequest, NextResponse } from 'next/server';
import { deleteStore, getStoreBySlug, saveStore, withStoreWrite } from '@/lib/db';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import { normalizePhone } from '@/lib/commerce';
import { TEMPLATES } from '@/lib/templates';
import { sanitizeImageUrl } from '@/lib/vault';
import type { Product, Store, StoreDeliverySettings, TemplateId } from '@/types';
import type { SupportedLanguage } from '@/lib/i18n';

type Context = { params: Promise<{ slug: string }> };
const missing = () => NextResponse.json({ error: 'Store not found.' }, { status: 404 });
const VALID_LOCALES = new Set<SupportedLanguage>(['en', 'ml', 'hi', 'ar']);

function canManageStore(store: Store, session: { email: string; role: 'admin' | 'seller' } | null): boolean {
  if (!session) return false;
  return (
    store.ownerEmail.toLowerCase() === session.email.toLowerCase() ||
    (session.role === 'admin' && isAdminEmail(session.email))
  );
}

function sanitizeProducts(input: unknown, fallback: Product[]): Product[] {
  if (!Array.isArray(input)) return fallback;
  const cleaned: Product[] = [];
  for (const [idx, item] of input.slice(0, 200).entries()) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Partial<Product>;
    const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 100) : '';
    const price = Number(raw.price);
    if (!name || !Number.isFinite(price) || price <= 0 || price > 100_000_000) continue;
    cleaned.push({
      id:
        typeof raw.id === 'string' && raw.id.trim()
          ? raw.id.trim().slice(0, 80)
          : `prod-${Date.now()}-${idx}`,
      name,
      description: typeof raw.description === 'string' ? raw.description.trim().slice(0, 500) : '',
      price,
      unit: typeof raw.unit === 'string' ? raw.unit.trim().slice(0, 40) : '',
      imageUrl: sanitizeImageUrl(raw.imageUrl, ''),
      inStock: raw.inStock !== false,
      category: typeof raw.category === 'string' ? raw.category.trim().slice(0, 60) : '',
    });
  }
  return cleaned;
}

function sanitizeDeliverySettings(input: unknown, fallback: StoreDeliverySettings): StoreDeliverySettings {
  if (!input || typeof input !== 'object') return fallback;
  const raw = input as Partial<StoreDeliverySettings>;
  const method = raw.method && ['delivery', 'pickup', 'both'].includes(raw.method) ? raw.method : fallback.method;
  const feeMode = raw.feeMode && ['flat', 'free', 'chat'].includes(raw.feeMode) ? raw.feeMode : fallback.feeMode;
  const flatFee = Number.isFinite(Number(raw.flatFee)) && Number(raw.flatFee) >= 0 ? Number(raw.flatFee) : fallback.flatFee;
  const freeAboveThreshold =
    Number.isFinite(Number(raw.freeAboveThreshold)) && Number(raw.freeAboveThreshold) >= 0
      ? Number(raw.freeAboveThreshold)
      : fallback.freeAboveThreshold;
  const paymentMethods = Array.isArray(raw.paymentMethods)
    ? raw.paymentMethods.filter(
        (m): m is 'upi' | 'cod' | 'chat' => typeof m === 'string' && ['upi', 'cod', 'chat'].includes(m)
      )
    : fallback.paymentMethods;

  return {
    ...fallback,
    method,
    feeMode,
    flatFee,
    freeAboveThreshold,
    paymentMethods: paymentMethods && paymentMethods.length > 0 ? paymentMethods : fallback.paymentMethods,
    deliveryNotes: typeof raw.deliveryNotes === 'string' ? raw.deliveryNotes.trim().slice(0, 400) : fallback.deliveryNotes,
  };
}

export async function GET(request: NextRequest, { params }: Context) {
  const store = await getStoreBySlug((await params).slug);
  if (!store || store.closed) return missing();
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  const canManage = canManageStore(store, session);
  const { ownerEmail: _owner, ownerAvatar: _avatar, ...publicStore } = store;
  return NextResponse.json({ ...publicStore, canManage });
}

export async function PUT(request: NextRequest, { params }: Context) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: 'Sign in to edit this store.' }, { status: 401 });
  try {
    const { slug } = await params;
    const body = await request.json() as Store;
    return await withStoreWrite(async () => {
      const store = await getStoreBySlug(slug);
      if (!store || store.closed || !canManageStore(store, session)) return missing();
      const name = typeof body.name === 'string' ? body.name.trim() : store.name;
      const phone = typeof body.whatsappNumber === 'string' ? normalizePhone(body.whatsappNumber) : store.whatsappNumber;
      if (!name || name.length > 100 || !phone) {
        return NextResponse.json({ error: 'Enter a store name and a valid business WhatsApp number including the country code.' }, { status: 400 });
      }
      const nextTemplateId: TemplateId =
        body.templateId && body.templateId in TEMPLATES ? body.templateId : store.templateId;
      const nextLocale: SupportedLanguage =
        body.locale && VALID_LOCALES.has(body.locale) ? body.locale : (store.locale || 'en');
      const nextCountry =
        typeof body.country === 'string' && /^[A-Z]{2}$/i.test(body.country.trim())
          ? body.country.trim().toUpperCase()
          : store.country;
      const nextCurrency =
        typeof body.currency === 'string' && /^[A-Z]{3}$/i.test(body.currency.trim())
          ? body.currency.trim().toUpperCase()
          : store.currency;
      const nextUpiId =
        typeof body.upiId === 'string' ? body.upiId.trim().slice(0, 120) : store.upiId;
      const nextUpiName =
        typeof body.upiName === 'string' ? body.upiName.trim().slice(0, 100) : store.upiName;

      const updated = await saveStore({
        ...store,
        name,
        whatsappNumber: phone,
        description:
          typeof body.description === 'string' ? body.description.trim().slice(0, 1000) : store.description,
        tagline: typeof body.tagline === 'string' ? body.tagline.trim().slice(0, 160) : store.tagline,
        logoUrl: body.logoUrl !== undefined ? sanitizeImageUrl(body.logoUrl, '') : store.logoUrl,
        bannerUrl: body.bannerUrl !== undefined ? sanitizeImageUrl(body.bannerUrl, '') : store.bannerUrl,
        templateId: nextTemplateId,
        locale: nextLocale,
        country: nextCountry,
        currency: nextCurrency,
        upiId: nextUpiId,
        upiName: nextUpiName,
        deliverySettings: sanitizeDeliverySettings(body.deliverySettings, store.deliverySettings),
        products: sanitizeProducts(body.products, store.products)
      });
      return NextResponse.json(updated);
    });
  } catch (error) {
    console.error('Store update failed:', error);
    return NextResponse.json({ error: 'Could not save your changes.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: 'Sign in to close this store.' }, { status: 401 });
  const { slug } = await params;
  return withStoreWrite(async () => {
    const store = await getStoreBySlug(slug);
    if (!store || store.closed || !canManageStore(store, session)) return missing();
    return NextResponse.json({ success: await deleteStore(store.id) });
  });
}
