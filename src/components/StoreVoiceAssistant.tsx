'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Store } from '@/types';
import {
  applyAssistantActions,
  type StoreAssistantAction
} from '@/lib/store-assistant';
import type { SupportedLanguage } from '@/lib/i18n';
import {
  Mic,
  MicOff,
  Send,
  Sparkles,
  Check,
  X,
  Volume2,
  VolumeX,
  KeyRound,
  ChevronDown,
  Wand2
} from 'lucide-react';

interface StoreVoiceAssistantProps {
  store: Store;
  lang: SupportedLanguage;
  onChangeStore: (updated: Store) => void;
  onSaveStore: (target?: Store) => Promise<void>;
  saving?: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: 'gemini' | 'groq' | 'built-in';
  actions?: StoreAssistantAction[];
  applied?: boolean;
}

const SPEECH_LOCALE_MAP: Record<SupportedLanguage, string> = {
  en: 'en-IN',
  ml: 'ml-IN',
  hi: 'hi-IN',
  ar: 'ar-AE'
};

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export default function StoreVoiceAssistant({
  store,
  lang,
  onChangeStore,
  onSaveStore,
  saving = false
}: StoreVoiceAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(true);
  const [speechSupported, setSpeechSupported] = useState(false);

  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [provider, setProvider] = useState<'auto' | 'gemini' | 'groq' | 'built-in'>('auto');
  const [customApiKey, setCustomApiKey] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      mode: 'built-in',
      text: 'Hi! Tap the mic and speak in plain English (or paste a free Gemini/Groq key for Malayalam/Hindi/Arabic AI). Say what you want to add or change — I will show a safe preview before saving!'
    }
  ]);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const win = window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      };
      setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    }
  }, []);

  const speakText = (text: string) => {
    if (!speakReplies || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = SPEECH_LOCALE_MAP[lang] || 'en-IN';
      utterance.rate = 1.02;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }
  };

  const sendToAssistant = async (opts: {
    text?: string;
    audioBase64?: string;
    audioMimeType?: string;
  }) => {
    const trimmed = opts.text?.trim() || '';
    if (!trimmed && !opts.audioBase64) return;

    setThinking(true);
    setErrorMsg('');

    const userMsgId = `u-${Date.now()}`;
    if (trimmed) {
      setMessages((prev) => [...prev, { id: userMsgId, role: 'user', text: trimmed }]);
      setInput('');
    } else {
      setMessages((prev) => [...prev, { id: userMsgId, role: 'user', text: '🎙️ Sending voice audio...' }]);
    }

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed || undefined,
          audioBase64: opts.audioBase64,
          audioMimeType: opts.audioMimeType,
          provider,
          customApiKey: customApiKey.trim() || undefined,
          store
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Assistant could not process that request.');
        return;
      }

      if (!trimmed && data.transcript) {
        setMessages((prev) =>
          prev.map((m) => (m.id === userMsgId ? { ...m, text: `🎙️ "${data.transcript}"` } : m))
        );
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        mode: data.mode,
        actions: Array.isArray(data.actions) ? data.actions : []
      };

      setMessages((prev) => [...prev, assistantMsg]);
      speakText(data.reply);
    } catch {
      setErrorMsg('Network error reaching assistant API.');
    } finally {
      setThinking(false);
    }
  };

  const handleMicToggle = () => {
    setErrorMsg('');
    if (typeof window === 'undefined') return;

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (SpeechRec) {
      if (isListening && recognitionRef.current) {
        recognitionRef.current.stop();
        setIsListening(false);
        return;
      }

      const rec = new SpeechRec();
      rec.lang = SPEECH_LOCALE_MAP[lang] || 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setIsListening(false);
        if (transcript.trim()) {
          void sendToAssistant({ text: transcript.trim() });
        }
      };

      rec.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setErrorMsg('Microphone permission was denied. Allow mic access or type below.');
        } else {
          setErrorMsg('Could not catch voice clearly. Try speaking closer to the mic or type below.');
        }
      };

      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
      return;
    }

    // Audio recording fallback (works cleanly with Groq Whisper free tier!)
    if (isRecordingAudio && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingAudio(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Voice recording is not supported in this browser. Type your command below.');
      return;
    }

    void navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const mimeType = recorder.mimeType || 'audio/webm';
          const blob = new Blob(audioChunksRef.current, { type: mimeType });
          const reader = new FileReader();
          reader.onloadend = () => {
            if (typeof reader.result === 'string') {
              void sendToAssistant({ audioBase64: reader.result, audioMimeType: mimeType });
            }
          };
          reader.readAsDataURL(blob);
        };
        mediaRecorderRef.current = recorder;
        setIsRecordingAudio(true);
        recorder.start();
      })
      .catch(() => setErrorMsg('Could not access microphone. Please type your command below.'));
  };

  const handleApplyMessageActions = async (msgId: string, actions: StoreAssistantAction[]) => {
    const updatedStore = applyAssistantActions(store, actions);
    onChangeStore(updatedStore);
    await onSaveStore(updatedStore);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m))
    );
  };

  const firstProduct = store.products?.[0];
  const sampleChips = [
    firstProduct
      ? `Mark ${firstProduct.name} ${firstProduct.inStock ? 'sold out' : 'in stock'}`
      : 'Add Chocolate Fudge Box 500gm 450',
    firstProduct
      ? `Change ${firstProduct.name} price to ${Math.max(50, Math.round(firstProduct.price + 20))}`
      : 'Add Honey Almond Cake 1 Kg 850',
    'Add Homemade Brownie Box 350',
    'Change theme to Sweet Tooth Studio',
    'Change language to Malayalam',
    'Help — what settings can you edit?'
  ];

  if (!isOpen) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-amber-50/70 px-4 py-3 shadow-2xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-sm">
            <Mic className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-sm font-black text-slate-900">
                Voice & AI Store Editor
              </span>
              <span className="px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[9px] font-black uppercase">
                Prototype
              </span>
            </div>
            <p className="text-[11px] text-slate-600 truncate">
              Speak or type to add items, change prices, mark sold out, or switch themes.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-extrabold shadow-xs transition-all cursor-pointer shrink-0"
        >
          <Wand2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>Try Voice Assistant</span>
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-emerald-300 bg-white shadow-lg overflow-hidden">
      {/* Assistant Header */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black">
              <span>Voice & AI Store Assistant</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[9px] font-black uppercase">
                Beta
              </span>
            </div>
            <p className="text-[10px] text-emerald-200">
              {speechSupported ? 'Browser Mic Ready ($0)' : 'Type or upload audio'} · Safe preview before saving
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowKeyConfig((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-amber-300" />
            <span>Free API Key</span>
            <ChevronDown className={`w-3 h-3 transition-transform ${showKeyConfig ? 'rotate-180' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setSpeakReplies((v) => !v)}
            title={speakReplies ? 'Mute voice replies' : 'Speak replies aloud'}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            {speakReplies ? <Volume2 className="w-4 h-4 text-emerald-300" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close assistant"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Optional Free Trial API Key Panel */}
      {showKeyConfig && (
        <div className="bg-amber-50/80 border-b border-amber-200 px-4 py-3 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-amber-950">
              Engine: Works out-of-the-box with Built-in Parser, or paste a free Gemini / Groq key to test LLM voice chat:
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as typeof provider)}
              className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-slate-800"
            >
              <option value="auto">Auto (Server Key / Key Below / Built-in)</option>
              <option value="gemini">Google Gemini 2.5 Flash (Free AI Studio)</option>
              <option value="groq">Groq Llama 3.3 + Whisper (Free Tier)</option>
              <option value="built-in">Built-in Smart Parser ($0, Zero Key)</option>
            </select>
            <input
              type="password"
              value={customApiKey}
              onChange={(e) => setCustomApiKey(e.target.value)}
              placeholder="Optional: Paste free AIza... (Gemini) or gsk_... (Groq) key for this session"
              className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-mono text-slate-800"
            />
          </div>
        </div>
      )}

      {/* Quick Try Chips */}
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 shrink-0 me-1">
          Try:
        </span>
        {sampleChips.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={thinking}
            onClick={() => void sendToAssistant({ text: chip })}
            className="shrink-0 px-2.5 py-1 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[11px] font-semibold text-slate-700 hover:text-emerald-800 transition-colors cursor-pointer"
          >
            “{chip}”
          </button>
        ))}
      </div>

      {/* Messages Feed */}
      <div className="p-4 space-y-3 max-h-80 overflow-y-auto bg-white">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-slate-900 text-white font-medium'
                  : 'bg-emerald-50/80 border border-emerald-200 text-slate-800'
              }`}
            >
              <p>{msg.text}</p>
              {msg.mode && msg.role === 'assistant' && (
                <span className="mt-1 inline-block text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                  Engine: {msg.mode}
                </span>
              )}

              {/* Proposed Store Actions Confirmation Card */}
              {msg.actions && msg.actions.length > 0 && (
                <div className="mt-2.5 rounded-xl bg-white border border-emerald-300 p-3 space-y-2 shadow-2xs">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                    Proposed Changes ({msg.actions.length})
                  </div>
                  <ul className="space-y-1 text-xs font-semibold text-slate-800">
                    {msg.actions.map((act, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-emerald-600 mt-0.5">•</span>
                        <span>{act.summary}</span>
                      </li>
                    ))}
                  </ul>
                  {msg.applied ? (
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-700 pt-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Applied & Saved to Store</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleApplyMessageActions(msg.id, msg.actions!)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{saving ? 'Saving...' : 'Apply & Save Store'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {thinking && (
          <div className="text-xs text-slate-500 font-semibold animate-pulse">
            Understanding store request…
          </div>
        )}
        {errorMsg && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Input + Mic Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendToAssistant({ text: input });
        }}
        className="p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={handleMicToggle}
          disabled={thinking}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all cursor-pointer ${
            isListening || isRecordingAudio
              ? 'bg-rose-600 text-white animate-pulse shadow-md shadow-rose-500/30'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
          }`}
          aria-label={isListening || isRecordingAudio ? 'Stop listening' : 'Speak command'}
          title={isListening || isRecordingAudio ? 'Tap to stop' : 'Tap to speak'}
        >
          {isListening || isRecordingAudio ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            isListening
              ? 'Listening… speak now'
              : isRecordingAudio
              ? 'Recording audio… tap mic to send'
              : 'Speak or type e.g. "Change brownie price to 350"'
          }
          className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />

        <button
          type="submit"
          disabled={thinking || !input.trim()}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white px-3.5 text-xs font-extrabold cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
