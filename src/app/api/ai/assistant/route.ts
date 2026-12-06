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
import { estimateTokensFromText, recordAiUsageEvent } from '@/lib/ai-usage';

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

interface LlmCallResult {
  parsed: Record<string, unknown>;
  model: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    thoughtsTokens: number;
    totalTokens: number;
    estimatedTokens: boolean;
  };
}

interface AudioAttachment {
  base64: string;
  mimeType: string;
}

async function callGeminiText(
  apiKey: string,
  systemPrompt: string,
  history: HistoryTurn[],
  message: string,
  audio?: AudioAttachment | null
): Promise<LlmCallResult> {
  const userParts: Array<Record<string, unknown>> = [];
  if (audio) {
    userParts.push({
      inlineData: {
        mimeType: audio.mimeType,
        data: audio.base64
      }
    });
    userParts.push({
      text: message
        ? `Listen to the attached voice recording (hint transcript: "${message}"), transcribe accurately into "transcript", and respond according to your SOP.`
        : 'Listen carefully to this voice message from the seller (English, Malayalam, Hindi, Arabic, Manglish, or Hinglish), transcribe accurately into "transcript", and respond + emit UI directives according to your SOP.'
    });
  } else {
    userParts.push({ text: message });
  }

  const contents = [
    ...history.slice(-8).map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.text }]
    })),
    { role: 'user', parts: userParts }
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
      const meta = data?.usageMetadata as
        | {
            promptTokenCount?: number;
            candidatesTokenCount?: number;
            thoughtsTokenCount?: number;
            totalTokenCount?: number;
          }
        | undefined;

      const hasUsage = typeof meta?.promptTokenCount === 'number' || typeof meta?.totalTokenCount === 'number';
      const promptTokens = hasUsage
        ? Number(meta?.promptTokenCount || 0)
        : estimateTokensFromText(`${systemPrompt}\n${history.map((h) => h.text).join('\n')}\n${message}`);
      const thoughtsTokens = Number(meta?.thoughtsTokenCount || 0);
      const completionTokens = hasUsage
        ? Number(meta?.candidatesTokenCount || 0) + thoughtsTokens
        : estimateTokensFromText(rawText);
      const totalTokens = hasUsage && typeof meta?.totalTokenCount === 'number'
        ? Number(meta.totalTokenCount)
        : promptTokens + completionTokens;

      return {
        parsed: JSON.parse(rawText) as Record<string, unknown>,
        model: (typeof data?.modelVersion === 'string' && data.modelVersion) || model,
        usage: {
          promptTokens,
          completionTokens,
          thoughtsTokens,
          totalTokens,
          estimatedTokens: !hasUsage
        }
      };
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
): Promise<LlmCallResult> {
  const defaultModel = 'llama-3.3-70b-versatile';
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: defaultModel,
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
  const apiUsage = data?.usage as
    | { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
    | undefined;
  const hasUsage = typeof apiUsage?.prompt_tokens === 'number' || typeof apiUsage?.total_tokens === 'number';
  const promptTokens = hasUsage
    ? Number(apiUsage?.prompt_tokens || 0)
    : estimateTokensFromText(`${systemPrompt}\n${history.map((h) => h.text).join('\n')}\n${message}`);
  const completionTokens = hasUsage
    ? Number(apiUsage?.completion_tokens || 0)
    : estimateTokensFromText(rawText);
  const totalTokens = hasUsage && typeof apiUsage?.total_tokens === 'number'
    ? Number(apiUsage.total_tokens)
    : promptTokens + completionTokens;

  return {
    parsed: JSON.parse(rawText) as Record<string, unknown>,
    model: (typeof data?.model === 'string' && data.model) || defaultModel,
    usage: {
      promptTokens,
      completionTokens,
      thoughtsTokens: 0,
      totalTokens,
      estimatedTokens: !hasUsage
    }
  };
}

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required to use the Voice Store Assistant.' }, { status: 401 });
  }

  const limit = checkRateLimit(`ai:assistant:${session.email}:${getClientIp(request)}`, 40, 10 * 60 * 1000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, 'Assistant limit reached. Please wait a couple of minutes.');
  }

  const requestStartMs = Date.now();
  try {
    const body = (await request.json()) as {
      message?: string;
      audioBase64?: string;
      audioMimeType?: string;
      history?: HistoryTurn[];
      activeStoreSlug?: string;
      draftState?: CreateDraftState;
      provider?: 'auto' | 'gemini' | 'groq' | 'built-in';
      customApiKey?: string;
    };

    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
    const rawAudioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawAudioMime = typeof body.audioMimeType === 'string' ? body.audioMimeType.trim().toLowerCase() : '';
    const baseAudioMime = rawAudioMime.split(';')[0]?.trim() || 'audio/webm';
    const hasValidAudio =
      Boolean(rawAudioBase64) &&
      rawAudioBase64.length <= 4_500_000 &&
      /^audio\/(webm|mp4|mpeg|mp3|ogg|wav|aac|flac)$/.test(baseAudioMime);

    const audioAttachment: AudioAttachment | null = hasValidAudio
      ? { base64: rawAudioBase64, mimeType: baseAudioMime }
      : null;

    if (!message && !audioAttachment) {
      return NextResponse.json({ error: 'Speak or type a message first.' }, { status: 400 });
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

      let llmResult: LlmCallResult | null = null;
      let llmMode: 'groq' | 'gemini' | null = null;
      let usingCustomKey = false;

      // Prefer Gemini directly when voice audio is attached (native multimodal audio transcription + reasoning)
      if (audioAttachment && geminiKey && provider !== 'groq') {
        llmResult = await callGeminiText(geminiKey, systemPrompt, history, message, audioAttachment);
        llmMode = 'gemini';
        usingCustomKey = Boolean(customKey && geminiKey === customKey);
      } else if ((provider === 'groq' || (provider === 'auto' && groqKey)) && groqKey && message) {
        llmResult = await callGroqText(groqKey, systemPrompt, history, message);
        llmMode = 'groq';
        usingCustomKey = Boolean(customKey && groqKey === customKey);
      } else if ((provider === 'gemini' || provider === 'auto') && geminiKey) {
        llmResult = await callGeminiText(geminiKey, systemPrompt, history, message, audioAttachment);
        llmMode = 'gemini';
        usingCustomKey = Boolean(customKey && geminiKey === customKey);
      }

      if (llmResult && llmMode) {
        const output = sanitizeUnifiedCopilotOutput({
          stores,
          activeStoreSlug: body.activeStoreSlug,
          draftState,
          parsed: llmResult.parsed,
          mode: llmMode
        });

        const logged = await recordAiUsageEvent({
          userEmail: session.email,
          storeSlug: body.activeStoreSlug,
          kind: 'assistant',
          provider: llmMode,
          model: llmResult.model,
          keySource: usingCustomKey ? 'custom' : 'platform',
          promptTokens: llmResult.usage.promptTokens,
          completionTokens: llmResult.usage.completionTokens,
          thoughtsTokens: llmResult.usage.thoughtsTokens,
          totalTokens: llmResult.usage.totalTokens,
          imageCount: 0,
          latencyMs: Date.now() - requestStartMs,
          estimatedTokens: llmResult.usage.estimatedTokens
        }).catch(() => null);

        return NextResponse.json({
          ...output,
          usage: logged
            ? {
                provider: logged.provider,
                model: logged.model,
                promptTokens: logged.promptTokens,
                completionTokens: logged.completionTokens,
                totalTokens: logged.totalTokens,
                estimatedInr: logged.estimatedInr
              }
            : undefined
        });
      }
    }

    const fallbackOutput = runLocalCopilotFallback({
      message: message || 'create a store',
      stores,
      activeStoreSlug: body.activeStoreSlug,
      draftState,
      origin
    });

    await recordAiUsageEvent({
      userEmail: session.email,
      storeSlug: body.activeStoreSlug,
      kind: 'assistant',
      provider: 'built-in',
      model: 'local-rules-v1',
      keySource: 'free',
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      imageCount: 0,
      latencyMs: Date.now() - requestStartMs
    }).catch(() => {});

    return NextResponse.json(fallbackOutput);
  } catch (error) {
    console.error('Seller copilot error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Assistant request failed.' },
      { status: 500 }
    );
  }
}
