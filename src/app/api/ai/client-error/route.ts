import { NextRequest, NextResponse } from 'next/server';
import { recordAiChatLog } from '@/lib/ai-chat-logs';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { SESSION_COOKIE, readSession } from '@/lib/session';

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const limit = checkRateLimit(`ai:clientlog:${session.email}:${getClientIp(request)}`, 60, 10 * 60 * 1000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, 'Too many diagnostic events.');
  }

  try {
    const body = (await request.json()) as {
      eventType?: 'confirmation' | 'client_error';
      status?: 'confirmed' | 'cancelled' | 'error';
      inputMode?: 'voice' | 'text' | 'action';
      currentPath?: string;
      activeStoreSlug?: string;
      userMessage?: string;
      assistantReply?: string;
      errorMessage?: string;
      debugDetail?: string;
      actions?: Array<{ type: string; summary: string; storeSlug?: string }>;
    };

    await recordAiChatLog({
      userEmail: session.email,
      eventType: body.eventType === 'confirmation' ? 'confirmation' : 'client_error',
      status:
        body.status === 'confirmed' || body.status === 'cancelled'
          ? body.status
          : 'error',
      inputMode: body.inputMode || 'action',
      currentPath: typeof body.currentPath === 'string' ? body.currentPath.slice(0, 160) : undefined,
      activeStoreSlug: typeof body.activeStoreSlug === 'string' ? body.activeStoreSlug.slice(0, 100) : undefined,
      userMessage: typeof body.userMessage === 'string' ? body.userMessage : undefined,
      assistantReply: typeof body.assistantReply === 'string' ? body.assistantReply : undefined,
      errorMessage: typeof body.errorMessage === 'string' ? body.errorMessage : undefined,
      debugDetail: typeof body.debugDetail === 'string' ? body.debugDetail : undefined,
      actions: Array.isArray(body.actions) ? body.actions.slice(0, 10) : undefined
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Could not store diagnostic log' }, { status: 400 });
  }
}
