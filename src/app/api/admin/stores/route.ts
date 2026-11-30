import { NextRequest, NextResponse } from 'next/server';
import { getAllStores, deleteStore, getAllUsers, withStoreWrite } from '@/lib/db';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';

function checkAdminAuth(request: NextRequest): boolean {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  return session?.role === 'admin' && isAdminEmail(session.email);
}

export async function GET(request: NextRequest) {
  if (!checkAdminAuth(request)) {
    return NextResponse.json(
      { error: 'Admin access is restricted to approved accounts.' },
      { status: 403 }
    );
  }

  const stores = (await getAllStores()).filter(store=>!store.closed);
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

  const success = await withStoreWrite(()=>deleteStore(storeId));
  if (!success) {
    return NextResponse.json({ error: 'Store not found or could not be deleted' }, { status: 404 });
  }

  return NextResponse.json({ success: true, message: 'Store successfully removed by admin' });
}
