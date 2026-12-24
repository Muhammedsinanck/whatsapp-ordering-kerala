/**
 * Client-side API for the animated AI mouse pointer ("Asha's cursor").
 * Glides smoothly to elements, simulates a visible click ripple, highlights the target,
 * and resolves once the visual cue finishes so multi-step workflows play in order.
 */
export const AI_CURSOR_EVENT = 'kadalink-ai-cursor';
export const AI_CURSOR_CANCEL_EVENT = 'kadalink-ai-cursor-cancel';

export type AiCursorKind = 'click' | 'busy' | 'success' | 'danger';

export interface AiCursorStep {
  /** Primary CSS selector of the element to point at. */
  selector: string;
  /** Optional fallback selectors tried in order if the primary selector is not mounted/visible. */
  fallbackSelectors?: string[];
  /** Short caption shown next to the cursor, e.g. "Opening Store Settings". */
  label?: string;
  kind?: AiCursorKind;
  /** How long to keep the highlight after the cursor arrives. */
  holdMs?: number;
  /** How long to wait for the element to appear (it may still be rendering after a page change). */
  waitMs?: number;
  /** If true and no selector is found, show the cursor near top-center with the label instead of vanishing silently. */
  showFallbackToast?: boolean;
}

export interface AiCursorEventDetail extends AiCursorStep {
  resolve: () => void;
}

export function cancelAiCursor(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AI_CURSOR_CANCEL_EVENT));
}

export function playAiCursor(step: AiCursorStep, signal?: AbortSignal): Promise<void> {
  if (typeof window === 'undefined' || signal?.aborted) return Promise.resolve();
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(safety);
      signal?.removeEventListener('abort', finish);
      resolve();
    };
    const safety = setTimeout(finish, (step.waitMs ?? 3200) + (step.holdMs ?? 1050) + 3000);
    signal?.addEventListener('abort', finish, { once: true });
    window.dispatchEvent(
      new CustomEvent<AiCursorEventDetail>(AI_CURSOR_EVENT, { detail: { ...step, resolve: finish } })
    );
  });
}

export async function playAiCursorSequence(steps: AiCursorStep[], signal?: AbortSignal): Promise<void> {
  for (const step of steps) {
    if (signal?.aborted) return;
    await playAiCursor(step, signal);
  }
}

/** Stable DOM selector helpers so the choreographer, chatbot, and screens stay in sync. */
export const aiTarget = (name: string) => `[data-ai-target="${name}"]`;
export const productCardSelector = (productId: string) => `#product-card-${CSS.escape(productId)}`;
export const storeCardSelector = (slug: string) => `#store-card-${CSS.escape(slug)}`;

export const slugTarget = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
