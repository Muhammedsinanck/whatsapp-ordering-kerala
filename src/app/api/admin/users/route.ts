import { NextRequest, NextResponse } from 'next/server';
import { isAdminEmail } from '@/lib/accounts';
import {
  deleteStore,
  getAllStores,
  getAllUsers,
  getUserById,
  deleteUser,
  withStoreWrite,
} from '@/lib/db';
import { SESSION_COOKIE, readSession } from '@/lib/session';

function getAdminSession(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session || session.role !== 'admin' || !isAdminEmail(session.email)) {
    return null;
  }
  return session;
}

/** Lists all registered/login user accounts with store counts for platform admins. */
export async function GET(request: NextRequest) {
  const session = getAdminSession(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Admin access is restricted to approved accounts.' },
      { status: 403 }
    );
  }

  const [users, allStores] = await Promise.all([getAllUsers(), getAllStores()]);
  const activeStores = allStores.filter((s) => !s.closed);

  const storeCounts = new Map<string, number>();
  for (const store of activeStores) {
    const email = store.ownerEmail.trim().toLowerCase();
    storeCounts.set(email, (storeCounts.get(email) || 0) + 1);
  }

  const safeUsers = users
    .map(({ password, onboardingDraft: _draft, ...u }) => {
      const emailKey = u.email.trim().toLowerCase();
      const protectedAdmin = isAdminEmail(emailKey);
      return {
        ...u,
        role: protectedAdmin ? ('admin' as const) : ('seller' as const),
        isProtectedAdmin: protectedAdmin,
        authType: password ? ('password' as const) : ('google' as const),
        storeCount: storeCounts.get(emailKey) || 0,
      };
    })
    .sort((a, b) => {
      if (a.isProtectedAdmin !== b.isProtectedAdmin) return a.isProtectedAdmin ? -1 : 1;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  return NextResponse.json({ users: safeUsers });
}

/** Deletes a non-admin user account (and optionally removes their open stores). */
export async function DELETE(request: NextRequest) {
  const session = getAdminSession(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Admin access is restricted to approved accounts.' },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('id')?.trim();
  const deleteStores = searchParams.get('deleteStores') === 'true';

  if (!userId) {
    return NextResponse.json({ error: 'User ID is required.' }, { status: 400 });
  }

  const targetUser = await getUserById(userId);
  if (!targetUser) {
    return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  }

  const targetEmail = targetUser.email.trim().toLowerCase();
  if (isAdminEmail(targetEmail) || targetEmail === session.email.trim().toLowerCase()) {
    return NextResponse.json(
      { error: 'Protected administrator accounts cannot be deleted.' },
      { status: 400 }
    );
  }

  const removed = await deleteUser(targetUser.id);
  if (!removed) {
    return NextResponse.json({ error: 'Could not delete user.' }, { status: 404 });
  }

  let deletedStoresCount = 0;
  if (deleteStores) {
    await withStoreWrite(async () => {
      const stores = await getAllStores();
      const owned = stores.filter(
        (s) => !s.closed && s.ownerEmail.trim().toLowerCase() === targetEmail
      );
      for (const s of owned) {
        if (await deleteStore(s.id)) deletedStoresCount += 1;
      }
    });
  }

  return NextResponse.json({
    success: true,
    deletedUser: { id: targetUser.id, email: targetUser.email, name: targetUser.name },
    deletedStoresCount,
  });
}
