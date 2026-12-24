import { NextRequest, NextResponse } from 'next/server';
import { getAllStores, getStoresByOwner, getUserByEmail } from '@/lib/db';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { canAccessStoreAssistant, isAdminEmail } from '@/lib/accounts';
import {
  buildSellerCopilotPrompt,
  countWorkUnits,
  isCancelPhrase,
  isConfirmPhrase,
  sanitizeUnifiedCopilotOutput,
  type CreateDraftState,
  type InterruptedTurnContext,
  type LiveWorkspaceContext
} from '@/lib/store-assistant';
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
import { estimateTokensFromText, recordAiUsageEvent } from '@/lib/ai-usage';
import { recordAiChatLog } from '@/lib/ai-chat-logs';
import { DIGEST_MAX_CHARS, selectRecentTurns } from '@/lib/chat-context';
import { transcribeVoiceAudio } from '@/lib/voice-stt';
import { sanitizeVisibleControls } from '@/lib/ui-action-manifest';
import { resolvePublicOrigin } from '@/lib/share-store';
import { isAiImageGeneratorEnabled } from '@/lib/feature-flags';
import { KadoQuotaExhaustedError, callKadoChatJson, isKadoApiKey } from '@/lib/kado';

interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export async function GET(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!canAccessStoreAssistant(session.email)) {
    return NextResponse.json({ error: 'Assistant is currently available only to allowlisted accounts.' }, { status: 403 });
  }
  const imageGeneratorEnabled = isAiImageGeneratorEnabled();
  return NextResponse.json({
    configured: {
      kado: Boolean(process.env.KADO_API_KEY),
      gemini: false,
      groq: Boolean(process.env.GROQ_API_KEY),
      imageGeneratorEnabled,
      cloudflareImages: Boolean(
        imageGeneratorEnabled && process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN
      ),
      hfImages: Boolean(imageGeneratorEnabled && (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY)),
      pollinationsImages: Boolean(imageGeneratorEnabled && process.env.POLLINATIONS_API_KEY),
      openAiImages: Boolean(imageGeneratorEnabled && process.env.OPENAI_API_KEY)
    }
  });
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

async function callGroqText(
  apiKey: string,
  systemPrompt: string,
  history: HistoryTurn[],
  message: string
): Promise<LlmCallResult> {
  const defaultModel = 'llama-3.3-70b-versatile';
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(20_000),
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
        ...history.map((h) => ({ role: h.role, content: h.text })),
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
  if (!canAccessStoreAssistant(session.email)) {
    return NextResponse.json({ error: 'Assistant is currently available only to allowlisted accounts.' }, { status: 403 });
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
      languageHint?: string;
      history?: HistoryTurn[];
      conversationDigest?: string;
      activeStoreSlug?: string;
      currentPath?: string;
      previousPath?: string;
      pendingConfirmation?: string | null;
      interruptedContext?: InterruptedTurnContext | null;
      workspaceContext?: LiveWorkspaceContext | null;
      draftState?: CreateDraftState;
      provider?: 'auto' | 'kado' | 'groq' | 'gemini' | 'built-in';
      customApiKey?: string;
      retryAi?: boolean;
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
    const workspaceContext: LiveWorkspaceContext | null =
      body.workspaceContext && typeof body.workspaceContext === 'object'
        ? {
            ...body.workspaceContext,
            visibleControls: sanitizeVisibleControls(body.workspaceContext.visibleControls),
            openWindows: Array.isArray(body.workspaceContext.openWindows)
              ? body.workspaceContext.openWindows
                  .filter((w) => w && typeof w.id === 'string' && typeof w.label === 'string')
                  .slice(0, 10)
                  .map((w) => ({ id: w.id.slice(0, 40), label: w.label.slice(0, 80) }))
              : undefined
          }
        : null;

    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2500) : '';
    requestMessage = message;
    const rawAudioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawAudioMime = typeof body.audioMimeType === 'string' ? body.audioMimeType.trim().toLowerCase() : '';
    const baseAudioMime = rawAudioMime.split(';')[0]?.trim() || 'audio/webm';
    const hasValidAudio =
      Boolean(rawAudioBase64) &&
      rawAudioBase64.length <= 12_000_000 &&
      /^audio\/(webm|mp4|mpeg|mp3|ogg|wav|aac|flac)$/.test(baseAudioMime);

    const audioAttachment: AudioAttachment | null = hasValidAudio
      ? { base64: rawAudioBase64, mimeType: baseAudioMime }
      : null;
    hadAudioAttachment = Boolean(audioAttachment);

    if (!message && !audioAttachment) {
      return NextResponse.json({ error: 'Speak or type a message first.' }, { status: 400 });
    }

    // Never trust the client to bound context: re-validate, compact and token-budget the history here too.
    const history = selectRecentTurns(
      Array.isArray(body.history)
        ? body.history
            .filter((h) => h && typeof h.text === 'string' && (h.role === 'user' || h.role === 'assistant'))
            .slice(-40)
            .map((h) => ({ role: h.role, text: h.text.slice(0, 4000) }))
        : []
    ).recent;
    const conversationDigest =
      typeof body.conversationDigest === 'string' ? body.conversationDigest.trim().slice(0, DIGEST_MAX_CHARS) : '';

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
      const origin = resolvePublicOrigin(request.nextUrl.origin);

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

      const rawProvider = body.provider || 'auto';
      const provider = rawProvider === 'gemini' ? 'auto' : rawProvider;
      const customKey = typeof body.customApiKey === 'string' ? body.customApiKey.trim() : '';
      const imageGeneratorEnabled = isAiImageGeneratorEnabled();

      const kadoKey =
        provider === 'kado' && customKey
          ? customKey
          : provider === 'auto' && isKadoApiKey(customKey)
          ? customKey
          : (process.env.KADO_API_KEY || '').trim();

      const groqKey =
        provider === 'groq' && customKey
          ? customKey
          : provider === 'auto' && customKey.startsWith('gsk_')
          ? customKey
          : (process.env.GROQ_API_KEY || '').trim();

      if (body.retryAi) {
        if (kadoKey) clearQuotaState(kadoKey, 'llm');
        if (groqKey) clearQuotaState(groqKey, 'llm');
      }

      // Stage 1: Dedicated Speech-to-Text when Groq Whisper / OpenAI STT is configured.
      // Otherwise rely on the browser SpeechRecognition transcript passed in `message`.
      const contextTerms: string[] = [];
      for (const s of stores) {
        if (s.name) contextTerms.push(s.name);
        if (s.slug) contextTerms.push(s.slug.replace(/-/g, ' '));
        for (const p of (s.products || []).slice(0, 8)) {
          if (p.name) contextTerms.push(p.name);
        }
      }
      if (draftState.name) contextTerms.push(draftState.name);
      for (const dp of (draftState.products || []).slice(0, 8)) {
        if (dp.name) contextTerms.push(dp.name);
      }
      for (const vc of (workspaceContext?.visibleControls || []).slice(0, 10)) {
        if (vc.action) contextTerms.push(vc.action);
      }

      let effectiveMessage = message;
      let sttTranscript: string | undefined;

      const hasExternalStt = Boolean(groqKey || process.env.OPENAI_API_KEY);
      if (audioAttachment && hasExternalStt) {
        emitStep({ id: 'stt', label: 'Transcribing your voice clearly…', status: 'active' });
        const stt = await transcribeVoiceAudio({
          base64: audioAttachment.base64,
          mimeType: audioAttachment.mimeType,
          languageHint: typeof body.languageHint === 'string' ? body.languageHint : undefined,
          contextTerms,
          customGroqKey: groqKey || undefined
        });
        if (stt) {
          if (stt.inaudible || !stt.transcript) {
            if (!message) {
              emitStep({ id: 'stt', label: 'No clear speech heard', status: 'done' });
              return {
                mode: 'kado',
                ignored: true,
                reply: '',
                spokenReply: '',
                actions: [],
                uiDirectives: [],
                draftState
              } as unknown as Record<string, unknown>;
            }
            emitStep({ id: 'stt', label: `Heard: "${message.slice(0, 52)}"`, status: 'done' });
          } else {
            effectiveMessage = stt.transcript;
            sttTranscript = stt.transcript;
            requestMessage = stt.transcript;
            emitStep({
              id: 'stt',
              label:
                stt.transcript.length > 56
                  ? `Heard: "${stt.transcript.slice(0, 56)}…"`
                  : `Heard: "${stt.transcript}"`,
              status: 'done'
            });
          }
        }
      }

      if (!effectiveMessage && audioAttachment) {
        emitStep({ id: 'stt', label: 'Could not hear words clearly', status: 'done' });
        return {
          mode: 'kado',
          ignored: true,
          reply: '',
          spokenReply: '',
          actions: [],
          uiDirectives: [],
          draftState
        } as unknown as Record<string, unknown>;
      }

      let llmFailureDetail: string | undefined;
      let quotaExhaustedRetrySec: number | undefined;

      // A bare "yes"/"cancel" while changes are staged must never reach the LLM: it tends to re-plan
      // (re-queueing photos) and even claim "saved" before anything is saved. The client applies the decision.
      if (effectiveMessage && (pendingConfirmation || workspaceContext?.pendingConfirmationActions?.length)) {
        const confirming = isConfirmPhrase(effectiveMessage);
        if (confirming || isCancelPhrase(effectiveMessage)) {
          emitStep({ id: 'plan', label: confirming ? 'Applying your approved changes…' : 'Cancelling staged changes…', status: 'done' });
          const reply = confirming ? 'Saving your changes now…' : 'Okay, cancelling those changes.';
          await recordAiChatLog({
            userEmail: session.email,
            currentPath: requestCurrentPath,
            activeStoreSlug: body.activeStoreSlug,
            eventType: 'chat_turn',
            status: 'ok',
            inputMode: requestedInputMode,
            userMessage: effectiveMessage,
            transcript: sttTranscript || effectiveMessage,
            assistantReply: reply,
            provider: 'built-in',
            model: 'confirm-guard-v1',
            latencyMs: Date.now() - requestStartMs,
            uiDirectives: [],
            actions: []
          }).catch(() => {});
          return {
            mode: 'built-in',
            transcript: sttTranscript || effectiveMessage,
            reply,
            spokenReply: reply,
            actions: [],
            uiDirectives: [],
            pendingDecision: confirming ? 'confirm' : 'cancel',
            draftState
          } as unknown as Record<string, unknown>;
        }
      }

      // Pure AI-only integration: never intercept messages with heuristic fast-paths or rule fallbacks.
      if ((kadoKey || groqKey) && effectiveMessage) {
        emitStep({
          id: 'plan',
          label: interruptedContext
            ? 'Updating your plan with your latest instruction…'
            : audioAttachment
            ? 'Listening & planning your store steps with AI…'
            : 'Planning your store actions with AI…',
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
          conversationDigest,
          sellerName: user?.name || session.email.split('@')[0],
          allowAiImageGeneration: imageGeneratorEnabled
        });

        let llmResult: LlmCallResult | null = null;
        let llmMode: 'kado' | 'groq' | null = null;
        let usingCustomKey = false;

        try {
          if ((provider === 'groq' || (provider === 'auto' && customKey.startsWith('gsk_'))) && groqKey) {
            llmResult = await callGroqText(groqKey, systemPrompt, history, effectiveMessage);
            llmMode = 'groq';
            usingCustomKey = Boolean(customKey && groqKey === customKey);
          } else if ((provider === 'kado' || provider === 'auto') && kadoKey) {
            try {
              llmResult = await callKadoChatJson({
                apiKey: kadoKey,
                systemPrompt,
                history,
                message: effectiveMessage,
                userEmail: session.email
              });
              llmMode = 'kado';
              usingCustomKey = Boolean(customKey && kadoKey === customKey);
            } catch (kadoErr) {
              if (provider === 'auto' && groqKey) {
                llmResult = await callGroqText(groqKey, systemPrompt, history, effectiveMessage);
                llmMode = 'groq';
                usingCustomKey = Boolean(customKey && groqKey === customKey);
              } else {
                throw kadoErr;
              }
            }
          } else if (groqKey) {
            llmResult = await callGroqText(groqKey, systemPrompt, history, effectiveMessage);
            llmMode = 'groq';
            usingCustomKey = Boolean(customKey && groqKey === customKey);
          }
        } catch (llmErr) {
          if (llmErr instanceof KadoQuotaExhaustedError) {
            quotaExhaustedRetrySec = llmErr.retryAfterSeconds;
            llmFailureDetail = llmErr.message;
          } else {
            llmFailureDetail = llmErr instanceof Error ? llmErr.message : String(llmErr);
            if (isQuotaExhaustedError(undefined, llmFailureDetail)) {
              quotaExhaustedRetrySec = parseRetryAfterSeconds(null, llmFailureDetail);
              if (kadoKey) {
                markQuotaExhausted(kadoKey, 'llm', {
                  retryAfterSeconds: quotaExhaustedRetrySec,
                  reason: llmFailureDetail
                });
              }
            }
          }
          console.error('AI call did not complete (no heuristic fallback):', llmFailureDetail);
        }

        if (llmResult && llmMode) {
          const hasPending = Boolean(pendingConfirmation || workspaceContext?.pendingConfirmationActions?.length);
          const sanitizeParsed = (parsed: Record<string, unknown>) =>
            sanitizeUnifiedCopilotOutput({
              stores,
              activeStoreSlug: body.activeStoreSlug,
              currentPath: requestCurrentPath,
              draftState,
              parsed,
              mode: llmMode!,
              userText: effectiveMessage,
              isAdmin,
              visibleControls: workspaceContext?.visibleControls,
              hasPendingConfirmation: hasPending,
              allowAiImageGeneration: imageGeneratorEnabled
            });
          let output = sanitizeParsed(llmResult.parsed);
          const lockedTranscript = sttTranscript || effectiveMessage || undefined;
          if (lockedTranscript) output.transcript = lockedTranscript;

          // Completeness guard: if the model listed N ready tasks but produced fewer units of work, ask it once
          // to finish the missing ones instead of silently completing only the first task.
          const readyTasks = (output.taskPlan || []).filter((t) => t.status === 'ready');
          if (readyTasks.length >= 2 && countWorkUnits(output) < readyTasks.length) {
            emitStep({ id: 'verify', label: `Double-checking all ${readyTasks.length} tasks are covered…`, status: 'active' });
            try {
              const repairMessage = `${effectiveMessage || output.transcript || ''}\n\n[SYSTEM CHECK] You listed ${readyTasks.length} ready tasks (${readyTasks
                .map((t, i) => `${i + 1}) ${t.title}`)
                .join('; ')}) but produced only ${countWorkUnits(output)} actions/directives. Output the COMPLETE set again so EVERY ready task is covered, in the seller's order.`;
              const repaired =
                llmMode === 'groq'
                  ? await callGroqText(groqKey, systemPrompt, history, repairMessage)
                  : await callKadoChatJson({
                      apiKey: kadoKey,
                      systemPrompt,
                      history,
                      message: repairMessage,
                      userEmail: session.email
                    });
              const repairedOutput = sanitizeParsed(repaired.parsed);
              if (countWorkUnits(repairedOutput) > countWorkUnits(output)) {
                output = repairedOutput;
                if (lockedTranscript) output.transcript = lockedTranscript;
                llmResult = {
                  ...repaired,
                  usage: {
                    promptTokens: llmResult.usage.promptTokens + repaired.usage.promptTokens,
                    completionTokens: llmResult.usage.completionTokens + repaired.usage.completionTokens,
                    thoughtsTokens: llmResult.usage.thoughtsTokens + repaired.usage.thoughtsTokens,
                    totalTokens: llmResult.usage.totalTokens + repaired.usage.totalTokens,
                    estimatedTokens: llmResult.usage.estimatedTokens || repaired.usage.estimatedTokens
                  }
                };
              }
            } catch (repairErr) {
              console.warn('Task completeness repair failed:', repairErr);
            }
            emitStep({ id: 'verify', label: 'All tasks checked', status: 'done' });
          }

          // Confirmation safety net (handles voice-only transcripts, multilingual approvals, and LLM hallucinated "Done!"):
          // Whenever pendingConfirmation is active and the seller approved/cancelled, NEVER re-plan or falsely say "Done!"
          // without emitting pendingDecision so the client executes the staged actions for real.
          if (hasPending) {
            const effectiveUtterance = output.transcript || effectiveMessage;
            const phraseConfirm = Boolean(effectiveUtterance && isConfirmPhrase(effectiveUtterance));
            const phraseCancel = Boolean(effectiveUtterance && isCancelPhrase(effectiveUtterance));
            const replyClaimsExecution =
              output.actions.length === 0 &&
              /\b(?:execut(?:ed|ing)\s+the\s+delet|permanently\s+deleted|all\s+changes\s+saved|changes\s+(?:are|have\s+been)\s+saved|deleted\s+.*as\s+requested|done!)\b/i.test(
                output.reply
              );
            const resolvedDecision: 'confirm' | 'cancel' | undefined = phraseConfirm
              ? 'confirm'
              : phraseCancel
              ? 'cancel'
              : output.pendingDecision
              ? output.pendingDecision
              : replyClaimsExecution && !/\b(?:add|price|rename|create|new|change)\b/i.test(effectiveUtterance)
              ? 'confirm'
              : undefined;

            if (resolvedDecision && (output.actions.length === 0 || phraseConfirm || phraseCancel)) {
              output.pendingDecision = resolvedDecision;
              output.actions = [];
              output.uiDirectives = [];
              output.planSteps = undefined;
              output.reply =
                resolvedDecision === 'confirm' ? 'Saving your changes now…' : 'Okay, cancelling those changes.';
              output.spokenReply = output.reply;
            }
          }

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
            userMessage: effectiveMessage,
            transcript: output.transcript || sttTranscript,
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

      // Strict AI-Only Rule: NEVER intercept or guess with heuristic rules when quota is exhausted or AI is unavailable.
      // Return clear quota/availability status + screen-aware manual guides so the seller can continue smoothly.
      const manualGuides = buildManualGuidesForContext({
        currentPath: requestCurrentPath,
        activeStoreSlug: body.activeStoreSlug,
        stores,
        draftState
      });
      const isQuotaExhausted = quotaExhaustedRetrySec !== undefined;
      const quotaCopy = isQuotaExhausted
        ? buildQuotaExhaustedReply('llm', quotaExhaustedRetrySec)
        : {
            reply: !kadoKey && !groqKey
              ? 'No AI API key is configured right now. Add a Kado API key (kado_live_...) below, or use the guided manual buttons to continue!'
              : 'AI assistant is temporarily busy right now. Use any guided manual button below to continue, or try again in a moment!',
            spokenReply: !kadoKey && !groqKey
              ? 'Please add a Kado API key or tap any guided manual button below to continue!'
              : 'Our AI assistant is temporarily busy. Tap any guided manual button below to continue smoothly!'
          };

      emitStep({
        id: 'plan',
        label: isQuotaExhausted
          ? 'AI limit reached — switched to Manual Guide Mode'
          : 'AI temporarily unavailable — Manual Guide Mode ready',
        status: 'done'
      });

      const latencyMs = Date.now() - requestStartMs;
      await recordAiChatLog({
        userEmail: session.email,
        currentPath: requestCurrentPath,
        activeStoreSlug: body.activeStoreSlug,
        eventType: 'server_error',
        status: 'error',
        inputMode: requestedInputMode,
        userMessage: message,
        assistantReply: quotaCopy.reply,
        provider: 'built-in',
        model: isQuotaExhausted ? 'quota-exhausted' : 'ai-unavailable',
        latencyMs,
        uiDirectives: [],
        actions: [],
        errorMessage: llmFailureDetail || (isQuotaExhausted ? 'AI quota exhausted' : 'AI unavailable'),
        debugDetail: isQuotaExhausted
          ? 'AI quota exhausted — returned guided manual actions without heuristic fallback'
          : 'AI unavailable — returned guided manual actions without heuristic fallback'
      }).catch(() => {});

      return {
        mode: isQuotaExhausted ? 'quota_exhausted' : 'ai_unavailable',
        quotaExhausted: isQuotaExhausted,
        quotaScope: isQuotaExhausted ? 'llm' : undefined,
        retryAfterSeconds: quotaExhaustedRetrySec,
        aiUnavailable: !isQuotaExhausted,
        transcript: sttTranscript || (effectiveMessage || undefined),
        reply: quotaCopy.reply,
        spokenReply: quotaCopy.spokenReply,
        manualGuides,
        actions: [],
        uiDirectives: [],
        draftState
      };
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
