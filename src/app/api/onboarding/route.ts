import { NextRequest, NextResponse } from 'next/server';
import { getAllStores, getUserByEmail, saveUser } from '@/lib/db';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { availableStoreSlug, normalizePhone } from '@/lib/commerce';
import type { OnboardingDraft, Product } from '@/types';

function identity(request: NextRequest) {
  return readSession(request.cookies.get(SESSION_COOKIE)?.value);
}

export async function GET(request: NextRequest) {
  const session = identity(request);
  const user = session && await getUserByEmail(session.email);
  if (!user) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 });
  const draft = user.onboardingDraft || null;
  return NextResponse.json({
    draft, businessWhatsapp: user.businessWhatsapp || '', locale: user.locale, suggestedSlug: await suggestLink(draft)
  });
}

async function suggestLink(draft: OnboardingDraft | null) {
  return draft?.step === 'review' ? availableStoreSlug(draft.name, draft.id, await getAllStores()) : '';
}

const allowedSteps = ['language','account','email','password','phone','name','country','currency','fulfillment','fee','feeAmount','products','productName','productPrice','productPhoto','review'];
const imageUrl = (value: unknown) => typeof value === 'string'
  && /^(?:https:\/\/|data:image\/(?:jpeg|png|webp|gif);base64,)/.test(value) ? value : '';

function cleanProduct(product: Product): Product | null {
  if (typeof product?.name !== 'string' || !product.name.trim() || typeof product.id !== 'string'
    || !Number.isFinite(product.price) || product.price <= 0 || product.price > 100000000) return null;
  return {
    id: product.id.slice(0, 80), name: product.name.trim().slice(0, 100), price: product.price,
    imageUrl: imageUrl(product.imageUrl), description: '', unit: '', inStock: true
  };
}

export async function PUT(request: NextRequest) {
  const session = identity(request);
  const user = session && await getUserByEmail(session.email);
  if (!user) return NextResponse.json({ error: 'Sign in to save your setup.' }, { status: 401 });
  try {
    const input = await request.json() as OnboardingDraft;
    if (typeof input.id !== 'string' || !/^store-[\da-f-]{36}$/i.test(input.id)
      || !allowedSteps.includes(input.step) || !['en','ml','hi','ar'].includes(input.locale)
      || !['pickup','delivery','both'].includes(input.method) || !['flat','free','chat'].includes(input.feeMode)
      || !Array.isArray(input.products) || input.products.length > 20) {
      return NextResponse.json({ error: 'Check your store setup and try again.' }, { status: 400 });
    }
    const products = input.products.map(cleanProduct);
    if (products.some(product => !product)) return NextResponse.json({ error: 'Enter a name and valid price for each product.' }, { status: 400 });
    const draft: OnboardingDraft = {
      id: input.id, step: input.step, locale: input.locale, method: input.method, feeMode: input.feeMode,
      whatsappNumber: normalizePhone(input.whatsappNumber || ''),
      name: input.name.trim().slice(0, 100),
      tagline: typeof input.tagline === 'string' ? input.tagline.trim().slice(0, 140) : '',
      description: typeof input.description === 'string' ? input.description.trim().slice(0, 500) : '',
      country: /^[A-Z]{2}$/.test(input.country) ? input.country : 'IN',
      currency: /^[A-Z]{3}$/.test(input.currency) ? input.currency : 'INR',
      fee: input.fee.slice(0, 16),
      productName: input.productName.trim().slice(0, 100),
      productPrice: input.productPrice.slice(0, 16),
      productPhoto: imageUrl(input.productPhoto),
      products: products as Product[]
    };
    await saveUser({ ...user, onboardingDraft: draft, businessWhatsapp: user.businessWhatsapp || draft.whatsappNumber, locale: draft.locale });
    return NextResponse.json({ draft, suggestedSlug: await suggestLink(draft) });
  } catch {
    return NextResponse.json({ error: 'Could not save the draft. Please try again.' }, { status: 400 });
  }
}
