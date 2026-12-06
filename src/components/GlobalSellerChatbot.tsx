'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { isPlatformAdmin } from '@/lib/auth';
import { GoogleUser, Store } from '@/types';
import {
  applyAssistantActions,
  type CreateDraftState,
  type PhotoPromptSpec,
  type StoreAssistantAction,
  type StoreCreationDraft,
  type VoiceUiDirective
} from '@/lib/store-assistant';
import { uploadProductImage } from '@/lib/image-upload';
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
  Square,
  Volume2,
  VolumeX
} from 'lucide-react';

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ 0?: { transcript?: string } }> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: 'gemini' | 'groq' | 'built-in';
  actions?: StoreAssistantAction[];
  photoPrompt?: PhotoPromptSpec | null;
  photoResolvedUrl?: string;
  photoSkipped?: boolean;
  applied?: boolean;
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

export default function GlobalSellerChatbot() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeStoreSlug, setActiveStoreSlug] = useState<string | undefined>(undefined);

  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [busyActionMsgId, setBusyActionMsgId] = useState<string | null>(null);
  const [busyPhotoMsgId, setBusyPhotoMsgId] = useState<string | null>(null);

  const [draftState, setDraftState] = useState<CreateDraftState>({ products: [] });

  // Voice recording + playback state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const liveTranscriptRef = useRef('');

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
      text: 'Hi! I’m Asha, your Voice Store Assistant. Tap the mic and just speak — I can show your stores, open pages for you, add products like Unnakaya, turn on your camera, or generate photos automatically.'
    }
  ]);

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
    if (pathname?.startsWith('/store/')) {
      setActiveStoreSlug(pathname.replace('/store/', '').split('/')[0]);
    } else if (typeof window !== 'undefined' && pathname === '/dashboard') {
      const s = new URLSearchParams(window.location.search).get('store');
      setActiveStoreSlug(s || undefined);
    }
  }, [pathname]);

  useEffect(() => {
    const handleActiveStoreChange = (e: Event) => {
      const detail = (e as CustomEvent<{ slug?: string }>).detail;
      setActiveStoreSlug(detail?.slug);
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

    window.addEventListener('kadalink-active-store', handleActiveStoreChange);
    window.addEventListener('open-seller-chatbot', handleOpenChatbot);
    return () => {
      window.removeEventListener('kadalink-active-store', handleActiveStoreChange);
      window.removeEventListener('open-seller-chatbot', handleOpenChatbot);
    };
  }, [serverKeys.gemini, serverKeys.groq]);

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
  }, [messages.length, thinking, isOpen, isRecording]);

  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const id = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  // Keep buyers on public storefronts and admins on /admin distraction-free
  if (pathname?.startsWith('/admin')) return null;
  if (pathname?.startsWith('/store/') && !user) return null;

  const isAdminUser = isPlatformAdmin(user);
  const hasRealKeyReady =
    provider !== 'built-in' && (serverKeys.groq || serverKeys.gemini || Boolean(customApiKey.trim()));

  const notifyStoresChanged = () => {
    window.dispatchEvent(new CustomEvent('kadalink-stores-changed'));
  };

  const speakReply = (text: string) => {
    if (!voiceReplyEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/https?:\/\/[^\s]+/g, 'your store link').replace(/[*_`]/g, '').trim();
      if (!cleaned) return;
      const utter = new SpeechSynthesisUtterance(cleaned);
      utter.lang = detectSpeechLocale(cleaned);
      utter.rate = 0.98;
      utter.pitch = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore TTS errors cleanly
    }
  };

  const navigateForDirective = (dir: Extract<VoiceUiDirective, { type: 'navigate' }>) => {
    const cleanPath = dir.path;
    const isDashboardList = cleanPath === '/dashboard';

    if (typeof window !== 'undefined') {
      if (!isDashboardList && dir.openAddProductModal) {
        sessionStorage.setItem(
          'kadalink_pending_voice_command',
          JSON.stringify({
            storeSlug: dir.storeSlug,
            tab: dir.tab || 'products',
            openAddProductModal: true,
            prefillProduct: dir.prefillProduct
          })
        );
      }

      if (pathname === '/dashboard') {
        if (isDashboardList) {
          window.dispatchEvent(
            new CustomEvent('kadalink-voice-command', { detail: { type: 'clear_store' } })
          );
        } else if (dir.storeSlug) {
          window.dispatchEvent(
            new CustomEvent('kadalink-voice-command', {
              detail: {
                type: 'open_store',
                storeSlug: dir.storeSlug,
                tab: dir.tab || 'products',
                openAddProductModal: dir.openAddProductModal,
                prefillProduct: dir.prefillProduct
              }
            })
          );
        }
      }
    }

    router.push(cleanPath);
  };

  const persistExistingStoreProductPhoto = async (
    storeSlug: string,
    productName: string,
    imageUrl: string,
    productId?: string
  ) => {
    const getRes = await fetch(`/api/stores/${encodeURIComponent(storeSlug)}`, { cache: 'no-store' });
    if (!getRes.ok) throw new Error('Could not load store to update photo.');
    const targetStore = (await getRes.json()) as Store;

    const updatedProducts = (targetStore.products || []).map((p) =>
      (productId && p.id === productId) || p.name.toLowerCase() === productName.toLowerCase()
        ? { ...p, imageUrl }
        : p
    );

    const putRes = await fetch(`/api/stores/${encodeURIComponent(storeSlug)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...targetStore, products: updatedProducts })
    });
    if (!putRes.ok) {
      const err = await putRes.json().catch(() => ({}));
      throw new Error(err.error || 'Could not save product photo.');
    }
    notifyStoresChanged();
    window.dispatchEvent(
      new CustomEvent('kadalink-voice-command', { detail: { type: 'set_product_photo', imageUrl } })
    );
  };

  const attachResolvedPhoto = async (
    msgId: string,
    photoPrompt: PhotoPromptSpec,
    imageUrl: string,
    sourceLabel: string
  ) => {
    if (photoPrompt.targetType === 'create_draft') {
      const updatedProducts = draftState.products.map((p) =>
        (photoPrompt.productId && p.id === photoPrompt.productId) ||
        p.name.toLowerCase() === photoPrompt.productName.toLowerCase()
          ? { ...p, imageUrl }
          : p
      );
      const nextDraft: CreateDraftState = { ...draftState, products: updatedProducts };
      setDraftState(nextDraft);

      const followText = `${sourceLabel} added for "${photoPrompt.productName}"! Say another product to add, or say "launch my store" when ready.`;
      speakReply(followText);
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, photoResolvedUrl: imageUrl } : m)),
        {
          id: `followup-${Date.now()}`,
          role: 'assistant',
          mode: hasRealKeyReady ? (serverKeys.gemini ? 'gemini' : 'groq') : 'built-in',
          text: followText
        }
      ]);
      return;
    }

    const targetMsg = messages.find((m) => m.id === msgId);
    const hasPendingAdd = targetMsg?.actions?.some((a) => a.type === 'add_product');

    if (hasPendingAdd) {
      window.dispatchEvent(
        new CustomEvent('kadalink-voice-command', { detail: { type: 'set_product_photo', imageUrl } })
      );
      const followText = `${sourceLabel} attached to "${photoPrompt.productName}". Tap Save below — or tell me what to update next!`;
      speakReply(followText);
      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                photoResolvedUrl: imageUrl,
                actions: m.actions?.map((a) =>
                  a.type === 'add_product' &&
                  a.product.name.toLowerCase() === photoPrompt.productName.toLowerCase()
                    ? { ...a, product: { ...a.product, imageUrl } }
                    : a
                )
              }
            : m
        ),
        {
          id: `followup-${Date.now()}`,
          role: 'assistant',
          mode: hasRealKeyReady ? (serverKeys.gemini ? 'gemini' : 'groq') : 'built-in',
          text: followText
        }
      ]);
      return;
    }

    if (photoPrompt.storeSlug) {
      await persistExistingStoreProductPhoto(
        photoPrompt.storeSlug,
        photoPrompt.productName,
        imageUrl,
        photoPrompt.productId
      );
      const followText = `Updated photo for "${photoPrompt.productName}"! Tell me if you want to add another product or open your store.`;
      speakReply(followText);
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, photoResolvedUrl: imageUrl } : m)),
        {
          id: `followup-${Date.now()}`,
          role: 'assistant',
          mode: hasRealKeyReady ? (serverKeys.gemini ? 'gemini' : 'groq') : 'built-in',
          text: followText
        }
      ]);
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
      setErrorMsg(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setBusyPhotoMsgId(null);
    }
  };

  const handleGenerateAiPhoto = async (msgId: string, photoPrompt: PhotoPromptSpec) => {
    setBusyPhotoMsgId(msgId);
    setErrorMsg('');
    try {
      const res = await fetch('/api/ai/generate-image', {
        method: 'POST',
        credentials: 'include',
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
        setErrorMsg(data.error || 'Could not generate AI image.');
        return;
      }
      window.dispatchEvent(new CustomEvent('kadalink-ai-usage-changed'));
      await attachResolvedPhoto(msgId, photoPrompt, data.url, 'AI studio photo');
    } catch {
      setErrorMsg('Network error generating image.');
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

      notifyStoresChanged();
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m)));

      if (slugs[0]) {
        navigateForDirective({
          type: 'navigate',
          path: `/dashboard?store=${encodeURIComponent(slugs[0])}&tab=${firstTab}`,
          storeSlug: slugs[0],
          tab: firstTab
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to apply updates.');
    } finally {
      setBusyActionMsgId(null);
    }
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
        setErrorMsg(created.error || 'Could not create store.');
        return;
      }

      setDraftState({ products: [] });
      setActiveStoreSlug(created.slug);
      notifyStoresChanged();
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
    } catch {
      setErrorMsg('Network error creating store.');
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
        setErrorMsg(err.error || 'Could not delete store.');
        return;
      }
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
    } catch {
      setErrorMsg('Network error deleting store.');
    } finally {
      setBusyActionMsgId(null);
    }
  };

  const executeUiDirectives = (
    assistantMsgId: string,
    directives: VoiceUiDirective[] | undefined,
    resolvedActions: StoreAssistantAction[],
    resolvedDraft: CreateDraftState
  ) => {
    if (!directives || directives.length === 0) return;
    for (const dir of directives) {
      if (dir.type === 'navigate') {
        navigateForDirective(dir);
      } else if (dir.type === 'open_camera') {
        setCameraModal({
          isOpen: true,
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
        void handleGenerateAiPhoto(assistantMsgId, {
          targetType: dir.targetType,
          storeSlug: dir.storeSlug,
          productId: dir.productId,
          productName: dir.productName,
          category: dir.category
        });
      } else if (dir.type === 'launch_draft_store') {
        const createAction = resolvedActions.find((a) => a.type === 'create_store');
        if (createAction && createAction.type === 'create_store') {
          void handleConfirmCreateStore(assistantMsgId, createAction.storeDraft);
        } else if (resolvedDraft.name && resolvedDraft.whatsappNumber && resolvedDraft.products.length > 0) {
          void handleConfirmCreateStore(assistantMsgId, {
            name: resolvedDraft.name,
            whatsappNumber: resolvedDraft.whatsappNumber,
            tagline: resolvedDraft.tagline,
            description: resolvedDraft.description,
            country: resolvedDraft.country,
            currency: resolvedDraft.currency,
            locale: resolvedDraft.locale,
            templateId: resolvedDraft.templateId,
            products: resolvedDraft.products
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
    if (!trimmed && !options?.audioBase64) return;

    setThinking(true);
    setErrorMsg('');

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
        text: trimmed || '🎙️ Voice message'
      }
    ]);
    if (!options?.audioBase64) setInput('');

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          audioBase64: options?.audioBase64,
          audioMimeType: options?.audioMimeType,
          history,
          activeStoreSlug,
          draftState: options?.overrideDraft ?? draftState,
          provider,
          customApiKey: customApiKey.trim() || undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not reach assistant right now.');
        return;
      }

      window.dispatchEvent(new CustomEvent('kadalink-ai-usage-changed'));

      const nextDraft: CreateDraftState = data.draftState || draftState;
      if (data.draftState) setDraftState(data.draftState);

      const assistantMsgId = `a-${Date.now()}`;
      const nextActions = Array.isArray(data.actions) ? (data.actions as StoreAssistantAction[]) : [];

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === userMsgId && typeof data.transcript === 'string' && data.transcript.trim()
            ? { ...m, text: `🎙️ "${data.transcript.trim()}"` }
            : m
        ),
        {
          id: assistantMsgId,
          role: 'assistant',
          text: data.reply,
          mode: data.mode,
          actions: nextActions,
          photoPrompt: data.photoPrompt || null
        }
      ]);

      speakReply(data.spokenReply || data.reply);
      executeUiDirectives(assistantMsgId, data.uiDirectives, nextActions, nextDraft);

      // Auto-apply non-destructive edits & store launches without forcing non-technical users to hunt for buttons
      const hasAutoSaveEdits = nextActions.some(
        (a) => a.type !== 'delete_store' && a.type !== 'create_store'
      );
      if (hasAutoSaveEdits) {
        await handleApplyEditActions(
          assistantMsgId,
          nextActions.filter((a) => a.type !== 'delete_store' && a.type !== 'create_store')
        );
      } else {
        const alreadyLaunching = Array.isArray(data.uiDirectives)
          && data.uiDirectives.some((d: VoiceUiDirective) => d.type === 'launch_draft_store');
        const createAction = nextActions.find((a) => a.type === 'create_store');
        if (!alreadyLaunching && createAction && createAction.type === 'create_store') {
          await handleConfirmCreateStore(assistantMsgId, createAction.storeDraft);
        }
      }
    } catch {
      setErrorMsg('Network error reaching assistant.');
    } finally {
      setThinking(false);
    }
  };

  const stopVoiceRecording = () => {
    try {
      speechRecRef.current?.stop();
    } catch {
      // ignore
    }
    speechRecRef.current = null;

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      setIsRecording(false);
    }
  };

  const startVoiceRecording = async () => {
    if (thinking) return;
    setErrorMsg('');
    setLiveTranscript('');
    liveTranscriptRef.current = '';

    // Start parallel browser SpeechRecognition preview when supported (used as zero-cost hint + live UI)
    const SpeechRecCtor =
      typeof window !== 'undefined'
        ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
        : null;

    if (typeof SpeechRecCtor === 'function') {
      try {
        const rec = new (SpeechRecCtor as new () => BrowserSpeechRecognition)();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-IN';
        rec.onresult = (ev) => {
          let combined = '';
          for (let i = 0; i < ev.results.length; i++) {
            const t = ev.results[i]?.[0]?.transcript;
            if (t) combined += (combined ? ' ' : '') + t;
          }
          const clean = combined.trim();
          liveTranscriptRef.current = clean;
          setLiveTranscript(clean);
        };
        rec.onerror = () => {};
        rec.start();
        speechRecRef.current = rec;
      } catch {
        speechRecRef.current = null;
      }
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      if (speechRecRef.current) {
        setIsRecording(true);
      } else {
        setErrorMsg('Microphone recording is not supported in this browser. Please type below.');
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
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

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsRecording(false);
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const hint = liveTranscriptRef.current;
        setLiveTranscript('');

        if (blob.size < 400 && !hint) return;
        const base64 = blob.size >= 400 ? await blobToBase64(blob) : '';
        await sendMessage(hint, {
          audioBase64: base64 || undefined,
          audioMimeType: base64 ? mimeType : undefined
        });
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
    } catch {
      if (speechRecRef.current) {
        setIsRecording(true);
      } else {
        setErrorMsg('Microphone permission is required to speak. Allow microphone access and try again.');
      }
    }
  };

  if (!isOpen) {
    return (
      <>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open Seller AI Assistant"
          className="fixed bottom-4 start-4 z-50 inline-flex items-center gap-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white px-4 py-3 text-xs font-extrabold shadow-2xl border border-emerald-400/50 transition-all hover:scale-105 cursor-pointer"
        >
          <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-50" />
            <Mic className="relative w-3.5 h-3.5" />
          </span>
          <span>Voice Store Assistant</span>
        </button>

        <CameraCaptureModal
          isOpen={cameraModal.isOpen}
          productName={cameraModal.productName}
          onClose={() => setCameraModal({ isOpen: false })}
          onCaptureFile={async (file) => {
            if (cameraModal.msgId && cameraModal.photoPrompt) {
              await handleUploadPhoto(cameraModal.msgId, cameraModal.photoPrompt, file);
            }
          }}
        />
      </>
    );
  }

  return (
    <>
      <aside
        aria-label="KadaLink Voice Store Assistant"
        className="fixed bottom-4 start-4 z-50 w-[min(94vw,410px)] rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[84vh]"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
              <Mic className="w-4 h-4" />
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
                    : 'Speak naturally — I open pages & set up for you'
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
                Sign in with Google once — then speak in English, Malayalam, Hindi or Arabic and Asha will open screens, turn on your camera, and create your store for you.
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
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busyActionMsgId === msg.id}
                                    onClick={() => void handleConfirmCreateStore(msg.id, draft)}
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                                  >
                                    <Rocket className="w-3.5 h-3.5" />
                                    <span>{busyActionMsgId === msg.id ? 'Creating...' : 'Create & Launch Store'}</span>
                                  </button>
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
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busyActionMsgId === msg.id}
                                    onClick={() =>
                                      void handleConfirmDeleteStore(msg.id, del.storeSlug, del.storeName)
                                    }
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>{busyActionMsgId === msg.id ? 'Deleting...' : 'Yes, Delete Store'}</span>
                                  </button>
                                )}
                              </div>
                            );
                          })()
                        ) : (
                          <>
                            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                              Proposed Changes ({msg.actions.length})
                            </div>
                            <ul className="space-y-1 text-[11px] font-semibold text-slate-800">
                              {msg.actions.map((act, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <span className="text-emerald-600">•</span>
                                  <span>{act.summary}</span>
                                </li>
                              ))}
                            </ul>
                            {msg.applied ? (
                              <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700">
                                <Check className="w-3.5 h-3.5" />
                                <span>Applied & Saved</span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busyActionMsgId === msg.id}
                                onClick={() => void handleApplyEditActions(msg.id, msg.actions!)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{busyActionMsgId === msg.id ? 'Saving...' : 'Apply & Save'}</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {thinking && (
                <div className="text-xs text-emerald-700 font-semibold italic">
                  Asha is listening & updating your store…
                </div>
              )}
              {errorMsg && (
                <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {errorMsg}
                </div>
              )}
              <div ref={feedEndRef} />
            </div>

            {/* Voice-First Dock + Clean Text Input */}
            <div className="px-3.5 pt-2.5 pb-3 bg-slate-50 border-t border-slate-200 space-y-2 shrink-0">
              {isRecording && liveTranscript && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-[11px] font-semibold text-rose-900 italic truncate">
                  &ldquo;{liveTranscript}&rdquo;
                </div>
              )}

              {/* Big Senior-Friendly Voice Button */}
              <button
                type="button"
                disabled={thinking}
                onClick={() => (isRecording ? stopVoiceRecording() : void startVoiceRecording())}
                className={`w-full min-h-12 rounded-2xl px-4 py-2.5 text-xs font-black flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-60 ${
                  isRecording
                    ? 'bg-rose-600 hover:bg-rose-700 text-white ring-4 ring-rose-500/25'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-4 h-4 fill-white animate-pulse" />
                    <span>Listening ({recordSeconds}s) — Tap to Send</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>Tap & Speak (e.g. &ldquo;Add Unnakaya to store 1&rdquo;)</span>
                  </>
                )}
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
                  placeholder="Or type here…"
                  className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600 placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  disabled={thinking || !input.trim()}
                  aria-label="Send message"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </>
        )}
      </aside>

      <CameraCaptureModal
        isOpen={cameraModal.isOpen}
        productName={cameraModal.productName}
        onClose={() => setCameraModal({ isOpen: false })}
        onCaptureFile={async (file) => {
          if (cameraModal.msgId && cameraModal.photoPrompt) {
            await handleUploadPhoto(cameraModal.msgId, cameraModal.photoPrompt, file);
          }
        }}
      />
    </>
  );
}
