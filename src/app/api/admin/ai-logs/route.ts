import { NextRequest, NextResponse } from 'next/server';
import { clearAllAiChatLogs, getAllAiChatLogs } from '@/lib/ai-chat-logs';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';

export async function GET(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session || session.role !== 'admin' || !isAdminEmail(session.email)) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  const allLogs = await getAllAiChatLogs();
  const params = request.nextUrl.searchParams;
  const onlyErrors = params.get('onlyErrors') === '1';
  const emailFilter = params.get('email')?.trim().toLowerCase() || '';
  const query = params.get('q')?.trim().toLowerCase() || '';

  const filtered = [...allLogs]
    .reverse()
    .filter((entry) => {
      if (
        onlyErrors &&
        entry.status !== 'error' &&
        entry.status !== 'fallback' &&
        entry.eventType !== 'client_error' &&
        entry.eventType !== 'server_error' &&
        !entry.errorMessage
      ) {
        return false;
      }
      if (emailFilter && !entry.userEmail.includes(emailFilter)) {
        return false;
      }
      if (query) {
        const haystack = [
          entry.userEmail,
          entry.userMessage,
          entry.transcript,
          entry.assistantReply,
          entry.errorMessage,
          entry.debugDetail,
          entry.currentPath,
          entry.activeStoreSlug
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .slice(0, 200);

  const errorCount = allLogs.filter(
    (e) =>
      e.status === 'error' ||
      e.eventType === 'client_error' ||
      e.eventType === 'server_error' ||
      Boolean(e.errorMessage)
  ).length;
  const fallbackCount = allLogs.filter((e) => e.status === 'fallback').length;

  return NextResponse.json({
    total: allLogs.length,
    errorCount,
    fallbackCount,
    logs: filtered
  });
}

export async function DELETE(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session || session.role !== 'admin' || !isAdminEmail(session.email)) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  await clearAllAiChatLogs();
  return NextResponse.json({ ok: true });
}
