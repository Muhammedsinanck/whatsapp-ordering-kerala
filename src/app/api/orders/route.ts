import { NextRequest, NextResponse } from 'next/server';
import { getStoreBySlug } from '@/lib/db';
import {
  createOrder,
  getAllOrders,
  getOrdersByOwner,
  summarizeOrders,
  withOrderWrite
} from '@/lib/orders-db';
import { computeOrderTotals, generateOrderNumber, normalizePhone } from '@/lib/commerce';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import type { Order, OrderStatus } from '@/types';

const VALID_STATUSES = new Set<OrderStatus>(['pending', 'delivered', 'cancelled']);

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`orders:${ip}`, 25, 10 * 60 * 1000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, 'Too many orders submitted. Please wait a moment.');
  }

  try {
    const body = (await request.json()) as {
      storeSlug?: string;
      customerName?: string;
      customerPhone?: string;
      fulfillment?: 'delivery' | 'pickup';
      address?: string;
      notes?: string;
      paymentMethod?: 'chat' | 'upi' | 'cod';
      orderNumber?: string;
      items?: Array<{ productId: string; quantity: number }>;
    };

    const storeSlug = typeof body.storeSlug === 'string' ? body.storeSlug.trim() : '';
    if (!storeSlug) {
      return NextResponse.json({ error: 'Store slug is required.' }, { status: 400 });
    }

    const customerPhone = normalizePhone(typeof body.customerPhone === 'string' ? body.customerPhone : '');
    if (!customerPhone) {
      return NextResponse.json(
        { error: 'Enter a valid WhatsApp/phone number including country code.' },
        { status: 400 }
      );
    }

    const store = await getStoreBySlug(storeSlug);
    if (!store || store.closed) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }
    if (store.suspended) {
      return NextResponse.json({ error: 'This store is currently unavailable.' }, { status: 403 });
    }

    const fulfillment: 'delivery' | 'pickup' = body.fulfillment === 'pickup' ? 'pickup' : 'delivery';
    const rawItems = Array.isArray(body.items) ? body.items : [];

    let totals;
    try {
      totals = computeOrderTotals(store, rawItems, fulfillment);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Invalid cart items.' },
        { status: 400 }
      );
    }

    const customerName =
      typeof body.customerName === 'string' && body.customerName.trim()
        ? body.customerName.trim().slice(0, 100)
        : 'WhatsApp Customer';

    const address =
      fulfillment === 'delivery' && typeof body.address === 'string'
        ? body.address.trim().slice(0, 300)
        : undefined;

    if (fulfillment === 'delivery' && !address) {
      return NextResponse.json({ error: 'Delivery address is required.' }, { status: 400 });
    }

    const notes =
      typeof body.notes === 'string' && body.notes.trim()
        ? body.notes.trim().slice(0, 300)
        : undefined;

    const paymentMethod: 'chat' | 'upi' | 'cod' =
      body.paymentMethod === 'upi' || body.paymentMethod === 'cod' ? body.paymentMethod : 'chat';

    const orderNumber =
      typeof body.orderNumber === 'string' && /^KL-[A-Z0-9]{4,8}$/i.test(body.orderNumber.trim())
        ? body.orderNumber.trim().toUpperCase()
        : generateOrderNumber();

    const now = new Date().toISOString();
    const order: Order = {
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      orderNumber,
      storeId: store.id,
      storeSlug: store.slug,
      storeName: store.name,
      ownerEmail: store.ownerEmail,
      currency: store.currency || 'INR',
      customerName,
      customerPhone,
      fulfillment,
      address,
      notes,
      paymentMethod,
      paymentChannel: 'whatsapp_checkout',
      items: totals.resolvedItems,
      subtotal: totals.subtotal,
      deliveryFee: totals.deliveryFee,
      deliveryFeeMode: totals.deliveryFeeMode,
      total: totals.total,
      status: 'pending',
      createdAt: now,
      updatedAt: now
    };

    const saved = await withOrderWrite(() => createOrder(order));

    return NextResponse.json(
      {
        order: {
          id: saved.id,
          orderNumber: saved.orderNumber,
          storeSlug: saved.storeSlug,
          storeName: saved.storeName,
          total: saved.total,
          currency: saved.currency,
          status: saved.status,
          createdAt: saved.createdAt
        }
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Order creation failed:', err);
    return NextResponse.json({ error: 'Could not save your order. Please try again.' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Sign in to view your orders.' }, { status: 401 });
  }

  const scopeAll =
    request.nextUrl.searchParams.get('scope') === 'all' &&
    session.role === 'admin' &&
    isAdminEmail(session.email);

  const allOwnerOrders = scopeAll ? await getAllOrders() : await getOrdersByOwner(session.email);
  const storeSlugFilter = request.nextUrl.searchParams.get('storeSlug')?.trim() || '';
  const statusFilter = request.nextUrl.searchParams.get('status')?.trim() as OrderStatus | '' | undefined;

  let filtered = allOwnerOrders;
  if (storeSlugFilter) {
    filtered = filtered.filter((o) => o.storeSlug === storeSlugFilter);
  }
  if (statusFilter && VALID_STATUSES.has(statusFilter)) {
    filtered = filtered.filter((o) => o.status === statusFilter);
  }

  const sorted = [...filtered].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return NextResponse.json({
    orders: sorted,
    summary: summarizeOrders(allOwnerOrders)
  });
}
