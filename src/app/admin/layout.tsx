import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isAdminEmail } from '@/lib/accounts';
import { SESSION_COOKIE, readSession } from '@/lib/session';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (session?.role !== 'admin' || !isAdminEmail(session.email)) redirect('/dashboard');
  return children;
}
