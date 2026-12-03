import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import { buildAiUsageAnalysis, getAllAiUsageEvents } from '@/lib/ai-usage';

/** Returns authenticated seller or platform-wide AI token and cost usage analysis. */
export async function GET(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const isAdmin = session.role === 'admin' && isAdminEmail(session.email);
  const requestedScope = request.nextUrl.searchParams.get('scope');
  const scope: 'mine' | 'all' = requestedScope === 'all' && isAdmin ? 'all' : 'mine';

  const daysParam = request.nextUrl.searchParams.get('days') || '30';
  const days =
    daysParam === 'all' ? null : Math.min(365, Math.max(1, Number.parseInt(daysParam, 10) || 30));
  const storeSlug = request.nextUrl.searchParams.get('storeSlug') || 'all';

  const allEvents = await getAllAiUsageEvents();
  const scopedEvents =
    scope === 'all'
      ? allEvents
      : allEvents.filter((event) => event.userEmail.toLowerCase() === session.email.toLowerCase());

  const analysis = buildAiUsageAnalysis(scopedEvents, { days, storeSlug });

  return NextResponse.json({
    scope,
    isAdmin,
    analysis
  });
}
