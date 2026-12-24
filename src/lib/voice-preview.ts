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

export interface StoreBuildStatusState {
  active: boolean;
  stage: 'naming' | 'products' | 'photos' | 'preview' | 'publishing';
  label: string;
  storeName?: string;
  generatingProducts: string[];
  totalPhotos?: number;
  completedPhotos?: number;
}

export const STORE_BUILD_STATUS_EVENT = 'kadalink-store-build-status';
export const STORE_BUILD_STATUS_STORAGE_KEY = 'kadalink_store_build_status';

export function getStoredStoreBuildStatus(): StoreBuildStatusState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(STORE_BUILD_STATUS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreBuildStatusState;
    return parsed?.active ? parsed : null;
  } catch {
    return null;
  }
}

export function dispatchStoreBuildStatus(state: StoreBuildStatusState): void {
  if (typeof window === 'undefined') return;
  try {
    if (state.active) {
      sessionStorage.setItem(STORE_BUILD_STATUS_STORAGE_KEY, JSON.stringify(state));
    } else {
      sessionStorage.removeItem(STORE_BUILD_STATUS_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent<StoreBuildStatusState>(STORE_BUILD_STATUS_EVENT, { detail: state }));
}

export function clearStoreBuildStatus(): void {
  dispatchStoreBuildStatus({ active: false, stage: 'preview', label: '', generatingProducts: [] });
}
