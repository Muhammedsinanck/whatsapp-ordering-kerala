/**
 * Neural Expressive Text-to-Speech (TTS) engine for KadaLink's voice assistant (Asha).
 *
 * Uses Google Gemini Neural TTS models (`gemini-3.8-flash-lite-tts` primary,
 * `gemini-3.8-flash-tts` fallback) with expressive prebuilt voices (`Aoede`),
 * returning ready-to-play `audio/wav` buffers.
 *
 * Includes a small in-memory LRU cache so repeated confirmations and tips play in <20ms.
 */

import {
  getModelQuotaCooldown,
  getQuotaCooldown,
  isQuotaExhaustedError,
  markModelQuotaExhausted,
  markQuotaExhausted,
  parseRetryAfterSeconds
} from '@/lib/ai-quota';

export interface NeuralTtsInput {
  text: string;
  lang?: string;
  voiceName?: string;
  apiKey?: string;
}

export interface NeuralTtsResult {
  audioBuffer: Buffer;
  mimeType: 'audio/wav';
  model: string;
  voiceName: string;
  cached: boolean;
  latencyMs: number;
}

const GEMINI_TTS_MODELS = [
  'gemini-3.8-flash-tts',
  'gemini-3.1-flash-tts-preview',
  'gemini-3.8-flash-lite-tts'
] as const;
const DEFAULT_VOICE = 'Aoede';
const ALLOWED_VOICES = new Set([
  'Aoede',
  'Kore',
  'Leda',
  'Zephyr',
  'Puck',
  'Charon',
  'Fenrir',
  'Callirrhoe',
  'Autonoe',
  'Sulafat'
]);

const MAX_TTS_TEXT_CHARS = 480;
const PER_MODEL_TIMEOUT_MS = 10_000;
const TOTAL_TTS_BUDGET_MS = 15_000;

interface CacheEntry {
  audioBuffer: Buffer;
  model: string;
  voiceName: string;
  createdAt: number;
}

const MAX_CACHE_ENTRIES = 48;
const CACHE_TTL_MS = 15 * 60 * 1000;
const ttsCache = new Map<string, CacheEntry>();

function pruneCache() {
  const now = Date.now();
  for (const [key, entry] of ttsCache.entries()) {
    if (now - entry.createdAt > CACHE_TTL_MS) {
      ttsCache.delete(key);
    }
  }
  while (ttsCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (!oldestKey) break;
    ttsCache.delete(oldestKey);
  }
}

export function normalizeTtsText(raw: string): string {
  return String(raw || '')
    .replace(/[*_`~#]/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/https?:\/\/\S+/gi, 'your link')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TTS_TEXT_CHARS);
}

/**
 * Prepares clean, speech-ready text for Gemini Neural TTS.
 * IMPORTANT: Never prepend English meta-instructions ("Say warmly..."), because
 * `gemini-3.8-flash-lite-tts` speaks text verbatim and would read instructions aloud.
 * The `Aoede` voice + natural phrasing carry the warmth cleanly.
 */
export function buildTtsStylePrompt(text: string, _lang?: string): string {
  return normalizeTtsText(text);
}

/**
 * Wraps raw signed 16-bit little-endian PCM bytes in a standard 44-byte RIFF/WAVE header.
 */
export function pcm16ToWav(pcmBuffer: Buffer, sampleRate = 24000, channels = 1): Buffer {
  const safeChannels = Math.max(1, Math.min(2, Math.floor(channels)));
  const safeRate = Math.max(8000, Math.min(96000, Math.floor(sampleRate)));
  const bitsPerSample = 16;
  const blockAlign = safeChannels * (bitsPerSample / 8);
  const byteRate = safeRate * blockAlign;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM fmt chunk length
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(safeChannels, 22);
  header.writeUInt32LE(safeRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function parseSampleRate(mimeType: string): number {
  const match = /rate=(\d+)/i.exec(mimeType);
  if (!match) return 24000;
  const rate = Number(match[1]);
  return Number.isFinite(rate) && rate >= 8000 && rate <= 96000 ? rate : 24000;
}

export async function synthesizeNeuralSpeech(input: NeuralTtsInput): Promise<NeuralTtsResult | null> {
  const startedAt = Date.now();
  const apiKey = (input.apiKey || process.env.GEMINI_API_KEY || '').trim();
  const cleaned = normalizeTtsText(input.text);
  if (!apiKey || !cleaned) return null;

  const lang = String(input.lang || 'en').slice(0, 2).toLowerCase();
  const voiceName = input.voiceName && ALLOWED_VOICES.has(input.voiceName) ? input.voiceName : DEFAULT_VOICE;
  const cacheKey = `${lang}|${voiceName}|${cleaned}`;

  const cached = ttsCache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt <= CACHE_TTL_MS) {
    // Refresh LRU order
    ttsCache.delete(cacheKey);
    ttsCache.set(cacheKey, cached);
    return {
      audioBuffer: cached.audioBuffer,
      mimeType: 'audio/wav',
      model: cached.model,
      voiceName: cached.voiceName,
      cached: true,
      latencyMs: Date.now() - startedAt
    };
  }

  const prompt = buildTtsStylePrompt(cleaned, lang);
  if (getQuotaCooldown(apiKey, 'tts').exhausted) {
    return null;
  }

  let sawQuota429 = false;
  let sawNonQuotaFailure = false;
  let minQuotaRetrySec = 60;

  for (const model of GEMINI_TTS_MODELS) {
    const modelCooldown = getModelQuotaCooldown(apiKey, 'tts', model);
    if (modelCooldown.exhausted) {
      sawQuota429 = true;
      minQuotaRetrySec = Math.min(minQuotaRetrySec, modelCooldown.retryAfterSeconds);
      continue;
    }
    const remainingBudget = TOTAL_TTS_BUDGET_MS - (Date.now() - startedAt);
    if (remainingBudget < 1200) break;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(PER_MODEL_TIMEOUT_MS, remainingBudget));

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName }
                }
              }
            }
          })
        }
      );

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        if (isQuotaExhaustedError(response.status, errText)) {
          // Only cool down this specific TTS model so sibling TTS models keep speaking cleanly
          const retrySec = parseRetryAfterSeconds(response.headers.get('retry-after'), errText);
          markModelQuotaExhausted(apiKey, 'tts', model, { retryAfterSeconds: retrySec, reason: errText.slice(0, 140) });
          sawQuota429 = true;
          minQuotaRetrySec = Math.min(minQuotaRetrySec, retrySec);
          continue;
        }
        sawNonQuotaFailure = true;
        continue;
      }

      const data = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              inlineData?: { mimeType?: string; data?: string };
            }>;
          };
        }>;
      };

      const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
      if (!inline?.data) continue;

      const rawBuffer = Buffer.from(inline.data, 'base64');
      if (rawBuffer.length < 128) continue;

      const mime = String(inline.mimeType || '').toLowerCase();
      const wavBuffer =
        mime.includes('wav') || rawBuffer.subarray(0, 4).toString('ascii') === 'RIFF'
          ? rawBuffer
          : pcm16ToWav(rawBuffer, parseSampleRate(mime), 1);

      ttsCache.set(cacheKey, {
        audioBuffer: wavBuffer,
        model,
        voiceName,
        createdAt: Date.now()
      });
      pruneCache();

      return {
        audioBuffer: wavBuffer,
        mimeType: 'audio/wav',
        model,
        voiceName,
        cached: false,
        latencyMs: Date.now() - startedAt
      };
    } catch {
      sawNonQuotaFailure = true;
    } finally {
      clearTimeout(timer);
    }
  }

  if (sawQuota429 && !sawNonQuotaFailure) {
    markQuotaExhausted(apiKey, 'tts', { retryAfterSeconds: minQuotaRetrySec, reason: 'All Gemini TTS models reached quota.' });
  }
  return null;
}
