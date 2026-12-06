import { NextRequest, NextResponse } from 'next/server';
import { getAllStores, getStoresByOwner, getUserByEmail } from '@/lib/db';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import {
  buildSellerCopilotPrompt,
  runLocalCopilotFallback,
  sanitizeUnifiedCopilotOutput,
  tryInstantCopilotFastPath,
  type CreateDraftState,
  type InterruptedTurnContext,
  type LiveWorkspaceContext
} from '@/lib/store-assistant';
import { estimateTokensFromText, recordAiUsageEvent } from '@/lib/ai-usage';
import { recordAiChatLog } from '@/lib/ai-chat-logs';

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

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash', 'gemini-flash-lite-latest'];

function parseModelJsonObject(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      const sliced = cleaned.slice(start, end + 1).replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(sliced) as Record<string, unknown>;
    }
    throw new Error(`Malformed JSON from AI model (${cleaned.slice(0, 80)})`);
  }
}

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
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 2800,
              responseMimeType: 'application/json'
            }
          })
        });

        if (res.ok) {
          const data = await res.json();
          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
          const parsed = parseModelJsonObject(rawText);
          const meta = data?.usageMetadata as
            | {
                promptTokenCount?: number;
                candidatesTokenCount?: number;
                thoughtsTokenCount?: number;
                totalTokenCount?: number;
              }
            | undefined;

          const hasUsage =
            typeof meta?.promptTokenCount === 'number' || typeof meta?.totalTokenCount === 'number';
          const promptTokens = hasUsage
            ? Number(meta?.promptTokenCount || 0)
            : estimateTokensFromText(
                `${systemPrompt}\n${history.map((h) => h.text).join('\n')}\n${message}`
              );
          const thoughtsTokens = Number(meta?.thoughtsTokenCount || 0);
          const completionTokens = hasUsage
            ? Number(meta?.candidatesTokenCount || 0) + thoughtsTokens
            : estimateTokensFromText(rawText);
          const totalTokens =
            hasUsage && typeof meta?.totalTokenCount === 'number'
              ? Number(meta.totalTokenCount)
              : promptTokens + completionTokens;

          return {
            parsed,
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
        if ([500, 502, 503].includes(res.status) && attempt === 0) {
          await new Promise((r) => setTimeout(r, 450));
          continue;
        }
        if (![404, 429, 500, 502, 503].includes(res.status)) {
          throw new Error(lastError);
        }
        break;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 450));
          continue;
        }
      }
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

  let sessionEmail = 'anonymous';
  let requestCurrentPath = '/';
  let requestActiveStoreSlug: string | undefined;
  let requestMessage = '';
  let hadAudioAttachment = false;

  const requestStartMs = Date.now();
  try {
    const body = (await request.json()) as {
      message?: string;
      inputMode?: 'voice' | 'text';
      stream?: boolean;
      audioBase64?: string;
      audioMimeType?: string;
      history?: HistoryTurn[];
      activeStoreSlug?: string;
      currentPath?: string;
      previousPath?: string;
      pendingConfirmation?: string | null;
      interruptedContext?: InterruptedTurnContext | null;
      workspaceContext?: LiveWorkspaceContext | null;
      draftState?: CreateDraftState;
      provider?: 'auto' | 'gemini' | 'groq' | 'built-in';
      customApiKey?: string;
    };

    sessionEmail = session.email;
    const requestedInputMode: 'voice' | 'text' =
      body.inputMode === 'voice' || Boolean(body.audioBase64) ? 'voice' : 'text';
    requestCurrentPath = typeof body.currentPath === 'string' ? body.currentPath.slice(0, 160) : '/';
    requestActiveStoreSlug = body.activeStoreSlug;
    const requestPreviousPath =
      typeof body.previousPath === 'string' ? body.previousPath.slice(0, 160) : undefined;
    const pendingConfirmation =
      typeof body.pendingConfirmation === 'string' ? body.pendingConfirmation.slice(0, 300) : null;
    const interruptedContext =
      body.interruptedContext && typeof body.interruptedContext === 'object'
        ? body.interruptedContext
        : null;
    const workspaceContext =
      body.workspaceContext && typeof body.workspaceContext === 'object'
        ? body.workspaceContext
        : null;

    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
    requestMessage = message;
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
    hadAudioAttachment = Boolean(audioAttachment);

    if (!message && !audioAttachment) {
      return NextResponse.json({ error: 'Speak or type a message first.' }, { status: 400 });
    }

    const history = Array.isArray(body.history)
      ? body.history
          .filter((h) => h && typeof h.text === 'string' && (h.role === 'user' || h.role === 'assistant'))
          .slice(-12)
          .map((h) => ({ role: h.role, text: h.text.slice(0, 2000) }))
      : [];

    type StepEmitter = (step: { id: string; label: string; status: 'active' | 'done' }) => void;

    const resolveAssistantTurn = async (emitStep: StepEmitter): Promise<Record<string, unknown>> => {
      emitStep({
        id: 'received',
        label: audioAttachment
          ? 'Listening to your voice message…'
          : message.length > 48
          ? `Reading: "${message.slice(0, 48)}…"`
          : `Reading: "${message}"`,
        status: 'done'
      });

      const isAdmin = session.role === 'admin' && isAdminEmail(session.email);
      const stores = isAdmin
        ? (await getAllStores()).filter((s) => !s.closed)
        : await getStoresByOwner(session.email);

      const user = await getUserByEmail(session.email);
      const draftState: CreateDraftState = body.draftState || { products: [] };
      const origin = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;

      emitStep({
        id: 'context',
        label:
          stores.length > 0
            ? `Checking ${stores.length} live store${stores.length === 1 ? '' : 's'} (${stores
                .slice(0, 3)
                .map((s) => s.name)
                .join(', ')}${stores.length > 3 ? ', …' : ''})`
            : 'Preparing your store setup workspace',
        status: 'done'
      });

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

      let llmFailureDetail: string | undefined;

      if (provider !== 'built-in' && message) {
        const fastOutput = tryInstantCopilotFastPath({
          message,
          stores,
          activeStoreSlug: body.activeStoreSlug,
          currentPath: requestCurrentPath,
          draftState,
          origin,
          sellerName: user?.name || session.email.split('@')[0],
          isAdmin,
          pendingConfirmation,
          interruptedContext
        });
        if (fastOutput) {
          emitStep({
            id: 'plan',
            label:
              fastOutput.uiDirectives && fastOutput.uiDirectives.length > 0
                ? 'Opening the right page now…'
                : 'Prepared instant reply',
            status: 'done'
          });

          const latencyMs = Date.now() - requestStartMs;
          await recordAiUsageEvent({
            userEmail: session.email,
            storeSlug: body.activeStoreSlug,
            kind: 'assistant',
            provider: 'built-in',
            model: 'fast-path-v1',
            keySource: 'free',
            promptTokens: 0,
            completionTokens: 0,
            totalTokens: 0,
            imageCount: 0,
            latencyMs
          }).catch(() => {});

          await recordAiChatLog({
            userEmail: session.email,
            currentPath: requestCurrentPath,
            activeStoreSlug: body.activeStoreSlug,
            eventType: 'chat_turn',
            status: 'ok',
            inputMode: requestedInputMode,
            userMessage: message,
            transcript: fastOutput.transcript,
            assistantReply: fastOutput.reply,
            provider: 'built-in',
            model: 'fast-path-v1',
            latencyMs,
            uiDirectives: (fastOutput.uiDirectives || []).map((d) => ({
              type: d.type,
              path: d.type === 'navigate' ? d.path : d.type === 'navigate_back' ? d.fallbackPath : undefined,
              tab: d.type === 'navigate' ? d.tab : undefined,
              storeSlug: 'storeSlug' in d ? d.storeSlug : undefined,
              productName: 'productName' in d ? d.productName : undefined
            })),
            actions: []
          }).catch(() => {});

          return fastOutput as unknown as Record<string, unknown>;
        }
      }

      if (provider !== 'built-in') {
        emitStep({
          id: 'plan',
          label: interruptedContext
            ? 'Merging your interruption into the in-progress workflow…'
            : audioAttachment
            ? 'Understanding multi-step voice instructions…'
            : 'Planning all store actions & navigation steps…',
          status: 'active'
        });

        const systemPrompt = buildSellerCopilotPrompt({
          stores,
          activeStoreSlug: body.activeStoreSlug,
          currentPath: requestCurrentPath,
          previousPath: requestPreviousPath,
          isAdmin,
          pendingConfirmation,
          interruptedContext,
          workspaceContext,
          draftState,
          origin,
          sellerName: user?.name || session.email.split('@')[0]
        });

        let llmResult: LlmCallResult | null = null;
        let llmMode: 'groq' | 'gemini' | null = null;
        let usingCustomKey = false;

        try {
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
        } catch (llmErr) {
          llmFailureDetail = llmErr instanceof Error ? llmErr.message : String(llmErr);
          console.error('LLM call failed, falling back to local co-pilot:', llmFailureDetail);
        }

        if (llmResult && llmMode) {
          const output = sanitizeUnifiedCopilotOutput({
            stores,
            activeStoreSlug: body.activeStoreSlug,
            currentPath: requestCurrentPath,
            draftState,
            parsed: llmResult.parsed,
            mode: llmMode,
            userText: message,
            isAdmin
          });

          const photoJobs = (output.uiDirectives || []).filter((d) => d.type === 'generate_ai_photo').length;
          const summaryBits: string[] = [];
          if (output.actions.length > 0) {
            summaryBits.push(`${output.actions.length} change${output.actions.length === 1 ? '' : 's'} ready`);
          }
          if (photoJobs > 0) {
            summaryBits.push(`${photoJobs} AI photo${photoJobs === 1 ? '' : 's'} queued`);
          }
          if ((output.uiDirectives || []).some((d) => d.type === 'navigate' || d.type === 'navigate_back')) {
            summaryBits.push('navigating to target screen');
          }

          if (output.planSteps?.length) {
            output.planSteps.forEach((stepLabel, idx) => {
              emitStep({
                id: `plan-step-${idx}`,
                label: stepLabel,
                status: 'done'
              });
            });
          }

          emitStep({
            id: 'plan',
            label:
              summaryBits.length > 0
                ? `Planned workflow: ${summaryBits.join(' · ')}`
                : 'Ready with response',
            status: 'done'
          });

          const latencyMs = Date.now() - requestStartMs;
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
            latencyMs,
            estimatedTokens: llmResult.usage.estimatedTokens
          }).catch(() => null);

          await recordAiChatLog({
            userEmail: session.email,
            currentPath: requestCurrentPath,
            activeStoreSlug: body.activeStoreSlug,
            eventType: 'chat_turn',
            status: output.actions.length > 0 ? 'pending_confirm' : 'ok',
            inputMode: requestedInputMode,
            userMessage: message,
            transcript: output.transcript,
            assistantReply: output.reply,
            provider: llmMode,
            model: llmResult.model,
            latencyMs,
            uiDirectives: (output.uiDirectives || []).map((d) => ({
              type: d.type,
              path: d.type === 'navigate' ? d.path : d.type === 'navigate_back' ? d.fallbackPath : undefined,
              tab: d.type === 'navigate' ? d.tab : undefined,
              storeSlug: 'storeSlug' in d ? d.storeSlug : undefined,
              productName: 'productName' in d ? d.productName : undefined
            })),
            actions: output.actions.map((a) => ({
              type: a.type,
              summary: a.summary,
              storeSlug: 'storeSlug' in a ? a.storeSlug : undefined
            }))
          }).catch(() => {});

          return {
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
          };
        }
      }

      const fallbackOutput = runLocalCopilotFallback({
        message: message || '',
        stores,
        activeStoreSlug: body.activeStoreSlug,
        currentPath: requestCurrentPath,
        draftState,
        origin,
        isAdmin
      });

      emitStep({
        id: 'plan',
        label:
          fallbackOutput.actions.length > 0
            ? `Prepared ${fallbackOutput.actions.length} change(s) for confirmation`
            : 'Completed request via built-in rules',
        status: 'done'
      });

      const latencyMs = Date.now() - requestStartMs;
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
        latencyMs
      }).catch(() => {});

      await recordAiChatLog({
        userEmail: session.email,
        currentPath: requestCurrentPath,
        activeStoreSlug: body.activeStoreSlug,
        eventType: llmFailureDetail ? 'server_error' : 'chat_turn',
        status: llmFailureDetail ? 'fallback' : fallbackOutput.actions.length > 0 ? 'pending_confirm' : 'ok',
        inputMode: requestedInputMode,
        userMessage: message,
        assistantReply: fallbackOutput.reply,
        provider: 'built-in',
        model: 'local-rules-v1',
        latencyMs,
        uiDirectives: (fallbackOutput.uiDirectives || []).map((d) => ({
          type: d.type,
          path: d.type === 'navigate' ? d.path : d.type === 'navigate_back' ? d.fallbackPath : undefined,
          tab: d.type === 'navigate' ? d.tab : undefined,
          storeSlug: 'storeSlug' in d ? d.storeSlug : undefined,
          productName: 'productName' in d ? d.productName : undefined
        })),
        actions: fallbackOutput.actions.map((a) => ({
          type: a.type,
          summary: a.summary,
          storeSlug: 'storeSlug' in a ? a.storeSlug : undefined
        })),
        errorMessage: llmFailureDetail,
        debugDetail: llmFailureDetail
          ? 'Primary LLM failed and auto-fell back to built-in rules'
          : provider === 'built-in'
          ? 'Seller chose built-in mode'
          : 'No LLM API key active; used built-in rules'
      }).catch(() => {});

      return fallbackOutput as unknown as Record<string, unknown>;
    };

    if (body.stream) {
      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          const sendEvent = (eventName: string, data: unknown) => {
            controller.enqueue(
              encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`)
            );
          };
          try {
            const payload = await resolveAssistantTurn((step) => sendEvent('step', step));
            sendEvent('final', payload);
          } catch (streamErr) {
            const errMsg = streamErr instanceof Error ? streamErr.message : 'Assistant stream failed.';
            sendEvent('error', { error: errMsg });
          } finally {
            controller.close();
          }
        }
      });

      return new Response(readable, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive'
        }
      });
    }

    const result = await resolveAssistantTurn(() => {});
    return NextResponse.json(result);
  } catch (error) {
    const errMessage = error instanceof Error ? error.message : 'Assistant request failed.';
    console.error('Seller copilot error:', error);
    await recordAiChatLog({
      userEmail: sessionEmail,
      currentPath: requestCurrentPath,
      activeStoreSlug: requestActiveStoreSlug,
      eventType: 'server_error',
      status: 'error',
      inputMode: hadAudioAttachment ? 'voice' : 'text',
      userMessage: requestMessage,
      errorMessage: errMessage,
      debugDetail: error instanceof Error ? error.stack?.slice(0, 600) : undefined,
      latencyMs: Date.now() - requestStartMs
    }).catch(() => {});
    return NextResponse.json({ error: errMessage }, { status: 500 });
  }
}
