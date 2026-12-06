import type { StoreAssistantAction } from '@/lib/store-assistant';

export interface VoiceWorkspacePreviewState {
  active: boolean;
  stepLabel?: string;
  targetStoreSlug?: string;
  highlightProductId?: string;
  stagedActions: StoreAssistantAction[];
  pendingConfirmMsgId?: string;
  isBusy?: boolean;
}

export const VOICE_PREVIEW_EVENT = 'kadalink-voice-preview';
export const VOICE_PREVIEW_STORAGE_KEY = 'kadalink_voice_preview';
export const VOICE_DECISION_EVENT = 'kadalink-voice-decision';

export function getStoredVoicePreview(): VoiceWorkspacePreviewState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(VOICE_PREVIEW_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VoiceWorkspacePreviewState;
    return parsed?.active ? parsed : null;
  } catch {
    return null;
  }
}

export function dispatchVoicePreview(state: VoiceWorkspacePreviewState): void {
  if (typeof window === 'undefined') return;
  try {
    if (state.active) {
      sessionStorage.setItem(VOICE_PREVIEW_STORAGE_KEY, JSON.stringify(state));
    } else {
      sessionStorage.removeItem(VOICE_PREVIEW_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent<VoiceWorkspacePreviewState>(VOICE_PREVIEW_EVENT, { detail: state }));
}

export function clearVoicePreview(): void {
  dispatchVoicePreview({ active: false, stagedActions: [] });
}
