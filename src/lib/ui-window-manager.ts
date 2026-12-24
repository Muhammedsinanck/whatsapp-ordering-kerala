/**
 * Centralized UI Window & Overlay Manager for KadaLink.
 *
 * Ensures single-focus screen visibility so overlapping modals, share panels, camera modals,
 * cart drawers, and chat drawers never block the customer's view — and enables deterministic
 * voice commands like "close this", "close share window", "hide this", or "dismiss" to close
 * the active window immediately with zero latency.
 */

export type UiOverlayId =
  | 'share_panel'
  | 'camera_modal'
  | 'store_share_modal'
  | 'add_product_modal'
  | 'cart_drawer'
  | 'key_config'
  | 'chat_drawer';

export interface ActiveOverlayEntry {
  id: UiOverlayId;
  label: string;
  close: () => void;
  openedAt: number;
}

export const CLOSE_OVERLAYS_EVENT = 'kadalink-close-overlays';

const activeOverlays = new Map<UiOverlayId, ActiveOverlayEntry>();

/** Registers an open UI overlay/modal so voice commands & single-focus rules can close it cleanly. */
export function registerOpenOverlay(id: UiOverlayId, label: string, close: () => void): () => void {
  activeOverlays.set(id, { id, label, close, openedAt: Date.now() });
  return () => {
    const existing = activeOverlays.get(id);
    if (existing && existing.close === close) {
      activeOverlays.delete(id);
    }
  };
}

/** Returns currently open overlays ordered most-recently-opened first. */
export function getOpenOverlays(): Array<{ id: UiOverlayId; label: string }> {
  return Array.from(activeOverlays.values())
    .sort((a, b) => b.openedAt - a.openedAt)
    .map(({ id, label }) => ({ id, label }));
}

/** Closes a specific overlay by id, or the topmost non-chat overlay if no id is provided. */
export function closeOverlay(targetId?: UiOverlayId | 'all'): { closedIds: UiOverlayId[]; closedLabels: string[] } {
  const closedIds: UiOverlayId[] = [];
  const closedLabels: string[] = [];

  if (targetId === 'all') {
    const entries = Array.from(activeOverlays.values()).sort((a, b) => b.openedAt - a.openedAt);
    for (const entry of entries) {
      activeOverlays.delete(entry.id);
      closedIds.push(entry.id);
      closedLabels.push(entry.label);
      try {
        entry.close();
      } catch {
        // ignore close callback errors
      }
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(CLOSE_OVERLAYS_EVENT, { detail: { except: [] } }));
    }
    return { closedIds, closedLabels };
  }

  const resolvedTarget =
    targetId && activeOverlays.has(targetId)
      ? targetId
      : targetId === 'store_share_modal' && activeOverlays.has('share_panel')
      ? 'share_panel'
      : targetId === 'share_panel' && activeOverlays.has('store_share_modal')
      ? 'store_share_modal'
      : undefined;

  if (resolvedTarget) {
    const entry = activeOverlays.get(resolvedTarget)!;
    activeOverlays.delete(resolvedTarget);
    closedIds.push(entry.id);
    closedLabels.push(entry.label);
    try {
      entry.close();
    } catch {
      // ignore
    }
    return { closedIds, closedLabels };
  }

  // Close topmost non-chat modal first; if none, close chat_drawer itself
  const ordered = Array.from(activeOverlays.values()).sort((a, b) => b.openedAt - a.openedAt);
  const topModal = ordered.find((e) => e.id !== 'chat_drawer') || ordered[0];
  if (topModal) {
    activeOverlays.delete(topModal.id);
    closedIds.push(topModal.id);
    closedLabels.push(topModal.label);
    try {
      topModal.close();
    } catch {
      // ignore
    }
  }
  return { closedIds, closedLabels };
}

/**
 * Enforces single-focus screen visibility: closes every open overlay EXCEPT the ones listed
 * in `keepOpen` so stale share cards, dialogs, or forms never obscure live screen updates.
 */
export function closeUnwantedOverlays(keepOpen: UiOverlayId[] = []): UiOverlayId[] {
  const keepSet = new Set<UiOverlayId>(keepOpen);
  const closed: UiOverlayId[] = [];
  for (const entry of Array.from(activeOverlays.values())) {
    if (keepSet.has(entry.id)) continue;
    activeOverlays.delete(entry.id);
    closed.push(entry.id);
    try {
      entry.close();
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLOSE_OVERLAYS_EVENT, { detail: { except: keepOpen } }));
  }
  return closed;
}

/**
 * Detects natural customer voice/text requests to close/dismiss/hide a window, share popup,
 * camera viewfinder, cart drawer, or chat panel (English, Malayalam, Hindi, Arabic).
 */
export function detectCloseWindowIntent(text: string): {
  isClose: boolean;
  target?: UiOverlayId | 'all';
} {
  const trimmed = String(text || '').trim();
  const lower = trimmed.toLowerCase();
  if (!lower || lower.length > 90) return { isClose: false };

  // Never misclassify "close my store" / "delete my store" as closing a UI popup
  if (/\b(?:store|shop|account|website|business)\b/i.test(lower) && !/\b(?:window|popup|dialog|modal|panel|screen|share|box|overlay)\b/i.test(lower)) {
    return { isClose: false };
  }

  const closeVerb =
    /\b(?:close|dismiss|hide|minimize|minimise|shut|exit|remove|cancel|get\s+rid\s+of)\b|അടയ്(?:ക്കൂ|ക്കുക|ക്കാം)|ക്ലോസ്|बंद\s*(?:करो|कर\s*दो|कीजिए)|أغلق/i;

  if (!closeVerb.test(trimmed)) return { isClose: false };

  if (/\b(?:all|everything|every)\b/i.test(lower)) {
    return { isClose: true, target: 'all' };
  }
  if (/\b(?:share|qr|status|whatsapp\s+share)\b/i.test(lower)) {
    return { isClose: true, target: 'share_panel' };
  }
  if (/\b(?:camera|photo\s+screen|scanner)\b/i.test(lower)) {
    return { isClose: true, target: 'camera_modal' };
  }
  if (/\b(?:cart|bag|basket)\b/i.test(lower)) {
    return { isClose: true, target: 'cart_drawer' };
  }
  if (/\b(?:add\s+product|product\s+form|product\s+modal)\b/i.test(lower)) {
    return { isClose: true, target: 'add_product_modal' };
  }
  if (/\b(?:chat|assistant|chatbot|drawer|panel)\b/i.test(lower) && !/\b(?:share|window|popup|dialog|modal)\b/i.test(lower)) {
    return { isClose: true, target: 'chat_drawer' };
  }
  if (
    /^(?:please\s+)?(?:close|dismiss|hide|exit|shut|minimize|minimise)(?:\s+(?:this|it|that|now|please|the\s+window|this\s+window|the\s+popup|this\s+popup|the\s+dialog|the\s+modal|the\s+screen|the\s+overlay|the\s+box))?[.!?,\s]*$/i.test(
      trimmed
    ) ||
    /\b(?:close|dismiss|hide|exit|remove)\s+(?:this|that|the)\s+(?:window|popup|dialog|modal|panel|screen|box|card|overlay|share)\b/i.test(
      lower
    ) ||
    /(?:അടയ്(?:ക്കൂ|ക്കുക|ക്കാം)|ക്ലോസ്|बंद\s*(?:करो|कर\s*दो|कीजिए)|أغلق)/i.test(trimmed)
  ) {
    return { isClose: true };
  }

  return { isClose: false };
}

/**
 * Detects when a seller pivots to a brand-new goal or wants to drop what the assistant was doing
 * ("actually...", "instead...", "never mind", "forget that", "stop doing that").
 */
export function isPlanPivotPhrase(text: string): boolean {
  const lower = String(text || '').trim().toLowerCase();
  if (!lower) return false;
  return /\b(?:actually|instead|never\s*mind|forget\s+(?:it|that)|leave\s+(?:it|that)|drop\s+(?:it|that)|skip\s+(?:it|that)|not\s+that|don'?t\s+do\s+that|stop\s+(?:that|this|doing)|wait\s+(?:no|stop)|change\s+(?:my\s+mind|of\s+plan))\b/i.test(
    lower
  );
}

/**
 * Detects explicit camera / upload / AI photo choice phrases when answering Asha's
 * Photo-First Choice prompt ("Do you have the product in front of you?").
 */
export function detectPhotoChoiceIntent(text: string): 'camera' | 'upload' | 'ai' | null {
  const lower = String(text || '').trim().toLowerCase();
  if (!lower) return null;
  if (
    /\b(?:in\s+front\s+of\s+me|right\s+here|with\s+me|i\s+have\s+(?:it|the\s+product)|take\s+(?:a\s+)?(?:photo|picture|pic)|open\s+(?:the\s+)?camera|use\s+(?:the\s+)?camera|turn\s+on\s+(?:the\s+)?camera|snap\s+(?:it|a\s+photo)|click\s+(?:a\s+)?(?:photo|picture)|camera)\b/i.test(
      lower
    )
  ) {
    return 'camera';
  }
  if (
    /\b(?:upload|gallery|from\s+(?:my\s+)?(?:phone|gallery|files|device)|i\s+have\s+(?:a\s+|the\s+)?(?:photo|picture|image)|already\s+have\s+(?:a\s+)?(?:photo|picture|image))\b/i.test(
      lower
    )
  ) {
    return 'upload';
  }
  if (
    /\b(?:ai\s+(?:photo|image|picture)|generate|create\s+(?:an?\s+)?(?:ai\s+)?(?:photo|image|picture)|make\s+(?:one|a\s+photo|an?\s+image)|you\s+(?:generate|create|make)|studio\s+(?:photo|image)|don'?t\s+have\s+(?:it|a\s+photo|one)|no\s+photo)\b/i.test(
      lower
    )
  ) {
    return 'ai';
  }
  return null;
}

/**
 * Detects when the seller asks Asha to stop listening / turn off the microphone / stop recording.
 */
export function detectStopMicIntent(text: string): boolean {
  const lower = String(text || '').trim().toLowerCase();
  if (!lower || lower.length > 120) return false;
  return /\b(?:stop\s+(?:the\s+)?(?:recording|listening|mic|microphone|voice)|turn\s+off\s+(?:the\s+)?(?:mic|microphone|recording|listening)|mute\s+(?:the\s+)?(?:mic|microphone)|pause\s+(?:the\s+)?(?:mic|recording|listening)|can'?t\s+speak\s+(?:any\s*more|now))\b|മൈക്ക്\s*ഓഫ്|റെക്കോർഡിംഗ്\s*നിർത്തൂ|माइक\s*बंद/i.test(
    lower
  );
}
