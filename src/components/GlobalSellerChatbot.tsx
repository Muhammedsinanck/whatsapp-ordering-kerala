'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { isPlatformAdmin } from '@/lib/auth';
import { GoogleUser, Store } from '@/types';
import {
  applyAssistantActions,
  type CreateDraftState,
  type PhotoPromptSpec,
  type StoreAssistantAction,
  type StoreCreationDraft
} from '@/lib/store-assistant';
import { uploadProductImage } from '@/lib/image-upload';
import { TEMPLATES } from '@/lib/templates';
import {
  MessageSquareText,
  Send,
  X,
  Check,
  Camera,
  Wand2,
  Rocket,
  Trash2,
  KeyRound,
  ChevronDown
} from 'lucide-react';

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

export default function GlobalSellerChatbot() {
  const pathname = usePathname();
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeStoreSlug, setActiveStoreSlug] = useState<string | undefined>(undefined);

  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [busyActionMsgId, setBusyActionMsgId] = useState<string | null>(null);
  const [busyPhotoMsgId, setBusyPhotoMsgId] = useState<string | null>(null);

  const [draftState, setDraftState] = useState<CreateDraftState>({ products: [] });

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
      text: 'Hi! I’m Asha, your KadaLink store helper. Ask me about your stores, share links, set up a new store step-by-step, update products or photos, or remove a store.'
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
    // Infer active store context from URL cleanly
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
    if (!isOpen || !isPlatformAdmin(user)) return;
    void fetch('/api/ai/assistant', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.configured) setServerKeys(data.configured);
      })
      .catch(() => {});
  }, [isOpen, user]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, thinking, isOpen]);

  // Show Store Assistant only for approved admin accounts (ckmuhammedsinan@gmail.com & hashimck7@gmail.com)
  if (!isPlatformAdmin(user)) return null;

  const hasRealKeyReady =
    provider !== 'built-in' && (serverKeys.groq || serverKeys.gemini || Boolean(customApiKey.trim()));

  const notifyStoresChanged = () => {
    window.dispatchEvent(new CustomEvent('kadalink-stores-changed'));
  };

  const sendMessage = async (text: string, overrideDraft?: CreateDraftState) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    setThinking(true);
    setErrorMsg('');

    const history = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
    setInput('');

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history,
          activeStoreSlug,
          draftState: overrideDraft ?? draftState,
          provider,
          customApiKey: customApiKey.trim() || undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not reach assistant right now.');
        return;
      }

      if (data.draftState) setDraftState(data.draftState);
      window.dispatchEvent(new CustomEvent('kadalink-ai-usage-changed'));

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          mode: data.mode,
          actions: Array.isArray(data.actions) ? data.actions : [],
          photoPrompt: data.photoPrompt || null
        }
      ]);
    } catch {
      setErrorMsg('Network error reaching assistant.');
    } finally {
      setThinking(false);
    }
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

      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, photoResolvedUrl: imageUrl } : m)),
        {
          id: `followup-${Date.now()}`,
          role: 'assistant',
          mode: hasRealKeyReady ? (serverKeys.gemini ? 'gemini' : 'groq') : 'built-in',
          text: `${sourceLabel} added for "${photoPrompt.productName}"! Do you have any other product to upload, or are you ready to launch "${nextDraft.name || 'your store'}"?`
        }
      ]);
      return;
    }

    // Existing store photo attachment
    const targetMsg = messages.find((m) => m.id === msgId);
    const hasPendingAdd = targetMsg?.actions?.some((a) => a.type === 'add_product');

    if (hasPendingAdd) {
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
          text: `${sourceLabel} attached to "${photoPrompt.productName}". Click Apply & Save above — any other product to add or update?`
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
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, photoResolvedUrl: imageUrl } : m)),
        {
          id: `followup-${Date.now()}`,
          role: 'assistant',
          mode: hasRealKeyReady ? (serverKeys.gemini ? 'gemini' : 'groq') : 'built-in',
          text: `Updated photo for "${photoPrompt.productName}"! Do you have any other product or setting you'd like to change?`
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
      await attachResolvedPhoto(msgId, photoPrompt, url, 'Uploaded photo');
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
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, photoSkipped: true } : m)),
      {
        id: `followup-${Date.now()}`,
        role: 'assistant',
        mode: 'built-in',
        text:
          photoPrompt.targetType === 'create_draft'
            ? `No problem at all — we can always add photos later. Do you have any other product to upload, or should we launch "${draftState.name || 'your store'}" now?`
            : `Skipped photo for "${photoPrompt.productName}". Anything else you'd like to update?`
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
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m)),
        {
          id: `created-${Date.now()}`,
          role: 'assistant',
          mode: 'built-in',
          text: `"${created.name}" is now live! Share link: ${liveUrl}`
        }
      ]);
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

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Open Seller AI Assistant"
        className="fixed bottom-4 start-4 z-50 inline-flex items-center gap-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2.5 text-xs font-extrabold shadow-xl border border-emerald-500/40 transition-all hover:scale-105 cursor-pointer"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
          <MessageSquareText className="w-3.5 h-3.5" />
        </span>
        <span>Store Assistant</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="KadaLink Seller Assistant"
      className="fixed bottom-4 start-4 z-50 w-[min(94vw,410px)] rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
            <MessageSquareText className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-black truncate">
              <span>Asha · KadaLink Assistant</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[8.5px] font-black uppercase ${
                  hasRealKeyReady ? 'bg-emerald-400 text-slate-950' : 'bg-amber-300 text-slate-950'
                }`}
              >
                {serverKeys.groq || customApiKey.startsWith('gsk_')
                  ? 'Groq'
                  : serverKeys.gemini || customApiKey.startsWith('AIza') || customApiKey.startsWith('AQ.')
                  ? 'Gemini'
                  : 'Local'}
              </span>
            </div>
            <p className="text-[10px] text-emerald-200 truncate">
              {activeStoreSlug ? `Focused on: /store/${activeStoreSlug}` : 'Across all your stores'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowKeyConfig((v) => !v)}
            title="AI API Settings"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-300 cursor-pointer inline-flex items-center gap-0.5"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <ChevronDown className={`w-3 h-3 transition-transform ${showKeyConfig ? 'rotate-180' : ''}`} />
          </button>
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

      {/* Key Settings */}
      {showKeyConfig && (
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

              {/* In-Chat Product Photo Card (for both Create and Edit photo change!) */}
              {msg.photoPrompt && !msg.photoResolvedUrl && !msg.photoSkipped && (
                <div className="mt-2.5 rounded-xl bg-white border border-emerald-300 p-2.5 space-y-2 shadow-2xs">
                  <div className="text-[11px] font-extrabold text-slate-800">
                    Photo for <span className="text-emerald-700">{msg.photoPrompt.productName}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer ${
                        busyPhotoMsgId === msg.id ? 'opacity-50 pointer-events-none' : ''
                      }`}
                    >
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          void handleUploadPhoto(msg.id, msg.photoPrompt!, e.target.files?.[0])
                        }
                        className="hidden"
                        disabled={busyPhotoMsgId === msg.id}
                      />
                      <Camera className="w-3.5 h-3.5" />
                      <span>{busyPhotoMsgId === msg.id ? 'Uploading...' : 'Upload'}</span>
                    </label>

                    <button
                      type="button"
                      disabled={busyPhotoMsgId === msg.id}
                      onClick={() => void handleGenerateAiPhoto(msg.id, msg.photoPrompt!)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black cursor-pointer disabled:opacity-50"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>{busyPhotoMsgId === msg.id ? 'Generating...' : 'AI Generate'}</span>
                    </button>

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
                      const tpl = (draft.templateId && TEMPLATES[draft.templateId]) || TEMPLATES['bakery-fresh'];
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
                              onClick={() => void handleConfirmDeleteStore(msg.id, del.storeSlug, del.storeName)}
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

        {thinking && <div className="text-xs text-slate-400 italic">Asha is typing…</div>}
        {errorMsg && (
          <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}
        <div ref={feedEndRef} />
      </div>

      {/* Light-Text Hint Only (Never prefilled) + Clean Input */}
      <div className="px-3.5 pt-2 pb-3 bg-slate-50 border-t border-slate-200 space-y-1.5 shrink-0">
        <p className="text-[10.5px] text-slate-400 leading-snug">
          Suggestions: ask how many products you have, get your store link, create a new store, change a product photo, or delete a store.
        </p>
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
            placeholder="Write a message to Asha…"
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
    </aside>
  );
}
