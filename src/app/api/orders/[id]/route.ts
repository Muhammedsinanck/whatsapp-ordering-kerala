import { NextRequest, NextResponse } from 'next/server';
import { deleteOrder, getOrderById, updateOrder, withOrderWrite, type OrderUpdatePatch } from '@/lib/orders-db';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import type { OrderStatus } from '@/types';

type Context = { params: Promise<{ id: string }> };

const VALID_STATUSES = new Set<OrderStatus>(['pending', 'delivered', 'cancelled']);

export async function PATCH(request: NextRequest, { params }: Context) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Sign in to update orders.' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = (await request.json()) as { status?: unknown; sellerNote?: unknown };
    const patch: OrderUpdatePatch = {};

    if (body.status !== undefined) {
      const status = typeof body.status === 'string' ? (body.status.trim() as OrderStatus) : ('' as OrderStatus);
      if (!VALID_STATUSES.has(status)) {
        return NextResponse.json(
          { error: 'Status must be pending, delivered, or cancelled.' },
          { status: 400 }
        );
      }
      patch.status = status;
    }

    if (body.sellerNote !== undefined) {
      if (typeof body.sellerNote !== 'string') {
        return NextResponse.json({ error: 'Seller note must be text.' }, { status: 400 });
      }
      patch.sellerNote = body.sellerNote;
    }

    if (patch.status === undefined && patch.sellerNote === undefined) {
      return NextResponse.json({ error: 'Provide a status or seller note to update.' }, { status: 400 });
    }

    return await withOrderWrite(async () => {
      const existing = await getOrderById(id);
      const isOwner = existing?.ownerEmail.toLowerCase() === session.email.toLowerCase();
      const isAdmin = session.role === 'admin' && isAdminEmail(session.email);

      if (!existing || (!isOwner && !isAdmin)) {
        return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
      }

      const updated = await updateOrder(id, patch);
      if (!updated) {
        return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
      }

      return NextResponse.json({ order: updated });
    });
  } catch (err) {
    console.error('Order update failed:', err);
    return NextResponse.json({ error: 'Could not update order.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Sign in to delete orders.' }, { status: 401 });
  }

  try {
    const { id } = await params;
    return await withOrderWrite(async () => {
      const existing = await getOrderById(id);
      const isOwner = existing?.ownerEmail.toLowerCase() === session.email.toLowerCase();
      const isAdmin = session.role === 'admin' && isAdminEmail(session.email);

      if (!existing || (!isOwner && !isAdmin)) {
        return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
      }

      const deleted = await deleteOrder(id);
      if (!deleted) {
        return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
      }

      return NextResponse.json({ ok: true, id });
    });
  } catch (err) {
    console.error('Order delete failed:', err);
    return NextResponse.json({ error: 'Could not delete order.' }, { status: 500 });
  }
}
