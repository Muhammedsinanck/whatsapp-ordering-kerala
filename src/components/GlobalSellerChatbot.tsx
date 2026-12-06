'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { isPlatformAdmin } from '@/lib/auth';
import { GoogleUser, Store } from '@/types';
import {
  applyAssistantActions,
  type CreateDraftState,
  type InterruptedTurnContext,
  type PhotoPromptSpec,
  type StoreAssistantAction,
  type StoreCreationDraft,
  type VoiceUiDirective
} from '@/lib/store-assistant';
import { uploadProductImage } from '@/lib/image-upload';
import {
  VOICE_DECISION_EVENT,
  clearVoicePreview,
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
  Mic,
  MicOff,
  Sparkles,
  Volume2,
  VolumeX
} from 'lucide-react';

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ 0?: { transcript?: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface AgentStep {
  id: string;
  label: string;
  status: 'active' | 'done';
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: 'gemini' | 'groq' | 'built-in';
  steps?: AgentStep[];
  actions?: StoreAssistantAction[];
  preparingPhotosCount?: number;
  photoPrompt?: PhotoPromptSpec | null;
  photoResolvedUrl?: string;
  photoSkipped?: boolean;
  applied?: boolean;
  cancelled?: boolean;
}

const CHAT_OPEN_STORAGE_KEY = 'kadalink_chatbot_open_v1';
const CHAT_MSGS_STORAGE_KEY = 'kadalink_chatbot_msgs_v1';

function isTrailingClause(transcript: string): boolean {
  const clean = transcript.trim().toLowerCase();
  if (!clean) return false;
  return /\b(?:and|then|after|also|or|but|with|for|to|in|on|at|of|from|the|a|an|my|our|your|this|that|all|every|store|shop|product|item|products|items|name|names|photo|image|price|change|update|add|create|go|open|switch|back|second|first|century|centry|num|number|um|uh)\s*$/i.test(
    clean
  );
}

function isVoiceConfirmPhrase(text: string): boolean {
  const clean = text.trim().toLowerCase().replace(/[.!,?]+$/g, '');
  if (!clean || clean.split(/\s+/).length > 6) return false;
  return /^(?:yes(?:\s+(?:please|confirm|save(?:\s+it)?|apply(?:\s+it)?|create(?:\s+it)?|launch(?:\s+it)?|delete(?:\s+it)?|do\s+it|ok|okay|sure))?|yeah|yep|yup|ok|okay|sure|confirm|save(?:\s+it)?|apply(?:\s+it)?|create\s+it|launch\s+it|do\s+it|go\s+ahead|sheri|athe|haan|haa|theek\s+hai|naam)$/.test(
    clean
  );
}

function isVoiceCancelPhrase(text: string): boolean {
  const clean = text.trim().toLowerCase().replace(/[.!,?]+$/g, '');
  if (!clean || clean.split(/\s+/).length > 6) return false;
  return /^(?:no(?:\s+(?:thanks|cancel|stop|don'?t))?|nope|cancel(?:\s+it)?|stop|don'?t(?:\s+save|\s+do\s+it)?|never\s*mind|undo|venda|vendam|nahi|mat\s+karo)$/.test(
    clean
  );
}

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

function detectSpeechLocale(text: string): string {
  if (/[\u0D00-\u0D7F]/.test(text)) return 'ml-IN';
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  if (/[\u0600-\u06FF]/.test(text)) return 'ar-AE';
  return 'en-IN';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : '');
    };
    reader.onerror = () => reject(new Error('Could not read audio recording.'));
    reader.readAsDataURL(blob);
  });
}

const VAD_SPEECH_RMS = 0.022;
const VAD_COMPLETE_SILENCE_MS = 950;
const VAD_TRAILING_HOLD_MS = 1950;
const VAD_IDLE_RESET_MS = 14000;
const VAD_MAX_TURN_MS = 30000;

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
  const [holdingForMore, setHoldingForMore] = useState(false);
  const [busyActionMsgId, setBusyActionMsgId] = useState<string | null>(null);
  const [busyPhotoMsgId, setBusyPhotoMsgId] = useState<string | null>(null);
  const [draftState, setDraftState] = useState<CreateDraftState>({ products: [] });

  // Single Always-On Mic + Real-Time VAD State
  const [isMicOn, setIsMicOn] = useState(false);
  const [hearingSpeech, setHearingSpeech] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);

  const isMicOnRef = useRef(false);
  const turnLockedRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const isInFlightRef = useRef(false);
  const bargeInFramesRef = useRef(0);
  const speechConfirmFramesRef = useRef(0);
  const activeSpeechFramesRef = useRef(0);
  const [hydratedEmail, setHydratedEmail] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const interruptedContextRef = useRef<InterruptedTurnContext | null>(null);
  const inFlightRequestTextRef = useRef('');
  const liveStepsRef = useRef<AgentStep[]>([]);
  const activeTabRef = useRef<string>('products');
  const lastCompletedSummaryRef = useRef<string>('');
  const inFlightActionsRef = useRef<Array<{ type: string; summary: string; storeSlug?: string }>>([]);
  const inFlightPhotosRef = useRef<
    Array<{ productName: string; imageUrl: string; productId?: string; storeSlug?: string }>
  >([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const liveTranscriptRef = useRef('');
  const hasSpokenRef = useRef(false);
  const lastSpeechTsRef = useRef(0);
  const turnStartTsRef = useRef(0);
  const discardSegmentRef = useRef(false);
  const vadIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speakTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beginListeningTurnRef = useRef<() => void>(() => {});
  const sendMessageRef = useRef<
    (text: string, opts?: { audioBase64?: string; audioMimeType?: string }) => Promise<void>
  >(async () => {});
  const navHistoryRef = useRef<string[]>([]);
  const cameraQueueRef = useRef<
    Array<{ msgId: string; productName: string; photoPrompt: PhotoPromptSpec }>
  >([]);

  // In-app automatic camera capture state
  const [cameraModal, setCameraModal] = useState<{
    isOpen: boolean;
    msgId?: string;
    photoPrompt?: PhotoPromptSpec;
    productName?: string;
  }>({ isOpen: false });

  const [serverKeys, setServerKeys] = useState<{
    gemini: boolean;
    groq: boolean;
    cloudflareImages: boolean;
  }>({ gemini: false, groq: false, cloudflareImages: false });
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [provider, setProvider] = useState<'auto' | 'gemini' | 'groq' | 'built-in'>('auto');
  const [customApiKey, setCustomApiKey] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const feedEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      mode: 'built-in',
      text: 'Hi! I’m Asha. Your mic stays ready — just speak naturally (English, Malayalam, Hindi, Arabic) and pause for a second. I’ll open pages, take multiple instructions, and ask you to confirm before saving any change.'
    }
  ]);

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
    if (typeof window === 'undefined' || !user?.email) return;
    if (hydratedEmail === user.email) return;
    try {
      const savedOpen = sessionStorage.getItem(`${CHAT_OPEN_STORAGE_KEY}:${user.email}`);
      if (savedOpen === '1') setIsOpen(true);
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
    try {
      const slim = messages.slice(-18).map((m) => ({
        ...m,
        photoResolvedUrl:
          m.photoResolvedUrl && m.photoResolvedUrl.startsWith('data:') && m.photoResolvedUrl.length > 4096
            ? undefined
            : m.photoResolvedUrl,
        actions: m.actions?.map((a) => {
          if (a.type === 'update_product' && a.patch.imageUrl?.startsWith('data:') && a.patch.imageUrl.length > 4096) {
            return { ...a, patch: { ...a.patch, imageUrl: '' } };
          }
          if (a.type === 'add_product' && a.product.imageUrl?.startsWith('data:') && a.product.imageUrl.length > 4096) {
            return { ...a, product: { ...a.product, imageUrl: '' } };
          }
          return a;
        })
      }));
      sessionStorage.setItem(`${CHAT_MSGS_STORAGE_KEY}:${user.email}`, JSON.stringify(slim));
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
      const detail = (e as CustomEvent<{ promptHint?: string; activeStoreSlug?: string }>).detail;
      if (detail?.activeStoreSlug) setActiveStoreSlug(detail.activeStoreSlug);
      setIsOpen(true);
      if (detail?.promptHint) {
        setMessages((prev) => [
          ...prev,
          {
            id: `sop-${Date.now()}`,
            role: 'assistant',
            mode: serverKeys.gemini ? 'gemini' : serverKeys.groq ? 'groq' : 'built-in',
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

    window.addEventListener('kadalink-active-store', handleActiveStoreChange);
    window.addEventListener('open-seller-chatbot', handleOpenChatbot);
    window.addEventListener(VOICE_DECISION_EVENT, handleVoiceDecision);
    return () => {
      window.removeEventListener('kadalink-active-store', handleActiveStoreChange);
      window.removeEventListener('open-seller-chatbot', handleOpenChatbot);
      window.removeEventListener(VOICE_DECISION_EVENT, handleVoiceDecision);
    };
  }, [serverKeys.gemini, serverKeys.groq, messages]);

  useEffect(() => {
    if (!isOpen || !user) return;
    void fetch('/api/ai/assistant', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.configured) setServerKeys(data.configured);
      })
      .catch(() => {});
  }, [isOpen, user]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, thinking, liveSteps.length, isOpen, hearingSpeech]);

  const stopSpeechRecognition = useCallback(() => {
    try {
      speechRecRef.current?.stop();
    } catch {
      // ignore
    }
    speechRecRef.current = null;
  }, []);

  const stopActiveRecorder = useCallback((discard: boolean) => {
    discardSegmentRef.current = discard;
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
  }, []);

  const shutdownAlwaysOnMic = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    isInFlightRef.current = false;
    isSpeakingRef.current = false;
    interruptedContextRef.current = null;
    isMicOnRef.current = false;
    setIsMicOn(false);
    setHearingSpeech(false);
    setAudioLevel(0);
    setLiveTranscript('');
    liveTranscriptRef.current = '';
    hasSpokenRef.current = false;

    if (vadIntervalRef.current) {
      clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }
    stopSpeechRecognition();
    stopActiveRecorder(true);

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
  }, [stopActiveRecorder, stopSpeechRecognition]);

  useEffect(() => {
    return () => {
      shutdownAlwaysOnMic();
      if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [shutdownAlwaysOnMic]);

  const beginListeningTurn = useCallback(() => {
    if (!isMicOnRef.current || turnLockedRef.current || !streamRef.current) return;
    if (recorderRef.current && recorderRef.current.state === 'recording') return;

    hasSpokenRef.current = false;
    speechConfirmFramesRef.current = 0;
    activeSpeechFramesRef.current = 0;
    lastSpeechTsRef.current = Date.now();
    turnStartTsRef.current = Date.now();
    discardSegmentRef.current = false;
    liveTranscriptRef.current = '';
    setLiveTranscript('');
    setHearingSpeech(false);

    // Parallel SpeechRecognition hint if browser supports it
    const SpeechRecCtor =
      typeof window !== 'undefined'
        ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
        : null;

    if (typeof SpeechRecCtor === 'function' && !speechRecRef.current) {
      try {
        const rec = new (SpeechRecCtor as new () => BrowserSpeechRecognition)();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-IN';
        rec.onresult = (ev) => {
          if (turnLockedRef.current) return;
          let combined = '';
          for (let i = 0; i < ev.results.length; i++) {
            const tr = ev.results[i]?.[0]?.transcript;
            if (tr) combined += (combined ? ' ' : '') + tr;
          }
          const clean = combined.trim();
          if (clean && clean !== liveTranscriptRef.current) {
            liveTranscriptRef.current = clean;
            setLiveTranscript(clean);
            hasSpokenRef.current = true;
            lastSpeechTsRef.current = Date.now();
            setHearingSpeech(true);
          }
        };
        rec.onerror = () => {};
        rec.onend = () => {
          speechRecRef.current = null;
        };
        rec.start();
        speechRecRef.current = rec;
      } catch {
        speechRecRef.current = null;
      }
    }

    if (typeof MediaRecorder !== 'undefined') {
      try {
        const stream = streamRef.current;
        const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';

        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);

        chunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        recorder.onstop = async () => {
          const shouldDiscard = discardSegmentRef.current;
          const mimeType = recorder.mimeType || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: mimeType });
          const hint = liveTranscriptRef.current;
          chunksRef.current = [];
          liveTranscriptRef.current = '';
          setLiveTranscript('');
          setHearingSpeech(false);

          if (shouldDiscard) {
            if (isMicOnRef.current && !turnLockedRef.current) {
              setTimeout(() => beginListeningTurnRef.current(), 80);
            }
            return;
          }

          const cleanHint = hint.trim();
          const speechFrames = activeSpeechFramesRef.current;
          if ((blob.size < 450 && cleanHint.length < 2) || (cleanHint.length < 2 && speechFrames < 5)) {
            turnLockedRef.current = false;
            if (isMicOnRef.current) setTimeout(() => beginListeningTurnRef.current(), 120);
            return;
          }

          // Text-first speed optimization: if Web Speech API already transcribed clear speech (>= 3 chars),
          // send clean text immediately (~10ms-1s) instead of uploading a heavy audio blob (~8-10s)!
          if (cleanHint.length >= 3) {
            await sendMessageRef.current(cleanHint);
            return;
          }

          const base64 = blob.size >= 450 ? await blobToBase64(blob) : '';
          await sendMessageRef.current(cleanHint, {
            audioBase64: base64 || undefined,
            audioMimeType: base64 ? mimeType : undefined
          });
        };

        recorderRef.current = recorder;
        recorder.start(250);
      } catch {
        // Fallback smoothly if MediaRecorder fails
      }
    }
  }, []);

  beginListeningTurnRef.current = beginListeningTurn;

  const enableAlwaysOnMic = useCallback(async () => {
    if (isMicOnRef.current) return;
    setErrorMsg('');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Microphone recording is not supported in this browser. You can type below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      streamRef.current = stream;
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;

      isMicOnRef.current = true;
      setIsMicOn(true);

      const samples = new Uint8Array(analyser.fftSize);
      vadIntervalRef.current = setInterval(() => {
        if (!isMicOnRef.current || !analyserRef.current) return;

        analyserRef.current.getByteTimeDomainData(samples);
        let sumSq = 0;
        for (let i = 0; i < samples.length; i++) {
          const norm = (samples[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / samples.length);

        // Live Barge-In: interrupting while Asha is speaking immediately cancels TTS and wakes the mic!
        if (turnLockedRef.current) {
          if (isSpeakingRef.current && rms > VAD_SPEECH_RMS * 1.9) {
            bargeInFramesRef.current += 1;
            if (bargeInFramesRef.current >= 2) {
              bargeInFramesRef.current = 0;
              if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
              if (speakTimerRef.current) {
                clearTimeout(speakTimerRef.current);
                speakTimerRef.current = null;
              }
              isSpeakingRef.current = false;
              setIsSpeaking(false);
              turnLockedRef.current = false;
              setHearingSpeech(true);
              setAudioLevel(Math.min(1, rms * 9));
              beginListeningTurnRef.current();
              return;
            }
          } else {
            bargeInFramesRef.current = 0;
          }
          setAudioLevel(0);
          return;
        }

        setAudioLevel(Math.min(1, rms * 9));

        const now = Date.now();
        const hasRecognizedWords = liveTranscriptRef.current.trim().length >= 2;
        if (rms > VAD_SPEECH_RMS || hasRecognizedWords) {
          if (rms > VAD_SPEECH_RMS) {
            speechConfirmFramesRef.current += 1;
            activeSpeechFramesRef.current += 1;
          }
          const confirmedVoice = hasRecognizedWords || speechConfirmFramesRef.current >= 3;
          if (confirmedVoice) {
            if (!hasSpokenRef.current) {
              turnStartTsRef.current = now;
              // Mid-step Voice Interruption: only abort in-flight work after sustained human voice (~210ms)
              // or real transcript words so a brief noise click never kills a multi-step flow!
              if (isInFlightRef.current) {
                interruptedContextRef.current = {
                  originalRequest: inFlightRequestTextRef.current,
                  completedSteps: liveStepsRef.current
                    .filter((s) => s.status === 'done')
                    .map((s) => s.label),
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
                    label: 'Interrupted — adding your new voice instruction to context…',
                    status: 'active'
                  }
                ]);
              }
            }
            hasSpokenRef.current = true;
            lastSpeechTsRef.current = now;
            setHoldingForMore(false);
            setHearingSpeech(true);
          }
        } else {
          speechConfirmFramesRef.current = 0;
        }

        const silenceElapsed = now - lastSpeechTsRef.current;
        const turnElapsed = now - turnStartTsRef.current;
        const holdingClause = isTrailingClause(liveTranscriptRef.current);
        const requiredSilenceMs = holdingClause ? VAD_TRAILING_HOLD_MS : VAD_COMPLETE_SILENCE_MS;

        if (hasSpokenRef.current && silenceElapsed >= 450 && silenceElapsed < requiredSilenceMs) {
          setHoldingForMore(true);
        }

        // Wait patiently while trailing clause ("and...", "then...") completes; auto-send smoothly once done
        if (
          hasSpokenRef.current &&
          (silenceElapsed >= requiredSilenceMs || turnElapsed >= VAD_MAX_TURN_MS)
        ) {
          turnLockedRef.current = true;
          setHoldingForMore(false);
          setAudioLevel(0);
          stopSpeechRecognition();
          if (recorderRef.current && recorderRef.current.state === 'recording') {
            stopActiveRecorder(false);
          } else {
            const hint = liveTranscriptRef.current;
            liveTranscriptRef.current = '';
            setLiveTranscript('');
            setHearingSpeech(false);
            if (hint) {
              void sendMessageRef.current(hint);
            } else {
              turnLockedRef.current = false;
              beginListeningTurnRef.current();
            }
          }
          return;
        }

        // Quietly roll idle silence segment every 12s to avoid stale buffers
        if (!hasSpokenRef.current && now - turnStartTsRef.current >= VAD_IDLE_RESET_MS) {
          stopActiveRecorder(true);
        }
      }, 70);

      beginListeningTurnRef.current();
    } catch (err) {
      shutdownAlwaysOnMic();
      reportErrorAndLog(
        'Please allow microphone permission so Asha can hear your voice.',
        err instanceof Error ? `${err.name}: ${err.message}` : String(err)
      );
    }
  }, [reportErrorAndLog, shutdownAlwaysOnMic, stopActiveRecorder, stopSpeechRecognition]);

  const toggleAlwaysOnMic = useCallback(() => {
    if (isMicOnRef.current) {
      shutdownAlwaysOnMic();
    } else {
      void enableAlwaysOnMic();
    }
  }, [enableAlwaysOnMic, shutdownAlwaysOnMic]);

  // Keep buyers on public storefronts and admins on /admin distraction-free
  if (pathname?.startsWith('/admin')) return null;
  if (pathname?.startsWith('/store/') && !user) return null;

  const isAdminUser = isPlatformAdmin(user);
  const hasRealKeyReady =
    provider !== 'built-in' && (serverKeys.groq || serverKeys.gemini || Boolean(customApiKey.trim()));

  const notifyStoresChanged = () => {
    window.dispatchEvent(new CustomEvent('kadalink-stores-changed'));
  };

  const finishSpeakingTurn = () => {
    if (speakTimerRef.current) {
      clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    turnLockedRef.current = false;
    if (isMicOnRef.current) {
      setTimeout(() => beginListeningTurnRef.current(), 120);
    }
  };

  const speakReply = (text: string) => {
    if (!voiceReplyEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      finishSpeakingTurn();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/https?:\/\/[^\s]+/g, 'your store link').replace(/[*_`]/g, '').trim();
      if (!cleaned) {
        finishSpeakingTurn();
        return;
      }
      turnLockedRef.current = true;
      isSpeakingRef.current = true;
      setIsSpeaking(true);
      stopSpeechRecognition();
      stopActiveRecorder(true);

      const utter = new SpeechSynthesisUtterance(cleaned);
      utter.lang = detectSpeechLocale(cleaned);
      utter.rate = 0.99;
      utter.pitch = 1.02;
      utter.onend = () => finishSpeakingTurn();
      utter.onerror = () => finishSpeakingTurn();

      // Safety timer in case mobile WebView skips utterance.onend
      const estMs = Math.min(14000, Math.max(2500, cleaned.split(/\s+/).length * 420 + 1800));
      speakTimerRef.current = setTimeout(() => finishSpeakingTurn(), estMs);

      window.speechSynthesis.speak(utter);
    } catch {
      finishSpeakingTurn();
    }
  };

  const navigateForDirective = (dir: Extract<VoiceUiDirective, { type: 'navigate' }>) => {
    const cleanPath = dir.path;
    const isDashboardList = cleanPath === '/dashboard' || cleanPath.startsWith('/dashboard#');

    let resolvedStoreSlug = dir.storeSlug;
    let resolvedTab = dir.tab;
    try {
      const u = new URL(cleanPath, 'http://local.kadalink');
      if (!resolvedStoreSlug) resolvedStoreSlug = u.searchParams.get('store') || undefined;
      const tabParam = u.searchParams.get('tab');
      if (
        !resolvedTab &&
        (tabParam === 'products' || tabParam === 'settings' || tabParam === 'template' || tabParam === 'ai-usage')
      ) {
        resolvedTab = tabParam;
      }
    } catch {
      // ignore parse fallback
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
        if (isDashboardList) {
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
  };

  const navigateBackForDirective = (dir: Extract<VoiceUiDirective, { type: 'navigate_back' }>) => {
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

    navigateForDirective({ type: 'navigate', path: targetBack });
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
    options?: { queueForConfirm?: boolean }
  ) => {
    if (photoPrompt.targetType === 'create_draft') {
      setDraftState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          (photoPrompt.productId && p.id === photoPrompt.productId) ||
          p.name.toLowerCase() === photoPrompt.productName.toLowerCase()
            ? { ...p, imageUrl }
            : p
        )
      }));

      const followText = `${sourceLabel} added for "${photoPrompt.productName}"! Say another product to add, or say "launch my store" when ready.`;
      if (!options?.queueForConfirm) speakReply(followText);
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, photoResolvedUrl: imageUrl } : m)),
        ...(options?.queueForConfirm
          ? []
          : [
              {
                id: `followup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                role: 'assistant' as const,
                mode: (hasRealKeyReady ? (serverKeys.gemini ? 'gemini' : 'groq') : 'built-in') as ChatMessage['mode'],
                text: followText
              }
            ])
      ]);
      return;
    }

    if (photoPrompt.storeSlug) {
      let matchedPendingAdd = false;
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== msgId) return m;
          const actionsList = m.actions || [];
          const hasMatchingAdd = actionsList.some(
            (a) =>
              a.type === 'add_product' &&
              a.storeSlug === photoPrompt.storeSlug &&
              a.product.name.toLowerCase() === photoPrompt.productName.toLowerCase()
          );

          let nextActions: StoreAssistantAction[];
          if (hasMatchingAdd) {
            matchedPendingAdd = true;
            nextActions = actionsList.map((a) =>
              a.type === 'add_product' &&
              a.storeSlug === photoPrompt.storeSlug &&
              a.product.name.toLowerCase() === photoPrompt.productName.toLowerCase()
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
                a.storeSlug === photoPrompt.storeSlug &&
                ((photoPrompt.productId && a.productId === photoPrompt.productId) ||
                  a.productName.toLowerCase() === photoPrompt.productName.toLowerCase())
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
                  storeSlug: photoPrompt.storeSlug!,
                  storeName: photoPrompt.storeSlug!,
                  productId: photoPrompt.productId || '',
                  productName: photoPrompt.productName,
                  summary: `Update photo for "${photoPrompt.productName}"`,
                  patch: { imageUrl }
                }
              ];
            }
          }

          dispatchVoicePreview({
            active: true,
            stepLabel: `Photo ready for ${photoPrompt.productName}`,
            targetStoreSlug: photoPrompt.storeSlug,
            highlightProductId: photoPrompt.productId,
            stagedActions: nextActions,
            pendingConfirmMsgId: msgId
          });

          return {
            ...m,
            applied: false,
            cancelled: false,
            photoResolvedUrl: imageUrl,
            actions: nextActions
          };
        })
      );

      if (matchedPendingAdd) {
        window.dispatchEvent(
          new CustomEvent('kadalink-voice-command', { detail: { type: 'set_product_photo', imageUrl } })
        );
      }

      if (!options?.queueForConfirm) {
        const promptText = `Photo preview ready for "${photoPrompt.productName}". Should I save this? Say "Yes" to confirm, or Cancel.`;
        speakReply(promptText);
        setMessages((prev) => [
          ...prev,
          {
            id: `followup-${Date.now()}`,
            role: 'assistant',
            mode: hasRealKeyReady ? (serverKeys.gemini ? 'gemini' : 'groq') : 'built-in',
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
    options?: { queueForConfirm?: boolean; signal?: AbortSignal }
  ): Promise<boolean> => {
    setBusyPhotoMsgId(msgId);
    setErrorMsg('');
    try {
      const res = await fetch('/api/ai/generate-image', {
        method: 'POST',
        credentials: 'include',
        signal: options?.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: photoPrompt.productName,
          category: photoPrompt.category,
          storeName: photoPrompt.targetType === 'create_draft' ? draftState.name : photoPrompt.storeSlug,
          storeSlug: photoPrompt.storeSlug || activeStoreSlug
        })
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        reportErrorAndLog(data.error || `Could not generate AI image for "${photoPrompt.productName}".`);
        return false;
      }
      inFlightPhotosRef.current.push({
        productName: photoPrompt.productName,
        imageUrl: data.url,
        productId: photoPrompt.productId,
        storeSlug: photoPrompt.storeSlug
      });
      window.dispatchEvent(new CustomEvent('kadalink-ai-usage-changed'));
      await attachResolvedPhoto(msgId, photoPrompt, data.url, 'AI studio photo', options);
      return true;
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
    try {
      const slugs = Array.from(
        new Set(
          actions
            .map((a) => ('storeSlug' in a ? a.storeSlug : undefined))
            .filter((s): s is string => Boolean(s))
        )
      );

      let firstTab: 'products' | 'settings' | 'template' = 'products';
      for (const a of actions) {
        if (a.type === 'update_store') {
          firstTab = a.patch.templateId ? 'template' : 'settings';
          break;
        }
      }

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
      }

      clearVoicePreview();
      lastCompletedSummaryRef.current = actions.map((a) => a.summary).join('; ');
      notifyStoresChanged();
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
      speakReply(`Done! Saved your changes.`);

      const lastSlug = slugs[slugs.length - 1];
      let lastTab: 'products' | 'settings' | 'template' = 'products';
      for (const a of actions) {
        if ('storeSlug' in a && a.storeSlug === lastSlug && a.type === 'update_store') {
          lastTab = a.patch.templateId ? 'template' : 'settings';
        }
      }
      if (lastSlug) {
        navigateForDirective({
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(lastSlug)}&tab=${lastTab}`,
          storeSlug: lastSlug,
          tab: lastTab
        });
      }
    } catch (err) {
      reportErrorAndLog(err instanceof Error ? err.message : 'Failed to apply updates.');
    } finally {
      setBusyActionMsgId(null);
    }
  };

  const handleCancelActions = (msgId: string, actions: StoreAssistantAction[], via: 'voice' | 'action' = 'action') => {
    clearVoicePreview();
    logConfirmationAudit('cancelled', actions, via);
    const cancelText = 'Okay, cancelled — nothing was saved or changed.';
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
    try {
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
      lastCompletedSummaryRef.current = `Created store "${created.name}"`;
      setDraftState({ products: [] });
      setActiveStoreSlug(created.slug);
      notifyStoresChanged();
      logConfirmationAudit(
        'confirmed',
        [{ type: 'create_store', summary: `Created "${created.name}"`, storeDraft }],
        'action'
      );
      const liveUrl = `${window.location.origin}/store/${created.slug}`;
      const doneText = `"${created.name}" is now live! Opening your new website now: ${liveUrl}`;
      speakReply(`Congratulations! ${created.name} is now live. Opening your website now.`);
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m)),
        {
          id: `created-${Date.now()}`,
          role: 'assistant',
          mode: 'built-in',
          text: doneText
        }
      ]);
      router.push(`/store/${created.slug}`);
    } catch (err) {
      reportErrorAndLog('Network error creating store.', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyActionMsgId(null);
    }
  };

  const handleConfirmDeleteStore = async (msgId: string, storeSlug: string, storeName: string) => {
    setBusyActionMsgId(msgId);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/stores/${encodeURIComponent(storeSlug)}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        reportErrorAndLog(err.error || 'Could not delete store.');
        return;
      }
      clearVoicePreview();
      lastCompletedSummaryRef.current = `Deleted store "${storeName}"`;
      if (activeStoreSlug === storeSlug) setActiveStoreSlug(undefined);
      notifyStoresChanged();
      speakReply(`Done. ${storeName} has been deleted.`);
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m)),
        {
          id: `deleted-${Date.now()}`,
          role: 'assistant',
          mode: 'built-in',
          text: `Done — "${storeName}" has been permanently deleted.`
        }
      ]);
    } catch (err) {
      reportErrorAndLog('Network error deleting store.', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyActionMsgId(null);
    }
  };

  const confirmMessageActions = async (msg: ChatMessage) => {
    if (!msg.actions || msg.actions.length === 0) return;
    if (msg.actions[0].type === 'create_store') {
      await handleConfirmCreateStore(msg.id, msg.actions[0].storeDraft);
    } else if (msg.actions[0].type === 'delete_store') {
      await handleConfirmDeleteStore(msg.id, msg.actions[0].storeSlug, msg.actions[0].storeName);
    } else {
      await handleApplyEditActions(msg.id, msg.actions);
    }
  };

  const executeUiDirectives = async (
    assistantMsgId: string,
    directives: VoiceUiDirective[] | undefined,
    resolvedActions: StoreAssistantAction[],
    resolvedDraft: CreateDraftState,
    signal?: AbortSignal
  ) => {
    if (!directives || directives.length === 0) return;

    const cameraQueue: Array<{ msgId: string; productName: string; photoPrompt: PhotoPromptSpec }> = [];
    const generateTasks: PhotoPromptSpec[] = [];
    const navDirectives: Array<Extract<VoiceUiDirective, { type: 'navigate' | 'navigate_back' }>> = [];

    for (const dir of directives) {
      if (dir.type === 'navigate' || dir.type === 'navigate_back') {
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
        generateTasks.push({
          targetType: dir.targetType,
          storeSlug: dir.storeSlug,
          productId: dir.productId,
          productName: dir.productName,
          category: dir.category
        });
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

    // Visual showcase across multiple stores if seller chained Store A edits + Store B destination
    const finalNav = navDirectives[navDirectives.length - 1];
    if (touchedSlugs.length > 1 && touchedSlugs[0] && finalNav) {
      navigateForDirective({
        type: 'navigate',
        path: `/dashboard?store=${encodeURIComponent(touchedSlugs[0])}&tab=products`,
        storeSlug: touchedSlugs[0],
        tab: 'products'
      });
      await new Promise((r) => setTimeout(r, 850));
      if (signal?.aborted) return;
    }

    if (finalNav) {
      if (finalNav.type === 'navigate') {
        navigateForDirective(finalNav);
      } else {
        navigateBackForDirective(finalNav);
      }
    }

    if (cameraQueue.length > 0) {
      const [first, ...rest] = cameraQueue;
      cameraQueueRef.current = rest;
      setCameraModal({
        isOpen: true,
        msgId: first.msgId,
        productName: first.productName,
        photoPrompt: first.photoPrompt
      });
    }

    if (generateTasks.length > 0) {
      let generatedCount = 0;
      const isMultiOrExisting = generateTasks.length > 1 || generateTasks[0].targetType === 'existing_store';

      for (let i = 0; i < generateTasks.length; i++) {
        if (signal?.aborted) break;
        const spec = generateTasks[i];
        const stepLabel = `Generating studio photo ${i + 1} of ${generateTasks.length}: "${spec.productName}"…`;
        setLiveSteps([{ id: 'photos', label: stepLabel, status: 'active' }]);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  steps: [
                    ...(m.steps || []).filter((s) => s.id !== 'photos'),
                    { id: 'photos', label: stepLabel, status: 'active' }
                  ]
                }
              : m
          )
        );

        const ok = await handleGenerateAiPhoto(assistantMsgId, spec, {
          queueForConfirm: isMultiOrExisting,
          signal
        });
        if (ok) generatedCount += 1;

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, preparingPhotosCount: Math.max(0, (m.preparingPhotosCount || 0) - 1) }
              : m
          )
        );

        if (i < generateTasks.length - 1 && !signal?.aborted) {
          await new Promise((r) => setTimeout(r, 280));
        }
      }
      setLiveSteps([]);
      if (signal?.aborted) return;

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

      if (isMultiOrExisting && generatedCount > 0) {
        const names = generateTasks.map((g) => `"${g.productName}"`).join(', ');
        const msgText =
          generateTasks[0].targetType === 'existing_store'
            ? `All ${generatedCount} new studio photo${generatedCount === 1 ? '' : 's'} ready (${names})! Tap Confirm or say "Yes" to save.`
            : `Generated ${generatedCount} studio photo${generatedCount === 1 ? '' : 's'} for ${names}!`;
        speakReply(msgText);
        setMessages((prev) => [
          ...prev,
          {
            id: `multi-photo-${Date.now()}`,
            role: 'assistant',
            mode: 'built-in',
            text: msgText
          }
        ]);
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
      turnLockedRef.current = false;
      return;
    }

    const pendingConfirmMsg = [...messages]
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
        turnLockedRef.current = true;
        setInput('');
        setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
        await confirmMessageActions(pendingConfirmMsg);
        turnLockedRef.current = false;
        if (isMicOnRef.current) setTimeout(() => beginListeningTurnRef.current(), 250);
        return;
      }
      if (isVoiceCancelPhrase(trimmed)) {
        setInput('');
        setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
        handleCancelActions(pendingConfirmMsg.id, pendingConfirmMsg.actions!, 'voice');
        return;
      }
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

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

    // Keep standby voice interruption armed immediately while SSE steps & batch photo generation run
    if (isMicOnRef.current) {
      turnLockedRef.current = false;
      setTimeout(() => {
        if (isMicOnRef.current && isInFlightRef.current && !isSpeakingRef.current) {
          beginListeningTurnRef.current();
        }
      }, 60);
    }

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
    const history = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: 'user',
        text: trimmed || '🎙️ Listening…'
      }
    ]);
    if (!options?.audioBase64) setInput('');

    const currentFullUrl =
      typeof window !== 'undefined' ? `${pathname || '/'}${window.location.search || ''}` : pathname || '/';
    const stack = navHistoryRef.current;
    const previousPath = stack.length >= 2 ? stack[stack.length - 2] : undefined;

    let spokeOut = false;
    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        credentials: 'include',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          inputMode: options?.audioBase64 || isMicOnRef.current ? 'voice' : 'text',
          stream: true,
          audioBase64: options?.audioBase64,
          audioMimeType: options?.audioMimeType,
          history,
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
            pendingConfirmationActions: pendingConfirmMsg?.actions?.map((a) => ({
              type: a.type,
              summary: a.summary,
              storeSlug: 'storeSlug' in a ? a.storeSlug : undefined,
              productId: 'productId' in a ? a.productId : undefined,
              productName:
                'productName' in a ? a.productName : a.type === 'add_product' ? a.product.name : undefined
            }))
          },
          draftState: options?.overrideDraft ?? draftState,
          provider,
          customApiKey: customApiKey.trim() || undefined
        })
      });

      const contentType = res.headers.get('content-type') || '';
      let data: Record<string, unknown> | null = null;

      if (res.ok && contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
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
      if (!data) {
        reportErrorAndLog('Assistant finished without a response.');
        return;
      }

      window.dispatchEvent(new CustomEvent('kadalink-ai-usage-changed'));

      const spokenTranscript =
        (typeof data.transcript === 'string' && data.transcript.trim()) || trimmed;

      // Hands-free voice audio Confirm/Cancel detection after Gemini/SpeechRecognition transcribes
      if (pendingConfirmMsg && spokenTranscript) {
        if (isVoiceConfirmPhrase(spokenTranscript)) {
          setMessages((prev) =>
            prev.map((m) => (m.id === userMsgId ? { ...m, text: `🎙️ "${spokenTranscript}"` } : m))
          );
          spokeOut = true;
          await confirmMessageActions(pendingConfirmMsg);
          return;
        }
        if (isVoiceCancelPhrase(spokenTranscript)) {
          setMessages((prev) =>
            prev.map((m) => (m.id === userMsgId ? { ...m, text: `🎙️ "${spokenTranscript}"` } : m))
          );
          spokeOut = true;
          handleCancelActions(pendingConfirmMsg.id, pendingConfirmMsg.actions!, 'voice');
          return;
        }
      }

      const nextDraft: CreateDraftState = (data.draftState as CreateDraftState) || draftState;
      if (data.draftState) setDraftState(nextDraft);

      const assistantMsgId = `a-${Date.now()}`;
      const nextActions = Array.isArray(data.actions) ? (data.actions as StoreAssistantAction[]) : [];
      inFlightActionsRef.current = nextActions.map((a) => ({
        type: a.type,
        summary: a.summary,
        storeSlug: 'storeSlug' in a ? a.storeSlug : undefined
      }));
      const completedSteps: AgentStep[] = currentStepsList.map((s) => ({ ...s, status: 'done' as const }));
      setLiveSteps([]);

      const directivesList = (data.uiDirectives as VoiceUiDirective[] | undefined) || [];
      const photoJobCount = directivesList.filter((d) => d.type === 'generate_ai_photo').length;
      const hasPhotoWork = photoJobCount > 0;

      setMessages((prev) => [
        ...prev.map((m) => {
          if (m.id === userMsgId && typeof data.transcript === 'string' && data.transcript.trim()) {
            return { ...m, text: `🎙️ "${data.transcript.trim()}"` };
          }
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
          mode: (data.mode as ChatMessage['mode']) || 'gemini',
          steps: completedSteps.filter((s) => s.id !== 'init'),
          actions: nextActions,
          preparingPhotosCount: photoJobCount,
          photoPrompt: (data.photoPrompt as PhotoPromptSpec | null) || null
        }
      ]);

      if (!hasPhotoWork) {
        spokeOut = true;
        speakReply(String(data.spokenReply || data.reply || ''));
        await executeUiDirectives(assistantMsgId, directivesList, nextActions, nextDraft, controller.signal);
      } else {
        // Keep standby interruption mic active while photos generate, then speak completion prompt once ready
        await executeUiDirectives(assistantMsgId, directivesList, nextActions, nextDraft, controller.signal);
        if (!controller.signal.aborted) {
          spokeOut = true;
          speakReply(String(data.spokenReply || data.reply || ''));
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      reportErrorAndLog(
        'Network error reaching assistant.',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        isInFlightRef.current = false;
        setThinking(false);
        if (!spokeOut && !interruptedContextRef.current) {
          turnLockedRef.current = false;
          if (isMicOnRef.current) setTimeout(() => beginListeningTurnRef.current(), 120);
        }
      }
    }
  };

  sendMessageRef.current = sendMessage;

  const handleOpenAndStartVoice = () => {
    setIsOpen(true);
    if (user && !isMicOnRef.current) {
      void enableAlwaysOnMic();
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
        ? 'Asha speaking… speak anytime to interrupt'
        : null;

    if (!activeStepText) return null;

    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed top-16 sm:top-4 inset-x-3 sm:left-1/2 sm:-translate-x-1/2 sm:inset-x-auto sm:max-w-lg z-50 pointer-events-none flex items-center justify-center"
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
        {/* Single Floating Responsive Voice Dock */}
        <div className="fixed bottom-3 start-3 end-3 sm:end-auto sm:bottom-4 sm:start-4 z-50 flex items-center justify-between sm:justify-start gap-2 rounded-full bg-slate-900/95 backdrop-blur-md text-white p-1.5 pe-3 shadow-2xl border border-emerald-400/40 max-w-full sm:w-auto">
          <button
            type="button"
            onClick={handleOpenAndStartVoice}
            aria-label="Open Seller AI Assistant"
            className={`inline-flex items-center justify-center w-9 h-9 rounded-full shrink-0 transition-all cursor-pointer ${
              isMicOn
                ? hearingSpeech
                  ? 'bg-rose-500 text-white ring-4 ring-rose-500/35'
                  : 'bg-emerald-500 text-slate-950 ring-4 ring-emerald-400/30'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            {isMicOn ? <Mic className="w-4 h-4 animate-pulse" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleOpenAndStartVoice}
            className="min-w-0 flex-1 text-start px-1.5 py-1 cursor-pointer flex items-center gap-2"
          >
            {isMicOn && renderLevelBars()}
            <span className="text-xs font-extrabold truncate">
              {!user
                ? 'Voice Store Assistant'
                : thinking
                ? liveSteps[liveSteps.length - 1]?.label || 'Working…'
                : isSpeaking
                ? 'Asha speaking…'
                : hearingSpeech
                ? holdingForMore
                  ? 'Listening for more…'
                  : liveTranscript || 'Hearing you…'
                : isMicOn
                ? 'Mic Always On · Speak'
                : 'Voice Store Assistant'}
            </span>
          </button>

          {user && isMicOn && (
            <button
              type="button"
              onClick={shutdownAlwaysOnMic}
              aria-label="Turn off microphone"
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer shrink-0"
            >
              <MicOff className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {renderCameraModal()}
      </>
    );
  }

  return (
    <>
      {renderTopHud()}
      <aside
        aria-label="KadaLink Voice Store Assistant"
        className="fixed inset-x-2 bottom-2 sm:inset-x-auto sm:bottom-4 sm:start-4 z-50 sm:w-[400px] rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[82dvh]"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-black truncate">
                <span>Asha · Voice Assistant</span>
                {user && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[8.5px] font-black uppercase ${
                      hasRealKeyReady ? 'bg-emerald-400 text-slate-950' : 'bg-amber-300 text-slate-950'
                    }`}
                  >
                    {serverKeys.groq || customApiKey.startsWith('gsk_')
                      ? 'Groq'
                      : serverKeys.gemini || customApiKey.startsWith('AIza') || customApiKey.startsWith('AQ.')
                      ? 'Gemini'
                      : 'Built-in'}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-emerald-200 truncate">
                {user
                  ? activeStoreSlug
                    ? `Active store: /${activeStoreSlug}`
                    : 'Hands-free voice — no send tap needed'
                  : 'Sign in once to start by voice'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setVoiceReplyEnabled((v) => {
                  if (v && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                    finishSpeakingTurn();
                  }
                  return !v;
                });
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

            {isAdminUser && (
              <button
                type="button"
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
              onClick={() => setIsOpen(false)}
              aria-label="Minimize assistant"
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Admin Key Settings */}
        {isAdminUser && showKeyConfig && (
          <div className="bg-amber-50/90 border-b border-amber-200 px-3.5 py-2.5 space-y-2 text-[11px] shrink-0">
            <div className="flex gap-2">
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as typeof provider)}
                className="rounded-lg border border-amber-300 bg-white px-2 py-1.5 font-bold text-slate-800"
              >
                <option value="auto">Auto</option>
                <option value="gemini">Gemini</option>
                <option value="groq">Groq</option>
                <option value="built-in">Built-in</option>
              </select>
              <input
                type="password"
                data-clarity-mask="true"
                value={customApiKey}
                onChange={(e) => setCustomApiKey(e.target.value)}
                placeholder="Optional API key"
                className="flex-1 min-w-0 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 font-mono text-slate-800"
              />
            </div>
          </div>
        )}

        {/* Signed-Out Non-Technical Friendly Entry */}
        {!user ? (
          <div className="p-5 bg-white space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <Mic className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-sm font-black text-slate-900">Build Your Store Just by Speaking</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Sign in with Google once — then keep your mic on and speak naturally. Asha will open screens, turn on your camera, and build everything automatically.
              </p>
            </div>
            <a
              href={`/api/auth/google?next=${encodeURIComponent(pathname || '/dashboard')}`}
              className="w-full min-h-12 inline-flex items-center justify-center gap-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold px-4 py-3 shadow-md transition-all"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Continue with Google & Start Speaking</span>
            </a>
          </div>
        ) : (
          <>
            {/* Messages Feed */}
            <div className="p-3.5 space-y-3 overflow-y-auto flex-1 bg-white">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-slate-900 text-white font-medium'
                        : 'bg-emerald-50/80 border border-emerald-200 text-slate-800'
                    }`}
                  >
                    {msg.steps && msg.steps.length > 0 && (
                      <div className="mb-2 space-y-1 border-b border-emerald-200/70 pb-1.5">
                        {msg.steps.map((step) => (
                          <div key={step.id} className="flex items-center gap-1.5 text-[10.5px] text-emerald-800/80">
                            {step.status === 'done' ? (
                              <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                            ) : (
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0 mx-0.5" />
                            )}
                            <span className="truncate">{step.label}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <p>{msg.role === 'assistant' ? renderMessageTextWithLinks(msg.text) : msg.text}</p>

                    {/* In-Chat Product Photo Card (Camera + Upload + AI Generate) */}
                    {msg.photoPrompt && !msg.photoResolvedUrl && !msg.photoSkipped && (
                      <div className="mt-2.5 rounded-xl bg-white border border-emerald-300 p-2.5 space-y-2 shadow-2xs">
                        <div className="text-[11px] font-extrabold text-slate-800">
                          Photo for <span className="text-emerald-700">{msg.photoPrompt.productName}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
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

                          <button
                            type="button"
                            disabled={busyPhotoMsgId === msg.id}
                            onClick={() => void handleGenerateAiPhoto(msg.id, msg.photoPrompt!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black cursor-pointer disabled:opacity-50"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>{busyPhotoMsgId === msg.id ? 'Generating...' : 'AI Photo'}</span>
                          </button>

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
                            disabled={busyPhotoMsgId === msg.id}
                            onClick={() => handleSkipPhoto(msg.id, msg.photoPrompt!)}
                            className="px-2 py-1.5 rounded-xl text-slate-500 hover:bg-slate-100 text-[11px] font-bold cursor-pointer"
                          >
                            Skip
                          </button>
                        </div>
                      </div>
                    )}

                    {msg.photoResolvedUrl && (
                      <div className="mt-2 flex items-center gap-2 rounded-xl bg-white border border-emerald-200 p-2">
                        <img
                          src={msg.photoResolvedUrl}
                          alt={msg.photoPrompt?.productName || 'Product'}
                          className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <span className="text-[11px] font-bold text-emerald-800">
                          ✓ Photo ready for {msg.photoPrompt?.productName}
                        </span>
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
                                      disabled={busyActionMsgId === msg.id}
                                      onClick={() => void handleConfirmCreateStore(msg.id, draft)}
                                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                                    >
                                      <Rocket className="w-3.5 h-3.5" />
                                      <span>{busyActionMsgId === msg.id ? 'Creating...' : 'Yes, Create Store'}</span>
                                    </button>
                                    <button
                                      type="button"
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
                        ) : msg.actions[0].type === 'delete_store' ? (
                          (() => {
                            const del = msg.actions[0];
                            return (
                              <div className="space-y-2">
                                <div className="text-[10px] font-extrabold uppercase text-rose-700">
                                  Confirm Store Deletion
                                </div>
                                <div className="text-xs font-bold text-slate-900">
                                  {del.storeName} (/store/{del.storeSlug})
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {del.productCount} product(s) will be permanently removed.
                                </div>
                                {msg.applied ? (
                                  <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-rose-700">
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Deleted</span>
                                  </div>
                                ) : msg.cancelled ? (
                                  <div className="text-[11px] font-bold text-slate-500">
                                    Cancelled — store kept safe
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2 pt-0.5">
                                    <button
                                      type="button"
                                      disabled={busyActionMsgId === msg.id}
                                      onClick={() =>
                                        void handleConfirmDeleteStore(msg.id, del.storeSlug, del.storeName)
                                      }
                                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>{busyActionMsgId === msg.id ? 'Deleting...' : 'Yes, Delete Store'}</span>
                                    </button>
                                    <button
                                      type="button"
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
                                  <li key={i} className="flex items-center gap-2">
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

              {thinking && liveSteps.length > 0 && (
                <div className="rounded-2xl bg-slate-50 border border-emerald-200/80 px-3.5 py-2.5 space-y-1.5 max-w-[92%]">
                  {liveSteps.map((step) => (
                    <div
                      key={step.id}
                      className={`flex items-center gap-2 text-[11px] ${
                        step.status === 'done' ? 'text-slate-500' : 'text-emerald-800 font-bold'
                      }`}
                    >
                      {step.status === 'done' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0 mx-0.5" />
                      )}
                      <span>{step.label}</span>
                    </div>
                  ))}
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

              <button
                type="button"
                onClick={toggleAlwaysOnMic}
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
                      ? 'Asha speaking… (talk anytime to interrupt)'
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
                  placeholder="Or type a message…"
                  className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600 placeholder:text-slate-400"
                />
                {input.trim() && (
                  <button
                    type="submit"
                    disabled={thinking}
                    aria-label="Send message"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 text-white cursor-pointer shrink-0"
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
    </>
  );
}
