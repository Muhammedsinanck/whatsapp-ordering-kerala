import { NextRequest, NextResponse } from 'next/server';
import { getAllStores, getStoresByOwner, getUserByEmail, saveStore, saveUser, withStoreWrite } from '@/lib/db';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { availableStoreSlug, normalizePhone } from '@/lib/commerce';
import type { Store } from '@/types';

export async function GET(request: NextRequest) {
  const ownerEmail = request.nextUrl.searchParams.get('ownerEmail');
  if (ownerEmail !== null) {
    const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (!session || ownerEmail.toLowerCase() !== session.email) {
      return NextResponse.json({ error: 'Sign in to see your stores.' }, { status: 401 });
    }
    return NextResponse.json(await getStoresByOwner(session.email));
  }

  const stores = (await getAllStores()).filter(store => !store.closed);
  return NextResponse.json(stores.map(({ ownerEmail: _owner, ownerAvatar: _avatar, ...store }) => store));
}

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: 'Sign in to publish a store.' }, { status: 401 });

  try {
    const { draftId } = await request.json();
    const user = await getUserByEmail(session.email);
    const draft = user?.onboardingDraft;
    return await withStoreWrite(async () => {
      const stores = await getAllStores();
      const existing = stores.find(store => store.id === draftId && store.ownerEmail === session.email && !store.closed);
      if (existing) {
        if (user && draft?.id === draftId) await saveUser({ ...user, onboardingDraft: undefined });
        return NextResponse.json(existing);
      }
      if (stores.some(store => store.id === draftId)) {
        return NextResponse.json({ error: 'This store was already published. Start a new setup to create another.' }, { status: 409 });
      }
      const phone = normalizePhone(draft?.whatsappNumber || '');
      if (!user || !draft || draft.id !== draftId || !draft.name.trim() || !phone || !draft.country || !draft.currency || !draft.products.length) {
        return NextResponse.json({ error: 'Add your store name, business WhatsApp number, and one product before publishing.' }, { status: 400 });
      }
      if (draft.method !== 'pickup' && draft.feeMode === 'flat' && (!draft.fee.trim() || !Number.isFinite(Number(draft.fee)) || Number(draft.fee) < 0)) {
        return NextResponse.json({ error: 'Enter a valid delivery fee.' }, { status: 400 });
      }

      const slug = availableStoreSlug(draft.name, draft.id, stores);
      const timestamp = new Date().toISOString();
      const store: Store = {
        id: draft.id, slug, name: draft.name, tagline: '', description: '',
        whatsappNumber: phone, ownerEmail: user.email, ownerName: user.name, ownerAvatar: user.avatar,
        templateId: 'modern-minimal', country: draft.country, currency: draft.currency, locale: draft.locale,
        deliverySettings: {
          method: draft.method, feeMode: draft.feeMode,
          flatFee: draft.feeMode === 'flat' ? Number(draft.fee) : 0,
          freeAboveThreshold: 0, paymentMethods: ['chat']
        },
        products: draft.products, createdAt: timestamp, updatedAt: timestamp
      };
      const saved = await saveStore(store);
      await saveUser({ ...user, onboardingDraft: undefined, businessWhatsapp: user.businessWhatsapp || phone, locale: draft.locale });
      return NextResponse.json(saved, { status: 201 });
    });
  } catch (error) {
    console.error('Store publication failed:', error);
    return NextResponse.json({ error: 'Could not publish your store. Please try again.' }, { status: 500 });
  }
}
