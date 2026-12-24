/**
 * Centralized registry of latest SOTA ecommerce image generation models across supported providers.
 * Ordered by studio photorealism, texture fidelity, and latency.
 */

export const GEMINI_IMAGE_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-3-pro-image',
  'gemini-3.1-flash-lite-image',
  'gemini-3.1-flash-image-preview',
  'gemini-3-pro-image-preview',
  'gemini-2.5-flash-image'
] as const;

export const OPENAI_IMAGE_MODELS = ['gpt-image-1.5', 'gpt-image-1'] as const;

/** Latest 2026 studio models verified on https://gen.pollinations.ai/image/models (requires POLLINATIONS_API_KEY). */
export const POLLINATIONS_STUDIO_MODELS = [
  'black-forest-labs/flux-3-1-image',
  'google/gemini-3.1-flash-image',
  'tongyi-mai/z-image-turbo',
  'black-forest-labs/flux.2-klein-4b'
] as const;

export const CLOUDFLARE_IMAGE_MODELS = [
  '@cf/black-forest-labs/flux-2-dev',
  '@cf/leonardo/lucid-origin',
  '@cf/black-forest-labs/flux-1-schnell'
] as const;

export const HF_ROUTER_IMAGE_MODELS = [
  'black-forest-labs/FLUX.1-dev',
  'Qwen/Qwen-Image',
  'black-forest-labs/FLUX.1-schnell'
] as const;

export interface HfSpaceBackend {
  id: string;
  host: string;
  endpoint: string;
  buildArgs: (prompt: string, negative: string) => unknown[];
}

/**
 * Latest SOTA Gradio Spaces (verified via each Space's /gradio_api/info schema).
 * Note: ZeroGPU Spaces yield dramatically higher quota when HF_TOKEN is configured.
 */
export const HF_SOTA_SPACE_BACKENDS: HfSpaceBackend[] = [
  {
    id: 'flux-2-klein-9b',
    host: 'black-forest-labs-flux-2-klein-9b',
    endpoint: 'generate',
    buildArgs: (p) => [p, [], 'Distilled (4 steps)', 0, true, 1024, 1024, 4, 1, false]
  },
  {
    id: 'z-image-turbo',
    host: 'tongyi-mai-z-image-turbo',
    endpoint: 'generate',
    buildArgs: (p) => [p, '1024x1024 ( 1:1 )', 42, 8, 3, true, []]
  },
  {
    id: 'z-image-turbo-alt',
    host: 'mrfakename-z-image-turbo',
    endpoint: 'generate_image',
    buildArgs: (p) => [p, 1024, 1024, 9, 42, true]
  },
  {
    id: 'flux-2-dev',
    host: 'black-forest-labs-flux-2-dev',
    endpoint: 'infer',
    buildArgs: (p) => [p, [], 0, true, 1024, 1024, 24, 4, false]
  },
  {
    id: 'qwen-image',
    host: 'qwen-qwen-image',
    endpoint: 'infer',
    buildArgs: (p) => [p, 0, true, '1:1', 4, 28, false]
  }
];

export type ImageQualityTier = 'studio' | 'draft' | 'placeholder';
