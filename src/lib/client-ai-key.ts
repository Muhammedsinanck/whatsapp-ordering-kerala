'use client';

export const CLIENT_CUSTOM_API_KEY_STORAGE = 'kadalink_custom_api_key';
export const CLIENT_CUSTOM_API_KEY_EVENT = 'kadalink-custom-api-key-changed';

export function getClientCustomApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (sessionStorage.getItem(CLIENT_CUSTOM_API_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setClientCustomApiKey(value: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = value.trim();
    if (trimmed) {
      sessionStorage.setItem(CLIENT_CUSTOM_API_KEY_STORAGE, value);
    } else {
      sessionStorage.removeItem(CLIENT_CUSTOM_API_KEY_STORAGE);
    }
    window.dispatchEvent(new CustomEvent(CLIENT_CUSTOM_API_KEY_EVENT, { detail: { key: value } }));
  } catch {
    // ignore storage errors
  }
}

export function subscribeClientCustomApiKey(listener: (key: string) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener(getClientCustomApiKey());
  window.addEventListener(CLIENT_CUSTOM_API_KEY_EVENT, handler);
  return () => window.removeEventListener(CLIENT_CUSTOM_API_KEY_EVENT, handler);
}
