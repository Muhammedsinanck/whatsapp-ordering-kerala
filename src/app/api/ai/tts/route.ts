import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { canAccessStoreAssistant } from '@/lib/accounts';
import { normalizeTtsText, synthesizeNeuralSpeech } from '@/lib/voice-tts';
import { getQuotaCooldown } from '@/lib/ai-quota';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!canAccessStoreAssistant(session.email)) {
    return NextResponse.json({ error: 'Assistant is currently available only to allowlisted accounts.' }, { status: 403 });
  }

  const rateLimitKey = `ai-tts:${session.email.toLowerCase()}:${getClientIp(request)}`;
  const rate = checkRateLimit(rateLimitKey, 120, 10 * 60 * 1000);
  if (!rate.allowed) {
    return rateLimitResponse(rate.retryAfterSeconds);
  }

  let body: { text?: unknown; lang?: unknown; voiceName?: unknown; customApiKey?: unknown };
  try {
    body = (await request.json()) as {
      text?: unknown;
      lang?: unknown;
      voiceName?: unknown;
      customApiKey?: unknown;
    };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const text = normalizeTtsText(typeof body.text === 'string' ? body.text : '');
  if (!text) {
    return NextResponse.json({ error: 'Text is required' }, { status: 400 });
  }

  const lang = typeof body.lang === 'string' ? body.lang.slice(0, 10) : 'en';
  const voiceName = typeof body.voiceName === 'string' ? body.voiceName.slice(0, 32) : undefined;
  const rawCustomKey = typeof body.customApiKey === 'string' ? body.customApiKey.trim() : '';
  const apiKey =
    rawCustomKey.startsWith('AIza') || rawCustomKey.startsWith('AQ.')
      ? rawCustomKey
      : (process.env.GEMINI_API_KEY || '').trim();

  const result = await synthesizeNeuralSpeech({
    text,
    lang,
    voiceName,
    apiKey
  });

  if (!result) {
    const cooldown = apiKey ? getQuotaCooldown(apiKey, 'tts') : { exhausted: false, retryAfterSeconds: 0 };
    if (cooldown.exhausted) {
      return NextResponse.json(
        { error: 'Neural TTS quota reached', quotaExhausted: true, retryAfterSeconds: cooldown.retryAfterSeconds },
        { status: 429, headers: { 'Retry-After': String(cooldown.retryAfterSeconds) } }
      );
    }
    return NextResponse.json({ error: 'Neural TTS unavailable' }, { status: 503 });
  }

  return new NextResponse(new Uint8Array(result.audioBuffer), {
    status: 200,
    headers: {
      'Content-Type': result.mimeType,
      'Content-Length': String(result.audioBuffer.length),
      'Cache-Control': 'private, max-age=300',
      'X-TTS-Model': result.model,
      'X-TTS-Voice': result.voiceName,
      'X-TTS-Cached': result.cached ? '1' : '0',
      'X-TTS-Latency-Ms': String(result.latencyMs)
    }
  });
}
