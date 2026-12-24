export const DEFAULT_AI_IMAGE_GENERATOR_ENABLED = false;
export const DEFAULT_VOICE_ASSISTANT_ENABLED = false;

/**
 * Parses common boolean env strings (`true`/`1`/`yes`/`on`, `false`/`0`/`no`/`off`).
 */
export function parseBooleanFlag(raw: string | undefined, defaultValue: boolean): boolean {
  const clean = (raw || '').trim().toLowerCase();
  if (!clean) return defaultValue;
  if (clean === 'true' || clean === '1' || clean === 'yes' || clean === 'on') return true;
  if (clean === 'false' || clean === '0' || clean === 'no' || clean === 'off') return false;
  return defaultValue;
}

/**
 * Controls whether AI product image generation is enabled across API routes and UI.
 * Defaults to `false`; set `ENABLE_AI_IMAGE_GENERATOR="true"` and
 * `NEXT_PUBLIC_ENABLE_AI_IMAGE_GENERATOR="true"` to re-enable.
 */
export function isAiImageGeneratorEnabled(): boolean {
  const raw =
    typeof window === 'undefined'
      ? process.env.ENABLE_AI_IMAGE_GENERATOR ?? process.env.NEXT_PUBLIC_ENABLE_AI_IMAGE_GENERATOR
      : process.env.NEXT_PUBLIC_ENABLE_AI_IMAGE_GENERATOR;
  return parseBooleanFlag(raw, DEFAULT_AI_IMAGE_GENERATOR_ENABLED);
}

/**
 * Controls whether the Voice Assistant UI (mic, VAD, TTS) is shown.
 * Defaults to `false` for v1 (text chat first); set `ENABLE_VOICE_ASSISTANT="true"`
 * and `NEXT_PUBLIC_ENABLE_VOICE_ASSISTANT="true"` to re-enable.
 */
export function isVoiceAssistantEnabled(): boolean {
  const raw =
    typeof window === 'undefined'
      ? process.env.ENABLE_VOICE_ASSISTANT ?? process.env.NEXT_PUBLIC_ENABLE_VOICE_ASSISTANT
      : process.env.NEXT_PUBLIC_ENABLE_VOICE_ASSISTANT;
  return parseBooleanFlag(raw, DEFAULT_VOICE_ASSISTANT_ENABLED);
}
