import { NextRequest, NextResponse } from 'next/server';
import { deleteStore, getStoreBySlug, saveStore, withStoreWrite } from '@/lib/db';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import { normalizePhone } from '@/lib/commerce';
import type { Store } from '@/types';

type Context = { params: Promise<{ slug: string }> };
const missing = () => NextResponse.json({ error: 'Store not found.' }, { status: 404 });

export async function GET(request: NextRequest, { params }: Context) {
  const store = await getStoreBySlug((await params).slug);
  if (!store || store.closed) return missing();
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  const canManage = Boolean(
    session &&
      (store.ownerEmail.toLowerCase() === session.email.toLowerCase() ||
        (session.role === 'admin' && isAdminEmail(session.email)))
  );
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
      if (!store || store.closed || (store.ownerEmail !== session.email && session.role !== 'admin')) return missing();
      const name = typeof body.name === 'string' ? body.name.trim() : store.name;
      const phone = typeof body.whatsappNumber === 'string' ? normalizePhone(body.whatsappNumber) : store.whatsappNumber;
      if (!name || name.length > 100 || !phone) {
        return NextResponse.json({ error: 'Enter a store name and a valid business WhatsApp number including the country code.' }, { status: 400 });
      }
      const updated = await saveStore({
        ...store,
        name, whatsappNumber: phone,
        description: body.description ?? store.description,
        tagline: body.tagline ?? store.tagline,
        logoUrl: body.logoUrl ?? store.logoUrl,
        bannerUrl: body.bannerUrl ?? store.bannerUrl,
        templateId: body.templateId ?? store.templateId,
        locale: body.locale ?? store.locale,
        deliverySettings: body.deliverySettings ?? store.deliverySettings,
        products: body.products ?? store.products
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
    if (!store || store.closed || (store.ownerEmail !== session.email && session.role !== 'admin')) return missing();
    return NextResponse.json({ success: await deleteStore(store.id) });
  });
}
