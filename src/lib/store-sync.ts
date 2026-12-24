import type { Store } from '@/types';

/**
 * Live-sync bus for store changes made by the assistant (or any other editor).
 * Delivers to the current tab via a window event and to other open tabs (e.g. the public storefront opened in
 * a second tab) via BroadcastChannel, carrying the saved data so screens update instantly without refetching.
 */
export const STORES_CHANGED_EVENT = 'kadalink-stores-changed';
const CHANNEL_NAME = 'kadalink-stores';

export interface StoresChangedDetail {
  updatedStores?: Store[];
  removedSlugs?: string[];
}

export function emitStoresChanged(detail: StoresChangedDetail = {}): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<StoresChangedDetail>(STORES_CHANGED_EVENT, { detail }));
  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage(detail);
      channel.close();
    }
  } catch {
    // cross-tab sync is best-effort
  }
}

/** Subscribes to store changes from this tab and other tabs. Returns an unsubscribe function. */
export function subscribeStoresChanged(handler: (detail: StoresChangedDetail) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onWindow = (ev: Event) => handler((ev as CustomEvent<StoresChangedDetail>).detail || {});
  window.addEventListener(STORES_CHANGED_EVENT, onWindow);

  let channel: BroadcastChannel | null = null;
  try {
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (ev: MessageEvent<StoresChangedDetail>) => handler(ev.data || {});
    }
  } catch {
    channel = null;
  }

  return () => {
    window.removeEventListener(STORES_CHANGED_EVENT, onWindow);
    channel?.close();
  };
}
