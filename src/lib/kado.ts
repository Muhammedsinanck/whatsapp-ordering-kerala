import { createHash } from 'node:crypto';
import {
  getModelQuotaCooldown,
  getQuotaCooldown,
  isQuotaExhaustedError,
  markModelQuotaExhausted,
  markQuotaExhausted,
  parseRetryAfterSeconds
} from '@/lib/ai-quota';
import { estimateTokensFromText } from '@/lib/ai-usage';

export const KADO_DEFAULT_BASE_URL = 'https://api.kado.so/v1';

export function isKadoApiKey(key?: string | null): boolean {
  return Boolean(key && key.trim().startsWith('kado_'));
}

export function getKadoBaseUrl(): string {
  return (process.env.KADO_BASE_URL || KADO_DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
}

export function getKadoCandidateModels(): string[] {
  const primary = (process.env.KADO_MODEL || 'kado').trim() || 'kado';
  return primary === 'kado-overflow' ? [primary] : [primary, 'kado-overflow'];
}

/**
 * Builds a deterministic, non-PII opaque safety identifier per seller email
 * so Kado tracks per-user usage without exposing raw email addresses.
 */
export function buildKadoSafetyIdentifier(userEmail?: string | null): string {
  const override = (process.env.KADO_SAFETY_IDENTIFIER || '').trim();
  if (override) return override.slice(0, 128);
  const clean = (userEmail || '').trim().toLowerCase();
  if (!clean) return 'kl_anonymous';
  const digest = createHash('sha256').update(clean).digest('hex').slice(0, 32);
  return `kl_${digest}`;
}

export function parseModelJsonObject(rawText: string): Record<string, unknown> {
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

export class KadoQuotaExhaustedError extends Error {
  retryAfterSeconds: number;
  constructor(message: string, retryAfterSeconds: number) {
    super(message);
    this.name = 'KadoQuotaExhaustedError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface KadoChatResult {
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

/**
 * Calls Kado's OpenAI-compatible Chat Completions endpoint expecting a JSON object response.
 */
export async function callKadoChatJson(opts: {
  apiKey: string;
  systemPrompt: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  message: string;
  userEmail?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<KadoChatResult> {
  const {
    apiKey,
    systemPrompt,
    history,
    message,
    userEmail,
    temperature = 0.2,
    maxTokens = 2800,
    timeoutMs = 24_000
  } = opts;

  const existingCooldown = getQuotaCooldown(apiKey, 'llm');
  if (existingCooldown.exhausted) {
    throw new KadoQuotaExhaustedError(
      existingCooldown.reason || 'Kado quota exhausted',
      existingCooldown.retryAfterSeconds
    );
  }

  const endpoint = `${getKadoBaseUrl()}/chat/completions`;
  const safetyIdentifier = buildKadoSafetyIdentifier(userEmail);
  const models = getKadoCandidateModels();
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.map((h) => ({ role: h.role, content: h.text })),
    { role: 'user', content: message }
  ];

  let lastError = 'Kado API request failed.';
  let sawQuota429 = false;
  let sawNonQuotaFailure = false;
  let minQuotaRetrySec = 60;

  for (const model of models) {
    const modelCooldown = getModelQuotaCooldown(apiKey, 'llm', model);
    if (modelCooldown.exhausted) {
      sawQuota429 = true;
      minQuotaRetrySec = Math.min(minQuotaRetrySec, modelCooldown.retryAfterSeconds);
      continue;
    }

    let useResponseFormat = true;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const bodyPayload: Record<string, unknown> = {
          model,
          temperature,
          max_tokens: maxTokens,
          safety_identifier: safetyIdentifier,
          messages
        };
        if (useResponseFormat) {
          bodyPayload.response_format = { type: 'json_object' };
        }

        const res = await fetch(endpoint, {
          method: 'POST',
          signal: AbortSignal.timeout(timeoutMs),
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`
          },
          body: JSON.stringify(bodyPayload)
        });

        if (res.ok) {
          const data = await res.json();
          const rawText = String(data?.choices?.[0]?.message?.content || '{}');
          const parsed = parseModelJsonObject(rawText);
          const apiUsage = data?.usage as
            | { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
            | undefined;
          const hasUsage =
            typeof apiUsage?.prompt_tokens === 'number' || typeof apiUsage?.total_tokens === 'number';
          const promptTokens = hasUsage
            ? Number(apiUsage?.prompt_tokens || 0)
            : estimateTokensFromText(`${systemPrompt}\n${history.map((h) => h.text).join('\n')}\n${message}`);
          const completionTokens = hasUsage
            ? Number(apiUsage?.completion_tokens || 0)
            : estimateTokensFromText(rawText);
          const totalTokens =
            hasUsage && typeof apiUsage?.total_tokens === 'number'
              ? Number(apiUsage.total_tokens)
              : promptTokens + completionTokens;

          return {
            parsed,
            model: (typeof data?.model === 'string' && data.model) || model,
            usage: {
              promptTokens,
              completionTokens,
              thoughtsTokens: 0,
              totalTokens,
              estimatedTokens: !hasUsage
            }
          };
        }

        const errText = await res.text().catch(() => '');
        lastError = `Kado (${model}, ${res.status}): ${errText.slice(0, 220)}`;

        if (res.status === 400 && useResponseFormat && /response_format/i.test(errText)) {
          useResponseFormat = false;
          continue;
        }
        if (isQuotaExhaustedError(res.status, errText)) {
          const retrySec = parseRetryAfterSeconds(res.headers.get('retry-after'), errText);
          markModelQuotaExhausted(apiKey, 'llm', model, { retryAfterSeconds: retrySec, reason: lastError });
          sawQuota429 = true;
          minQuotaRetrySec = Math.min(minQuotaRetrySec, retrySec);
          break;
        }
        sawNonQuotaFailure = true;
        if (![404, 500, 502, 503].includes(res.status)) {
          throw new Error(lastError);
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 300));
          continue;
        }
        break;
      } catch (err) {
        if (err instanceof KadoQuotaExhaustedError) throw err;
        lastError = err instanceof Error ? err.message : String(err);
        sawNonQuotaFailure = true;
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 300));
          continue;
        }
      }
    }
  }

  if (sawQuota429 && !sawNonQuotaFailure) {
    markQuotaExhausted(apiKey, 'llm', { retryAfterSeconds: minQuotaRetrySec, reason: lastError });
    throw new KadoQuotaExhaustedError(lastError, minQuotaRetrySec);
  }
  throw new Error(lastError);
}
