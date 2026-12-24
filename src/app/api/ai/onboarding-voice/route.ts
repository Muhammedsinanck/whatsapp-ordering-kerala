import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { canAccessStoreAssistant } from '@/lib/accounts';
import {
  detectCommand,
  phoneAttemptedButInvalid,
  nextOnboardingPrompt,
  sanitizeOnboardingOps,
  type OnboardingVoiceContext,
  type OnboardingVoiceOps,
  type OnboardingVoiceResult
} from '@/lib/onboarding-voice';
import {
  buildManualGuidesForContext,
  buildQuotaExhaustedReply,
  clearQuotaState,
  getModelQuotaCooldown,
  getQuotaCooldown,
  isQuotaExhaustedError,
  markModelQuotaExhausted,
  markQuotaExhausted,
  parseRetryAfterSeconds
} from '@/lib/ai-quota';
import { COUNTRIES } from '@/lib/countries';
import { ASK_PHONE, ASK_PHONE_AGAIN } from '@/lib/onboarding-voice-plan';
import { recordAiChatLog } from '@/lib/ai-chat-logs';
import { estimateTokensFromText, recordAiUsageEvent } from '@/lib/ai-usage';
import { detectSpokenLanguage } from '@/lib/store-assistant';
import { transcribeVoiceAudio } from '@/lib/voice-stt';
import { isAiImageGeneratorEnabled } from '@/lib/feature-flags';
import { KadoQuotaExhaustedError, callKadoChatJson, isKadoApiKey } from '@/lib/kado';

interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

function buildPrompt(ctx: OnboardingVoiceContext, allowAiImageGeneration: boolean): string {
  const photoRule = allowAiImageGeneration
    ? `- "generatePhoto": set true ONLY if the seller explicitly asks to generate/create an AI photo or image for their product. When a product is newly added without a photo, ask warmly if they have the product in front of them to snap with the camera, want to upload a photo, or want you to create an AI studio photo!`
    : `- "generatePhoto": ALWAYS false (AI photo generation is currently disabled). NEVER offer AI-generated images. When a product is newly added without a photo, ask warmly if they want to snap a photo with the camera or upload one from their gallery.`;
  return `You fill a store-setup form for a non-technical seller from what they SAY (English, Malayalam, Hindi, Arabic, Manglish, Hinglish). Return ONLY JSON.

Form state: step="${ctx.step}", shopName="${ctx.name || ''}", country="${ctx.country || ''}", productsAdded=${ctx.productsCount}, productNameOnScreen="${ctx.productName || ''}", productPriceOnScreen="${ctx.productPrice || ''}", whatsappEntered=${ctx.hasPhone}.
Steps: country (shop name + country) -> products (name, price, photo) -> review (preview, WhatsApp number, publish).
Country codes: ${COUNTRIES.slice(0, 12).map((c) => `${c.code}=${c.name}`).join(', ')}.

Rules:
- Extract ONLY what the seller actually said. Never invent a phone number, price, or name.
- Use recent conversation history to resolve follow-ups like "make it 350", "I prefer the first name", or corrections.
- "phone": digits only, include country code if spoken. Convert spoken digits ("nine eight seven") to numerals.
- "products": every product that has a numeric price (> 0). Prices in the shop currency; ignore currency words.
- "productName": if the seller mentions a single product name WITHOUT a price yet, put it in "productName" and ask for its price in "reply".
${photoRule}
- "switchLanguage": "en" | "ml" | "hi" | "ar" if the seller asks to speak/switch to that language.
- "exitTo": "/" or "/dashboard" ONLY if the seller explicitly asks to leave setup and go to the home page or dashboard.
- "handoffToAssistant": true ONLY if the seller asks about their existing live stores (e.g. list, delete, edit, or share an existing store) instead of setting up this new store.
- "command": one of next | back | preview | publish | add_another | toggle_details | none. "publish" only if they clearly want to go live. "next"/"continue"/"done" moves forward.
- Fix obvious transcription errors in names, keep the seller's own words otherwise.
- If a product name is vague ("fabric 2", "item"), still add it but gently suggest a better buyer-attracting name in "reply".
- "reply": 1-2 short, warm, encouraging sentences in the SELLER'S LANGUAGE celebrating what you filled and asking the ONE next exciting thing needed. No jargon.
- "spokenReply": lively, friendly, natural spoken version of "reply" (warm human rhythm, zero symbols or URLs — e.g. "Lovely name! Now tell me your first product and its price, and I will build it right in front of you!").
- If audio is attached, put the exact words in "transcript".

JSON shape:
{"transcript"?:string,"handoffToAssistant"?:boolean,"ops":{"name"?:string,"country"?:string,"phone"?:string,"tagline"?:string,"description"?:string,"productName"?:string,"products"?:[{"name":string,"price":number}],"generatePhoto"?:boolean,"switchLanguage"?:"en"|"ml"|"hi"|"ar","exitTo"?:"/"|"/dashboard","command"?:string},"reply":string,"spokenReply":string}`;
}

async function askKadoModel(
  apiKey: string,
  ctx: OnboardingVoiceContext,
  history: HistoryTurn[],
  message: string,
  userEmail: string,
  allowAiImageGeneration: boolean
): Promise<{
  parsed?: Record<string, unknown>;
  model?: string;
  provider?: 'kado';
  usage?: { promptTokens: number; completionTokens: number; thoughtsTokens: number; totalTokens: number; estimatedTokens: boolean };
  quotaExhausted?: boolean;
  retryAfterSeconds?: number;
}> {
  if (!apiKey || !message) return {};
  try {
    const res = await callKadoChatJson({
      apiKey,
      systemPrompt: buildPrompt(ctx, allowAiImageGeneration),
      history,
      message,
      userEmail,
      temperature: 0.1,
      maxTokens: 700,
      timeoutMs: 14_000
    });
    return {
      parsed: res.parsed,
      model: res.model,
      provider: 'kado',
      usage: res.usage
    };
  } catch (err) {
    if (err instanceof KadoQuotaExhaustedError) {
      return { quotaExhausted: true, retryAfterSeconds: err.retryAfterSeconds };
    }
    return {};
  }
}

async function askGroqModel(
  groqKey: string,
  ctx: OnboardingVoiceContext,
  history: HistoryTurn[],
  message: string,
  allowAiImageGeneration: boolean
): Promise<{
  parsed?: Record<string, unknown>;
  model?: string;
  provider?: 'groq';
  usage?: { promptTokens: number; completionTokens: number; thoughtsTokens: number; totalTokens: number; estimatedTokens: boolean };
  quotaExhausted?: boolean;
  retryAfterSeconds?: number;
}> {
  if (!groqKey || !message) return {};
  const cooldown = getQuotaCooldown(groqKey, 'llm');
  if (cooldown.exhausted) {
    return { quotaExhausted: true, retryAfterSeconds: cooldown.retryAfterSeconds };
  }
  const sysPrompt = buildPrompt(ctx, allowAiImageGeneration);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
        'Content-Type': 'application/json'
      },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.1,
        max_tokens: 700,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: sysPrompt },
          ...history.map((h) => ({ role: h.role, content: h.text })),
          { role: 'user', content: message }
        ]
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      if (isQuotaExhaustedError(res.status, errText)) {
        const retryAfterSeconds = parseRetryAfterSeconds(res.headers.get('retry-after'), errText);
        markQuotaExhausted(groqKey, 'llm', { retryAfterSeconds, reason: errText.slice(0, 160) });
        return { quotaExhausted: true, retryAfterSeconds };
      }
      return {};
    }
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content || '{}';
    const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
    const promptTokens = Number(data?.usage?.prompt_tokens) || estimateTokensFromText(sysPrompt + message);
    const completionTokens = Number(data?.usage?.completion_tokens) || estimateTokensFromText(cleaned);
    return {
      parsed: JSON.parse(cleaned) as Record<string, unknown>,
      model: 'llama-3.3-70b-versatile',
      provider: 'groq',
      usage: {
        promptTokens,
        completionTokens,
        thoughtsTokens: 0,
        totalTokens: Number(data?.usage?.total_tokens) || promptTokens + completionTokens,
        estimatedTokens: !data?.usage?.total_tokens
      }
    };
  } catch {
    return {};
  }
}

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: 'Sign in to use voice setup.' }, { status: 401 });
  if (!canAccessStoreAssistant(session.email)) {
    return NextResponse.json({ error: 'Assistant is currently available only to allowlisted accounts.' }, { status: 403 });
  }

  const limit = checkRateLimit(`ai:onboarding-voice:${session.email}:${getClientIp(request)}`, 60, 10 * 60 * 1000);
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds, 'Voice setup limit reached. Please wait a moment.');

  const startedAt = Date.now();
  try {
    const body = (await request.json()) as {
      message?: string;
      audioBase64?: string;
      audioMimeType?: string;
      languageHint?: string;
      history?: HistoryTurn[];
      context?: Partial<OnboardingVoiceContext>;
      customApiKey?: string;
      retryAi?: boolean;
    };
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2500) : '';
    const mime = (typeof body.audioMimeType === 'string' ? body.audioMimeType : '').split(';')[0].trim().toLowerCase();
    const audio =
      typeof body.audioBase64 === 'string' &&
      body.audioBase64.length > 0 &&
      body.audioBase64.length <= 12_000_000 &&
      /^audio\/(webm|mp4|mpeg|mp3|ogg|wav|aac|flac)$/.test(mime)
        ? { base64: body.audioBase64, mimeType: mime }
        : undefined;
    if (!message && !audio) return NextResponse.json({ error: 'Say something first.' }, { status: 400 });

    const history: HistoryTurn[] = Array.isArray(body.history)
      ? body.history
          .filter((h) => h && typeof h.text === 'string' && (h.role === 'user' || h.role === 'assistant'))
          .slice(-6)
          .map((h) => ({ role: h.role, text: h.text.slice(0, 500) }))
      : [];

    const c = body.context || {};
    const ctx: OnboardingVoiceContext = {
      step: typeof c.step === 'string' ? c.step.slice(0, 30) : 'country',
      signedIn: true,
      name: typeof c.name === 'string' ? c.name.slice(0, 100) : '',
      country: typeof c.country === 'string' ? c.country.slice(0, 2) : '',
      productsCount: Number.isFinite(Number(c.productsCount)) ? Math.max(0, Number(c.productsCount)) : 0,
      productName: typeof c.productName === 'string' ? c.productName.slice(0, 100) : '',
      productPrice: typeof c.productPrice === 'string' ? c.productPrice.slice(0, 20) : '',
      hasPhone: Boolean(c.hasPhone)
    };

    const allowAiImageGeneration = isAiImageGeneratorEnabled();
    const rawCustomKey = typeof body.customApiKey === 'string' ? body.customApiKey.trim() : '';
    const isCustomKado = isKadoApiKey(rawCustomKey);
    const isCustomGroq = rawCustomKey.startsWith('gsk_');
    const kadoKey = isCustomKado ? rawCustomKey : (process.env.KADO_API_KEY || '').trim();
    const groqKey = isCustomGroq ? rawCustomKey : (process.env.GROQ_API_KEY || '').trim();
    if (body.retryAi) {
      if (kadoKey) clearQuotaState(kadoKey, 'llm');
      if (groqKey) clearQuotaState(groqKey, 'llm');
    }
    const hasExternalStt = Boolean(groqKey || process.env.OPENAI_API_KEY);
    const contextTerms = [ctx.name, ctx.productName].filter((s): s is string => Boolean(s));
    let effectiveMessage = message;
    let sttTranscript: string | undefined;
    if (audio && hasExternalStt) {
      const stt = await transcribeVoiceAudio({
        base64: audio.base64,
        mimeType: audio.mimeType,
        languageHint: typeof body.languageHint === 'string' ? body.languageHint : undefined,
        contextTerms,
        customGroqKey: isCustomGroq ? rawCustomKey : undefined
      });
      if (stt) {
        if (stt.inaudible || !stt.transcript) {
          if (!message) {
            return NextResponse.json({
              ignored: true,
              ops: {},
              reply: '',
              spokenReply: '',
              transcript: '',
              source: 'llm'
            });
          }
        } else {
          effectiveMessage = stt.transcript;
          sttTranscript = stt.transcript;
        }
      }
    }

    if (!effectiveMessage && audio) {
      return NextResponse.json({
        ignored: true,
        ops: {},
        reply: '',
        spokenReply: '',
        transcript: '',
        source: 'llm'
      });
    }

    let modelRes: {
      parsed?: Record<string, unknown>;
      model?: string;
      provider?: 'kado' | 'groq';
      usage?: { promptTokens: number; completionTokens: number; thoughtsTokens: number; totalTokens: number; estimatedTokens: boolean };
      quotaExhausted?: boolean;
      retryAfterSeconds?: number;
    } =
      isCustomGroq && groqKey
        ? await askGroqModel(groqKey, ctx, history, effectiveMessage, allowAiImageGeneration)
        : kadoKey
        ? await askKadoModel(kadoKey, ctx, history, effectiveMessage, session.email, allowAiImageGeneration)
        : {};
    if (!modelRes.parsed && groqKey && !isCustomGroq) {
      const groqFallback = await askGroqModel(groqKey, ctx, history, effectiveMessage, allowAiImageGeneration);
      if (groqFallback.parsed) modelRes = groqFallback;
    }
    const model =
      modelRes.parsed && modelRes.model
        ? {
            parsed: modelRes.parsed,
            model: modelRes.model,
            provider: modelRes.provider || ('kado' as const),
            usage: modelRes.usage
          }
        : null;

    if (!model) {
      // Pure AI-Only rule: never silently run heuristic onboarding regexes when AI quota is exhausted or unavailable
      const isQuota = Boolean(modelRes.quotaExhausted);
      const copy = isQuota
        ? buildQuotaExhaustedReply('llm', modelRes.retryAfterSeconds)
        : {
            reply: 'AI setup assistant is temporarily unavailable. Use the highlighted form fields below to continue manually!',
            spokenReply: 'Our AI setup assistant is temporarily unavailable. You can fill the highlighted fields on screen manually!'
          };
      const manualGuides = buildManualGuidesForContext({
        currentPath: '/onboarding',
        draftState: {
          name: ctx.name,
          products: Array.from({ length: ctx.productsCount }, (_, i) => ({
            id: `draft-${i}`,
            name: i === 0 && ctx.productName ? ctx.productName : `Product ${i + 1}`,
            price: Number(ctx.productPrice) || 1
          }))
        }
      });
      await recordAiChatLog({
        userEmail: session.email,
        currentPath: `/onboarding#${ctx.step}`,
        eventType: 'server_error',
        status: 'error',
        inputMode: audio ? 'voice' : 'text',
        userMessage: message,
        assistantReply: copy.reply,
        provider: 'built-in',
        model: isQuota ? 'quota-exhausted' : 'ai-unavailable',
        latencyMs: Date.now() - startedAt,
        uiDirectives: [],
        actions: [],
        errorMessage: isQuota ? 'AI quota exhausted' : 'AI unavailable'
      }).catch(() => {});

      return NextResponse.json({
        ops: {},
        reply: copy.reply,
        spokenReply: copy.spokenReply,
        transcript: sttTranscript || effectiveMessage,
        quotaExhausted: isQuota,
        quotaScope: isQuota ? 'llm' : undefined,
        retryAfterSeconds: modelRes.retryAfterSeconds,
        aiUnavailable: !isQuota,
        manualGuides,
        source: isQuota ? 'quota_exhausted' : 'ai_unavailable'
      });
    }

    let result: OnboardingVoiceResult;
    {
      const rawTranscript = typeof model.parsed.transcript === 'string' ? model.parsed.transcript.trim() : '';
      const ops: OnboardingVoiceOps = sanitizeOnboardingOps(model.parsed.ops);
      if (!allowAiImageGeneration && ops.generatePhoto) {
        delete ops.generatePhoto;
      }
      const transcript = sttTranscript || rawTranscript || effectiveMessage;
      const effectiveText = transcript || effectiveMessage;
      // Safety net: if the model forgot an obvious navigation word or language switch, honour it
      if (!ops.command) {
        const cmd = detectCommand(effectiveText);
        if (cmd !== 'none') ops.command = cmd;
      }
      if (!ops.switchLanguage) {
        const spokenLang = detectSpokenLanguage(effectiveText);
        if (spokenLang && /\b(?:malayalam|hindi|arabic|english)\b|മലയാളത്തിൽ|हिंदी/i.test(effectiveText)) {
          ops.switchLanguage = spokenLang;
        }
      }
      if (phoneAttemptedButInvalid(effectiveText, ops.phone, ctx.step)) ops.phoneUnclear = true;
      const reply =
        (typeof model.parsed.reply === 'string' && model.parsed.reply.trim()) || nextOnboardingPrompt(ctx, ops);
      const preferredLocale =
        ops.switchLanguage || detectSpokenLanguage(effectiveText) || detectSpokenLanguage(reply) || undefined;
      result = {
        ops,
        reply,
        spokenReply: (typeof model.parsed.spokenReply === 'string' && model.parsed.spokenReply.trim()) || reply,
        transcript,
        preferredLocale,
        handoffToAssistant: Boolean(model.parsed.handoffToAssistant),
        source: 'llm'
      };
    }

    // A number the seller tried to give but we could not capture must be asked for again, never silently dropped
    const wantsPublish = result.ops.command === 'publish';
    if (result.ops.phoneUnclear) {
      result.reply = ASK_PHONE_AGAIN;
      result.spokenReply = ASK_PHONE_AGAIN;
    } else if (!ctx.hasPhone && !result.ops.phone && (ctx.step === 'review' || wantsPublish)) {
      if (!/whats\s*app|number/i.test(result.reply)) result.reply = `${result.reply} ${ASK_PHONE}`.trim();
      if (!/whats\s*app|number/i.test(result.spokenReply)) result.spokenReply = `${result.spokenReply} ${ASK_PHONE}`.trim();
    }

    if (model?.usage) {
      await recordAiUsageEvent({
        userEmail: session.email,
        kind: 'assistant',
        provider: model.provider,
        model: model.model,
        keySource:
          (model.provider === 'kado' && isCustomKado) || (model.provider === 'groq' && isCustomGroq)
            ? 'custom'
            : 'platform',
        promptTokens: model.usage.promptTokens,
        completionTokens: model.usage.completionTokens,
        thoughtsTokens: model.usage.thoughtsTokens,
        totalTokens: model.usage.totalTokens,
        estimatedTokens: model.usage.estimatedTokens,
        imageCount: 0,
        latencyMs: Date.now() - startedAt
      }).catch(() => {});
    }

    await recordAiChatLog({
      userEmail: session.email,
      currentPath: `/onboarding#${ctx.step}`,
      eventType: 'chat_turn',
      status: 'ok',
      inputMode: audio ? 'voice' : 'text',
      userMessage: message,
      transcript: result.transcript,
      assistantReply: result.reply,
      provider: model ? model.provider : 'built-in',
      model: model ? model.model : 'onboarding-rules-v1',
      latencyMs: Date.now() - startedAt,
      uiDirectives: result.ops.exitTo ? [{ type: 'navigate', path: result.ops.exitTo }] : [],
      actions: []
    }).catch(() => {});

    return NextResponse.json(result);
  } catch (error) {
    console.error('Onboarding voice error:', error);
    return NextResponse.json({ error: 'Could not understand that. Please try again.' }, { status: 500 });
  }
}
