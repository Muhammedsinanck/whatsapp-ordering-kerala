'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { isPlatformAdmin } from '@/lib/auth';
import { canAccessStoreAssistant } from '@/lib/accounts';
import { GoogleUser, Store } from '@/types';
import {
  applyAssistantActions,
  detectSpokenLanguage,
  isCancelPhrase,
  isConfirmPhrase,
  type CreateDraftState,
  type DraftProductItem,
  type InterruptedTurnContext,
  type PhotoPromptSpec,
  type ShareChannel,
  type StoreAssistantAction,
  type StoreCreationDraft,
  type VoiceUiDirective
} from '@/lib/store-assistant';
import { uploadProductImage } from '@/lib/image-upload';
import { emitImageGeneratingEnd, emitImageGeneratingStart } from '@/lib/image-generation-state';
import {
  getClientCustomApiKey,
  setClientCustomApiKey,
  subscribeClientCustomApiKey
} from '@/lib/client-ai-key';
import { emitStoresChanged } from '@/lib/store-sync';
import { isAiImageGeneratorEnabled, isVoiceAssistantEnabled } from '@/lib/feature-flags';
import { aiTarget, cancelAiCursor, playAiCursor } from '@/lib/ai-cursor';
import { planActionCursorStep, planNavigationChoreography } from '@/lib/ui-choreographer';
import { captureVisibleUiControls } from '@/lib/ui-action-manifest';
import AssistantSharePanel from '@/components/AssistantSharePanel';
import {
  analyzeStoreImprovements,
  buildLiveNarratorFeed,
  getInteractiveProgressMessages,
  type ProgressIntent
} from '@/lib/store-tips';
import {
  buildManualGuidesForContext,
  type ManualGuideAction
} from '@/lib/ai-quota';
import {
  closeOverlay,
  closeUnwantedOverlays,
  detectCloseWindowIntent,
  detectPhotoChoiceIntent,
  detectStopMicIntent,
  getOpenOverlays,
  isPlanPivotPhrase,
  registerOpenOverlay,
  type UiOverlayId
} from '@/lib/ui-window-manager';
import { buildShareCaption, openWhatsAppShare, storePublicUrl } from '@/lib/share-store';
import { useVoiceSession } from '@/hooks/useVoiceSession';
import { useLanguage, type SupportedLanguage } from '@/lib/i18n';
import {
  buildConversationDigest,
  compactTurnText,
  isTransientMessageId,
  selectRecentTurns
} from '@/lib/chat-context';
import {
  VOICE_DECISION_EVENT,
  clearStoreBuildStatus,
  clearVoicePreview,
  dispatchStoreBuildStatus,
  dispatchVoicePreview,
  getStoredVoicePreview
} from '@/lib/voice-preview';
import { TEMPLATES } from '@/lib/templates';
import CameraCaptureModal from '@/components/CameraCaptureModal';
import {
  Send,
  X,
  Check,
  Camera,
  Wand2,
  Rocket,
  Trash2,
  KeyRound,
  ChevronDown,
  ChevronUp,
  Mic,
  MicOff,
  MessageSquare,
  Sparkles,
  Volume2,
  VolumeX
} from 'lucide-react';

interface AgentStep {
  id: string;
  label: string;
  status: 'active' | 'done';
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: 'kado' | 'gemini' | 'groq' | 'built-in' | 'quota_exhausted' | 'ai_unavailable';
  steps?: AgentStep[];
  actions?: StoreAssistantAction[];
  preparingPhotosCount?: number;
  photoPrompt?: PhotoPromptSpec | null;
  photoResolvedUrl?: string;
  generatedPhotos?: Array<{ productName: string; imageUrl: string }>;
  photoSkipped?: boolean;
  quickReplies?: string[];
  manualGuides?: ManualGuideAction[];
  quotaExhausted?: boolean;
  liveStore?: Store;
  walkIdx?: number;
  applied?: boolean;
  cancelled?: boolean;
}

const CHAT_OPEN_STORAGE_KEY = 'kadalink_chatbot_open_v1';
const CHAT_MSGS_STORAGE_KEY = 'kadalink_chatbot_msgs_v1';
const CHAT_MODE_STORAGE_KEY = 'kadalink_assistant_mode_v1';
const VOICE_DRAFT_SYNC_KEY = 'kadalink_voice_draft_sync';

const isClearChatPhrase = (t: string): boolean =>
  /^(?:please\s+)?(?:clear|reset|erase|delete)\s+(?:this\s+|the\s+|all\s+)?(?:chat|conversation|history|messages)[.?!\s]*$/i.test(
    t
  ) || /^(?:start\s+(?:a\s+)?(?:new|fresh)\s+chat|new\s+chat)[.?!\s]*$/i.test(t);

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  mode: 'built-in',
  text: isVoiceAssistantEnabled()
    ? 'Hi! I’m Asha. Your mic stays ready — just speak naturally (English, Malayalam, Hindi, Arabic) and pause for a second. I’ll open pages, take multiple instructions, and ask you to confirm before saving any change.'
    : 'Hi! I’m Asha, your KadaLink assistant. Ask any question or tell me what to update (like “change cake price to 900” or “show my orders”) — I’ll navigate and act visibly right inside the UI.'
};

function syncVoiceDraftToOnboarding(draft: CreateDraftState | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!draft || (!draft.name && !draft.whatsappNumber && draft.products.length === 0)) {
      sessionStorage.removeItem(VOICE_DRAFT_SYNC_KEY);
      window.dispatchEvent(new CustomEvent('kadalink-voice-draft-sync', { detail: null }));
      return;
    }
    sessionStorage.setItem(VOICE_DRAFT_SYNC_KEY, JSON.stringify(draft));
    window.dispatchEvent(new CustomEvent('kadalink-voice-draft-sync', { detail: draft }));
  } catch {
    // ignore storage quota errors
  }
}

const isVoiceConfirmPhrase = isConfirmPhrase;
const isVoiceCancelPhrase = isCancelPhrase;

function renderMessageTextWithLinks(text: string) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, idx) =>
    /^https?:\/\//.test(part) ? (
      <a
        key={idx}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="underline font-bold text-emerald-700 hover:text-emerald-900 break-all"
      >
        {part}
      </a>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function getInitialAgentSteps(text: string, hasAudio?: boolean): AgentStep[] {
  return [
    {
      id: 'init',
      label: hasAudio
        ? 'Listening & transcribing multi-step request…'
        : text.trim().length > 44
        ? `Reading "${text.trim().slice(0, 44)}…"`
        : `Reading "${text.trim()}"`,
      status: 'active'
    }
  ];
}

/**
 * Hands-free, always-on Voice Store Assistant ("Asha") with Web Audio VAD auto-send.
 * Non-technical customers tap the single Mic once and speak naturally across pages with zero extra Send tap.
 */
export default function GlobalSellerChatbot() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeStoreSlug, setActiveStoreSlug] = useState<string | undefined>(undefined);

  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [liveSteps, setLiveSteps] = useState<AgentStep[]>([]);
  const [busyActionMsgId, setBusyActionMsgId] = useState<string | null>(null);
  const [busyPhotoMsgId, setBusyPhotoMsgId] = useState<string | null>(null);
  const [draftState, setDraftState] = useState<CreateDraftState>({ products: [] });
  const draftStateRef = useRef<CreateDraftState>(draftState);
  draftStateRef.current = draftState;

  const voiceEnabled = isVoiceAssistantEnabled();
  // Single Always-On Mic + Real-Time VAD State + Text-Only Mode toggle (skips all STT & TTS)
  const [assistantMode, setAssistantMode] = useState<'voice' | 'text'>(voiceEnabled ? 'voice' : 'text');
  const assistantModeRef = useRef<'voice' | 'text'>(voiceEnabled ? 'voice' : 'text');
  assistantModeRef.current = voiceEnabled ? assistantMode : 'text';
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(voiceEnabled);

  const isInFlightRef = useRef(false);
  const lastSpeechKindRef = useRef<'filler' | 'reply' | null>(null);
  const hearingSpeechRef = useRef(false);
  const narratorStopRef = useRef<(() => void) | null>(null);
  const progressTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const clearProgressTimers = useCallback(() => {
    for (const id of progressTimersRef.current) clearTimeout(id);
    progressTimersRef.current = [];
    if (narratorStopRef.current) {
      const stop = narratorStopRef.current;
      narratorStopRef.current = null;
      stop();
    }
  }, []);
  const [hydratedEmail, setHydratedEmail] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const photoAbortRef = useRef<AbortController | null>(null);
  const voiceStartRef = useRef<() => void>(() => {});
  const voiceSayRef = useRef<(text: string) => Promise<void> | void>(() => {});
  const onboardingStateRef = useRef<Record<string, unknown> | null>(null);
  const lastSentRef = useRef<{ fingerprint: string; ts: number }>({ fingerprint: '', ts: 0 });
  const interruptedContextRef = useRef<InterruptedTurnContext | null>(null);
  const inFlightRequestTextRef = useRef('');
  const liveStepsRef = useRef<AgentStep[]>([]);
  const activeTabRef = useRef<string>('products');
  const lastCompletedSummaryRef = useRef<string>('');
  const inFlightActionsRef = useRef<Array<{ type: string; summary: string; storeSlug?: string }>>([]);
  const inFlightPhotosRef = useRef<
    Array<{ productName: string; imageUrl: string; productId?: string; storeSlug?: string }>
  >([]);
  const sendMessageRef = useRef<
    (text: string, opts?: { audioBase64?: string; audioMimeType?: string }) => Promise<void>
  >(async () => {});
  const navHistoryRef = useRef<string[]>([]);
  const cameraQueueRef = useRef<
    Array<{ msgId: string; productName: string; photoPrompt: PhotoPromptSpec }>
  >([]);

  // In-app automatic camera capture state
  const [lineUntil, setLineUntil] = useState(0);
  const [, forceTick] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [mobileSheetSize, setMobileSheetSize] = useState<'peek' | 'full'>('peek');
  const [touchTick, setTouchTick] = useState(0);
  const dragStartRef = useRef<number | null>(null);
  const markHumanTouch = useCallback(() => setTouchTick((n) => n + 1), []);
  const panelRef = useRef<HTMLElement | null>(null);
  const expandBtnRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  const [sharePanel, setSharePanel] = useState<{ store: Store; channel: ShareChannel } | null>(null);
  const [cameraModal, setCameraModal] = useState<{
    isOpen: boolean;
    msgId?: string;
    photoPrompt?: PhotoPromptSpec;
    productName?: string;
  }>({ isOpen: false });

  const [serverKeys, setServerKeys] = useState<{
    kado: boolean;
    gemini: boolean;
    groq: boolean;
    imageGeneratorEnabled: boolean;
    cloudflareImages: boolean;
    hfImages?: boolean;
    pollinationsImages?: boolean;
    openAiImages?: boolean;
  }>({
    kado: false,
    gemini: false,
    groq: false,
    imageGeneratorEnabled: isAiImageGeneratorEnabled(),
    cloudflareImages: false
  });
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [provider, setProvider] = useState<'auto' | 'kado' | 'groq'>('auto');
  const [customApiKey, setCustomApiKeyState] = useState('');
  const setCustomApiKey = useCallback((val: string) => {
    setCustomApiKeyState(val);
    setClientCustomApiKey(val);
  }, []);
  useEffect(() => {
    setCustomApiKeyState(getClientCustomApiKey());
    return subscribeClientCustomApiKey(setCustomApiKeyState);
  }, []);
  const [quotaBanner, setQuotaBanner] = useState<{
    exhausted: boolean;
    message: string;
    retryAt?: number;
    guides: ManualGuideAction[];
  } | null>(null);

  const [errorMsg, setErrorMsg] = useState('');
  const [generatingPhotoName, setGeneratingPhotoName] = useState<string | null>(null);
  const retryAiRequestedRef = useRef(false);
  const feedEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;

  const reportErrorAndLog = useCallback(
    (friendlyMsg: string, debugDetail?: string) => {
      setErrorMsg(friendlyMsg);
      const currentFullUrl =
        typeof window !== 'undefined' ? `${pathname || '/'}${window.location.search || ''}` : pathname || '/';
      void fetch('/api/ai/client-error', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: 'client_error',
          status: 'error',
          inputMode: isMicOnRef.current ? 'voice' : 'text',
          currentPath: currentFullUrl,
          activeStoreSlug,
          errorMessage: friendlyMsg,
          debugDetail
        })
      }).catch(() => {});
    },
    [activeStoreSlug, pathname]
  );

  const checkSession = () => {
    void fetch('/api/auth/session', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => setUser(d?.user || null))
      .catch(() => setUser(null));
  };

  useEffect(() => {
    checkSession();
    window.addEventListener('auth-state-changed', checkSession);
    return () => window.removeEventListener('auth-state-changed', checkSession);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!voiceEnabled) {
      setAssistantMode('text');
      assistantModeRef.current = 'text';
      return;
    }
    try {
      const savedMode = sessionStorage.getItem(CHAT_MODE_STORAGE_KEY);
      if (savedMode === 'text' || savedMode === 'voice') {
        setAssistantMode(savedMode);
        assistantModeRef.current = savedMode;
      }
    } catch {
      // ignore storage errors
    }
  }, [voiceEnabled]);

  useEffect(() => {
    if (typeof window === 'undefined' || !user?.email) return;
    if (hydratedEmail === user.email) return;
    try {
      const savedOpen = sessionStorage.getItem(`${CHAT_OPEN_STORAGE_KEY}:${user.email}`);
      if (savedOpen === '1' && window.matchMedia('(min-width: 640px)').matches) setIsOpen(true);
      const savedMsgsRaw = sessionStorage.getItem(`${CHAT_MSGS_STORAGE_KEY}:${user.email}`);
      if (savedMsgsRaw) {
        const parsed = JSON.parse(savedMsgsRaw) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed.map((m) => ({ ...m, preparingPhotosCount: 0 })));
        }
      }
    } catch {
      // ignore storage errors
    }
    setHydratedEmail(user.email);
  }, [user?.email, hydratedEmail]);

  useEffect(() => {
    if (typeof window === 'undefined' || !user?.email || hydratedEmail !== user.email) return;
    try {
      sessionStorage.setItem(`${CHAT_OPEN_STORAGE_KEY}:${user.email}`, isOpen ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [isOpen, user?.email, hydratedEmail]);

  useEffect(() => {
    if (typeof window === 'undefined' || !user?.email || hydratedEmail !== user.email) return;
    const key = `${CHAT_MSGS_STORAGE_KEY}:${user.email}`;
    const recent = messages.slice(-150).map((m, i, arr) => (i < arr.length - 12 ? { ...m, steps: undefined } : m));
    for (let start = 0; start < recent.length; start += 5) {
      try {
        sessionStorage.setItem(key, JSON.stringify(recent.slice(start)));
        return;
      } catch {
        // Retry with fewer older messages so active image previews stay intact
      }
    }
    try {
      const stripped = recent.slice(-6).map((m) => ({
        ...m,
        photoResolvedUrl:
          m.photoResolvedUrl && m.photoResolvedUrl.startsWith('data:') && m.photoResolvedUrl.length > 4096
            ? undefined
            : m.photoResolvedUrl,
        actions: m.actions?.map((a) => {
          if (a.type === 'update_product' && a.patch.imageUrl?.startsWith('data:') && a.patch.imageUrl.length > 4096) {
            const { imageUrl: _omitted, ...restPatch } = a.patch;
            return { ...a, patch: restPatch };
          }
          if (a.type === 'add_product' && a.product.imageUrl?.startsWith('data:') && a.product.imageUrl.length > 4096) {
            return { ...a, product: { ...a.product, imageUrl: '' } };
          }
          return a;
        })
      }));
      sessionStorage.setItem(key, JSON.stringify(stripped));
    } catch {
      // ignore quota overflow
    }
  }, [messages, user?.email, hydratedEmail]);

  const pushNavHistory = useCallback((url: string) => {
    const clean = url || '/';
    const stack = navHistoryRef.current;
    if (stack[stack.length - 1] !== clean) {
      stack.push(clean);
      if (stack.length > 20) stack.shift();
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      pushNavHistory(`${pathname || '/'}${window.location.search || ''}`);
    }
    if (pathname?.startsWith('/store/')) {
      setActiveStoreSlug(pathname.replace('/store/', '').split('/')[0]);
    } else if (typeof window !== 'undefined' && pathname === '/dashboard') {
      const s = new URLSearchParams(window.location.search).get('store');
      setActiveStoreSlug(s || undefined);
    }
  }, [pathname, pushNavHistory]);

  useEffect(() => {
    const handleActiveStoreChange = (e: Event) => {
      const detail = (e as CustomEvent<{ slug?: string; tab?: string }>).detail;
      setActiveStoreSlug(detail?.slug);
      if (detail?.tab) activeTabRef.current = detail.tab;
    };

    const handleOpenChatbot = (e: Event) => {
      if (!canAccessStoreAssistant(user?.email)) return;
      const detail = (e as CustomEvent<{ promptHint?: string; activeStoreSlug?: string; autoStartMic?: boolean }>).detail;
      if (detail?.activeStoreSlug) setActiveStoreSlug(detail.activeStoreSlug);
      if (!detail?.autoStartMic) setIsOpen(true);
      if (detail?.autoStartMic) voiceStartRef.current();
      if (detail?.promptHint) {
        setMessages((prev) => [
          ...prev,
          {
            id: `sop-${Date.now()}`,
            role: 'assistant',
            mode: serverKeys.kado ? 'kado' : serverKeys.groq ? 'groq' : 'built-in',
            text: detail.promptHint!
          }
        ]);
      }
    };

    const handleVoiceDecision = (e: Event) => {
      const detail = (e as CustomEvent<{ decision?: 'confirm' | 'cancel'; msgId?: string }>).detail;
      if (!detail?.msgId) return;
      const targetMsg = messages.find((m) => m.id === detail.msgId && m.actions && m.actions.length > 0);
      if (!targetMsg || targetMsg.applied || targetMsg.cancelled) return;
      if (detail.decision === 'confirm') {
        if ((targetMsg.preparingPhotosCount || 0) > 0) return;
        void confirmMessageActions(targetMsg);
      } else if (detail.decision === 'cancel') {
        handleCancelActions(targetMsg.id, targetMsg.actions!, 'action');
      }
    };

    const handleOnboardingState = (e: Event) => {
      const detail = ((e as CustomEvent).detail as Record<string, unknown> | null) || null;
      onboardingStateRef.current = detail;
      if (!detail) return;
      if (detail.published) {
        setDraftState({ products: [] });
        return;
      }
      if (Array.isArray(detail.products) || typeof detail.name === 'string' || typeof detail.whatsappNumber === 'string') {
        setDraftState((prev) => ({
          ...prev,
          name: typeof detail.name === 'string' && detail.name.trim() ? detail.name.trim() : prev.name,
          country: typeof detail.country === 'string' && detail.country ? detail.country : prev.country,
          currency: typeof detail.currency === 'string' && detail.currency ? detail.currency : prev.currency,
          locale:
            detail.locale === 'en' || detail.locale === 'ml' || detail.locale === 'hi' || detail.locale === 'ar'
              ? detail.locale
              : prev.locale,
          tagline: typeof detail.tagline === 'string' ? detail.tagline : prev.tagline,
          description: typeof detail.description === 'string' ? detail.description : prev.description,
          whatsappNumber:
            typeof detail.whatsappNumber === 'string' && detail.whatsappNumber.trim()
              ? detail.whatsappNumber.trim()
              : prev.whatsappNumber,
          products: Array.isArray(detail.products)
            ? (detail.products as DraftProductItem[]).map((incoming) => {
                const prevMatch = prev.products.find(
                  (ep) =>
                    (incoming.id && ep.id === incoming.id) ||
                    ep.name.trim().toLowerCase() === (incoming.name || '').trim().toLowerCase()
                );
                return {
                  ...incoming,
                  imageUrl: incoming.imageUrl || prevMatch?.imageUrl || ''
                };
              })
            : prev.products
        }));
      }
    };
    const handleAssistantSay = (e: Event) => {
      const text = String((e as CustomEvent<{ text?: string }>).detail?.text || '').trim();
      if (!text) return;
      // The server reply often already says the same thing: never show or speak it twice
      const lastAssistant = [...messagesRef.current].reverse().find((m) => m.role === 'assistant');
      if (lastAssistant && lastAssistant.text.toLowerCase().includes(text.toLowerCase().slice(0, 45))) return;
      setMessages((prev) => [
        ...prev,
        { id: `say-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, role: 'assistant', mode: 'built-in', text }
      ]);
      void voiceSayRef.current(text);
    };
    window.addEventListener('kadalink-assistant-say', handleAssistantSay);
    window.addEventListener('kadalink-onboarding-state', handleOnboardingState);
    window.addEventListener('kadalink-active-store', handleActiveStoreChange);
    window.addEventListener('open-seller-chatbot', handleOpenChatbot);
    window.addEventListener(VOICE_DECISION_EVENT, handleVoiceDecision);
    return () => {
      window.removeEventListener('kadalink-assistant-say', handleAssistantSay);
      window.removeEventListener('kadalink-onboarding-state', handleOnboardingState);
      window.removeEventListener('kadalink-active-store', handleActiveStoreChange);
      window.removeEventListener('open-seller-chatbot', handleOpenChatbot);
      window.removeEventListener(VOICE_DECISION_EVENT, handleVoiceDecision);
    };
  }, [serverKeys.kado, serverKeys.groq, messages, user?.email]);

  useEffect(() => {
    if (!isOpen || !user?.email || !canAccessStoreAssistant(user.email)) return;
    void fetch('/api/ai/assistant', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.configured) setServerKeys(data.configured);
      })
      .catch(() => {});
  }, [isOpen, user]);

  useEffect(() => {
    if (messages.length <= 1) return;
    setLineUntil(Date.now() + 9000);
    const timer = setTimeout(() => forceTick((n) => n + 1), 9100);
    return () => clearTimeout(timer);
  }, [messages.length]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, thinking, liveSteps.length, isOpen]);

  const triggerInFlightInterruption = useCallback((source: 'voice' | 'text' = 'voice') => {
    clearProgressTimers();
    cancelAiCursor();
    if (!isInFlightRef.current) return;
    interruptedContextRef.current = {
      originalRequest: inFlightRequestTextRef.current,
      completedSteps: liveStepsRef.current.filter((s) => s.status === 'done').map((s) => s.label),
      stagedActions: [...inFlightActionsRef.current],
      completedPhotos: [...inFlightPhotosRef.current]
    };
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    isInFlightRef.current = false;
    setThinking(false);
    setLiveSteps((prev) => [
      ...prev.map((s) => (s.status === 'active' ? { ...s, status: 'done' as const } : s)),
      {
        id: 'interrupt',
        label:
          source === 'text'
            ? 'Updating plan dynamically with your latest message…'
            : 'Interrupted — adding your new voice instruction to context…',
        status: 'active'
      }
    ]);
  }, [clearProgressTimers]);

  const { lang: uiLang, setLanguage: setUiLanguage } = useLanguage();
  const [voiceLangOverride, setVoiceLangOverride] = useState<SupportedLanguage | null>(null);
  const activeVoiceLang: SupportedLanguage = voiceLangOverride || uiLang;
  const syncSpokenLanguage = useCallback(
    (sample: string, explicitLocale?: SupportedLanguage) => {
      const detected = explicitLocale || detectSpokenLanguage(sample);
      if (!detected) return;
      setVoiceLangOverride(detected);
      if (/\b(?:switch|change|speak|talk|in)\b.*\b(?:malayalam|hindi|arabic|english)\b|മലയാളത്തിൽ|हिंदी\s+में/i.test(sample)) {
        setUiLanguage(detected);
      }
    },
    [setUiLanguage]
  );

  const voice = useVoiceSession({
    languageTag: { ml: 'ml-IN', hi: 'hi-IN', ar: 'ar-AE', en: 'en-IN' }[activeVoiceLang] || 'en-IN',
    alwaysAttachAudio: true,
    replyEnabled: voiceReplyEnabled && assistantMode === 'voice',
    onUtterance: (u) => {
      if (assistantModeRef.current === 'text') return;
      void sendMessageRef.current(
        u.text,
        u.audio ? { audioBase64: u.audio.base64, audioMimeType: u.audio.mimeType } : undefined
      );
    },
    onSpeechStart: triggerInFlightInterruption,
    onError: reportErrorAndLog
  });

  const switchAssistantMode = useCallback(
    (next: 'voice' | 'text') => {
      setAssistantMode(next);
      assistantModeRef.current = next;
      try {
        sessionStorage.setItem(CHAT_MODE_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      if (next === 'text') {
        voice.stop();
        voice.cancelSpeech();
      } else {
        setVoiceReplyEnabled(true);
      }
    },
    [voice]
  );
  const { isMicOn, hearingSpeech, holdingForMore, isSpeaking, audioLevel, liveTranscript } = voice;
  const isMicOnRef = voice.micOnRef;
  hearingSpeechRef.current = hearingSpeech;
  useEffect(() => () => clearProgressTimers(), [clearProgressTimers]);
  voiceSayRef.current = (text: string) => voice.speak(text);
  voiceStartRef.current = () => {
    if (!voice.micOnRef.current) void voice.start();
  };

  const expandPanel = () => {
    setMobileSheetSize('peek');
    setIsOpen(true);
    setTouchTick((n) => n + 1);
  };
  const collapsePanel = () => {
    setIsOpen(false);
    setMobileSheetSize('peek');
    setDragY(0);
  };

  /** Resets conversation messages and staged previews while keeping active stores untouched. */
  const clearChat = () => {
    markHumanTouch();
    clearProgressTimers();
    cancelAiCursor();
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    photoAbortRef.current?.abort();
    photoAbortRef.current = null;
    isInFlightRef.current = false;
    interruptedContextRef.current = null;
    lastCompletedSummaryRef.current = '';
    lastSentRef.current = { fingerprint: '', ts: 0 };
    lastSpeechKindRef.current = null;
    voice.cancelSpeech();
    clearVoicePreview();
    clearStoreBuildStatus();
    setThinking(false);
    setLiveSteps([]);
    setErrorMsg('');
    setBusyActionMsgId(null);
    setBusyPhotoMsgId(null);
    setInput('');
    setMessages([WELCOME_MESSAGE]);
    if (typeof window !== 'undefined' && user?.email) {
      try {
        sessionStorage.removeItem(`${CHAT_MSGS_STORAGE_KEY}:${user.email}`);
      } catch {
        // ignore storage errors
      }
    }
    voice.resume();
  };

  // Register chat drawer & key settings with the global UI Window Manager so voice "close this" works reliably
  useEffect(() => {
    if (!isOpen) return;
    return registerOpenOverlay('chat_drawer', 'Asha voice assistant panel', collapsePanel);
  }, [isOpen]);

  useEffect(() => {
    if (!showKeyConfig) return;
    return registerOpenOverlay('key_config', 'AI provider settings panel', () => setShowKeyConfig(false));
  }, [showKeyConfig]);

  // Accessibility + mobile sheet behaviour: Esc collapses; ONLY full-height mobile sheet locks background scroll
  // so in minimal "peek" mode the seller can still scroll and watch live actions on the page above.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !cameraModal.isOpen && !sharePanel) collapsePanel();
    };
    window.addEventListener('keydown', onKey);
    const isPhone = window.matchMedia('(max-width: 639px)').matches;
    const previousOverflow = document.body.style.overflow;
    if (isPhone && mobileSheetSize === 'full') document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, mobileSheetSize, cameraModal.isOpen, sharePanel]);

  useEffect(() => {
    if (isOpen) {
      panelRef.current?.focus({ preventScroll: true });
      wasOpenRef.current = true;
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      expandBtnRef.current?.focus({ preventScroll: true });
    }
  }, [isOpen]);

  // Auto-minimize ONLY on mobile (< 640px) after 5s of no human touch so the seller sees live actions clearly;
  // on desktop (>= 640px), keep the floating side chatbox open until the user clicks Close.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isPhone = window.matchMedia('(max-width: 639px)').matches;
    if (!isPhone || !isOpen || !user || cameraModal.isOpen || sharePanel || showKeyConfig) return;
    if (input.trim().length > 0) return;
    const timer = setTimeout(() => {
      setIsOpen(false);
      setMobileSheetSize('peek');
      setDragY(0);
    }, 5000);
    return () => clearTimeout(timer);
  }, [isOpen, user, touchTick, input, cameraModal.isOpen, sharePanel, showKeyConfig]);

  const canUseChatbot = Boolean(user?.email && canAccessStoreAssistant(user.email));

  // Hide chatbot completely for non-allowlisted users, and keep /admin distraction-free
  if (!canUseChatbot) return null;
  if (pathname?.startsWith('/admin')) return null;

  const isAdminUser = isPlatformAdmin(user);
  const imageGenEnabled = serverKeys.imageGeneratorEnabled;
  const hasRealKeyReady =
    serverKeys.kado || serverKeys.groq || Boolean(customApiKey.trim());

  const notifyStoresChanged = (updatedStores?: Store[], removedSlugs?: string[]) => {
    emitStoresChanged({ updatedStores, removedSlugs });
  };

  /** Executes a 1-tap guided manual action when AI quota is exhausted: opens the page & points cursor right at the control. */
  const executeManualGuide = async (guide: ManualGuideAction) => {
    markHumanTouch();
    if (guide.actionType === 'open_api_key') {
      setShowKeyConfig(true);
      setIsOpen(true);
      return;
    }
    if (guide.actionType === 'retry_ai') {
      setQuotaBanner(null);
      return;
    }
    closeUnwantedOverlays([]);
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches) {
      setIsOpen(false);
    }
    if (guide.path) {
      await navigateForDirective({ type: 'navigate', path: guide.path });
    }
    if (guide.targetId) {
      void playAiCursor({
        selector: aiTarget(guide.targetId),
        label: `Tap here: ${guide.label}`,
        kind: 'click',
        holdMs: 2200,
        waitMs: 3500,
        showFallbackToast: true
      });
    }
  };

  const speakReply = (
    text: string,
    opts?: { interrupt?: boolean; kind?: 'filler' | 'reply' }
  ): Promise<void> => {
    // Text-Only Mode skips all TTS (both Gemini Neural TTS and browser SpeechSynthesis)
    if (assistantModeRef.current === 'text') {
      return Promise.resolve();
    }
    const kind = opts?.kind || 'reply';
    // Real replies interrupt only queued stall-filler chatter, never another real reply mid-sentence.
    // Efficiency: 7-second narrator fillers use zero-quota local speech so Neural TTS quota is reserved for real replies!
    const shouldInterrupt =
      opts?.interrupt !== undefined
        ? opts.interrupt
        : kind === 'reply' && lastSpeechKindRef.current === 'filler';
    lastSpeechKindRef.current = kind;
    return voice
      .speak(text, {
        interrupt: shouldInterrupt,
        localOnly: kind === 'filler' || Boolean(quotaBanner?.exhausted),
        customApiKey: customApiKey.trim() || undefined
      })
      .finally(() => {
        if (lastSpeechKindRef.current === kind) lastSpeechKindRef.current = null;
      });
  };

  /**
   * Keeps Asha engaging and alive during any ongoing action (thinking, photo generation,
   * store publishing, saving edits, or deleting): speaks what she is doing right now or
   * shares a fresh store-specific WhatsApp selling tip every 7 seconds of silence.
   * Never interrupts the seller while they are speaking and cleans up automatically.
   */
  const startLiveNarrator = (opts: {
    text?: string;
    intent?: ProgressIntent;
    storeName?: string;
    productNames?: string[];
    category?: string;
    firstDelayMs?: number;
    intervalMs?: number;
    getDynamicStatus?: () => string | null;
    onBeat?: (label: string) => void;
    signal?: AbortSignal;
  }): (() => void) => {
    if (narratorStopRef.current) {
      const prevStop = narratorStopRef.current;
      narratorStopRef.current = null;
      prevStop();
    }

    const feed = buildLiveNarratorFeed({
      text: opts.text,
      intent: opts.intent,
      storeName: opts.storeName,
      productNames: opts.productNames,
      category: opts.category,
      locale: activeVoiceLang
    });
    const intervalMs = opts.intervalMs ?? 7000;
    const firstDelayMs = opts.firstDelayMs ?? 7000;

    let stopped = false;
    let feedIdx = 0;
    let beatCount = 0;
    let lastSpokenDynamic = '';
    let lastSilentSince = Date.now();
    let timerId: ReturnType<typeof setInterval> | null = null;

    const pickNextLine = (): string => {
      const dyn = opts.getDynamicStatus?.()?.trim() || '';
      // Prefer speaking fresh live status whenever a new action/product starts, interleaved with tips
      if (dyn && dyn !== lastSpokenDynamic && (beatCount % 2 === 0 || feedIdx > 0)) {
        lastSpokenDynamic = dyn;
        return dyn;
      }
      if (feed.length > 0) {
        const line = feed[feedIdx % feed.length];
        feedIdx += 1;
        return line;
      }
      return dyn;
    };

    const emitBeat = () => {
      if (stopped || opts.signal?.aborted) {
        stop();
        return;
      }
      if (voice.speakingRef.current || hearingSpeechRef.current) {
        lastSilentSince = Date.now();
        return;
      }
      const line = pickNextLine();
      beatCount += 1;
      lastSilentSince = Date.now();
      if (!line) return;
      opts.onBeat?.(line);
      void speakReply(line, { kind: 'filler' });
    };

    const stop = () => {
      if (stopped) return;
      stopped = true;
      if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
      }
      if (narratorStopRef.current === stop) {
        narratorStopRef.current = null;
      }
    };

    narratorStopRef.current = stop;
    if (firstDelayMs <= 0) {
      emitBeat();
    }
    timerId = setInterval(() => {
      if (stopped || opts.signal?.aborted) {
        stop();
        return;
      }
      if (voice.speakingRef.current || hearingSpeechRef.current) {
        lastSilentSince = Date.now();
        return;
      }
      const requiredWait = beatCount === 0 ? firstDelayMs : intervalMs;
      if (Date.now() - lastSilentSince >= requiredWait) {
        emitBeat();
      }
    }, 1000);

    return stop;
  };

  const navigateForDirective = async (
    dir: Extract<VoiceUiDirective, { type: 'navigate' }>,
    options?: { signal?: AbortSignal; skipPostLand?: boolean }
  ) => {
    const cleanPath = dir.path;
    const isOrdersView = cleanPath.includes('view=orders');
    const isDashboardList = cleanPath === '/dashboard' || cleanPath.startsWith('/dashboard#');

    let resolvedStoreSlug = dir.storeSlug;
    let resolvedTab = dir.tab;
    try {
      const u = new URL(cleanPath, 'http://local.kadalink');
      if (!resolvedStoreSlug) resolvedStoreSlug = u.searchParams.get('store') || undefined;
      const tabParam = u.searchParams.get('tab');
      if (
        !resolvedTab &&
        (tabParam === 'products' ||
          tabParam === 'share' ||
          tabParam === 'settings' ||
          tabParam === 'template' ||
          tabParam === 'ai-usage')
      ) {
        resolvedTab = tabParam;
      }
    } catch {
      // ignore parse fallback
    }

    // On mobile phones, collapse the full-screen drawer so the seller watches the page navigate & cursor click
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches) {
      setIsOpen(false);
    }

    const currentFull =
      typeof window !== 'undefined' ? `${pathname || '/'}${window.location.search || ''}` : pathname || '/';
    const choreo = planNavigationChoreography({
      currentPath: currentFull,
      targetPath: cleanPath,
      storeSlug: resolvedStoreSlug,
      tab: resolvedTab,
      openAddProductModal: Boolean(dir.openAddProductModal)
    });

    if (choreo.preClick && !options?.signal?.aborted) {
      let hasImmediateTarget = false;
      try {
        hasImmediateTarget = Boolean(
          document.querySelector(choreo.preClick.selector) ||
            choreo.preClick.fallbackSelectors?.some((s) => Boolean(document.querySelector(s)))
        );
      } catch {
        hasImmediateTarget = false;
      }
      if (hasImmediateTarget) {
        void playAiCursor(choreo.preClick, options?.signal);
        await new Promise((r) => setTimeout(r, 240));
        if (options?.signal?.aborted) return;
      }
    }

    if (isDashboardList) {
      setActiveStoreSlug(undefined);
    } else if (resolvedStoreSlug) {
      setActiveStoreSlug(resolvedStoreSlug);
    }

    if (typeof window !== 'undefined') {
      if (!isDashboardList && (resolvedStoreSlug || resolvedTab || dir.openAddProductModal)) {
        sessionStorage.setItem(
          'kadalink_pending_voice_command',
          JSON.stringify({
            storeSlug: resolvedStoreSlug,
            tab: resolvedTab || 'products',
            openAddProductModal: Boolean(dir.openAddProductModal),
            prefillProduct: dir.prefillProduct
          })
        );
      }

      if (pathname === '/dashboard') {
        if (isOrdersView) {
          window.dispatchEvent(
            new CustomEvent('kadalink-voice-command', {
              detail: { type: 'open_orders', storeSlug: resolvedStoreSlug }
            })
          );
        } else if (isDashboardList) {
          window.dispatchEvent(
            new CustomEvent('kadalink-voice-command', { detail: { type: 'clear_store' } })
          );
        } else if (resolvedStoreSlug) {
          window.dispatchEvent(
            new CustomEvent('kadalink-voice-command', {
              detail: {
                type: 'open_store',
                storeSlug: resolvedStoreSlug,
                tab: resolvedTab || 'products',
                openAddProductModal: dir.openAddProductModal,
                prefillProduct: dir.prefillProduct
              }
            })
          );
        } else if (resolvedTab) {
          window.dispatchEvent(
            new CustomEvent('kadalink-voice-command', {
              detail: { type: 'switch_tab', tab: resolvedTab }
            })
          );
        }
      }
    }

    pushNavHistory(cleanPath);
    router.push(cleanPath);

    if (!options?.skipPostLand && choreo.postLand && !options?.signal?.aborted) {
      void playAiCursor(choreo.postLand, options?.signal);
    }
  };

  const navigateBackForDirective = async (
    dir: Extract<VoiceUiDirective, { type: 'navigate_back' }>,
    options?: { signal?: AbortSignal; skipPostLand?: boolean }
  ) => {
    const stack = navHistoryRef.current;
    const currentFull =
      typeof window !== 'undefined' ? `${pathname || '/'}${window.location.search || ''}` : pathname || '/';

    let targetBack: string | undefined;
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i] && stack[i] !== currentFull) {
        targetBack = stack[i];
        stack.length = i + 1;
        break;
      }
    }

    if (!targetBack) {
      targetBack = dir.fallbackPath || '/dashboard';
    }

    await navigateForDirective({ type: 'navigate', path: targetBack }, options);
  };

  const logConfirmationAudit = (
    status: 'confirmed' | 'cancelled',
    actions: StoreAssistantAction[],
    via: 'voice' | 'action'
  ) => {
    const currentFullUrl =
      typeof window !== 'undefined' ? `${pathname || '/'}${window.location.search || ''}` : pathname || '/';
    void fetch('/api/ai/client-error', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'confirmation',
        status,
        inputMode: via,
        currentPath: currentFullUrl,
        activeStoreSlug,
        actions: actions.map((a) => ({
          type: a.type,
          summary: a.summary,
          storeSlug: 'storeSlug' in a ? a.storeSlug : undefined
        }))
      })
    }).catch(() => {});
  };

  const attachResolvedPhoto = async (
    msgId: string,
    photoPrompt: PhotoPromptSpec,
    imageUrl: string,
    sourceLabel: string,
    options?: { queueForConfirm?: boolean; savedStore?: Store }
  ) => {
    const normProductKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const targetNameLower = photoPrompt.productName.trim().toLowerCase();
    const targetNorm = normProductKey(photoPrompt.productName);

    if (photoPrompt.targetType === 'create_draft') {
      const prevDraft = draftStateRef.current;
      let matchedDraftProd = false;
      const nextProducts = prevDraft.products.map((p) => {
        const idHit = Boolean(photoPrompt.productId) && p.id === photoPrompt.productId;
        const nameHit = p.name.trim().toLowerCase() === targetNameLower || normProductKey(p.name) === targetNorm;
        const fuzzyHit =
          !idHit &&
          !nameHit &&
          targetNorm.length >= 4 &&
          (normProductKey(p.name).includes(targetNorm) || targetNorm.includes(normProductKey(p.name)));
        if (idHit || nameHit || fuzzyHit) {
          matchedDraftProd = true;
          return { ...p, imageUrl };
        }
        return p;
      });
      const nextDraft: CreateDraftState = {
        ...prevDraft,
        products: matchedDraftProd ? nextProducts : prevDraft.products
      };
      draftStateRef.current = nextDraft;
      setDraftState(nextDraft);
      // Dispatch OUTSIDE React's state updater so StoreSetup updates immediately in React 19!
      syncVoiceDraftToOnboarding(nextDraft);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('kadalink-draft-photo-ready', {
            detail: { productId: photoPrompt.productId, productName: photoPrompt.productName, imageUrl }
          })
        );
      }

      const followText = `${sourceLabel} added for "${photoPrompt.productName}"! Say another product to add, or say "launch my store" when ready.`;
      if (!options?.queueForConfirm) speakReply(followText);
      setMessages((prev) => [
        ...prev.map((m) => {
          if (m.id !== msgId) return m;
          const updatedActions = m.actions?.map((a) =>
            a.type === 'create_store'
              ? {
                  ...a,
                  storeDraft: {
                    ...a.storeDraft,
                    products: a.storeDraft.products.map((p) =>
                      normProductKey(p.name) === targetNorm ? { ...p, imageUrl } : p
                    )
                  }
                }
              : a
          );
          const prevGallery = (m.generatedPhotos || []).filter(
            (g) => normProductKey(g.productName) !== targetNorm
          );
          return {
            ...m,
            photoResolvedUrl: imageUrl,
            generatedPhotos: [...prevGallery, { productName: photoPrompt.productName, imageUrl }],
            actions: updatedActions
          };
        }),
        ...(options?.queueForConfirm
          ? []
          : [
              {
                id: `followup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                role: 'assistant' as const,
                mode: (hasRealKeyReady ? (serverKeys.kado ? 'kado' : 'groq') : 'built-in') as ChatMessage['mode'],
                text: followText
              }
            ])
      ]);
      return;
    }

    const resolvedSlug = photoPrompt.storeSlug || activeStoreSlug;
    if (resolvedSlug) {
      // Fast atomic path: server already persisted this generated photo onto the live store!
      if (options?.savedStore && !options?.queueForConfirm) {
        clearVoicePreview();
        notifyStoresChanged([options.savedStore]);
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== msgId) return m;
            const prevGallery = (m.generatedPhotos || []).filter(
              (g) => normProductKey(g.productName) !== targetNorm
            );
            return {
              ...m,
              applied: true,
              photoResolvedUrl: imageUrl,
              generatedPhotos: [...prevGallery, { productName: photoPrompt.productName, imageUrl }]
            };
          })
        );
        return;
      }

      const currentMsg = messagesRef.current.find((m) => m.id === msgId);
      const actionsList = currentMsg?.actions || [];

      let matchedPendingAdd = false;
      let nextActions: StoreAssistantAction[];

      const hasMatchingAdd = actionsList.some(
        (a) =>
          a.type === 'add_product' &&
          a.storeSlug === resolvedSlug &&
          a.product.name.toLowerCase() === targetNameLower
      );

      if (hasMatchingAdd) {
        matchedPendingAdd = true;
        nextActions = actionsList.map((a) =>
          a.type === 'add_product' &&
          a.storeSlug === resolvedSlug &&
          a.product.name.toLowerCase() === targetNameLower
            ? {
                ...a,
                product: { ...a.product, imageUrl },
                summary: a.summary.includes('photo') ? a.summary : `${a.summary} + photo`
              }
            : a
        );
      } else {
        const matchIdx = actionsList.findIndex(
          (a) =>
            a.type === 'update_product' &&
            a.storeSlug === resolvedSlug &&
            ((photoPrompt.productId && a.productId === photoPrompt.productId) ||
              a.productName.toLowerCase() === targetNameLower ||
              a.patch.name?.toLowerCase() === targetNameLower)
        );
        if (matchIdx >= 0) {
          nextActions = actionsList.map((a, idx) =>
            idx === matchIdx && a.type === 'update_product'
              ? {
                  ...a,
                  patch: { ...a.patch, imageUrl },
                  summary: a.summary.includes('photo') ? a.summary : `${a.summary} + new photo`
                }
              : a
          );
        } else {
          nextActions = [
            ...actionsList,
            {
              type: 'update_product',
              storeSlug: resolvedSlug,
              storeName: resolvedSlug,
              productId: photoPrompt.productId || '',
              productName: photoPrompt.productName,
              summary: `Update photo for "${photoPrompt.productName}"`,
              patch: { imageUrl }
            }
          ];
        }
      }

      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== msgId) return m;
          const baseList = m.actions || [];
          const hasAddInState = baseList.some(
            (a) =>
              a.type === 'add_product' &&
              a.storeSlug === resolvedSlug &&
              a.product.name.toLowerCase() === targetNameLower
          );
          let updatedActions: StoreAssistantAction[];
          if (hasAddInState) {
            updatedActions = baseList.map((a) =>
              a.type === 'add_product' &&
              a.storeSlug === resolvedSlug &&
              a.product.name.toLowerCase() === targetNameLower
                ? {
                    ...a,
                    product: { ...a.product, imageUrl },
                    summary: a.summary.includes('photo') ? a.summary : `${a.summary} + photo`
                  }
                : a
            );
          } else {
            const idxInState = baseList.findIndex(
              (a) =>
                a.type === 'update_product' &&
                a.storeSlug === resolvedSlug &&
                ((photoPrompt.productId && a.productId === photoPrompt.productId) ||
                  a.productName.toLowerCase() === targetNameLower ||
                  a.patch.name?.toLowerCase() === targetNameLower)
            );
            if (idxInState >= 0) {
              updatedActions = baseList.map((a, idx) =>
                idx === idxInState && a.type === 'update_product'
                  ? {
                      ...a,
                      patch: { ...a.patch, imageUrl },
                      summary: a.summary.includes('photo') ? a.summary : `${a.summary} + new photo`
                    }
                  : a
              );
            } else {
              updatedActions = [
                ...baseList,
                {
                  type: 'update_product',
                  storeSlug: resolvedSlug,
                  storeName: resolvedSlug,
                  productId: photoPrompt.productId || '',
                  productName: photoPrompt.productName,
                  summary: `Update photo for "${photoPrompt.productName}"`,
                  patch: { imageUrl }
                }
              ];
            }
          }
          const prevGallery = (m.generatedPhotos || []).filter(
            (g) => g.productName.toLowerCase() !== targetNameLower
          );
          return {
            ...m,
            applied: false,
            cancelled: false,
            photoResolvedUrl: imageUrl,
            generatedPhotos: [...prevGallery, { productName: photoPrompt.productName, imageUrl }],
            actions: updatedActions
          };
        })
      );

      dispatchVoicePreview({
        active: true,
        stepLabel: `Photo ready for ${photoPrompt.productName}`,
        targetStoreSlug: resolvedSlug,
        highlightProductId: photoPrompt.productId,
        stagedActions: nextActions,
        pendingConfirmMsgId: msgId
      });

      if (matchedPendingAdd) {
        window.dispatchEvent(
          new CustomEvent('kadalink-voice-command', { detail: { type: 'set_product_photo', imageUrl } })
        );
      }

      if (!options?.queueForConfirm) {
        // Strict non-confusing photo UX: for existing-store product photos, save directly onto the live store
        // without re-navigating or wiping the generatedPhotos gallery!
        if (!matchedPendingAdd && resolvedSlug) {
          try {
            const getRes = await fetch(`/api/stores/${encodeURIComponent(resolvedSlug)}`, { cache: 'no-store' });
            if (getRes.ok) {
              const targetStore = (await getRes.json()) as Store;
              const nextStore = applyAssistantActions(targetStore, nextActions);
              const putRes = await fetch(`/api/stores/${encodeURIComponent(resolvedSlug)}`, {
                method: 'PUT',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(nextStore)
              });
              if (putRes.ok) {
                const savedStore = (await putRes.json().catch(() => nextStore)) as Store;
                clearVoicePreview();
                notifyStoresChanged([savedStore]);
                setMessages((prev) =>
                  prev.map((m) => {
                    if (m.id !== msgId) return m;
                    const prevGallery = (m.generatedPhotos || []).filter(
                      (g) => normProductKey(g.productName) !== targetNorm
                    );
                    return {
                      ...m,
                      applied: true,
                      photoResolvedUrl: imageUrl,
                      generatedPhotos: [...prevGallery, { productName: photoPrompt.productName, imageUrl }]
                    };
                  })
                );
                return;
              }
            }
          } catch {
            // Fall through to confirmation card if direct save failed
          }
        }
        const promptText = `${sourceLabel} added for "${photoPrompt.productName}". Should I save this update? Say "Yes" to save, or Cancel.`;
        speakReply(promptText);
        setMessages((prev) => [
          ...prev,
          {
            id: `followup-${Date.now()}`,
            role: 'assistant',
            mode: hasRealKeyReady ? (serverKeys.kado ? 'kado' : 'groq') : 'built-in',
            text: promptText
          }
        ]);
      }
    }
  };

  const handleUploadPhoto = async (msgId: string, photoPrompt: PhotoPromptSpec, file: File | undefined) => {
    if (!file) return;
    setBusyPhotoMsgId(msgId);
    setErrorMsg('');
    try {
      const url = await uploadProductImage(file);
      await attachResolvedPhoto(msgId, photoPrompt, url, 'Photo');
    } catch (err) {
      reportErrorAndLog(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setBusyPhotoMsgId(null);
    }
  };

  const handleGenerateAiPhoto = async (
    msgId: string,
    photoPrompt: PhotoPromptSpec,
    options?: {
      queueForConfirm?: boolean;
      signal?: AbortSignal;
      onStatus?: (label: string) => void;
    }
  ): Promise<boolean> => {
    if (!imageGenEnabled) {
      setMessages((prev) => [
        ...prev,
        {
          id: `img-off-${Date.now()}`,
          role: 'assistant',
          mode: hasRealKeyReady ? (serverKeys.kado ? 'kado' : 'groq') : 'built-in',
          text: `AI image generation is currently turned off. Tap Take Photo or Upload to add a real photo for "${photoPrompt.productName}".`
        }
      ]);
      return false;
    }
    setBusyPhotoMsgId(msgId);
    setGeneratingPhotoName(photoPrompt.productName);
    setErrorMsg('');
    const genJobKey = emitImageGeneratingStart({
      productName: photoPrompt.productName,
      productId: photoPrompt.productId,
      storeSlug: photoPrompt.storeSlug || activeStoreSlug
    });
    // Spotlight the matching on-page product card or onboarding photo slot while generating
    try {
      const targetSelector = photoPrompt.productId
        ? aiTarget(`product-card-${photoPrompt.productId}`)
        : photoPrompt.targetType === 'create_draft'
        ? aiTarget('onb-photo-slot')
        : '';
      if (targetSelector && typeof document !== 'undefined' && document.querySelector(targetSelector)) {
        void playAiCursor({
          selector: targetSelector,
          label: `Generating photo for ${photoPrompt.productName}…`,
          kind: 'busy',
          holdMs: 1400
        });
      }
    } catch {
      // Best-effort visual spotlight
    }
    try {
      const MAX_ATTEMPTS = 3;
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        if (options?.signal?.aborted) return false;
        const lastAttempt = attempt === MAX_ATTEMPTS - 1;
        const res = await fetch('/api/ai/generate-image', {
          method: 'POST',
          credentials: 'include',
          signal: options?.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productName: photoPrompt.productName,
            productId: photoPrompt.productId,
            category: photoPrompt.category,
            storeName: photoPrompt.targetType === 'create_draft' ? draftStateRef.current.name : photoPrompt.storeSlug,
            storeSlug: photoPrompt.storeSlug || activeStoreSlug,
            customApiKey: customApiKey.trim() || undefined,
            autoSaveToStore: photoPrompt.targetType === 'existing_store' && !options?.queueForConfirm,
            allowPlaceholder: lastAttempt
          })
        });
        const data = await res.json().catch(() => ({}));

        const retryable = (res.status === 429 || res.status === 502) && !lastAttempt;
        if (retryable) {
          const hinted = typeof data?.retryAfterSeconds === 'number' ? Math.ceil(data.retryAfterSeconds) + 1 : 8;
          const waitSec = Math.min(50, Math.max(4, hinted));
          for (let remaining = waitSec; remaining > 0; remaining--) {
            if (options?.signal?.aborted) return false;
            options?.onStatus?.(
              `Free image slot cooling down for "${photoPrompt.productName}" — retrying in ${remaining}s…`
            );
            await new Promise((r) => setTimeout(r, 1000));
          }
          options?.onStatus?.(`Generating studio photo for "${photoPrompt.productName}"…`);
          continue;
        }

        if (!res.ok || !data.url) {
          reportErrorAndLog(data.error || `Could not generate AI image for "${photoPrompt.productName}".`);
          return false;
        }

        if (data.placeholder) {
          setMessages((prev) => [
            ...prev,
            {
              id: `placeholder-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              role: 'assistant',
              mode: 'built-in',
              text: `The AI photo studio is very busy, so I added a sample photo for "${photoPrompt.productName}". You can save it now and say "regenerate photo for ${photoPrompt.productName}" later, or upload your own.`
            }
          ]);
        } else if (data.qualityTier === 'draft' && typeof data.upgradeHint === 'string') {
          const shownKey = 'kadalink_draft_img_hint_shown';
          const alreadyShown = typeof window !== 'undefined' && sessionStorage.getItem(shownKey) === '1';
          if (!alreadyShown) {
            if (typeof window !== 'undefined') sessionStorage.setItem(shownKey, '1');
            setMessages((prev) => [
              ...prev,
              {
                id: `draft-hint-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                role: 'assistant',
                mode: 'built-in',
                text: `Photo added for "${photoPrompt.productName}" (free draft preview). For sharper FLUX.3.1 / FLUX.2 / Gemini 3.1 studio photos, snap a live Camera photo or add an HF_TOKEN, POLLINATIONS_API_KEY, OPENAI_API_KEY, or billed Gemini key.`
              }
            ]);
          }
        }
        inFlightPhotosRef.current.push({
          productName: photoPrompt.productName,
          imageUrl: data.url,
          productId: photoPrompt.productId,
          storeSlug: photoPrompt.storeSlug
        });
        window.dispatchEvent(new CustomEvent('kadalink-ai-usage-changed'));
        const sourceLabel =
          data.qualityTier === 'studio' && typeof data.model === 'string'
            ? `AI studio photo (${data.model})`
            : 'AI studio photo';
        await attachResolvedPhoto(msgId, photoPrompt, data.url, sourceLabel, {
          ...options,
          savedStore: data.savedStore as Store | undefined
        });
        return true;
      }
      return false;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return false;
      }
      reportErrorAndLog(
        `Network error generating image for "${photoPrompt.productName}".`,
        err instanceof Error ? err.message : undefined
      );
      return false;
    } finally {
      emitImageGeneratingEnd({
        key: genJobKey,
        productName: photoPrompt.productName,
        productId: photoPrompt.productId,
        storeSlug: photoPrompt.storeSlug || activeStoreSlug
      });
      setGeneratingPhotoName((curr) => (curr === photoPrompt.productName ? null : curr));
      setBusyPhotoMsgId(null);
    }
  };

  const handleSkipPhoto = (msgId: string, photoPrompt: PhotoPromptSpec) => {
    const text =
      photoPrompt.targetType === 'create_draft'
        ? `No problem — we can always add photos later. Do you have another product, or should I launch "${draftState.name || 'your store'}"?`
        : `Skipped photo for "${photoPrompt.productName}". What would you like to do next?`;
    speakReply(text);
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, photoSkipped: true } : m)),
      {
        id: `followup-${Date.now()}`,
        role: 'assistant',
        mode: 'built-in',
        text
      }
    ]);
  };

  const handleApplyEditActions = async (msgId: string, actions: StoreAssistantAction[]) => {
    setBusyActionMsgId(msgId);
    setErrorMsg('');
    setLiveSteps([{ id: 'save-edits', label: `Saving ${actions.length} change${actions.length === 1 ? '' : 's'}…`, status: 'active' }]);
    const stopEditNarrator = startLiveNarrator({
      intent: 'update',
      storeName: activeStoreSlug,
      firstDelayMs: 0,
      intervalMs: 7000,
      getDynamicStatus: () =>
        `Saving your ${actions.length === 1 ? 'change' : `${actions.length} changes`} right now — almost live!`
    });
    try {
      const slugs = Array.from(
        new Set(
          actions
            .map((a) => ('storeSlug' in a ? a.storeSlug : undefined))
            .filter((s): s is string => Boolean(s))
        )
      );

      // Strict UI-First Rule: close obstructing popups & open the exact store/tab on screen BEFORE mutating
      closeUnwantedOverlays(['chat_drawer']);
      const firstSlug = slugs[0];
      if (firstSlug) {
        let firstTab: 'products' | 'settings' | 'template' = 'products';
        for (const a of actions) {
          if ('storeSlug' in a && a.storeSlug === firstSlug && a.type === 'update_store') {
            firstTab = a.patch.templateId ? 'template' : 'settings';
          }
        }
        await navigateForDirective({
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(firstSlug)}&tab=${firstTab}`,
          storeSlug: firstSlug,
          tab: firstTab
        });
        if (actions[0]) {
          await playAiCursor({ ...planActionCursorStep(actions[0]), holdMs: 450, waitMs: 1200 });
        }
      }

      const savedStores: Store[] = [];
      for (const slug of slugs) {
        const getRes = await fetch(`/api/stores/${encodeURIComponent(slug)}`, { cache: 'no-store' });
        if (!getRes.ok) throw new Error(`Could not load store "${slug}".`);
        const targetStore = (await getRes.json()) as Store;
        const nextStore = applyAssistantActions(targetStore, actions);
        const putRes = await fetch(`/api/stores/${encodeURIComponent(slug)}`, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextStore)
        });
        if (!putRes.ok) {
          const err = await putRes.json().catch(() => ({}));
          throw new Error(err.error || 'Failed saving store changes.');
        }
        const savedStore = (await putRes.json().catch(() => nextStore)) as Store;
        savedStores.push(savedStore);
      }

      clearVoicePreview();
      lastCompletedSummaryRef.current = actions.map((a) => a.summary).join('; ');
      notifyStoresChanged(savedStores);
      logConfirmationAudit('confirmed', actions, 'action');
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m)),
        {
          id: `saved-${Date.now()}`,
          role: 'assistant',
          mode: 'built-in',
          text: `Saved ${actions.length} change${actions.length === 1 ? '' : 's'}! What would you like to do next?`
        }
      ]);
      stopEditNarrator();
      const savedSpeechDone = speakReply(`All done! Your changes are saved and live.`, { kind: 'reply' });

      const lastSlug = slugs[slugs.length - 1];
      let lastTab: 'products' | 'settings' | 'template' = 'products';
      for (const a of actions) {
        if ('storeSlug' in a && a.storeSlug === lastSlug && a.type === 'update_store') {
          lastTab = a.patch.templateId ? 'template' : 'settings';
        }
      }
      if (lastSlug) {
        await navigateForDirective({
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(lastSlug)}&tab=${lastTab}`,
          storeSlug: lastSlug,
          tab: lastTab
        });
      }
      await savedSpeechDone;
    } catch (err) {
      reportErrorAndLog(err instanceof Error ? err.message : 'Failed to apply updates.');
    } finally {
      stopEditNarrator();
      clearStoreBuildStatus();
      setLiveSteps([]);
      setBusyActionMsgId(null);
    }
  };

  const handleCancelActions = (msgId: string, actions: StoreAssistantAction[], via: 'voice' | 'action' = 'action') => {
    clearVoicePreview();
    clearStoreBuildStatus();
    logConfirmationAudit('cancelled', actions, via);
    const cancelText = 'No problem — cancelled! Nothing was saved or changed.';
    speakReply(cancelText);
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, cancelled: true } : m)),
      {
        id: `cancelled-${Date.now()}`,
        role: 'assistant',
        mode: 'built-in',
        text: cancelText
      }
    ]);
  };

  const handleConfirmCreateStore = async (msgId: string, storeDraft: StoreCreationDraft) => {
    setBusyActionMsgId(msgId);
    setErrorMsg('');
    setLiveSteps([{ id: 'create-store', label: `Publishing "${storeDraft.name}" live…`, status: 'active' }]);
    dispatchStoreBuildStatus({
      active: true,
      stage: 'publishing',
      label: `Launching "${storeDraft.name}" live…`,
      storeName: storeDraft.name,
      generatingProducts: []
    });
    const stopCreateNarrator = startLiveNarrator({
      intent: 'create',
      storeName: storeDraft.name,
      productNames: storeDraft.products.map((p) => p.name),
      firstDelayMs: 0,
      intervalMs: 7000,
      getDynamicStatus: () =>
        `On it! Launching ${storeDraft.name} live right now — watch your store open on screen!`
    });
    try {
      // Strict UI-First Rule: ensure customer sees onboarding launch on screen before publishing
      closeUnwantedOverlays([]);
      if (!pathname?.startsWith('/onboarding')) {
        await navigateForDirective({ type: 'navigate', path: '/onboarding' });
      }
      await playAiCursor({
        selector: aiTarget('onb-publish'),
        fallbackSelectors: [aiTarget('page-onboarding')],
        label: `Launching "${storeDraft.name}" live…`,
        kind: 'click',
        holdMs: 450,
        waitMs: 1200,
        showFallbackToast: true
      });
      const res = await fetch('/api/stores', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeDraft })
      });
      const created = await res.json();
      if (!res.ok) {
        reportErrorAndLog(created.error || 'Could not create store.');
        return;
      }

      clearVoicePreview();
      clearStoreBuildStatus();
      lastCompletedSummaryRef.current = `Created store "${created.name}"`;
      setDraftState({ products: [] });
      syncVoiceDraftToOnboarding(null);
      setActiveStoreSlug(created.slug);
      notifyStoresChanged([created as Store]);
      logConfirmationAudit(
        'confirmed',
        [{ type: 'create_store', summary: `Created "${created.name}"`, storeDraft }],
        'action'
      );
      const liveUrl = storePublicUrl(created);
      const improvements = analyzeStoreImprovements(created as Store, activeVoiceLang);
      const tipsBullets = improvements.tips.map((tip) => `\u2022 ${tip}`).join('\n');
      const doneText = `"${created.name}" is now live! \u{1F389}\nYour link: ${liveUrl}\n\n${improvements.headline}\n${tipsBullets}`;
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m)),
        {
          id: `created-${Date.now()}`,
          role: 'assistant',
          mode: 'built-in',
          text: doneText,
          liveStore: created as Store,
          quickReplies: improvements.quickReplies
        }
      ]);
      stopCreateNarrator();
      const liveSpeechDone = speakReply(
        `Woohoo! ${created.name} is officially live! ${improvements.spokenSummary}`,
        { kind: 'reply' }
      );
      await navigateForDirective({
        type: 'navigate',
        path: `/store/${created.slug}`,
        storeSlug: created.slug
      });
      await liveSpeechDone;
    } catch (err) {
      reportErrorAndLog('Network error creating store.', err instanceof Error ? err.message : undefined);
    } finally {
      stopCreateNarrator();
      clearStoreBuildStatus();
      setLiveSteps([]);
      setBusyActionMsgId(null);
    }
  };

  const handleConfirmDeleteStores = async (
    msgId: string,
    deleteActions: Array<Extract<StoreAssistantAction, { type: 'delete_store' }>>
  ) => {
    setBusyActionMsgId(msgId);
    setErrorMsg('');
    const targetNames = deleteActions.map((a) => a.storeName).join(', ');
    setLiveSteps([{ id: 'delete-store', label: `Deleting ${targetNames}…`, status: 'active' }]);
    const stopDeleteNarrator = startLiveNarrator({
      intent: 'delete',
      storeName: targetNames,
      firstDelayMs: 0,
      intervalMs: 7000,
      getDynamicStatus: () => `On it! Deleting ${targetNames} cleanly right now.`
    });
    const deletedNames: string[] = [];
    const deletedSlugs: string[] = [];
    const failedNames: string[] = [];
    try {
      // Strict UI-First Rule: open dashboard & visually highlight store being deleted first
      closeUnwantedOverlays(['chat_drawer']);
      await navigateForDirective({ type: 'navigate', path: '/dashboard' });
      if (deleteActions[0]) {
        await playAiCursor({ ...planActionCursorStep(deleteActions[0]), holdMs: 450, waitMs: 1200 });
      }
      for (const act of deleteActions) {
        const res = await fetch(`/api/stores/${encodeURIComponent(act.storeSlug)}`, {
          method: 'DELETE',
          credentials: 'include'
        });
        if (!res.ok) {
          failedNames.push(act.storeName);
        } else {
          deletedNames.push(act.storeName);
          deletedSlugs.push(act.storeSlug);
        }
      }

      clearVoicePreview();
      if (deletedSlugs.length > 0) {
        lastCompletedSummaryRef.current = `Deleted ${deletedNames.map((n) => `"${n}"`).join(', ')}`;
        if (activeStoreSlug && deletedSlugs.includes(activeStoreSlug)) setActiveStoreSlug(undefined);
        notifyStoresChanged(undefined, deletedSlugs);
        logConfirmationAudit(
          'confirmed',
          deleteActions.filter((a) => deletedSlugs.includes(a.storeSlug)),
          isMicOnRef.current ? 'voice' : 'action'
        );
      }

      if (failedNames.length > 0 && deletedNames.length === 0) {
        reportErrorAndLog(`Could not delete ${failedNames.join(', ')}. Please try again.`);
        return;
      }

      const deletedList = deletedNames.map((n) => `"${n}"`).join(', ');
      const replyText =
        failedNames.length > 0
          ? `Deleted ${deletedList}, but could not delete ${failedNames.map((n) => `"${n}"`).join(', ')}.`
          : `Done — ${deletedList} ${deletedNames.length === 1 ? 'has' : 'have'} been permanently deleted.`;
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m)),
        {
          id: `deleted-${Date.now()}`,
          role: 'assistant',
          mode: 'built-in',
          text: replyText
        }
      ]);
      stopDeleteNarrator();
      await speakReply(
        failedNames.length > 0
          ? `Deleted ${deletedNames.join(', ')}, but could not delete ${failedNames.join(', ')}.`
          : `Done. ${deletedNames.join(', ')} ${deletedNames.length === 1 ? 'has' : 'have'} been deleted.`
      );
    } catch (err) {
      reportErrorAndLog('Network error deleting store.', err instanceof Error ? err.message : undefined);
    } finally {
      stopDeleteNarrator();
      clearStoreBuildStatus();
      setLiveSteps([]);
      setBusyActionMsgId(null);
    }
  };

  const confirmMessageActions = async (msg: ChatMessage) => {
    if (!msg.actions || msg.actions.length === 0) return;
    const createActions = msg.actions.filter(
      (a): a is Extract<StoreAssistantAction, { type: 'create_store' }> => a.type === 'create_store'
    );
    const deleteStoreActions = msg.actions.filter(
      (a): a is Extract<StoreAssistantAction, { type: 'delete_store' }> => a.type === 'delete_store'
    );
    const editActions = msg.actions.filter((a) => a.type !== 'create_store' && a.type !== 'delete_store');

    for (const c of createActions) {
      await handleConfirmCreateStore(msg.id, c.storeDraft);
    }
    if (deleteStoreActions.length > 0) {
      await handleConfirmDeleteStores(msg.id, deleteStoreActions);
    }
    if (editActions.length > 0) {
      await handleApplyEditActions(msg.id, editActions);
    }
  };

  /** Resolves the exact screen/tab corresponding to an assistant action so every step opens its matching page. */
  const routeForAction = (
    action: StoreAssistantAction
  ): Extract<VoiceUiDirective, { type: 'navigate' }> | null => {
    if (action.type === 'create_store') {
      return { type: 'navigate', path: '/onboarding' };
    }
    if (action.type === 'delete_store') {
      return { type: 'navigate', path: '/dashboard' };
    }
    if (action.type === 'update_store') {
      const tab = action.patch.templateId ? 'template' : 'settings';
      return {
        type: 'navigate',
        path: `/dashboard?store=${encodeURIComponent(action.storeSlug)}&tab=${tab}`,
        storeSlug: action.storeSlug,
        tab
      };
    }
    if (
      action.type === 'add_product' ||
      action.type === 'update_product' ||
      action.type === 'delete_product'
    ) {
      return {
        type: 'navigate',
        path: `/dashboard?store=${encodeURIComponent(action.storeSlug)}&tab=products`,
        storeSlug: action.storeSlug,
        tab: 'products'
      };
    }
    return null;
  };

  /** Visits every staged change in order (navigating to its exact page/tab + cursor highlight + live checklist), then points at Confirm. */
  const walkThroughActions = async (
    msgId: string,
    actions: StoreAssistantAction[],
    signal?: AbortSignal
  ) => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches) {
      setIsOpen(false);
    }
    const capped = actions.slice(0, 10);
    let lastWalkedPath =
      typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : pathname || '/';
    for (let i = 0; i < capped.length; i++) {
      if (signal?.aborted) return;
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, walkIdx: i } : m)));
      const actionNav = routeForAction(capped[i]);
      if (actionNav && actionNav.path !== lastWalkedPath) {
        await navigateForDirective(actionNav, { signal, skipPostLand: true });
        lastWalkedPath = actionNav.path;
        await new Promise((r) => setTimeout(r, 280));
        if (signal?.aborted) return;
      }
      const step = planActionCursorStep(capped[i]);
      await playAiCursor(
        { ...step, label: `Step ${i + 1} of ${capped.length}: ${step.label || ''}`.trim() },
        signal
      );
    }
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, walkIdx: capped.length } : m)));
    if (!signal?.aborted) {
      void playAiCursor(
        {
          selector: aiTarget('chat-confirm'),
          fallbackSelectors: [aiTarget('mobile-confirm')],
          label: capped.length > 1 ? `All ${capped.length} changes ready \u2013 say Yes to save` : 'Ready \u2013 say Yes to save',
          kind: 'success',
          holdMs: 1800,
          waitMs: 1500,
          showFallbackToast: true
        },
        signal
      );
    }
  };

  const executeUiDirectives = async (
    assistantMsgId: string,
    directives: VoiceUiDirective[] | undefined,
    resolvedActions: StoreAssistantAction[],
    resolvedDraft: CreateDraftState,
    signal?: AbortSignal
  ) => {
    const directiveList = directives || [];
    if (directiveList.length === 0 && resolvedActions.length === 0) return;

    const shareDirectives: Array<Extract<VoiceUiDirective, { type: 'share_store' }>> = [];
    const clickDirectives: Array<Extract<VoiceUiDirective, { type: 'click_control' }>> = [];
    const closeDirectives: Array<Extract<VoiceUiDirective, { type: 'close_overlay' }>> = [];
    const cameraQueue: Array<{ msgId: string; productName: string; photoPrompt: PhotoPromptSpec }> = [];
    const generateTasks: PhotoPromptSpec[] = [];
    const navDirectives: Array<Extract<VoiceUiDirective, { type: 'navigate' | 'navigate_back' }>> = [];

    for (const dir of directiveList) {
      if (dir.type === 'close_overlay') {
        closeDirectives.push(dir);
      } else if (dir.type === 'share_store') {
        shareDirectives.push(dir);
      } else if (dir.type === 'click_control') {
        clickDirectives.push(dir);
      } else if (dir.type === 'navigate' || dir.type === 'navigate_back') {
        navDirectives.push(dir);
      } else if (dir.type === 'open_camera') {
        cameraQueue.push({
          msgId: assistantMsgId,
          productName: dir.productName,
          photoPrompt: {
            targetType: dir.targetType,
            storeSlug: dir.storeSlug,
            productId: dir.productId,
            productName: dir.productName
          }
        });
      } else if (dir.type === 'generate_ai_photo') {
        if (imageGenEnabled) {
          generateTasks.push({
            targetType: dir.targetType,
            storeSlug: dir.storeSlug,
            productId: dir.productId,
            productName: dir.productName,
            category: dir.category
          });
        }
      } else if (dir.type === 'launch_draft_store') {
        if (
          resolvedActions.length === 0 &&
          resolvedDraft.name &&
          resolvedDraft.whatsappNumber &&
          resolvedDraft.products.length > 0
        ) {
          const summary = `Create "${resolvedDraft.name}" with ${resolvedDraft.products.length} product(s)`;
          const createAction: StoreAssistantAction = {
            type: 'create_store',
            summary,
            storeDraft: {
              name: resolvedDraft.name,
              whatsappNumber: resolvedDraft.whatsappNumber,
              tagline: resolvedDraft.tagline || `Fresh orders from ${resolvedDraft.name} directly on WhatsApp`,
              description: resolvedDraft.description || '',
              country: resolvedDraft.country || 'IN',
              currency: resolvedDraft.currency || 'INR',
              locale: resolvedDraft.locale || 'en',
              templateId: resolvedDraft.templateId || 'bakery-fresh',
              products: resolvedDraft.products
            }
          };
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, actions: [createAction] } : m))
          );
        }
      }
    }

    // Execute explicit close_overlay directives immediately so closed windows vanish right away
    for (const closeDir of closeDirectives) {
      closeOverlay((closeDir.target as UiOverlayId | 'all' | undefined) || undefined);
    }

    // Single-Focus Visibility Rule: before navigating or doing live screen work, close stale popups/share windows
    if (navDirectives.length > 0 || resolvedActions.length > 0 || generateTasks.length > 0) {
      closeUnwantedOverlays(['chat_drawer']);
    }

    const firstActionWithProduct = resolvedActions.find(
      (a): a is Extract<typeof a, { productId: string }> => 'productId' in a && Boolean(a.productId)
    );
    const touchedSlugs = Array.from(
      new Set(
        resolvedActions
          .map((a) => ('storeSlug' in a ? a.storeSlug : undefined))
          .filter((s): s is string => Boolean(s))
      )
    );

    if (resolvedActions.length > 0) {
      dispatchVoicePreview({
        active: true,
        stepLabel: `Previewing ${resolvedActions.length} staged change${resolvedActions.length === 1 ? '' : 's'}`,
        targetStoreSlug: touchedSlugs[0],
        highlightProductId: firstActionWithProduct?.productId,
        stagedActions: resolvedActions,
        pendingConfirmMsgId: assistantMsgId
      });
    }

    // Visual showcase across multiple stores or sequential navigation directives so each action visibly opens its page
    const uniqueNavDirectives: Array<Extract<VoiceUiDirective, { type: 'navigate' | 'navigate_back' }>> = [];
    for (const dir of navDirectives) {
      const prev = uniqueNavDirectives[uniqueNavDirectives.length - 1];
      const currKey = dir.type === 'navigate' ? dir.path : `back:${dir.fallbackPath || ''}`;
      const prevKey = prev ? (prev.type === 'navigate' ? prev.path : `back:${prev.fallbackPath || ''}`) : '';
      if (currKey !== prevKey) uniqueNavDirectives.push(dir);
    }
    const finalNav = uniqueNavDirectives[uniqueNavDirectives.length - 1];
    if (touchedSlugs.length > 1 && touchedSlugs[0] && finalNav && uniqueNavDirectives.length <= 1) {
      await navigateForDirective(
        {
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(touchedSlugs[0])}&tab=products`,
          storeSlug: touchedSlugs[0],
          tab: 'products'
        },
        { signal, skipPostLand: true }
      );
      await new Promise((r) => setTimeout(r, 600));
      if (signal?.aborted) return;
    }

    for (let idx = 0; idx < uniqueNavDirectives.length; idx++) {
      if (signal?.aborted) return;
      const navDir = uniqueNavDirectives[idx];
      const isLastNav = idx === uniqueNavDirectives.length - 1;
      const skipPostLand = !isLastNav || resolvedActions.length > 0;
      if (navDir.type === 'navigate') {
        await navigateForDirective(navDir, { signal, skipPostLand });
      } else {
        await navigateBackForDirective(navDir, { signal, skipPostLand });
      }
      if (!isLastNav && !signal?.aborted) {
        await new Promise((r) => setTimeout(r, 550));
      }
    }

    // Execute verified on-screen button clicks with visible mouse pointer + click ripple
    if (clickDirectives.length > 0 && !signal?.aborted) {
      if (typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches) {
        setIsOpen(false);
      }
      for (const clickDir of clickDirectives.slice(0, 4)) {
        if (signal?.aborted) break;
        const selector = aiTarget(clickDir.targetId);
        await playAiCursor(
          {
            selector,
            label: clickDir.reason || 'Clicking control',
            kind: 'click',
            waitMs: 2200,
            holdMs: 650,
            showFallbackToast: true
          },
          signal
        );
        if (signal?.aborted) break;
        try {
          const el = document.querySelector(selector) as HTMLElement | null;
          if (el && el.getAttribute('data-ai-confirm') !== 'true') {
            el.click();
          }
        } catch {
          // ignore DOM click errors
        }
        await new Promise((r) => setTimeout(r, 180));
      }
    }

    // Step-by-step visual walkthrough: the assistant cursor visits each staged change, one at a time
    if (resolvedActions.length > 0 && !signal?.aborted) {
      await walkThroughActions(assistantMsgId, resolvedActions, signal);
      if (signal?.aborted) return;
    }

    if (shareDirectives.length > 0 && !signal?.aborted) {
      const shareDir = shareDirectives[0];
      try {
        const slug = shareDir.storeSlug || activeStoreSlug;
        const res = slug ? await fetch(`/api/stores/${encodeURIComponent(slug)}`, { cache: 'no-store' }) : null;
        if (res?.ok) {
          const shareStore = (await res.json()) as Store;
          // Single-Focus Visibility: collapse chat panel & clear stale popups so Share panel is front & center
          closeUnwantedOverlays([]);
          setIsOpen(false);
          setSharePanel({ store: shareStore, channel: shareDir.channel });
          const targetName =
            shareDir.channel === 'whatsapp_status'
              ? 'share-status'
              : shareDir.channel === 'copy_link'
              ? 'share-copy'
              : shareDir.channel === 'qr_code'
              ? 'share-qr'
              : 'share-chat';
          void playAiCursor({
            selector: aiTarget(targetName),
            label:
              shareDir.channel === 'whatsapp_status'
                ? 'Sharing to WhatsApp Status…'
                : shareDir.channel === 'whatsapp_chat'
                ? 'Opening WhatsApp share…'
                : shareDir.channel === 'qr_code'
                ? 'Your QR code'
                : 'Copying link…',
            kind: 'click',
            holdMs: 1400,
            waitMs: 3000
          });
        } else {
          reportErrorAndLog('I could not open the share options for that store.');
        }
      } catch (err) {
        reportErrorAndLog('I could not open the share options.', err instanceof Error ? err.message : undefined);
      }
    }

    if (cameraQueue.length > 0) {
      const [first, ...rest] = cameraQueue;
      cameraQueueRef.current = rest;
      // Single-Focus Visibility: close chat & stale popups so the live camera viewfinder has full screen clarity
      closeUnwantedOverlays([]);
      setIsOpen(false);
      setCameraModal({
        isOpen: true,
        msgId: first.msgId,
        productName: first.productName,
        photoPrompt: first.photoPrompt
      });
    }

    if (generateTasks.length > 0) {
      const succeededNames: string[] = [];
      const failedNames: string[] = [];
      // Photo-only updates on an existing store (no pending destructive edits) save straight onto the product card
      // so the seller immediately sees each generated picture live without a confusing "confirm preview" loop!
      const isExistingPhotoOnly =
        generateTasks[0].targetType === 'existing_store' && resolvedActions.length === 0;
      const isMultiOrExisting =
        !isExistingPhotoOnly && (generateTasks.length > 1 || generateTasks[0].targetType === 'existing_store');
      let currentPhotoStatus = `Creating a gorgeous studio image for ${generateTasks[0].productName} right now — watch it appear on your screen!`;

      // Decouple photo generation AbortController from chat turn interruptions so asking "what's the status?"
      // while photos are rendering NEVER silently aborts the image jobs!
      photoAbortRef.current?.abort();
      const photoCtrl = new AbortController();
      photoAbortRef.current = photoCtrl;
      const photoSignal = photoCtrl.signal;

      const stopPhotoNarrator = startLiveNarrator({
        intent: 'photo',
        storeName: resolvedDraft.name || activeStoreSlug,
        productNames: generateTasks.map((t) => t.productName),
        category: generateTasks[0]?.category,
        firstDelayMs: 0,
        intervalMs: 7000,
        getDynamicStatus: () => currentPhotoStatus,
        signal: photoSignal
      });

      const setPhotoStepLabel = (label: string) => {
        setLiveSteps([{ id: 'photos', label, status: 'active' }]);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  steps: [
                    ...(m.steps || []).filter((s) => s.id !== 'photos'),
                    { id: 'photos', label, status: 'active' }
                  ]
                }
              : m
          )
        );
      };

      const isDraftBatchEarly = generateTasks.some((t) => t.targetType === 'create_draft');
      const remainingDraftPhotoNames = generateTasks
        .filter((t) => t.targetType === 'create_draft')
        .map((t) => t.productName);
      if (isDraftBatchEarly) {
        dispatchStoreBuildStatus({
          active: true,
          stage: 'photos',
          label: `Generating studio photos (${generateTasks.length} item${generateTasks.length === 1 ? '' : 's'}) live on your store…`,
          storeName: resolvedDraft.name,
          generatingProducts: [...remainingDraftPhotoNames],
          totalPhotos: remainingDraftPhotoNames.length,
          completedPhotos: 0
        });
      }

      try {
        let completedDraftPhotos = 0;
        for (let i = 0; i < generateTasks.length; i++) {
          if (photoSignal.aborted) break;
          const spec = generateTasks[i];
          currentPhotoStatus =
            generateTasks.length > 1
              ? `Working on studio photo ${i + 1} of ${generateTasks.length} for ${spec.productName} — watch your store update live!`
              : `Adding the final studio lighting to your photo for ${spec.productName} — watch your screen!`;
          setPhotoStepLabel(`Generating studio photo ${i + 1} of ${generateTasks.length}: "${spec.productName}"…`);
          if (spec.targetType === 'create_draft') {
            dispatchStoreBuildStatus({
              active: true,
              stage: 'photos',
              label: `Creating studio photo ${i + 1} of ${generateTasks.length}: "${spec.productName}"…`,
              storeName: resolvedDraft.name,
              generatingProducts: remainingDraftPhotoNames.slice(completedDraftPhotos),
              totalPhotos: remainingDraftPhotoNames.length,
              completedPhotos: completedDraftPhotos
            });
          }

          const ok = await handleGenerateAiPhoto(assistantMsgId, spec, {
            queueForConfirm: isMultiOrExisting,
            signal: photoSignal,
            onStatus: (label) => setPhotoStepLabel(`[${i + 1}/${generateTasks.length}] ${label}`)
          });
          if (ok) {
            succeededNames.push(spec.productName);
            const nextSpec = generateTasks[i + 1];
            if (nextSpec) {
              currentPhotoStatus = `Nice! ${spec.productName} photo is up on screen — now generating the studio image for ${nextSpec.productName}!`;
            }
          } else {
            failedNames.push(spec.productName);
          }

          if (spec.targetType === 'create_draft') {
            completedDraftPhotos += 1;
            dispatchStoreBuildStatus({
              active: true,
              stage: completedDraftPhotos >= remainingDraftPhotoNames.length ? 'preview' : 'photos',
              label:
                completedDraftPhotos >= remainingDraftPhotoNames.length
                  ? resolvedDraft.whatsappNumber
                    ? 'Your studio photos are ready! Say Yes to launch your store live.'
                    : 'Your studio photos are ready! Add your WhatsApp number to publish live.'
                  : `Added studio photo for "${spec.productName}" — generating next…`,
              storeName: resolvedDraft.name,
              generatingProducts: remainingDraftPhotoNames.slice(completedDraftPhotos),
              totalPhotos: remainingDraftPhotoNames.length,
              completedPhotos: completedDraftPhotos
            });
          }

          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, preparingPhotosCount: Math.max(0, (m.preparingPhotosCount || 0) - 1) }
                : m
            )
          );

          if (i < generateTasks.length - 1 && !photoSignal.aborted) {
            await new Promise((r) => setTimeout(r, 350));
          }
        }
      } finally {
        stopPhotoNarrator();
        if (photoAbortRef.current === photoCtrl) photoAbortRef.current = null;
        // Always clear preparingPhotosCount so a message can NEVER stay stuck blocking confirmation
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, preparingPhotosCount: 0 } : m))
        );
      }
      setLiveSteps([]);
      if (photoSignal.aborted) return;

      const generatedCount = succeededNames.length;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                preparingPhotosCount: 0,
                steps: (m.steps || []).map((s) =>
                  s.id === 'photos'
                    ? {
                        ...s,
                        status: 'done',
                        label: `Generated ${generatedCount} of ${generateTasks.length} product photo${generateTasks.length === 1 ? '' : 's'}`
                      }
                    : s
                )
              }
            : m
        )
      );

      const isDraftBatch = generateTasks[0].targetType === 'create_draft';
      const draftNeedsPhone = isDraftBatch && !resolvedDraft.whatsappNumber;

      if (isExistingPhotoOnly || isMultiOrExisting || draftNeedsPhone) {
        const readyLabel = succeededNames.map((n) => `"${n}"`).join(', ');
        const failedLabel = failedNames.map((n) => `"${n}"`).join(', ');
        let msgText = '';
        if (generatedCount > 0 && failedNames.length === 0) {
          msgText = isExistingPhotoOnly
            ? `All ${generatedCount} studio photo${generatedCount === 1 ? '' : 's'} added and saved right onto your store (${readyLabel})! Take a look on screen!`
            : generateTasks[0].targetType === 'existing_store'
            ? `All ${generatedCount} new studio photo${generatedCount === 1 ? '' : 's'} ready (${readyLabel})! Tap Confirm or say "Yes" to save.`
            : draftNeedsPhone
            ? `All ${generatedCount} studio photo${generatedCount === 1 ? '' : 's'} are ready (${readyLabel})! Last step before publishing your store live: please tell me your WhatsApp number with country code (for example 91 98765 43210).`
            : `Generated ${generatedCount} studio photo${generatedCount === 1 ? '' : 's'} for ${readyLabel}! Say "Yes" or "Publish" when you're ready to launch.`;
        } else if (generatedCount > 0 && failedNames.length > 0) {
          msgText = `${generatedCount} studio photo${generatedCount === 1 ? '' : 's'} ${isExistingPhotoOnly ? 'added and saved' : 'ready'} (${readyLabel}), while ${failedLabel} could not be generated right now.${
            draftNeedsPhone
              ? ' Please tell me your WhatsApp number with country code to publish your store!'
              : isExistingPhotoOnly
              ? ' Ask me anytime to retry the missing photo or snap one with your camera.'
              : ' You can save the ready ones or ask me to retry.'
          }`;
        } else if (failedNames.length > 0) {
          msgText = `Could not generate AI photos for ${failedLabel} right now — please retry in a moment or upload a photo directly.`;
        }
        if (msgText) {
          setMessages((prev) => [
            ...prev,
            {
              id: `multi-photo-${Date.now()}`,
              role: 'assistant',
              mode: 'built-in',
              text: msgText
            }
          ]);
          await speakReply(msgText);
        }
        if (draftNeedsPhone && !signal?.aborted) {
          void playAiCursor({
            selector: aiTarget('onb-phone'),
            fallbackSelectors: [aiTarget('page-onboarding')],
            label: 'Enter your WhatsApp number to publish',
            kind: 'click',
            waitMs: 2500,
            holdMs: 1600,
            showFallbackToast: true
          });
        }
      }
    }
  };

  const sendMessage = async (
    text: string,
    options?: {
      overrideDraft?: CreateDraftState;
      audioBase64?: string;
      audioMimeType?: string;
    }
  ) => {
    const trimmed = text.trim();
    if (!trimmed && !options?.audioBase64) {
      voice.resume();
      return;
    }

    // Single entry point guard: the same words arriving twice in a few seconds is an echo, never a new request
    const normalizeFingerprint = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const fingerprint = normalizeFingerprint(trimmed);
    if (fingerprint) {
      const last = lastSentRef.current;
      if (last.fingerprint === fingerprint && Date.now() - last.ts < 6500) {
        voice.resume();
        return;
      }
      lastSentRef.current = { fingerprint, ts: Date.now() };
      syncSpokenLanguage(trimmed);
    }

    const liveMessages = messagesRef.current;
    const pendingConfirmMsg = [...liveMessages]
      .reverse()
      .find((m) => m.role === 'assistant' && m.actions && m.actions.length > 0 && !m.applied && !m.cancelled);

    // Immediate hands-free Confirm/Cancel when unambiguous text/transcript is already available
    if (pendingConfirmMsg && trimmed && !options?.audioBase64) {
      if (isVoiceConfirmPhrase(trimmed)) {
        if ((pendingConfirmMsg.preparingPhotosCount || 0) > 0) {
          const waitText = `Still finishing ${pendingConfirmMsg.preparingPhotosCount} AI studio photo(s) — one moment, then I will confirm!`;
          speakReply(waitText);
          setMessages((prev) => [
            ...prev,
            { id: `u-${Date.now()}`, role: 'user', text: trimmed },
            { id: `wait-${Date.now()}`, role: 'assistant', mode: 'built-in', text: waitText }
          ]);
          return;
        }
        setInput('');
        setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
        await confirmMessageActions(pendingConfirmMsg);
        voice.resume();
        return;
      }
      if (isVoiceCancelPhrase(trimmed)) {
        setInput('');
        setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
        handleCancelActions(pendingConfirmMsg.id, pendingConfirmMsg.actions!, 'voice');
        return;
      }
    }

    // Text-Mode Live Barge-In & Dynamic Re-Planning (parity with Voice barge-in):
    // allows typing a new update while Asha is thinking, speaking, or generating photos!
    if (trimmed && !options?.audioBase64) {
      voice.cancelSpeech();
      const wantsStopPhoto =
        Boolean(generatingPhotoName) &&
        (isPlanPivotPhrase(trimmed) ||
          isCancelPhrase(trimmed) ||
          /\b(?:stop|skip|cancel)\b.*\b(?:photo|image|picture|generat)/i.test(trimmed) ||
          detectPhotoChoiceIntent(trimmed) === 'camera');
      if (wantsStopPhoto) {
        photoAbortRef.current?.abort();
        photoAbortRef.current = null;
      }
      if (isInFlightRef.current && !interruptedContextRef.current) {
        triggerInFlightInterruption('text');
      }
      if (generatingPhotoName && !wantsStopPhoto) {
        interruptedContextRef.current = {
          originalRequest:
            interruptedContextRef.current?.originalRequest ||
            inFlightRequestTextRef.current ||
            `Generating AI studio photo for ${generatingPhotoName}`,
          completedSteps:
            interruptedContextRef.current?.completedSteps ||
            liveStepsRef.current.filter((s) => s.status === 'done').map((s) => s.label),
          stagedActions: interruptedContextRef.current?.stagedActions || [...inFlightActionsRef.current],
          completedPhotos: interruptedContextRef.current?.completedPhotos || [...inFlightPhotosRef.current],
          activePhotoGeneration: generatingPhotoName
        };
      }
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    // Network watchdog: if the assistant has not answered within 50s, stop waiting and tell the seller honestly
    // instead of leaving "Still preparing…" on screen forever. Cleared as soon as the reply arrives.
    let requestTimedOut = false;
    const networkWatchdog = setTimeout(() => {
      requestTimedOut = true;
      controller.abort();
    }, 50_000);

    const pendingInterruption = interruptedContextRef.current;
    interruptedContextRef.current = null;
    inFlightRequestTextRef.current =
      pendingInterruption?.originalRequest && trimmed
        ? `${pendingInterruption.originalRequest} -> [Update: ${trimmed}]`
        : trimmed || 'Voice request';
    inFlightActionsRef.current = [];
    inFlightPhotosRef.current = [];

    isInFlightRef.current = true;
    const initialSteps = getInitialAgentSteps(trimmed, Boolean(options?.audioBase64));
    const currentStepsList: AgentStep[] = [...initialSteps];
    liveStepsRef.current = currentStepsList;
    setLiveSteps(currentStepsList);
    setThinking(true);
    setErrorMsg('');

    // (The voice session keeps listening while work is in flight, so the seller can interrupt at any time.)
    const upsertLiveStep = (incoming: AgentStep) => {
      const idx = currentStepsList.findIndex((s) => s.id === incoming.id);
      if (idx >= 0) {
        currentStepsList[idx] = incoming;
      } else {
        for (let k = 0; k < currentStepsList.length; k++) {
          if (currentStepsList[k].status === 'active') {
            currentStepsList[k] = { ...currentStepsList[k], status: 'done' };
          }
        }
        currentStepsList.push(incoming);
      }
      liveStepsRef.current = [...currentStepsList];
      setLiveSteps([...currentStepsList]);
    };

    const userMsgId = `u-${Date.now()}`;
    // Full history stays on screen; the model gets a token-budgeted recent window + a condensed memory digest
    const { recent: history, older } = selectRecentTurns(
      liveMessages.filter((m) => !isTransientMessageId(m.id)).map((m) => ({ role: m.role, text: m.text }))
    );
    const conversationDigest = buildConversationDigest(
      older,
      liveMessages
        .filter((m) => m.applied && m.actions?.length)
        .flatMap((m) => m.actions!.map((a) => a.summary))
    );

    // Only append a user chat bubble once real words exist (never clutter chat with multiple "Listening…" bubbles);
    // live progress steps below show "Listening to your voice…" cleanly while transcribing.
    const upsertUserTranscript = (prev: ChatMessage[], label: string): ChatMessage[] => {
      if (!label.trim()) return prev;
      const exists = prev.some((m) => m.id === userMsgId);
      if (exists) {
        return prev.map((m) => (m.id === userMsgId ? { ...m, text: label } : m));
      }
      return [...prev, { id: userMsgId, role: 'user', text: label }];
    };

    if (trimmed && !options?.audioBase64 && isClearChatPhrase(trimmed)) {
      clearChat();
      return;
    }

    if (trimmed && !options?.audioBase64 && detectStopMicIntent(trimmed)) {
      voice.stop();
      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: 'user', text: trimmed },
        {
          id: `mic-off-${Date.now()}`,
          role: 'assistant',
          mode: 'kado',
          text: 'Microphone turned off! You can type anytime or tap the mic button whenever you want to speak again.'
        }
      ]);
      setInput('');
      return;
    }

    // If AI quota is currently exhausted (still within cooldown), do NOT hammer failing AI endpoints
    // or guess with heuristics — directly surface guided manual actions for the current screen!
    if (quotaBanner?.exhausted && (!quotaBanner.retryAt || Date.now() < quotaBanner.retryAt)) {
      const freshGuides = buildManualGuidesForContext({
        currentPath: pathname || '/',
        activeStoreSlug,
        draftState
      });
      const guideMsg =
        'AI limit is currently exhausted. Pick any guided manual step below and I will point you directly to where to tap, or add another Kado API key!';
      setMessages((prev) => [
        ...(trimmed ? [...prev, { id: userMsgId, role: 'user' as const, text: trimmed }] : prev),
        {
          id: `quota-local-${Date.now()}`,
          role: 'assistant',
          mode: 'quota_exhausted',
          quotaExhausted: true,
          text: guideMsg,
          manualGuides: freshGuides
        }
      ]);
      if (!options?.audioBase64) setInput('');
      void speakReply('Our AI limit is exhausted right now. Tap any guided manual button below and I will show you where to click!', { kind: 'reply' });
      return;
    }

    // Zero-latency Close Window intent (e.g. "close this", "close share window", "hide popup")
    if (trimmed && !options?.audioBase64) {
      const closeReq = detectCloseWindowIntent(trimmed);
      if (closeReq.isClose && getOpenOverlays().length > 0) {
        const { closedLabels } = closeOverlay(closeReq.target);
        if (closedLabels.length > 0) {
          const reply = `Closed the ${closedLabels[0].toLowerCase()} for you! What would you like to do next?`;
          setMessages((prev) => [
            ...prev,
            { id: userMsgId, role: 'user', text: trimmed },
            { id: `closed-${Date.now()}`, role: 'assistant', mode: 'built-in', text: reply }
          ]);
          setInput('');
          void speakReply(`Got it! Closed the ${closedLabels[0].toLowerCase()} for you.`, { kind: 'reply' });
          return;
        }
      }

      // Photo-First Choice deterministic answer ("it's in front of me", "take a photo", "generate AI photo")
      const openPhotoMsg = [...liveMessages]
        .reverse()
        .find((m) => m.role === 'assistant' && m.photoPrompt && !m.photoResolvedUrl && !m.photoSkipped);
      if (openPhotoMsg?.photoPrompt) {
        const photoChoice = detectPhotoChoiceIntent(trimmed);
        if (photoChoice === 'camera') {
          setMessages((prev) => [...prev, { id: userMsgId, role: 'user', text: trimmed }]);
          setInput('');
          closeUnwantedOverlays([]);
          setIsOpen(false);
          setCameraModal({
            isOpen: true,
            msgId: openPhotoMsg.id,
            productName: openPhotoMsg.photoPrompt.productName,
            photoPrompt: openPhotoMsg.photoPrompt
          });
          void speakReply(
            `Opening your camera for ${openPhotoMsg.photoPrompt.productName} right now — just point and tap snap!`,
            { kind: 'reply' }
          );
          return;
        }
        if (photoChoice === 'ai') {
          setMessages((prev) => [...prev, { id: userMsgId, role: 'user', text: trimmed }]);
          setInput('');
          void handleGenerateAiPhoto(openPhotoMsg.id, openPhotoMsg.photoPrompt);
          return;
        }
      }

      // Dynamic Re-Planning: if seller explicitly pivots direction, drop any stale interruption context
      if (isPlanPivotPhrase(trimmed)) {
        interruptedContextRef.current = null;
      }
    }

    if (trimmed) {
      setMessages((prev) => [...prev, { id: userMsgId, role: 'user', text: trimmed }]);
    }
    if (!options?.audioBase64) setInput('');

    const currentFullUrl =
      typeof window !== 'undefined' ? `${pathname || '/'}${window.location.search || ''}` : pathname || '/';
    const stack = navHistoryRef.current;
    const previousPath = stack.length >= 2 ? stack[stack.length - 2] : undefined;

    let spokeOut = false;
    clearProgressTimers();
    const [firstCue] = getInteractiveProgressMessages({
      text: trimmed,
      locale: activeVoiceLang
    });
    // Show visual progress quickly (~1.6s), then keep Asha lively every 7s of silence with status + tips
    progressTimersRef.current.push(
      setTimeout(() => {
        if (!controller.signal.aborted && isInFlightRef.current) {
          upsertLiveStep({ id: 'progress-1', label: firstCue, status: 'active' });
        }
      }, 1600)
    );
    startLiveNarrator({
      text: trimmed,
      storeName: draftState.name || activeStoreSlug,
      productNames: draftState.products.map((p) => p.name),
      firstDelayMs: 3500,
      intervalMs: 7000,
      signal: controller.signal,
      getDynamicStatus: () => {
        const activeStep = [...liveStepsRef.current]
          .reverse()
          .find((s) => s.status === 'active' && s.id !== 'init' && !s.id.startsWith('progress-'));
        return activeStep?.label ? `Right now: ${activeStep.label}` : null;
      },
      onBeat: (label) => {
        if (!controller.signal.aborted && isInFlightRef.current) {
          upsertLiveStep({ id: 'progress-live', label, status: 'active' });
        }
      }
    });
    try {
      // On the setup page, route only crisp single-field form navigation to onboarding-voice;
      // multi-product setups, batch photos, edits, status questions & global navigation use the unified assistant.
      const obCtx = onboardingStateRef.current;
      const obStep = typeof obCtx?.step === 'string' ? obCtx.step : '';
      const hasDraftProducts = Number(obCtx?.productsCount || 0) > 0;
      const looksComplexOrGlobal =
        !trimmed ||
        Boolean(options?.audioBase64) ||
        /\b(?:dashboard|my\s+stores?|all\s+stores?|home\s*page|main\s*page|go\s+home|admin|delete|remove|update|change|rename|edit|photos?|images?|pictures?|themes?|templates?|tagline|description|share|link|did\s+you|why|what|where|how|all)\b|\?/i.test(
          trimmed
        ) ||
        (hasDraftProducts && obStep === 'review' && !/\d{6,}|\b(?:publish|launch|back|previous|go\s+back|next)\b/i.test(trimmed));
      if (
        pathname?.startsWith('/onboarding') &&
        obCtx &&
        !looksComplexOrGlobal &&
        !pendingInterruption &&
        !generatingPhotoName
      ) {
        const retryAiFlag = retryAiRequestedRef.current;
        retryAiRequestedRef.current = false;
        const ores = await fetch('/api/ai/onboarding-voice', {
          method: 'POST',
          credentials: 'include',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            audioBase64: options?.audioBase64,
            audioMimeType: options?.audioMimeType,
            languageHint: activeVoiceLang,
            history: history.slice(-6),
            context: onboardingStateRef.current,
            customApiKey: customApiKey.trim() || undefined,
            retryAi: retryAiFlag || undefined
          })
        });
        const odata = (await ores.json().catch(() => ({}))) as {
          error?: string;
          ignored?: boolean;
          reply?: string;
          spokenReply?: string;
          transcript?: string;
          handoffToAssistant?: boolean;
          preferredLocale?: SupportedLanguage;
          quotaExhausted?: boolean;
          aiUnavailable?: boolean;
          retryAfterSeconds?: number;
          manualGuides?: ManualGuideAction[];
          ops?: Record<string, unknown>;
        };
        if (controller.signal.aborted) return;
        clearTimeout(networkWatchdog);
        clearProgressTimers();

        if (odata.quotaExhausted || odata.aiUnavailable) {
          const guides =
            odata.manualGuides && odata.manualGuides.length > 0
              ? odata.manualGuides
              : buildManualGuidesForContext({ currentPath: pathname || '/onboarding', activeStoreSlug, draftState });
          if (odata.quotaExhausted) {
            setQuotaBanner({
              exhausted: true,
              message: String(odata.reply || 'AI usage limit reached — switched to Manual Guide Mode.'),
              retryAt: odata.retryAfterSeconds ? Date.now() + odata.retryAfterSeconds * 1000 : undefined,
              guides
            });
          }
          setLiveSteps([]);
          setMessages((prev) => [
            ...(odata.transcript && options?.audioBase64
              ? upsertUserTranscript(prev, `\u{1F399}\uFE0F "${odata.transcript}"`)
              : prev),
            {
              id: `quota-onb-${Date.now()}`,
              role: 'assistant',
              mode: odata.quotaExhausted ? 'quota_exhausted' : 'ai_unavailable',
              quotaExhausted: Boolean(odata.quotaExhausted),
              text: String(odata.reply || 'AI limit reached — use the guided manual buttons below!'),
              manualGuides: guides
            }
          ]);
          spokeOut = true;
          await speakReply(String(odata.spokenReply || odata.reply || ''), { kind: 'reply' });
          return;
        }

        if (odata.ignored) {
          setLiveSteps([]);
          setMessages((prev) => prev.filter((m) => m.id !== userMsgId));
          return;
        }

        // Dedupe audio-only echo turn if server transcript matches what we just sent
        if (options?.audioBase64 && odata.transcript) {
          const tFp = normalizeFingerprint(odata.transcript);
          if (tFp && tFp === lastSentRef.current.fingerprint && Date.now() - lastSentRef.current.ts < 7000) {
            setLiveSteps([]);
            setMessages((prev) => prev.filter((m) => m.id !== userMsgId));
            return;
          }
          if (tFp) lastSentRef.current = { fingerprint: tFp, ts: Date.now() };
          syncSpokenLanguage(odata.transcript, odata.preferredLocale);
        } else if (odata.preferredLocale) {
          syncSpokenLanguage(odata.reply || '', odata.preferredLocale);
        }

        // If the onboarding parser recognized a global intent (e.g. "go to dashboard"), fall through to main assistant
        if (!odata.handoffToAssistant) {
          if (!ores.ok || !odata.ops) {
            reportErrorAndLog(odata.error || 'I could not understand that. Please try again.');
            return;
          }
          const exitTo = typeof odata.ops.exitTo === 'string' && odata.ops.exitTo.startsWith('/') ? odata.ops.exitTo : '';
          setLiveSteps([]);
          setMessages((prev) => [
            ...(odata.transcript && options?.audioBase64
              ? upsertUserTranscript(prev, `\u{1F399}\uFE0F "${odata.transcript}"`)
              : prev),
            { id: `a-${Date.now()}`, role: 'assistant', mode: 'kado', text: String(odata.reply || 'Done!') }
          ]);
          spokeOut = true;
          const speechDone = speakReply(String(odata.spokenReply || odata.reply || ''), { kind: 'reply' });
          if (!controller.signal.aborted) {
            if (exitTo) {
              await navigateForDirective({ type: 'navigate', path: exitTo }, { signal: controller.signal });
            } else {
              window.dispatchEvent(
                new CustomEvent('kadalink-onboarding-apply', { detail: { ops: odata.ops, reply: odata.reply } })
              );
            }
          }
          await speechDone;
          return;
        }
      }

      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        credentials: 'include',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          inputMode:
            assistantModeRef.current === 'text'
              ? 'text'
              : options?.audioBase64 || isMicOnRef.current
              ? 'voice'
              : 'text',
          stream: true,
          audioBase64: assistantModeRef.current === 'text' ? undefined : options?.audioBase64,
          audioMimeType: assistantModeRef.current === 'text' ? undefined : options?.audioMimeType,
          languageHint: activeVoiceLang,
          history,
          conversationDigest: conversationDigest || undefined,
          activeStoreSlug,
          currentPath: currentFullUrl,
          previousPath,
          pendingConfirmation: pendingConfirmMsg
            ? pendingConfirmMsg.actions!.map((a) => a.summary).join('; ')
            : null,
          interruptedContext: pendingInterruption,
          workspaceContext: {
            activeTab: activeTabRef.current,
            lastCompletedSummary: lastCompletedSummaryRef.current || undefined,
            previewingSummaries: getStoredVoicePreview()?.stagedActions?.map((a) => a.summary),
            visibleControls: captureVisibleUiControls(),
            openWindows: getOpenOverlays(),
            pendingConfirmationActions: pendingConfirmMsg?.actions?.map((a) => ({
              type: a.type,
              summary: a.summary,
              storeSlug: 'storeSlug' in a ? a.storeSlug : undefined,
              productId: 'productId' in a ? a.productId : undefined,
              productName:
                'productName' in a ? a.productName : a.type === 'add_product' ? a.product.name : undefined
            }))
          },
          draftState: options?.overrideDraft ?? draftStateRef.current,
          provider,
          customApiKey: customApiKey.trim() || undefined,
          retryAi: (() => {
            const flag = retryAiRequestedRef.current;
            retryAiRequestedRef.current = false;
            return flag || undefined;
          })()
        })
      });

      const contentType = res.headers.get('content-type') || '';
      let data: Record<string, unknown> | null = null;

      if (res.ok && contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        let gotFinal = false;
        while (!gotFinal) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';

          for (const frame of frames) {
            const lines = frame.split('\n');
            let eventName = 'message';
            let dataRaw = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataRaw += line.slice(5).trim();
            }
            if (!dataRaw) continue;
            try {
              const parsed = JSON.parse(dataRaw) as Record<string, unknown>;
              if (eventName === 'step' && typeof parsed.id === 'string' && typeof parsed.label === 'string') {
                upsertLiveStep({
                  id: parsed.id,
                  label: parsed.label,
                  status: parsed.status === 'done' ? 'done' : 'active'
                });
              } else if (eventName === 'final') {
                data = parsed;
                gotFinal = true;
              } else if (eventName === 'error') {
                reportErrorAndLog(
                  typeof parsed.error === 'string' ? parsed.error : 'Assistant stream failed.'
                );
                return;
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
        if (gotFinal) void reader.cancel().catch(() => {});
      } else {
        const jsonData = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          reportErrorAndLog(
            typeof jsonData.error === 'string' ? jsonData.error : 'Could not reach assistant right now.'
          );
          return;
        }
        data = jsonData;
      }

      if (controller.signal.aborted) return;
      clearTimeout(networkWatchdog);
      clearProgressTimers();
      if (!data) {
        reportErrorAndLog('Assistant finished without a response.');
        return;
      }

      if (data.ignored) {
        setLiveSteps([]);
        setMessages((prev) => prev.filter((m) => m.id !== userMsgId));
        return;
      }

      window.dispatchEvent(new CustomEvent('kadalink-ai-usage-changed'));

      const spokenTranscript =
        (typeof data.transcript === 'string' && data.transcript.trim()) || trimmed;

      // Dedupe audio-only echo turn: if Gemini transcribed the exact same words we just sent < 7s ago, drop silently
      if (options?.audioBase64 && spokenTranscript && !trimmed) {
        const transcriptFp = normalizeFingerprint(spokenTranscript);
        if (
          transcriptFp &&
          transcriptFp === lastSentRef.current.fingerprint &&
          Date.now() - lastSentRef.current.ts < 7000
        ) {
          setLiveSteps([]);
          setMessages((prev) => prev.filter((m) => m.id !== userMsgId));
          return;
        }
        if (transcriptFp) lastSentRef.current = { fingerprint: transcriptFp, ts: Date.now() };
      }

      const preferredLocale =
        data.preferredLocale === 'en' ||
        data.preferredLocale === 'ml' ||
        data.preferredLocale === 'hi' ||
        data.preferredLocale === 'ar'
          ? (data.preferredLocale as SupportedLanguage)
          : undefined;
      syncSpokenLanguage(spokenTranscript || String(data.reply || ''), preferredLocale);

      if (spokenTranscript && isClearChatPhrase(spokenTranscript)) {
        clearChat();
        return;
      }

      if (spokenTranscript && detectStopMicIntent(spokenTranscript)) {
        voice.stop();
        setLiveSteps([]);
        setMessages((prev) => [
          ...upsertUserTranscript(prev, `🎙️ "${spokenTranscript}"`),
          {
            id: `mic-off-${Date.now()}`,
            role: 'assistant',
            mode: 'kado',
            text: 'Microphone turned off! Tap the mic button or type whenever you are ready to continue.'
          }
        ]);
        return;
      }

      // Hands-free voice/LLM Confirm/Cancel detection (covers direct phrases AND server-structured pendingDecision)
      // Voice-transcribed Close Window intent ("close this", "close share window", "hide")
      if (spokenTranscript) {
        const voiceClose = detectCloseWindowIntent(spokenTranscript);
        if (voiceClose.isClose && getOpenOverlays().length > 0) {
          const { closedLabels } = closeOverlay(voiceClose.target);
          if (closedLabels.length > 0) {
            setLiveSteps([]);
            const reply = `Closed the ${closedLabels[0].toLowerCase()} for you! What would you like to do next?`;
            setMessages((prev) => [
              ...upsertUserTranscript(prev, `🎙️ "${spokenTranscript}"`),
              { id: `closed-${Date.now()}`, role: 'assistant', mode: 'built-in', text: reply }
            ]);
            spokeOut = true;
            await speakReply(`Got it! Closed the ${closedLabels[0].toLowerCase()} for you.`, { kind: 'reply' });
            return;
          }
        }
        // Voice answer to Photo-First Choice prompt ("in front of me", "take photo", "AI photo")
        const openVoicePhotoMsg = [...messagesRef.current]
          .reverse()
          .find((m) => m.role === 'assistant' && m.photoPrompt && !m.photoResolvedUrl && !m.photoSkipped);
        if (openVoicePhotoMsg?.photoPrompt) {
          const voicePhotoChoice = detectPhotoChoiceIntent(spokenTranscript);
          if (voicePhotoChoice === 'camera') {
            setLiveSteps([]);
            setMessages((prev) => upsertUserTranscript(prev, `🎙️ "${spokenTranscript}"`));
            closeUnwantedOverlays([]);
            setIsOpen(false);
            setCameraModal({
              isOpen: true,
              msgId: openVoicePhotoMsg.id,
              productName: openVoicePhotoMsg.photoPrompt.productName,
              photoPrompt: openVoicePhotoMsg.photoPrompt
            });
            spokeOut = true;
            await speakReply(
              `Opening your camera for ${openVoicePhotoMsg.photoPrompt.productName} right now — just point and tap snap!`,
              { kind: 'reply' }
            );
            return;
          }
          if (voicePhotoChoice === 'ai') {
            setLiveSteps([]);
            setMessages((prev) => upsertUserTranscript(prev, `🎙️ "${spokenTranscript}"`));
            spokeOut = true;
            await handleGenerateAiPhoto(openVoicePhotoMsg.id, openVoicePhotoMsg.photoPrompt);
            return;
          }
        }
        if (isPlanPivotPhrase(spokenTranscript)) {
          interruptedContextRef.current = null;
        }
      }

      const serverDecision =
        data.pendingDecision === 'confirm' || data.pendingDecision === 'cancel'
          ? (data.pendingDecision as 'confirm' | 'cancel')
          : undefined;
      if (pendingConfirmMsg && (serverDecision || spokenTranscript)) {
        if (serverDecision === 'confirm' || (spokenTranscript && isVoiceConfirmPhrase(spokenTranscript))) {
          setLiveSteps([]);
          if ((pendingConfirmMsg.preparingPhotosCount || 0) > 0) {
            const waitText = `Still finishing ${pendingConfirmMsg.preparingPhotosCount} AI studio photo(s) — one moment, then I will confirm!`;
            speakReply(waitText);
            setMessages((prev) => [
              ...(spokenTranscript ? upsertUserTranscript(prev, `🎙️ "${spokenTranscript}"`) : prev),
              { id: `wait-${Date.now()}`, role: 'assistant', mode: 'built-in', text: waitText }
            ]);
            return;
          }
          if (spokenTranscript) {
            setMessages((prev) => upsertUserTranscript(prev, `🎙️ "${spokenTranscript}"`));
          }
          spokeOut = true;
          await confirmMessageActions(pendingConfirmMsg);
          return;
        }
        if (serverDecision === 'cancel' || (spokenTranscript && isVoiceCancelPhrase(spokenTranscript))) {
          setLiveSteps([]);
          if (spokenTranscript) {
            setMessages((prev) => upsertUserTranscript(prev, `🎙️ "${spokenTranscript}"`));
          }
          spokeOut = true;
          handleCancelActions(pendingConfirmMsg.id, pendingConfirmMsg.actions!, 'voice');
          return;
        }
      }

      // Explicit AI Quota Exhausted / AI Unavailable handling (zero silent heuristic guesses!)
      if (data.quotaExhausted || data.aiUnavailable) {
        const guides = Array.isArray(data.manualGuides) && data.manualGuides.length > 0
          ? (data.manualGuides as ManualGuideAction[])
          : buildManualGuidesForContext({ currentPath: pathname || '/', activeStoreSlug, draftState });
        const retrySec = typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : 180;
        if (data.quotaExhausted) {
          setQuotaBanner({
            exhausted: true,
            message: String(data.reply || 'AI limit reached — switched to Manual Guide Mode.'),
            retryAt: Date.now() + retrySec * 1000,
            guides
          });
        }
        setLiveSteps([]);
        setMessages((prev) => [
          ...(spokenTranscript && options?.audioBase64
            ? upsertUserTranscript(prev, `🎙️ "${spokenTranscript}"`)
            : prev),
          {
            id: `quota-${Date.now()}`,
            role: 'assistant',
            mode: data.quotaExhausted ? 'quota_exhausted' : 'ai_unavailable',
            quotaExhausted: Boolean(data.quotaExhausted),
            text: String(data.reply || 'AI usage limit reached — use the guided manual buttons below!'),
            manualGuides: guides
          }
        ]);
        spokeOut = true;
        await speakReply(String(data.spokenReply || data.reply || ''), { kind: 'reply' });
        return;
      }

      if (quotaBanner?.exhausted) {
        setQuotaBanner(null);
      }

      const nextDraft: CreateDraftState = (data.draftState as CreateDraftState) || draftState;
      const directivesList = (data.uiDirectives as VoiceUiDirective[] | undefined) || [];
      const draftPhotoNames = directivesList
        .filter(
          (d): d is Extract<VoiceUiDirective, { type: 'generate_ai_photo' }> =>
            d.type === 'generate_ai_photo' && d.targetType === 'create_draft'
        )
        .map((d) => d.productName);

      if (data.draftState) {
        setDraftState(nextDraft);
        syncVoiceDraftToOnboarding(nextDraft);
        if (nextDraft.name || nextDraft.products.length > 0) {
          if (draftPhotoNames.length > 0) {
            dispatchStoreBuildStatus({
              active: true,
              stage: 'photos',
              label: `Assembling "${nextDraft.name || 'your store'}" & generating ${draftPhotoNames.length} AI photo${draftPhotoNames.length === 1 ? '' : 's'}…`,
              storeName: nextDraft.name,
              generatingProducts: draftPhotoNames,
              totalPhotos: draftPhotoNames.length,
              completedPhotos: 0
            });
          } else if (nextDraft.products.length > 0) {
            dispatchStoreBuildStatus({
              active: true,
              stage: 'preview',
              label: nextDraft.whatsappNumber
                ? `"${nextDraft.name || 'Your store'}" preview is live! Ready to publish.`
                : `"${nextDraft.name || 'Your store'}" preview is live! Add your WhatsApp number to publish.`,
              storeName: nextDraft.name,
              generatingProducts: []
            });
          } else if (nextDraft.name) {
            dispatchStoreBuildStatus({
              active: true,
              stage: 'products',
              label: `Shop "${nextDraft.name}" created! Now add your products & prices.`,
              storeName: nextDraft.name,
              generatingProducts: []
            });
          }
        }
      }

      const assistantMsgId = `a-${Date.now()}`;
      const rawNextActions = Array.isArray(data.actions) ? (data.actions as StoreAssistantAction[]) : [];
      const photoJobCount = directivesList.filter((d) => d.type === 'generate_ai_photo').length;
      const hasPhotoWork = photoJobCount > 0;

      // Preserve pending staged actions (e.g. a pending add_product) if the seller only added photo directives onto them
      const shouldCarryForwardPending =
        hasPhotoWork &&
        rawNextActions.length === 0 &&
        Boolean(pendingConfirmMsg?.actions?.length) &&
        !pendingConfirmMsg!.applied &&
        !pendingConfirmMsg!.cancelled &&
        directivesList.some((d) => {
          if (d.type !== 'generate_ai_photo') return false;
          const dName = d.productName.toLowerCase();
          return pendingConfirmMsg!.actions!.some((a) =>
            a.type === 'add_product'
              ? a.product.name.toLowerCase() === dName
              : a.type === 'update_product'
              ? (d.productId && a.productId === d.productId) ||
                a.productName.toLowerCase() === dName ||
                a.patch.name?.toLowerCase() === dName
              : false
          );
        });

      const nextActions = shouldCarryForwardPending
        ? pendingConfirmMsg!.actions!
        : rawNextActions;

      inFlightActionsRef.current = nextActions.map((a) => ({
        type: a.type,
        summary: a.summary,
        storeSlug: 'storeSlug' in a ? a.storeSlug : undefined
      }));
      const completedSteps: AgentStep[] = currentStepsList.map((s) => ({ ...s, status: 'done' as const }));
      setLiveSteps([]);

      setMessages((prev) => {
        const cleanTranscript = typeof data.transcript === 'string' && data.transcript.trim() ? data.transcript.trim() : '';
        const withTranscript = cleanTranscript
          ? upsertUserTranscript(prev, `🎙️ "${cleanTranscript}"`)
          : prev;
        return [
          ...withTranscript.map((m) => {
            // Supersede any stale pending confirmation card when replacement actions or photo updates arrive
            if ((nextActions.length > 0 || hasPhotoWork) && m.actions?.length && !m.applied && !m.cancelled) {
              return { ...m, cancelled: true };
            }
            return m;
          }),
          {
            id: assistantMsgId,
            role: 'assistant',
            text: String(data.reply || 'Done!'),
            mode: (data.mode as ChatMessage['mode']) || 'kado',
            steps: completedSteps.filter((s) => s.id !== 'init'),
            actions: nextActions,
            preparingPhotosCount: photoJobCount,
            photoPrompt: (data.photoPrompt as PhotoPromptSpec | null) || null
          }
        ];
      });

      if (!hasPhotoWork) {
        spokeOut = true;
        // Start navigation & visual highlights immediately while Asha speaks her response,
        // and wait for her speech to finish before returning control so she always completes what she says.
        const speechDone = speakReply(String(data.spokenReply || data.reply || ''), { kind: 'reply' });
        if (!controller.signal.aborted) {
          await executeUiDirectives(assistantMsgId, directivesList, nextActions, nextDraft, controller.signal);
        }
        await speechDone;
      } else {
        // Navigate immediately, speak store tips while photos generate, then finish the photo announcement
        spokeOut = true;
        await executeUiDirectives(assistantMsgId, directivesList, nextActions, nextDraft, controller.signal);
        if (!controller.signal.aborted) {
          await voice.waitForSpeechIdle();
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (requestTimedOut) {
          reportErrorAndLog(
            'Sorry, that took too long. Your work is safe — please say it again or tap send once more.',
            'Assistant request exceeded 50s client watchdog'
          );
        }
        return;
      }
      reportErrorAndLog(
        'Network error reaching assistant.',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      clearTimeout(networkWatchdog);
      clearProgressTimers();
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        isInFlightRef.current = false;
        setThinking(false);
        if (!spokeOut && !interruptedContextRef.current) voice.resume();
      }
    }
  };

  sendMessageRef.current = sendMessage;

  const onHandlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    dragStartRef.current = e.clientY;
    setDragging(true);
    markHumanTouch();
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onHandlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (dragStartRef.current === null) return;
    const delta = e.clientY - dragStartRef.current;
    // Allow slight upward pull in peek mode to expand to full, and downward pull to shrink/collapse
    setDragY(mobileSheetSize === 'peek' ? Math.max(-70, delta) : Math.max(0, delta));
  };
  const onHandlePointerUp = () => {
    if (dragStartRef.current === null) return;
    dragStartRef.current = null;
    setDragging(false);
    if (mobileSheetSize === 'peek' && dragY < -40) {
      setMobileSheetSize('full');
      setDragY(0);
    } else if (mobileSheetSize === 'full' && dragY > 75 && dragY <= 170) {
      setMobileSheetSize('peek');
      setDragY(0);
    } else if (dragY > 65) {
      collapsePanel();
    } else {
      setDragY(0);
    }
  };

  const renderLevelBars = () => {
    const scales = [0.45, 0.9, 1, 0.7];
    return (
      <span aria-hidden="true" className="inline-flex items-center gap-0.5 h-4">
        {scales.map((factor, i) => {
          const pct = isMicOn ? Math.max(22, Math.min(100, Math.round(25 + audioLevel * 75 * factor))) : 22;
          return (
            <span
              key={i}
              style={{ height: `${pct}%` }}
              className={`w-1 rounded-full transition-all duration-75 ${
                hearingSpeech ? 'bg-amber-300' : isMicOn ? 'bg-emerald-300' : 'bg-slate-400'
              }`}
            />
          );
        })}
      </span>
    );
  };

  const advanceCameraQueueOrClose = () => {
    const nextItem = cameraQueueRef.current.shift();
    if (nextItem) {
      setCameraModal({
        isOpen: true,
        msgId: nextItem.msgId,
        productName: nextItem.productName,
        photoPrompt: nextItem.photoPrompt
      });
    } else {
      setCameraModal({ isOpen: false });
    }
  };

  const renderCameraModal = () => (
    <CameraCaptureModal
      isOpen={cameraModal.isOpen}
      productName={cameraModal.productName}
      onClose={advanceCameraQueueOrClose}
      onCaptureFile={async (file) => {
        if (cameraModal.msgId && cameraModal.photoPrompt) {
          await handleUploadPhoto(cameraModal.msgId, cameraModal.photoPrompt, file);
        }
        advanceCameraQueueOrClose();
      }}
    />
  );

  const renderTopHud = () => {
    const activeStepText =
      thinking && liveSteps.length > 0
        ? liveSteps[liveSteps.length - 1]?.label
        : holdingForMore
        ? 'Pause detected — listening if you have more instructions…'
        : isSpeaking
        ? 'Asha speaking…'
        : null;

    if (!activeStepText) return null;

    return (
      <div
        role="status"
        aria-live="polite"
        className="hidden sm:flex fixed sm:top-4 sm:left-1/2 sm:-translate-x-1/2 sm:max-w-lg z-50 pointer-events-none items-center justify-center"
      >
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-slate-900/95 backdrop-blur-md text-white px-4 py-2 text-xs font-bold shadow-2xl border border-emerald-400/40 max-w-full">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
          <span className="truncate">{activeStepText}</span>
        </div>
      </div>
    );
  };

  if (!isOpen) {
    return (
      <>
        {renderTopHud()}
        {/* Compact voice bar: one line of "what you said" / "what Asha says", expandable */}
        {(() => {
          const pending = [...messages]
            .reverse()
            .find((m) => m.role === 'assistant' && m.actions?.length && !m.applied && !m.cancelled);
          const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant' && m.id !== 'welcome');
          const recent = Date.now() < lineUntil;
          const stepLabel = liveSteps[liveSteps.length - 1]?.label;

          let tag: 'You' | 'Asha' | 'Working' | 'Oops' | null = null;
          let text = '';
          if (!user) {
            text = 'Voice Store Assistant \u2013 tap to start';
          } else if (errorMsg) {
            tag = 'Oops';
            text = errorMsg;
          } else if (hearingSpeech) {
            tag = 'You';
            text = holdingForMore ? 'Listening for more\u2026' : liveTranscript || 'Listening\u2026';
          } else if (thinking) {
            tag = 'Working';
            text = stepLabel || 'Working on it\u2026';
          } else if ((isSpeaking || recent || pending) && lastAssistant) {
            tag = 'Asha';
            text = compactTurnText(lastAssistant.text, 160);
          } else if (assistantMode === 'text') {
            text = 'Text mode \u2013 tap to chat with Asha';
          } else {
            text = isMicOn ? 'Listening \u2013 just speak' : 'Tap the mic and speak';
          }
          const tagStyle =
            tag === 'You'
              ? 'bg-amber-300 text-slate-950'
              : tag === 'Oops'
              ? 'bg-rose-400 text-white'
              : tag === 'Working'
              ? 'bg-emerald-300 text-slate-950'
              : 'bg-emerald-500 text-slate-950';

          return !voiceEnabled ? (
            <div
              className={`fixed end-4 z-50 flex items-center gap-2 ${
                pathname?.startsWith('/store/')
                  ? 'bottom-[5.25rem]'
                  : 'bottom-[max(1rem,env(safe-area-inset-bottom))]'
              }`}
            >
              {pending && !thinking && (
                <div className="flex items-center gap-1 rounded-full bg-slate-900/95 border border-emerald-400/50 px-2.5 py-1.5 shadow-xl">
                  <button
                    type="button"
                    data-ai-target="mobile-confirm"
                    data-ai-action="Confirm and save pending store changes"
                    data-ai-confirm="true"
                    disabled={(pending.preparingPhotosCount || 0) > 0 || busyActionMsgId === pending.id}
                    onClick={() => void confirmMessageActions(pending)}
                    aria-label="Confirm and save changes"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-slate-950 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    data-ai-target="mobile-cancel"
                    data-ai-action="Cancel pending store changes without saving"
                    onClick={() => handleCancelActions(pending.id, pending.actions!)}
                    aria-label="Cancel changes"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <button
                ref={expandBtnRef}
                type="button"
                data-ai-target="btn-voice-bar-expand"
                data-ai-action="Open Asha text assistant chat panel"
                onClick={expandPanel}
                aria-label="Ask Asha assistant"
                aria-expanded={false}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-slate-900/95 hover:bg-slate-800 px-4 py-2.5 text-xs font-extrabold text-white shadow-2xl backdrop-blur-md transition-all cursor-pointer"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
                  <MessageSquare className="h-3.5 w-3.5" />
                </span>
                <span>{thinking ? 'Asha working…' : 'Ask Asha'}</span>
              </button>
            </div>
          ) : (
            <div
              role="region"
              aria-label="Voice and text assistant"
              className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:bottom-4 sm:start-4 z-50 flex max-w-[calc(100vw-1.5rem)] items-center gap-2 overflow-hidden rounded-full border border-emerald-400/40 bg-slate-900/95 p-1.5 pe-2 text-white shadow-2xl backdrop-blur-md sm:w-[390px]"
            >
              {assistantMode === 'text' ? (
                <button
                  type="button"
                  data-ai-target="btn-voice-bar-text-open"
                  data-ai-action="Open Asha text-only chat drawer"
                  onClick={expandPanel}
                  aria-label="Open text chat"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  data-ai-target="btn-voice-bar-mic"
                  data-ai-action={isMicOn ? 'Turn voice assistant microphone off' : 'Turn voice assistant microphone on'}
                  onClick={() => (user ? voice.toggle() : expandPanel())}
                  aria-label={isMicOn ? 'Turn microphone off' : 'Turn microphone on'}
                  aria-pressed={isMicOn}
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all cursor-pointer ${
                    isMicOn
                      ? hearingSpeech
                        ? 'bg-rose-500 text-white ring-4 ring-rose-500/35'
                        : 'bg-emerald-500 text-slate-950 ring-4 ring-emerald-400/30'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  }`}
                >
                  {isMicOn ? <Mic className="h-4 w-4 animate-pulse" /> : <MicOff className="h-4 w-4" />}
                </button>
              )}

              <button
                type="button"
                data-ai-target="btn-voice-bar-open"
                data-ai-action="Open full Asha assistant chat drawer"
                onClick={expandPanel}
                aria-label="Open full conversation"
                className="flex min-w-0 flex-1 items-center gap-2 py-1 text-start cursor-pointer"
              >
                {isMicOn && hearingSpeech && renderLevelBars()}
                {tag && (
                  <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase ${tagStyle}`}>
                    {tag}
                  </span>
                )}
                <span
                  role={tag === 'You' ? undefined : 'status'}
                  aria-live={tag === 'You' ? 'off' : 'polite'}
                  className="truncate text-xs font-semibold leading-tight"
                >
                  {text}
                </span>
              </button>

              {isMicOn && hearingSpeech && !thinking && (
                <button
                  type="button"
                  data-ai-target="btn-voice-send-now"
                  data-ai-action="Finish listening and send current voice message now"
                  onClick={() => voice.sendNow()}
                  aria-label="Send voice message now"
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-amber-300 hover:bg-amber-200 px-2.5 text-[11px] font-black text-slate-950 cursor-pointer"
                >
                  <Send className="h-3 w-3" />
                  <span>Send</span>
                </button>
              )}

              {user && !pending && !hearingSpeech && (
                <button
                  type="button"
                  data-ai-target="btn-voice-bar-mode-toggle"
                  data-ai-action={
                    assistantMode === 'text'
                      ? 'Switch assistant from Text-only mode to Voice mode'
                      : 'Switch assistant from Voice mode to Text-only mode'
                  }
                  onClick={() => switchAssistantMode(assistantMode === 'text' ? 'voice' : 'text')}
                  title={assistantMode === 'text' ? 'Switch to Voice mode' : 'Switch to Text-only mode'}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2 text-[10px] font-extrabold text-emerald-200 cursor-pointer"
                >
                  {assistantMode === 'text' ? (
                    <>
                      <Mic className="h-3 w-3" />
                      <span>Voice</span>
                    </>
                  ) : (
                    <>
                      <MessageSquare className="h-3 w-3" />
                      <span>Text</span>
                    </>
                  )}
                </button>
              )}

              {pending && !thinking && (
                <span className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    data-ai-target="mobile-confirm"
                    data-ai-action="Confirm and save pending store changes"
                    data-ai-confirm="true"
                    disabled={(pending.preparingPhotosCount || 0) > 0 || busyActionMsgId === pending.id}
                    onClick={() => void confirmMessageActions(pending)}
                    aria-label="Confirm and save changes"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-slate-950 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    data-ai-target="mobile-cancel"
                    data-ai-action="Cancel pending store changes without saving"
                    onClick={() => handleCancelActions(pending.id, pending.actions!)}
                    aria-label="Cancel changes"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </span>
              )}

              <button
                ref={expandBtnRef}
                type="button"
                data-ai-target="btn-voice-bar-expand"
                data-ai-action="Expand Asha voice assistant chat panel"
                onClick={expandPanel}
                aria-label="Expand assistant"
                aria-expanded={false}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-100 hover:bg-white/20 cursor-pointer"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
            </div>
          );
        })()}

        {renderCameraModal()}
        {sharePanel && (
          <AssistantSharePanel store={sharePanel.store} channel={sharePanel.channel} onClose={() => setSharePanel(null)} />
        )}
      </>
    );
  }

  return (
    <>
      {renderTopHud()}
      {mobileSheetSize === 'full' && (
        <div
          aria-hidden="true"
          onClick={() => setMobileSheetSize('peek')}
          className="sm:hidden fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-[1px] animate-fadeIn"
        />
      )}
      <aside
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-label="KadaLink Voice Store Assistant"
        onPointerDown={markHumanTouch}
        onTouchStart={markHumanTouch}
        onKeyDown={markHumanTouch}
        onWheel={markHumanTouch}
        onFocusCapture={markHumanTouch}
        style={
          dragY || dragging
            ? { transform: `translateY(${Math.max(0, dragY)}px)`, transition: dragging ? 'none' : 'transform 200ms ease' }
            : undefined
        }
        className={`fixed inset-x-0 bottom-0 z-50 flex flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_40px_-10px_rgba(15,23,42,0.28)] outline-none transition-[height,max-height] duration-200 sm:inset-x-auto sm:bottom-4 sm:start-4 sm:h-auto sm:max-h-[82dvh] sm:w-[400px] sm:rounded-3xl sm:pb-0 sm:shadow-2xl ${
          mobileSheetSize === 'full'
            ? 'h-[82dvh] max-h-[82dvh]'
            : 'h-[38dvh] max-h-[310px] min-h-[220px]'
        }`}
      >
        {/* Drag handle (phones): pull up for Full, pull down to minimize */}
        <div
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onHandlePointerUp}
          onPointerCancel={onHandlePointerUp}
          className="sm:hidden flex shrink-0 touch-none justify-center bg-slate-900 pt-2 pb-1 cursor-grab"
        >
          <span className="h-1.5 w-10 rounded-full bg-white/30" />
        </div>
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 min-w-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-black min-w-0">
                <span className="truncate">Asha</span>
                <span className="hidden sm:inline truncate">
                  {voiceEnabled ? '· Voice Assistant' : '· AI Assistant'}
                </span>
                {user && (
                  <span
                    className={`shrink-0 px-1.5 py-0.5 rounded-full text-[8.5px] font-black uppercase ${
                      hasRealKeyReady ? 'bg-emerald-400 text-slate-950' : 'bg-amber-300 text-slate-950'
                    }`}
                  >
                    {serverKeys.groq || customApiKey.startsWith('gsk_')
                      ? 'Groq'
                      : serverKeys.kado || customApiKey.startsWith('kado_')
                      ? 'Kado'
                      : 'AI'}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-emerald-200 truncate">
                {user
                  ? assistantMode === 'text'
                    ? activeStoreSlug
                      ? `/${activeStoreSlug} · Text Assistant`
                      : 'Ask questions or edit your store'
                    : activeStoreSlug
                    ? `/${activeStoreSlug}`
                    : 'Hands-free voice assistant'
                  : 'Sign in once to start'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Voice / Text-Only Mode Switcher (shown only when Voice Assistant is enabled) */}
            {voiceEnabled && (
              <div
                role="group"
                aria-label="Assistant mode"
                className="inline-flex items-center rounded-xl bg-white/10 p-0.5 text-[10px] font-extrabold"
              >
                <button
                  type="button"
                  data-ai-target="btn-chat-mode-voice"
                  data-ai-action="Switch assistant to Voice mode with microphone and spoken replies"
                  aria-pressed={assistantMode === 'voice'}
                  onClick={() => switchAssistantMode('voice')}
                  className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                    assistantMode === 'voice'
                      ? 'bg-emerald-400 text-slate-950 shadow-2xs'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  <Mic className="w-3 h-3" />
                  <span className="hidden sm:inline">Voice</span>
                </button>
                <button
                  type="button"
                  data-ai-target="btn-chat-mode-text"
                  data-ai-action="Switch assistant to Text-only mode skipping speech recognition and voice audio"
                  aria-pressed={assistantMode === 'text'}
                  onClick={() => switchAssistantMode('text')}
                  className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                    assistantMode === 'text'
                      ? 'bg-emerald-400 text-slate-950 shadow-2xs'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  <MessageSquare className="w-3 h-3" />
                  <span className="hidden sm:inline">Text</span>
                </button>
              </div>
            )}

            {user && messages.length > 1 && (
              <button
                type="button"
                data-ai-target="btn-chat-clear"
                data-ai-action="Clear conversation history and start a fresh chat"
                onClick={clearChat}
                aria-label="Clear chat"
                title="Clear chat"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/25 text-slate-200 hover:text-white text-[11px] font-bold cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}

            {voiceEnabled && assistantMode === 'voice' && (
              <button
                type="button"
                data-ai-target="btn-chat-toggle-voice-reply"
                data-ai-action={voiceReplyEnabled ? 'Mute spoken voice replies from Asha' : 'Unmute spoken voice replies from Asha'}
                onClick={() => {
                  if (voiceReplyEnabled) {
                    voice.cancelSpeech();
                    voice.resume();
                  }
                  setVoiceReplyEnabled((v) => !v);
                }}
                title={voiceReplyEnabled ? 'Mute voice replies' : 'Enable voice replies'}
                aria-label={voiceReplyEnabled ? 'Mute voice replies' : 'Enable voice replies'}
                className={`p-1.5 rounded-xl cursor-pointer ${
                  voiceReplyEnabled
                    ? 'bg-emerald-500/25 text-emerald-300'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20'
                }`}
              >
                {voiceReplyEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            )}

            {isAdminUser && (
              <button
                type="button"
                data-ai-target="btn-chat-api-settings"
                data-ai-action="Toggle AI provider and API key settings panel"
                onClick={() => setShowKeyConfig((v) => !v)}
                title="AI API Settings"
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-300 cursor-pointer inline-flex items-center gap-0.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <ChevronDown className={`w-3 h-3 transition-transform ${showKeyConfig ? 'rotate-180' : ''}`} />
              </button>
            )}
            <button
              type="button"
              data-ai-target="btn-chat-mobile-resize"
              data-ai-action={mobileSheetSize === 'peek' ? 'Expand mobile chat sheet to full height' : 'Shrink mobile chat sheet to minimal view'}
              onClick={() => {
                markHumanTouch();
                setMobileSheetSize((s) => (s === 'peek' ? 'full' : 'peek'));
              }}
              aria-label={mobileSheetSize === 'peek' ? 'Expand chat to full height' : 'Shrink chat to minimal view'}
              className="sm:hidden inline-flex items-center gap-0.5 px-2 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-200 text-[11px] font-bold cursor-pointer"
            >
              {mobileSheetSize === 'peek' ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Full</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Mini</span>
                </>
              )}
            </button>
            <button
              type="button"
              data-ai-target="btn-chat-close"
              data-ai-action="Close and minimize Asha assistant panel"
              onClick={collapsePanel}
              aria-label="Close and minimize assistant"
              title="Close (minimize to bar)"
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* API Key Settings (visible to admins OR any seller when AI quota is exhausted) */}
        {(isAdminUser || quotaBanner?.exhausted || showKeyConfig) && showKeyConfig && (
          <div className="bg-amber-50/90 border-b border-amber-200 px-3.5 py-2.5 space-y-2 text-[11px] shrink-0">
            <div className="flex gap-2">
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as typeof provider)}
                className="rounded-lg border border-amber-300 bg-white px-2 py-1.5 font-bold text-slate-800"
              >
                <option value="auto">Auto (Kado)</option>
                <option value="kado">Kado</option>
                <option value="groq">Groq</option>
              </select>
              <input
                type="password"
                data-clarity-mask="true"
                value={customApiKey}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomApiKey(val);
                  if (val.trim().length > 10) {
                    retryAiRequestedRef.current = true;
                    setQuotaBanner(null);
                  }
                }}
                placeholder="Paste Kado (kado_live_...) or Groq (gsk_...) API key"
                className="flex-1 min-w-0 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 font-mono text-slate-800"
              />
            </div>
          </div>
        )}

        {/* Explicit AI Quota Exhausted Banner + Manual Guide Mode Controls */}
        {quotaBanner?.exhausted && (
          <div
            role="status"
            aria-live="polite"
            className="bg-amber-50 border-b border-amber-200 px-3.5 py-2.5 space-y-2 shrink-0"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-900">
                <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>AI Limit Exhausted · Manual Guide Mode</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-ai-target="btn-quota-add-key"
                  data-ai-action="Open Kado API key field to enter a fresh key"
                  onClick={() => setShowKeyConfig(true)}
                  className="px-2 py-1 rounded-lg bg-amber-200/80 hover:bg-amber-300 text-amber-950 text-[10px] font-extrabold cursor-pointer"
                >
                  Add Key
                </button>
                <button
                  type="button"
                  data-ai-target="btn-quota-retry-ai"
                  data-ai-action="Clear quota pause and retry AI assistant"
                  onClick={() => {
                    retryAiRequestedRef.current = true;
                    setQuotaBanner(null);
                  }}
                  className="px-2 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-[10px] font-bold cursor-pointer"
                >
                  Retry AI
                </button>
              </div>
            </div>
            <p className="text-[11px] text-amber-900/90 leading-snug">
              AI quota is full for now. Tap any guided action below and I will open the page &amp; point right to where to click!
            </p>
          </div>
        )}

        {/* Signed-Out Non-Technical Friendly Entry */}
        {!user ? (
          <div className="p-5 bg-white space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              {voiceEnabled ? <Mic className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-sm font-black text-slate-900">
                {voiceEnabled ? 'Build Your Store Just by Speaking' : 'Ask Asha to Help Manage Your Store'}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {voiceEnabled
                  ? 'Sign in with Google once — then keep your mic on and speak naturally. Asha will open screens, turn on your camera, and build everything automatically.'
                  : 'Sign in with Google once — then chat with Asha to answer questions, update prices, or check your orders right inside the UI.'}
              </p>
            </div>
            <a
              href={`/api/auth/google?next=${encodeURIComponent(pathname || '/dashboard')}`}
              data-ai-target="link-chat-google-signin"
              data-ai-action="Continue with Google sign-in to start store assistant"
              className="w-full min-h-12 inline-flex items-center justify-center gap-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold px-4 py-3 shadow-md transition-all"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>{voiceEnabled ? 'Continue with Google & Start Speaking' : 'Continue with Google'}</span>
            </a>
          </div>
        ) : (
          <>
            {/* Messages Feed */}
            <div className="p-3.5 space-y-3 overflow-y-auto overflow-x-hidden overscroll-contain flex-1 bg-white">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col min-w-0 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] min-w-0 break-words [overflow-wrap:anywhere] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-slate-900 text-white font-medium'
                        : 'bg-emerald-50/80 border border-emerald-200 text-slate-800'
                    }`}
                  >
                    {msg.steps && msg.steps.length > 0 && (
                      <details className="group mb-2 border-b border-emerald-200/70 pb-1.5">
                        <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[10.5px] font-bold text-emerald-800/70 hover:text-emerald-900 [&::-webkit-details-marker]:hidden">
                          <ChevronDown className="h-3 w-3 transition-transform group-open:rotate-180" />
                          <span>
                            {msg.steps.length} step{msg.steps.length === 1 ? '' : 's'} taken
                          </span>
                        </summary>
                        <div className="mt-1.5 space-y-1">
                          {msg.steps.map((step) => (
                            <div key={step.id} className="flex items-center gap-1.5 text-[10.5px] text-emerald-800/80">
                              {step.status === 'done' ? (
                                <Check className="h-3 w-3 shrink-0 text-emerald-600" />
                              ) : (
                                <span className="mx-0.5 h-2 w-2 shrink-0 animate-ping rounded-full bg-emerald-500" />
                              )}
                              <span className="truncate">{step.label}</span>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}

                    <p>{msg.role === 'assistant' ? renderMessageTextWithLinks(msg.text) : msg.text}</p>

                    {/* Guided Manual Mode Cards (shown when AI quota is exhausted or unavailable) */}
                    {msg.manualGuides && msg.manualGuides.length > 0 && (
                      <div className="mt-2.5 space-y-1.5">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                          Guided Manual Actions — Tap to Jump &amp; Highlight
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          {msg.manualGuides.map((guide) => (
                            <button
                              key={guide.id}
                              type="button"
                              data-ai-target={`btn-manual-guide-${guide.id}`}
                              data-ai-action={`Open and guide manual action: ${guide.label}`}
                              onClick={() => void executeManualGuide(guide)}
                              className="w-full text-left rounded-xl border border-amber-300 bg-white hover:bg-amber-50 px-3 py-2 transition-colors shadow-2xs cursor-pointer"
                            >
                              <div className="text-xs font-extrabold text-slate-900">{guide.label} →</div>
                              <div className="text-[10.5px] text-slate-600 leading-snug mt-0.5">{guide.description}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* In-Chat Product Photo Card (Camera + Upload + AI Generate) */}
                    {msg.photoPrompt && !msg.photoResolvedUrl && !msg.photoSkipped && (
                      <div
                        className={`mt-2.5 rounded-xl p-2.5 space-y-2 transition-all ${
                          busyPhotoMsgId === msg.id
                            ? 'bg-gradient-to-br from-amber-50 via-white to-emerald-50 border-2 border-amber-400 ring-4 ring-amber-300/35 shadow-md'
                            : 'bg-white border border-emerald-300 shadow-2xs'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-slate-800">
                          <span>
                            Photo for <span className="text-emerald-700">{msg.photoPrompt.productName}</span>
                          </span>
                          {busyPhotoMsgId === msg.id && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-950 animate-pulse">
                              <Sparkles className="w-3 h-3 animate-spin" />
                              Generating…
                            </span>
                          )}
                        </div>
                        {busyPhotoMsgId === msg.id && (
                          <div className="relative overflow-hidden rounded-xl border border-amber-300/80 bg-gradient-to-r from-amber-100/80 via-emerald-50 to-amber-100/80 p-3 flex items-center gap-3 animate-pulse">
                            <div className="h-12 w-12 rounded-lg bg-white/90 border border-amber-200 flex items-center justify-center shrink-0 shadow-xs">
                              <Wand2 className="w-5 h-5 text-amber-600 animate-bounce" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-extrabold text-amber-950 truncate">
                                Painting AI studio photo…
                              </div>
                              <div className="text-[10px] font-medium text-amber-900/80">
                                Will appear here &amp; on your store card automatically
                              </div>
                            </div>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            data-ai-target={`btn-chat-take-photo-${msg.id}`}
                            data-ai-action={`Open camera to take a photo for ${msg.photoPrompt.productName}`}
                            disabled={busyPhotoMsgId === msg.id}
                            onClick={() =>
                              setCameraModal({
                                isOpen: true,
                                msgId: msg.id,
                                photoPrompt: msg.photoPrompt!,
                                productName: msg.photoPrompt!.productName
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>Take Photo</span>
                          </button>

                          {imageGenEnabled && (
                            <button
                              type="button"
                              data-ai-target={`btn-chat-ai-photo-${msg.id}`}
                              data-ai-action={`Generate AI studio photo for ${msg.photoPrompt.productName}`}
                              disabled={busyPhotoMsgId === msg.id}
                              onClick={() => void handleGenerateAiPhoto(msg.id, msg.photoPrompt!)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black cursor-pointer disabled:opacity-50"
                            >
                              <Wand2 className="w-3.5 h-3.5" />
                              <span>{busyPhotoMsgId === msg.id ? 'Generating...' : 'AI Photo'}</span>
                            </button>
                          )}

                          <label className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) =>
                                void handleUploadPhoto(msg.id, msg.photoPrompt!, e.target.files?.[0])
                              }
                              className="hidden"
                              disabled={busyPhotoMsgId === msg.id}
                            />
                            <span>Upload</span>
                          </label>

                          <button
                            type="button"
                            data-ai-target={`btn-chat-skip-photo-${msg.id}`}
                            data-ai-action={`Skip adding photo for ${msg.photoPrompt.productName}`}
                            disabled={busyPhotoMsgId === msg.id}
                            onClick={() => handleSkipPhoto(msg.id, msg.photoPrompt!)}
                            className="px-2 py-1.5 rounded-xl text-slate-500 hover:bg-slate-100 text-[11px] font-bold cursor-pointer"
                          >
                            Skip
                          </button>
                        </div>
                      </div>
                    )}

                    {msg.generatedPhotos && msg.generatedPhotos.length > 0 ? (
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        {msg.generatedPhotos.map((item, idx) => (
                          <div
                            key={`${item.productName}-${idx}`}
                            className="rounded-xl bg-white border border-emerald-200 overflow-hidden shadow-2xs"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.imageUrl}
                              alt={item.productName}
                              className="w-full aspect-square object-cover bg-slate-100"
                            />
                            <div className="px-2 py-1 text-[10px] font-bold text-emerald-900 truncate">
                              ✓ {item.productName}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : msg.photoResolvedUrl ? (
                      <div className="mt-2 flex items-center gap-2 rounded-xl bg-white border border-emerald-200 p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={msg.photoResolvedUrl}
                          alt={msg.photoPrompt?.productName || 'Product'}
                          className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <span className="text-[11px] font-bold text-emerald-800 min-w-0 break-words">
                          ✓ Photo added for {msg.photoPrompt?.productName || 'product'}
                        </span>
                      </div>
                    ) : null}

                    {msg.liveStore && (
                      <div className="mt-2.5 grid grid-cols-1 gap-1.5">
                        <button
                          type="button"
                          data-ai-target={`btn-chat-share-wa-${msg.liveStore.slug}`}
                          data-ai-action={`Share ${msg.liveStore.name} link on WhatsApp`}
                          onClick={() =>
                            openWhatsAppShare(
                              buildShareCaption(msg.liveStore!, storePublicUrl(msg.liveStore!))
                            )
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1fb958] px-3 py-2 text-[11px] font-extrabold text-white shadow-xs cursor-pointer"
                        >
                          <span>Share on WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          data-ai-target={`btn-chat-share-status-${msg.liveStore.slug}`}
                          data-ai-action={`Put ${msg.liveStore.name} link as WhatsApp Status`}
                          onClick={() =>
                            setSharePanel({ store: msg.liveStore!, channel: 'whatsapp_status' })
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-3 py-2 text-[11px] font-extrabold text-white shadow-xs cursor-pointer"
                        >
                          <span>Put as WhatsApp Status</span>
                        </button>
                      </div>
                    )}

                    {msg.quickReplies && msg.quickReplies.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {msg.quickReplies.map((q, qIdx) => (
                          <button
                            key={q}
                            type="button"
                            data-ai-target={`btn-chat-quick-${msg.id}-${qIdx}`}
                            data-ai-action={`Send quick reply: ${q}`}
                            disabled={thinking}
                            onClick={() => void sendMessage(q)}
                            className="rounded-full border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Actions Preview Cards */}
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-2.5 rounded-xl bg-white border border-emerald-300 p-3 space-y-2 shadow-2xs">
                        {msg.actions[0].type === 'create_store' ? (
                          (() => {
                            const draft = msg.actions[0].storeDraft;
                            const tpl =
                              (draft.templateId && TEMPLATES[draft.templateId]) || TEMPLATES['bakery-fresh'];
                            return (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-[10px] font-extrabold text-emerald-800 uppercase">
                                  <span>New Store Ready</span>
                                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 normal-case">
                                    {tpl.name}
                                  </span>
                                </div>
                                <div className="font-black text-slate-900 text-xs">{draft.name}</div>
                                <div className="font-mono text-[11px] text-slate-600">
                                  +{draft.whatsappNumber} · {draft.currency || 'INR'}
                                </div>
                                <div className="space-y-1 border-t border-slate-100 pt-1.5">
                                  {draft.products.map((p, idx) => (
                                    <div key={idx} className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        {p.imageUrl && (
                                          <img src={p.imageUrl} alt={p.name} className="w-6 h-6 rounded object-cover shrink-0" />
                                        )}
                                        <span className="truncate">{p.name}</span>
                                      </div>
                                      <span className="font-black text-emerald-800 shrink-0">
                                        {draft.currency || 'INR'} {p.price}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                                {msg.applied ? (
                                  <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700">
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Store Created!</span>
                                  </div>
                                ) : msg.cancelled ? (
                                  <div className="text-[11px] font-bold text-slate-500">
                                    Cancelled — store not created
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2 pt-0.5">
                                    <button
                                      type="button"
                                      data-ai-target={`btn-chat-create-confirm-${msg.id}`}
                                      data-ai-action={`Confirm and publish new store ${draft.name} live`}
                                      data-ai-confirm="true"
                                      disabled={busyActionMsgId === msg.id}
                                      onClick={() => void handleConfirmCreateStore(msg.id, draft)}
                                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                                    >
                                      <Rocket className="w-3.5 h-3.5" />
                                      <span>{busyActionMsgId === msg.id ? 'Creating...' : 'Yes, Create Store'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      data-ai-target={`btn-chat-create-cancel-${msg.id}`}
                                      data-ai-action="Cancel creating new store"
                                      disabled={busyActionMsgId === msg.id}
                                      onClick={() => handleCancelActions(msg.id, msg.actions!)}
                                      className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })()
                        ) : msg.actions.every((a) => a.type === 'delete_store') ? (
                          (() => {
                            const dels = msg.actions.filter(
                              (a): a is Extract<StoreAssistantAction, { type: 'delete_store' }> =>
                                a.type === 'delete_store'
                            );
                            const totalProducts = dels.reduce((sum, d) => sum + (d.productCount || 0), 0);
                            return (
                              <div className="space-y-2">
                                <div className="text-[10px] font-extrabold uppercase text-rose-700">
                                  Confirm Store Deletion ({dels.length} {dels.length === 1 ? 'store' : 'stores'})
                                </div>
                                <ul className="space-y-1 text-xs font-bold text-slate-900">
                                  {dels.map((d) => (
                                    <li key={d.storeSlug}>
                                      {d.storeName} <span className="font-normal text-slate-500">(/store/{d.storeSlug})</span>
                                    </li>
                                  ))}
                                </ul>
                                <div className="text-[11px] text-slate-500">
                                  {totalProducts} product(s) will be permanently removed.
                                </div>
                                {msg.applied ? (
                                  <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-rose-700">
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Deleted</span>
                                  </div>
                                ) : msg.cancelled ? (
                                  <div className="text-[11px] font-bold text-slate-500">
                                    Cancelled — {dels.length === 1 ? 'store' : 'stores'} kept safe
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2 pt-0.5">
                                    <button
                                      type="button"
                                      data-ai-target="chat-confirm"
                                      data-ai-action="Confirm permanent store deletion"
                                      data-ai-confirm="true"
                                      disabled={busyActionMsgId === msg.id}
                                      onClick={() => void confirmMessageActions(msg)}
                                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>
                                        {busyActionMsgId === msg.id
                                          ? 'Deleting...'
                                          : dels.length === 1
                                          ? 'Yes, Delete Store'
                                          : `Yes, Delete ${dels.length} Stores`}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      data-ai-target={`btn-chat-delete-cancel-${msg.id}`}
                                      data-ai-action="Cancel deleting store and keep it safe"
                                      disabled={busyActionMsgId === msg.id}
                                      onClick={() => handleCancelActions(msg.id, msg.actions!)}
                                      className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })()
                        ) : (
                          <>
                            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                              Please Confirm ({msg.actions.length} change{msg.actions.length === 1 ? '' : 's'})
                            </div>
                            <ul className="space-y-1.5 text-[11px] font-semibold text-slate-800">
                              {msg.actions.map((act, i) => {
                                const thumbUrl =
                                  act.type === 'update_product'
                                    ? act.patch.imageUrl
                                    : act.type === 'add_product'
                                    ? act.product.imageUrl
                                    : undefined;
                                return (
                                  <li
                                    key={i}
                                    aria-current={msg.walkIdx === i ? 'step' : undefined}
                                    className={`flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors ${
                                      msg.walkIdx === i ? 'bg-amber-100 ring-1 ring-amber-300' : ''
                                    }`}
                                  >
                                    {msg.walkIdx !== undefined && msg.walkIdx > i ? (
                                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                    ) : msg.walkIdx === i ? (
                                      <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-amber-500" />
                                    ) : null}
                                    {thumbUrl ? (
                                      <img
                                        src={thumbUrl}
                                        alt=""
                                        className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
                                      />
                                    ) : (
                                      <span className="text-emerald-600 shrink-0">•</span>
                                    )}
                                    <span className="min-w-0 break-words">{act.summary}</span>
                                  </li>
                                );
                              })}
                            </ul>
                            {msg.applied ? (
                              <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700">
                                <Check className="w-3.5 h-3.5" />
                                <span>Confirmed & Saved</span>
                              </div>
                            ) : msg.cancelled ? (
                              <div className="text-[11px] font-bold text-slate-500">
                                Cancelled — nothing was changed
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 pt-0.5">
                                <button
                                  type="button"
                                  data-ai-target="chat-confirm"
                                  data-ai-action="Confirm and save all staged store changes"
                                  data-ai-confirm="true"
                                  disabled={busyActionMsgId === msg.id || (msg.preparingPhotosCount || 0) > 0}
                                  onClick={() => void handleApplyEditActions(msg.id, msg.actions!)}
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>
                                    {(msg.preparingPhotosCount || 0) > 0
                                      ? `Preparing ${msg.preparingPhotosCount} Photo${msg.preparingPhotosCount === 1 ? '' : 's'}…`
                                      : busyActionMsgId === msg.id
                                      ? 'Saving...'
                                      : 'Yes, Confirm & Save'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  data-ai-target={`btn-chat-edit-cancel-${msg.id}`}
                                  data-ai-action="Cancel staged store edits without saving"
                                  disabled={busyActionMsgId === msg.id}
                                  onClick={() => handleCancelActions(msg.id, msg.actions!)}
                                  className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {generatingPhotoName && (
                <div
                  role="status"
                  aria-live="polite"
                  className="max-w-[94%] rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-50 via-white to-emerald-50 p-3 ring-4 ring-amber-300/25 shadow-sm flex items-center gap-3"
                >
                  <div className="relative h-12 w-12 rounded-xl bg-gradient-to-br from-amber-200 via-amber-100 to-emerald-100 border border-amber-300 flex items-center justify-center shrink-0 animate-pulse">
                    <Sparkles className="w-5 h-5 text-amber-700 animate-spin" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping shrink-0" />
                      <span className="text-[11px] font-black uppercase tracking-wide text-amber-900">
                        Generating Studio Image
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-900 truncate mt-0.5">
                      {generatingPhotoName}
                    </p>
                    <p className="text-[10px] font-medium text-slate-600">
                      Highlighting your product card — photo appears automatically
                    </p>
                  </div>
                </div>
              )}
              {thinking && liveSteps.length > 0 && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex max-w-[92%] items-center gap-2 rounded-2xl border border-emerald-200/80 bg-slate-50 px-3.5 py-2.5 text-[11px] font-bold text-emerald-800"
                >
                  <span className="mx-0.5 h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500" />
                  <span key={liveSteps[liveSteps.length - 1].id} className="animate-fadeIn">
                    {liveSteps[liveSteps.length - 1].label}
                  </span>
                </div>
              )}
              {errorMsg && (
                <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {errorMsg}
                </div>
              )}
              <div ref={feedEndRef} />
            </div>

            {/* Single Always-On Mic Dock (Responsive + Auto-Send on Silence) */}
            <div className="px-3.5 pt-2.5 pb-3 bg-slate-50 border-t border-slate-200 space-y-2 shrink-0">
              {isMicOn && liveTranscript && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold text-emerald-950 italic truncate">
                  &ldquo;{liveTranscript}&rdquo;
                </div>
              )}

              {voiceEnabled && assistantMode === 'voice' && (
                <button
                  type="button"
                  data-ai-target="btn-chat-mic-dock"
                  data-ai-action={isMicOn ? 'Pause or stop always-listening voice microphone' : 'Turn on always-listening voice microphone'}
                  onClick={voice.toggle}
                  className={`w-full min-h-12 rounded-2xl px-4 py-2.5 text-xs font-black flex items-center justify-between gap-2 shadow-md transition-all cursor-pointer ${
                    isMicOn
                      ? hearingSpeech
                        ? 'bg-emerald-600 text-white ring-4 ring-emerald-500/30'
                        : 'bg-slate-900 text-white ring-2 ring-emerald-500/40'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                        isMicOn ? 'bg-emerald-500 text-slate-950' : 'bg-white/20 text-white'
                      }`}
                    >
                      {isMicOn ? <Mic className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </span>
                    <span className="truncate">
                      {!isMicOn
                        ? 'Tap Once: Turn On Always-Listening Mic'
                        : thinking
                        ? liveSteps[liveSteps.length - 1]?.label || 'Working on your request…'
                        : isSpeaking
                        ? 'Asha speaking…'
                        : hearingSpeech
                        ? holdingForMore
                          ? 'Listening for more… finish speaking'
                          : 'Hearing you… pause when finished'
                        : 'Mic Always On · Speak naturally'}
                    </span>
                  </span>
                  <span className="shrink-0 flex items-center gap-2">
                    {isMicOn && renderLevelBars()}
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15">
                      {isMicOn ? 'Mute' : 'Start'}
                    </span>
                  </span>
                </button>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    thinking || Boolean(generatingPhotoName) || isSpeaking
                      ? 'Type anytime to update or redirect Asha…'
                      : assistantMode === 'text'
                      ? 'Type a message to Asha…'
                      : 'Or type a message…'
                  }
                  className={`flex-1 min-w-0 rounded-xl border bg-white px-3 py-2 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600 placeholder:text-slate-400 transition-colors ${
                    thinking || Boolean(generatingPhotoName)
                      ? 'border-amber-300'
                      : 'border-slate-300'
                  }`}
                />
                {(input.trim() || assistantMode === 'text') && (
                  <button
                    type="submit"
                    data-ai-target="btn-chat-send-text"
                    data-ai-action="Send typed message or live mid-task update to Asha assistant"
                    disabled={!input.trim()}
                    aria-label={
                      thinking || Boolean(generatingPhotoName)
                        ? 'Send live update to Asha'
                        : 'Send message'
                    }
                    title={
                      thinking || Boolean(generatingPhotoName)
                        ? 'Send live update — Asha will dynamically adjust her plan'
                        : 'Send message'
                    }
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl text-white cursor-pointer shrink-0 disabled:opacity-45 transition-all ${
                      (thinking || Boolean(generatingPhotoName)) && input.trim()
                        ? 'bg-amber-500 hover:bg-amber-600 ring-2 ring-amber-300'
                        : assistantMode === 'text'
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>
            </div>
          </>
        )}
      </aside>

      {renderCameraModal()}
      {sharePanel && (
        <AssistantSharePanel store={sharePanel.store} channel={sharePanel.channel} onClose={() => setSharePanel(null)} />
      )}
    </>
  );
}
