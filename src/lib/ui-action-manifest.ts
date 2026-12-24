/**
 * Zero-bloat Semantic UI Action Manifest (inspired by Playwright ARIA snapshots / Stagehand).
 *
 * Scans visible interactive controls tagged with `data-ai-target` / `data-ai-action` on the current screen
 * in <1ms and produces a compact token-budgeted manifest (~150-220 tokens) sent with each assistant turn.
 * This lets the model ground text-to-action decisions against the exact buttons currently visible and
 * emit verified `click_control` directives that the AI mouse pointer visibly glides to and clicks.
 */

export interface VisibleUiControl {
  /** Matches `[data-ai-target="<id>"]` (or element id). */
  id: string;
  /** Semantic role: button, link, tab, input, card. */
  kind: 'button' | 'link' | 'tab' | 'input' | 'card';
  /** Plain-English description of what clicking/interacting with this control does. */
  action: string;
  /** True when the control triggers a destructive or final publish mutation (requires explicit confirmation). */
  requiresConfirm?: boolean;
}

const MAX_VISIBLE_CONTROLS = 64;

function isElementVisible(el: Element): boolean {
  if (!el.isConnected) return false;
  const htmlEl = el as HTMLElement;
  if (htmlEl.hidden) return false;
  const style = window.getComputedStyle(htmlEl);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function inferKind(el: Element, targetId: string): VisibleUiControl['kind'] {
  const tag = el.tagName.toLowerCase();
  const role = el.getAttribute('role')?.toLowerCase();
  if (role === 'tab' || targetId.startsWith('tab-')) return 'tab';
  if (tag === 'a') return 'link';
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return 'input';
  if (tag === 'article' || targetId.startsWith('store-card-') || targetId.startsWith('product-card-')) return 'card';
  return 'button';
}

/**
 * Captures the compact manifest of visible controls on the current page.
 * Safe to call in browser; returns [] during SSR.
 */
export function captureVisibleUiControls(): VisibleUiControl[] {
  if (typeof window === 'undefined' || typeof document === 'undefined') return [];

  const seen = new Set<string>();
  const controls: VisibleUiControl[] = [];

  const collectFrom = (nodeList: NodeListOf<Element>) => {
    for (let i = 0; i < nodeList.length && controls.length < MAX_VISIBLE_CONTROLS; i++) {
      const el = nodeList[i];
      const id = (el.getAttribute('data-ai-target') || '').trim();
      const action = (el.getAttribute('data-ai-action') || '').trim();
      if (!id || !action || seen.has(id)) continue;
      if ((el as HTMLButtonElement).disabled) continue;
      if (!isElementVisible(el)) continue;

      seen.add(id);
      const requiresConfirm =
        el.getAttribute('data-ai-confirm') === 'true' ||
        /\b(?:delete|remove\s+permanently|publish\s+live)\b/i.test(action);
      controls.push({
        id: id.slice(0, 64),
        kind: inferKind(el, id),
        action: action.slice(0, 120),
        ...(requiresConfirm ? { requiresConfirm: true } : {})
      });
    }
  };

  // Scan open dialogs/modals first so Close / Confirm / Cancel buttons are never crowded out
  collectFrom(document.querySelectorAll('[role="dialog"] [data-ai-target][data-ai-action], [aria-modal="true"] [data-ai-target][data-ai-action]'));
  collectFrom(document.querySelectorAll('[data-ai-target][data-ai-action]'));

  return controls;
}

/** Formats visible controls into a concise, token-efficient prompt block. */
export function formatVisibleControlsForPrompt(controls?: VisibleUiControl[] | null): string {
  if (!Array.isArray(controls) || controls.length === 0) return '';
  return controls
    .slice(0, MAX_VISIBLE_CONTROLS)
    .map(
      (c) =>
        `- [${c.id}] (${c.kind}${c.requiresConfirm ? ', needs-confirm' : ''}): ${c.action}`
    )
    .join('\n');
}

/** Sanitizes client-supplied controls on the server so prompts stay bounded and safe. */
export function sanitizeVisibleControls(raw: unknown): VisibleUiControl[] {
  if (!Array.isArray(raw)) return [];
  const validKinds = new Set(['button', 'link', 'tab', 'input', 'card']);
  const out: VisibleUiControl[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim().slice(0, 64) : '';
    const action = typeof rec.action === 'string' ? rec.action.trim().slice(0, 120) : '';
    if (!id || !action || seen.has(id) || !/^[a-zA-Z0-9_:-]+$/.test(id)) continue;
    seen.add(id);
    const kind =
      typeof rec.kind === 'string' && validKinds.has(rec.kind)
        ? (rec.kind as VisibleUiControl['kind'])
        : 'button';
    out.push({
      id,
      kind,
      action,
      ...(rec.requiresConfirm === true ? { requiresConfirm: true } : {})
    });
    if (out.length >= MAX_VISIBLE_CONTROLS) break;
  }
  return out;
}
