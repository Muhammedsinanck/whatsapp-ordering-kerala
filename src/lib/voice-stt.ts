import { detectSpokenLanguage } from '@/lib/store-assistant';
import type { SupportedLanguage } from '@/lib/i18n';
import {
  getModelQuotaCooldown,
  getQuotaCooldown,
  isQuotaExhaustedError,
  markModelQuotaExhausted,
  parseRetryAfterSeconds
} from '@/lib/ai-quota';

/**
 * Dedicated Speech-to-Text (STT) transcription engine for KadaLink.
 *
 * Uses a best-available model cascade instead of relying on browser Web Speech API or a tiny LITE LLM:
 *   1. Groq Whisper Large v3 Turbo (if GROQ_API_KEY is set — ~300ms, SOTA multilingual WER)
 *   2. OpenAI gpt-4o-mini-transcribe / whisper-1 (if OPENAI_API_KEY is set)
 *   3. Google Gemini `gemini-3.5-transcribe` (purpose-built STT model, zero silence hallucination)
 *   4. Fallback to `gemini-3.5-flash` plain-text verbatim audio transcription
 */

export interface VoiceTranscriptionInput {
  base64: string;
  mimeType: string;
  languageHint?: SupportedLanguage | string;
  /** Seller's live store names, product names, and draft items for dynamic acoustic vocabulary biasing. */
  contextTerms?: string[];
  customGeminiKey?: string;
  customGroqKey?: string;
}

export interface VoiceTranscriptionResult {
  transcript: string;
  inaudible: boolean;
  provider: 'groq-whisper' | 'openai-stt' | 'gemini-transcribe' | 'gemini-flash';
  model: string;
  detectedLocale?: SupportedLanguage;
  latencyMs: number;
}

const DOMAIN_VOCAB_PROMPT =
  'KadaLink WhatsApp online store seller speaking in English, Indian English, Malayalam, Manglish, Hindi, Hinglish, or Arabic (often informal or accented pronunciation). Common terms: store, shop, dashboard, onboarding, publish live, launch, preview, share on WhatsApp status, QR code, products, price, rupees, dirhams, sold out, in stock, AI photo, delete, confirm, cancel, saree, handloom, kurti, Malabar, Fusion, Kozhikode, Kannur, biryani, pizza, snacks, bakery, cake, pickles, WhatsApp number.';

function buildContextVocab(contextTerms?: string[]): string {
  const unique = Array.from(
    new Set(
      (contextTerms || [])
        .map((t) => String(t || '').trim().slice(0, 60))
        .filter((t) => t.length >= 2)
    )
  ).slice(0, 35);
  if (unique.length === 0) return DOMAIN_VOCAB_PROMPT;
  return `Seller's exact store and product names (strongly prefer these exact spellings when phonetically close): ${unique.join(', ')}. ${DOMAIN_VOCAB_PROMPT}`;
}

const SILENCE_MARKERS =
  /^(?:\[?(?:silence|silent|inaudible|no\s+speech|noise|background\s+noise|music|applause|blank_audio|empty)\]?|[.\s,!?-]+)$/i;

function cleanTranscript(raw: string): { text: string; inaudible: boolean } {
  const cleaned = raw
    .replace(/^\s*(?:transcript\s*:\s*)/i, '')
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || cleaned.length < 2 || SILENCE_MARKERS.test(cleaned)) {
    return { text: '', inaudible: true };
  }
  return { text: cleaned.slice(0, 2500), inaudible: false };
}

function extForMime(mimeType: string): string {
  const base = mimeType.split(';')[0].trim().toLowerCase();
  if (base.includes('mp4') || base.includes('m4a')) return 'm4a';
  if (base.includes('ogg')) return 'ogg';
  if (base.includes('wav')) return 'wav';
  if (base.includes('mpeg') || base.includes('mp3')) return 'mp3';
  if (base.includes('flac')) return 'flac';
  return 'webm';
}

async function transcribeWithGroqWhisper(
  apiKey: string,
  input: VoiceTranscriptionInput
): Promise<VoiceTranscriptionResult | null> {
  const models = ['whisper-large-v3-turbo', 'whisper-large-v3'];
  const audioBuffer = Buffer.from(input.base64, 'base64');
  const mime = input.mimeType.split(';')[0].trim() || 'audio/webm';
  const filename = `voice.${extForMime(mime)}`;

  for (const model of models) {
    const t0 = Date.now();
    try {
      const form = new FormData();
      form.append('file', new Blob([audioBuffer], { type: mime }), filename);
      form.append('model', model);
      form.append('response_format', 'json');
      form.append('temperature', '0');
      form.append('prompt', buildContextVocab(input.contextTerms).slice(0, 850));
      if (input.languageHint && /^(en|ml|hi|ar)$/i.test(input.languageHint)) {
        // Only pass language hint when explicitly non-English; let Whisper auto-detect bilingual/Manglish speech
        if (input.languageHint.toLowerCase() !== 'en') {
          form.append('language', input.languageHint.toLowerCase());
        }
      }

      const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` },
        body: form,
        signal: AbortSignal.timeout(15_000)
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { text?: string };
      const { text, inaudible } = cleanTranscript(data.text || '');
      return {
        transcript: text,
        inaudible,
        provider: 'groq-whisper',
        model,
        detectedLocale: text ? detectSpokenLanguage(text) || undefined : undefined,
        latencyMs: Date.now() - t0
      };
    } catch {
      // try next model
    }
  }
  return null;
}

async function transcribeWithOpenAI(
  apiKey: string,
  input: VoiceTranscriptionInput
): Promise<VoiceTranscriptionResult | null> {
  const models = ['gpt-4o-mini-transcribe', 'whisper-1'];
  const audioBuffer = Buffer.from(input.base64, 'base64');
  const mime = input.mimeType.split(';')[0].trim() || 'audio/webm';
  const filename = `voice.${extForMime(mime)}`;

  for (const model of models) {
    const t0 = Date.now();
    try {
      const form = new FormData();
      form.append('file', new Blob([audioBuffer], { type: mime }), filename);
      form.append('model', model);
      form.append('prompt', buildContextVocab(input.contextTerms).slice(0, 850));

      const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` },
        body: form,
        signal: AbortSignal.timeout(15_000)
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { text?: string };
      const { text, inaudible } = cleanTranscript(data.text || '');
      return {
        transcript: text,
        inaudible,
        provider: 'openai-stt',
        model,
        detectedLocale: text ? detectSpokenLanguage(text) || undefined : undefined,
        latencyMs: Date.now() - t0
      };
    } catch {
      // try next model
    }
  }
  return null;
}

async function transcribeWithGemini(
  apiKey: string,
  input: VoiceTranscriptionInput
): Promise<VoiceTranscriptionResult | null> {
  const mime = input.mimeType.split(';')[0].trim() || 'audio/webm';
  const langLine =
    input.languageHint && input.languageHint !== 'en'
      ? `The seller may be speaking in ${input.languageHint} or mixing it with English.`
      : 'The seller may be speaking English (including Indian English), Malayalam, Hindi, Arabic, Manglish, or Hinglish.';

  const vocabLine = buildContextVocab(input.contextTerms);
  const prompt = [
    'Transcribe the exact spoken words from this audio verbatim.',
    langLine,
    'The speaker may be a non-technical home seller with a strong regional accent or informal pronunciation (e.g. "fish and" / "fashion" for "Fusion", "century" for "Centry", "longest" for "launch", "published life" for "publish live").',
    'Rules:',
    '- PRIMARY SPEAKER ONLY: Focus strictly on the loudest, closest foreground speaker talking to the assistant. Completely ignore quieter background voices, family chatter, TV/radio, or distant side conversations.',
    '- Output ONLY the clean spoken words in the language spoken (native script for Malayalam/Hindi/Arabic, Latin script for English/Manglish/Hinglish). Never repeat or duplicate the sentence.',
    '- When a spoken phrase is phonetically close to one of the seller\'s exact store or product names below, prefer the exact store/product name spelling.',
    '- Preserve numbers, prices, and phone digits accurately as numerals (e.g. 350, 91 98461 23456).',
    '- Keep the full sentence(s) intact without summarizing or answering.',
    `- Vocabulary bias (use ONLY when actually spoken or phonetically matched): ${vocabLine}`,
    '- If the audio contains ONLY silence, breathing, clicks, distant background chatter, or room noise with no clear foreground speaker, output nothing.'
  ].join('\n');

  const candidates: Array<{ model: string; provider: 'gemini-transcribe' | 'gemini-flash'; timeoutMs: number }> = [
    { model: 'gemini-3.5-transcribe', provider: 'gemini-transcribe', timeoutMs: 11_000 },
    { model: 'gemini-3.5-flash-lite', provider: 'gemini-flash', timeoutMs: 11_000 },
    { model: 'gemini-3.5-flash', provider: 'gemini-flash', timeoutMs: 12_000 }
  ];

  if (getQuotaCooldown(apiKey, 'llm').exhausted) {
    return null;
  }

  for (const cand of candidates) {
    if (getModelQuotaCooldown(apiKey, 'llm', cand.model).exhausted) continue;
    const t0 = Date.now();
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${cand.model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(cand.timeoutMs),
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { inlineData: { mimeType: mime, data: input.base64 } },
                  { text: prompt }
                ]
              }
            ],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 1024
            }
          })
        }
      );
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        if (isQuotaExhaustedError(res.status, errText)) {
          markModelQuotaExhausted(apiKey, 'llm', cand.model, {
            retryAfterSeconds: parseRetryAfterSeconds(res.headers.get('retry-after'), errText),
            reason: errText.slice(0, 160)
          });
        }
        continue;
      }
      const data = await res.json();
      const parts = (data?.candidates?.[0]?.content?.parts || []) as Array<{ text?: string; thought?: boolean }>;
      const rawText = parts
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join(' ');
      const { text, inaudible } = cleanTranscript(rawText);
      return {
        transcript: text,
        inaudible,
        provider: cand.provider,
        model: (typeof data?.modelVersion === 'string' && data.modelVersion) || cand.model,
        detectedLocale: text ? detectSpokenLanguage(text) || undefined : undefined,
        latencyMs: Date.now() - t0
      };
    } catch {
      // try next model
    }
  }
  return null;
}

/**
 * Transcribes recorded voice audio using the highest-accuracy STT model configured in the environment.
 * Returns null only if no STT provider is configured or all providers failed.
 */
export async function transcribeVoiceAudio(
  input: VoiceTranscriptionInput
): Promise<VoiceTranscriptionResult | null> {
  if (!input.base64) return null;

  const groqKey = input.customGroqKey || process.env.GROQ_API_KEY || '';
  if (groqKey) {
    const res = await transcribeWithGroqWhisper(groqKey, input);
    if (res) return res;
  }

  const openaiKey = process.env.OPENAI_API_KEY || '';
  if (openaiKey) {
    const res = await transcribeWithOpenAI(openaiKey, input);
    if (res) return res;
  }

  const geminiKey = input.customGeminiKey || process.env.GEMINI_API_KEY || '';
  if (geminiKey) {
    const res = await transcribeWithGemini(geminiKey, input);
    if (res) return res;
  }

  return null;
}
