import { cookies } from 'next/headers';
import HomeClient from '@/components/HomeClient';
import { getStoresByOwner, getUserByEmail } from '@/lib/db';
import { getOrdersByOwner, summarizeOrders } from '@/lib/orders-db';
import { SESSION_COOKIE, publicProfile, readSession } from '@/lib/session';
import type { GoogleUser, Store } from '@/types';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);

  let initialUser: GoogleUser | null = null;
  let initialStores: Store[] = [];
  let initialPendingOrders = 0;

  if (session) {
    try {
      const [dbUser, stores, orders] = await Promise.all([
        getUserByEmail(session.email),
        getStoresByOwner(session.email),
        getOrdersByOwner(session.email)
      ]);

      if (dbUser) {
        initialUser = publicProfile(dbUser, session.role === 'admin');
        initialStores = stores;
        initialPendingOrders = summarizeOrders(orders).pending;
      }
    } catch (err) {
      console.error('Home SSR load failed:', err);
    }
  }

  return (
    <HomeClient
      initialUser={initialUser}
      initialStores={initialStores}
      initialPendingOrders={initialPendingOrders}
    />
  );
}
