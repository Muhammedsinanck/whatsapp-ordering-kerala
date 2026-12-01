import { NextRequest, NextResponse } from 'next/server';
import { getAllStores, getStoresByOwner, getUserByEmail } from '@/lib/db';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import {
  buildSellerCopilotPrompt,
  runLocalCopilotFallback,
  sanitizeUnifiedCopilotOutput,
  type CreateDraftState
} from '@/lib/store-assistant';

interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export async function GET(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({
    configured: {
      gemini: Boolean(process.env.GEMINI_API_KEY),
      groq: Boolean(process.env.GROQ_API_KEY),
      cloudflareImages: Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN)
    }
  });
}

const GEMINI_MODELS = ['gemini-flash-lite-latest', 'gemini-3.8-flash', 'gemini-3.1-flash-lite'];

async function callGeminiText(
  apiKey: string,
  systemPrompt: string,
  history: HistoryTurn[],
  message: string
): Promise<Record<string, unknown>> {
  const contents = [
    ...history.slice(-8).map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.text }]
    })),
    { role: 'user', parts: [{ text: message }] }
  ];

  let lastError = 'Gemini API request failed.';
  for (const model of GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json'
        }
      })
    });

    if (res.ok) {
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return JSON.parse(rawText) as Record<string, unknown>;
    }

    const errText = await res.text();
    lastError = `Gemini (${model}, ${res.status}): ${errText.slice(0, 200)}`;
    if (![404, 429, 503].includes(res.status)) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError);
}

async function callGroqText(
  apiKey: string,
  systemPrompt: string,
  history: HistoryTurn[],
  message: string
): Promise<Record<string, unknown>> {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        ...history.slice(-8).map((h) => ({ role: h.role, content: h.text })),
        { role: 'user', content: message }
      ]
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq API error (${res.status}): ${errText.slice(0, 220)}`);
  }

  const data = await res.json();
  const rawText = data?.choices?.[0]?.message?.content || '{}';
  return JSON.parse(rawText) as Record<string, unknown>;
}

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required to use the Seller Assistant.' }, { status: 401 });
  }

  const limit = checkRateLimit(`ai:assistant:${session.email}:${getClientIp(request)}`, 30, 10 * 60 * 1000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, 'Assistant limit reached. Please wait a couple of minutes.');
  }

  try {
    const body = (await request.json()) as {
      message?: string;
      history?: HistoryTurn[];
      activeStoreSlug?: string;
      draftState?: CreateDraftState;
      provider?: 'auto' | 'gemini' | 'groq' | 'built-in';
      customApiKey?: string;
    };

    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
    if (!message) {
      return NextResponse.json({ error: 'Type a message first.' }, { status: 400 });
    }

    const history = Array.isArray(body.history)
      ? body.history
          .filter((h) => h && typeof h.text === 'string' && (h.role === 'user' || h.role === 'assistant'))
          .slice(-12)
          .map((h) => ({ role: h.role, text: h.text.slice(0, 2000) }))
      : [];

    const isAdmin = session.role === 'admin' && isAdminEmail(session.email);
    const stores = isAdmin
      ? (await getAllStores()).filter((s) => !s.closed)
      : await getStoresByOwner(session.email);

    const user = await getUserByEmail(session.email);
    const draftState: CreateDraftState = body.draftState || { products: [] };
    const origin = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;

    const provider = body.provider || 'auto';
    const customKey = typeof body.customApiKey === 'string' ? body.customApiKey.trim() : '';
    const isGeminiCustomKey = customKey.startsWith('AIza') || customKey.startsWith('AQ.');

    const geminiKey =
      provider === 'gemini' && customKey
        ? customKey
        : provider === 'auto' && isGeminiCustomKey
        ? customKey
        : process.env.GEMINI_API_KEY || '';

    const groqKey =
      provider === 'groq' && customKey
        ? customKey
        : provider === 'auto' && customKey.startsWith('gsk_')
        ? customKey
        : process.env.GROQ_API_KEY || '';

    if (provider !== 'built-in') {
      const systemPrompt = buildSellerCopilotPrompt({
        stores,
        activeStoreSlug: body.activeStoreSlug,
        draftState,
        origin,
        sellerName: user?.name || session.email.split('@')[0]
      });

      let llmParsed: Record<string, unknown> | null = null;
      let llmMode: 'groq' | 'gemini' | null = null;

      if ((provider === 'groq' || (provider === 'auto' && groqKey)) && groqKey) {
        llmParsed = await callGroqText(groqKey, systemPrompt, history, message);
        llmMode = 'groq';
      } else if ((provider === 'gemini' || provider === 'auto') && geminiKey) {
        llmParsed = await callGeminiText(geminiKey, systemPrompt, history, message);
        llmMode = 'gemini';
      }

      if (llmParsed && llmMode) {
        return NextResponse.json(
          sanitizeUnifiedCopilotOutput({
            stores,
            activeStoreSlug: body.activeStoreSlug,
            draftState,
            parsed: llmParsed,
            mode: llmMode
          })
        );
      }
    }

    return NextResponse.json(
      runLocalCopilotFallback({
        message,
        stores,
        activeStoreSlug: body.activeStoreSlug,
        draftState,
        origin
      })
    );
  } catch (error) {
    console.error('Seller copilot error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Assistant request failed.' },
      { status: 500 }
    );
  }
}
