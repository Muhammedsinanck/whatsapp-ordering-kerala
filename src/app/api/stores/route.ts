import { NextRequest, NextResponse } from 'next/server';
import { getAllStores, getStoresByOwner, getUserByEmail, saveStore, saveUser, withStoreWrite } from '@/lib/db';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { availableStoreSlug, normalizePhone } from '@/lib/commerce';
import { TEMPLATES } from '@/lib/templates';
import { getCurrencyForCountry } from '@/lib/countries';
import type { Product, Store, TemplateId } from '@/types';
import type { SupportedLanguage } from '@/lib/i18n';

export async function GET(request: NextRequest) {
  const ownerEmail = request.nextUrl.searchParams.get('ownerEmail');
  if (ownerEmail !== null) {
    const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (!session || ownerEmail.toLowerCase() !== session.email) {
      return NextResponse.json({ error: 'Sign in to see your stores.' }, { status: 401 });
    }
    return NextResponse.json(await getStoresByOwner(session.email));
  }

  const stores = (await getAllStores()).filter((store) => !store.closed && !store.suspended);
  return NextResponse.json(stores.map(({ ownerEmail: _owner, ownerAvatar: _avatar, ...store }) => store));
}

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: 'Sign in to publish a store.' }, { status: 401 });

  try {
    const body = (await request.json()) as {
      draftId?: string;
      storeDraft?: {
        name?: string;
        whatsappNumber?: string;
        tagline?: string;
        description?: string;
        country?: string;
        currency?: string;
        locale?: SupportedLanguage;
        templateId?: TemplateId;
        products?: Array<Partial<Product>>;
      };
    };

    const user = await getUserByEmail(session.email);

    // Path A: Direct AI Chatbot store creation
    if (body.storeDraft) {
      const sd = body.storeDraft;
      const storeName = typeof sd.name === 'string' ? sd.name.trim().slice(0, 100) : '';
      const phone = normalizePhone(sd.whatsappNumber || '');
      if (!storeName || !phone) {
        return NextResponse.json(
          { error: 'Store name and a valid WhatsApp number (including country code) are required.' },
          { status: 400 }
        );
      }

      const rawProducts = Array.isArray(sd.products) ? sd.products : [];
      const cleanProducts: Product[] = rawProducts
        .filter((p) => typeof p?.name === 'string' && p.name.trim() && Number(p.price) > 0)
        .slice(0, 20)
        .map((p, idx) => {
          const rawImg = typeof p.imageUrl === 'string' ? p.imageUrl.trim() : '';
          const validImg =
            /^(?:https:\/\/|\/(?:images|uploads)\/|data:image\/(?:jpeg|png|webp|gif);base64,)/.test(rawImg)
              ? rawImg
              : '';
          return {
            id: `prod-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            name: String(p.name).trim().slice(0, 100),
            description: typeof p.description === 'string' ? p.description.trim().slice(0, 300) : '',
            price: Number(p.price),
            unit: typeof p.unit === 'string' && p.unit.trim() ? p.unit.trim().slice(0, 40) : '1 Unit',
            imageUrl: validImg,
            inStock: p.inStock !== false,
            category: typeof p.category === 'string' && p.category.trim() ? p.category.trim().slice(0, 50) : 'General'
          };
        });

      if (cleanProducts.length === 0) {
        return NextResponse.json({ error: 'Add at least one product with a name and price.' }, { status: 400 });
      }

      const country =
        typeof sd.country === 'string' && /^[A-Z]{2}$/.test(sd.country.toUpperCase())
          ? sd.country.toUpperCase()
          : phone.startsWith('971')
          ? 'AE'
          : 'IN';
      const currency =
        typeof sd.currency === 'string' && /^[A-Z]{3}$/.test(sd.currency.toUpperCase())
          ? sd.currency.toUpperCase()
          : getCurrencyForCountry(country);
      const locale: SupportedLanguage =
        sd.locale && (['en', 'ml', 'hi', 'ar'] as const).includes(sd.locale) ? sd.locale : 'en';
      const templateId: TemplateId =
        sd.templateId && sd.templateId in TEMPLATES ? sd.templateId : 'modern-minimal';

      return await withStoreWrite(async () => {
        const stores = await getAllStores();
        const storeId = `store-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const slug = availableStoreSlug(storeName, storeId, stores);
        const timestamp = new Date().toISOString();

        const ownerEmail = user?.email || session.email;
        const ownerName = user?.name || ownerEmail.split('@')[0];
        const ownerAvatar = user?.avatar;

        const store: Store = {
          id: storeId,
          slug,
          name: storeName,
          tagline: typeof sd.tagline === 'string' ? sd.tagline.trim().slice(0, 140) : '',
          description: typeof sd.description === 'string' ? sd.description.trim().slice(0, 500) : '',
          whatsappNumber: phone,
          ownerEmail,
          ownerName,
          ownerAvatar,
          templateId,
          country,
          currency,
          locale,
          deliverySettings: {
            method: 'both',
            feeMode: 'chat',
            flatFee: 0,
            freeAboveThreshold: 0,
            paymentMethods: ['chat']
          },
          products: cleanProducts,
          createdAt: timestamp,
          updatedAt: timestamp
        };

        const saved = await saveStore(store);
        if (user) {
          await saveUser({
            ...user,
            onboardingDraft: undefined,
            businessWhatsapp: user.businessWhatsapp || phone,
            locale
          });
        }
        return NextResponse.json(saved, { status: 201 });
      });
    }

    // Path B: Guided Setup draft publication
    const { draftId } = body;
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
        id: draft.id, slug, name: draft.name, tagline: draft.tagline || '', description: draft.description || '',
        whatsappNumber: phone, ownerEmail: user.email, ownerName: user.name, ownerAvatar: user.avatar,
        templateId: 'modern-minimal', country: draft.country || 'IN', currency: draft.currency || 'INR', locale: draft.locale,
        deliverySettings: {
          method: 'both', feeMode: 'chat',
          flatFee: 0,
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
