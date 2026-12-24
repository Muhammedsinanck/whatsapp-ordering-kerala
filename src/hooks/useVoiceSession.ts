'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeRequiredSilenceMs,
  computeVadThresholds,
  MAX_TURN_MS
} from '@/lib/voice-endpointing';

/**
 * Hands-free voice session for the seller assistant.
 *
 * One owner for every voice concern, so the chat component only deals with finished utterances:
 *  - Microphone + Web Audio VAD with an ADAPTIVE noise floor (works in quiet rooms and noisy shops).
 *  - SpeechRecognition (instant text) with a generation guard so late events from an old recognizer can never
 *    re-send an utterance (the cause of "my voice appears twice").
 *  - MediaRecorder audio as a fallback sent to the model when browser recognition is unsure (e.g. Malayalam).
 *  - Utterance de-duplication, echo-safe speech output (sentence chunks, voice matching, barge-in).
 *
 * State machine: off -> listening <-> hearing -> (utterance emitted -> listening again) ; speaking pauses capture.
 */

interface RecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript?: string; confidence?: number };
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<RecognitionResultLike> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export interface VoiceUtterance {
  text: string;
  audio?: { base64: string; mimeType: string };
}

export interface VoiceSessionOptions {
  /** BCP-47 tag used for recognition and speech output, e.g. "en-IN", "ml-IN". */
  languageTag: string;
  /** Always attach recorded audio for Gemini native multilingual transcription (e.g. non-English or mixed speech). */
  alwaysAttachAudio?: boolean;
  replyEnabled: boolean;
  onUtterance: (utterance: VoiceUtterance) => void;
  /** Fired once per turn when the seller starts talking (used to interrupt in-flight work). */
  onSpeechStart: () => void;
  onError: (friendlyMessage: string, detail?: string) => void;
}

const IDLE_RESET_MS = 45_000;
const DEDUPE_WINDOW_MS = 7000;
const POST_EMIT_IGNORE_MS = 350;
const POST_TTS_COOLDOWN_MS = 220;
const BARGE_IN_GRACE_MS = 950;
const VAD_INTERVAL_MS = 50;
const LOW_CONFIDENCE = 0.88;
const GATE_OPEN_GAIN = 1.0;
const GATE_IDLE_GAIN = 0.32; // -10dB: cuts distant background voices by ~90% power while preserving first-syllable onsets
const GATE_HANGOVER_MS = 420;

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : '');
    };
    reader.onerror = () => reject(new Error('Could not read audio recording.'));
    reader.readAsDataURL(blob);
  });
}

/** Removes things that sound terrible when read aloud (links, markdown, emoji, bullet glyphs). */
export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/https?:\/\/[^\s]+/g, 'your store link')
    .replace(/[*_`#>~]/g, '')
    .replace(/[\u2022\u25CF\u25AA]/g, ',')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSentences(text: string): string[] {
  const parts = text.match(/[^.!?\n\u0964]+[.!?\u0964]?/g) || [text];
  const chunks: string[] = [];
  let buffer = '';
  for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
    if ((buffer + ' ' + part).length > 180 && buffer) {
      chunks.push(buffer);
      buffer = part;
    } else {
      buffer = buffer ? `${buffer} ${part}` : part;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

export function useVoiceSession(options: VoiceSessionOptions) {
  const optsRef = useRef(options);
  optsRef.current = options;

  const [isMicOn, setIsMicOn] = useState(false);
  const [hearingSpeech, setHearingSpeech] = useState(false);
  const [holdingForMore, setHoldingForMore] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');

  const micOnRef = useRef(false);
  const speakingRef = useRef(false);
  const lockedRef = useRef(false); // true while a turn is being finalized or we are speaking
  const streamRef = useRef<MediaStream | null>(null);
  const processedStreamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const voiceGateRef = useRef<GainNode | null>(null);
  const vadRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const discardRef = useRef(false);

  const recRef = useRef<BrowserSpeechRecognition | null>(null);
  const recGenRef = useRef(0);
  const committedRef = useRef('');
  const transcriptRef = useRef('');
  const confidencesRef = useRef<number[]>([]);

  const hasSpokenRef = useRef(false);
  const speechStartFiredRef = useRef(false);
  const lastSpeechTsRef = useRef(0);
  const turnStartRef = useRef(0);
  const speechFramesRef = useRef(0);
  const foregroundFramesRef = useRef(0);
  const turnPeakRmsRef = useRef(0);
  const confirmFramesRef = useRef(0);
  const bargeFramesRef = useRef(0);
  const noiseFloorRef = useRef(0.008);
  const speechBandFloorRef = useRef(0.025);
  const primarySpeakerRmsRef = useRef(0); // Adaptive near-field peak loudness of the main speaker
  const lastNearFieldTsRef = useRef(0);
  const gateOpenUntilRef = useRef(0);
  const ignoreResultsUntilRef = useRef(0);
  const lastEmittedRef = useRef<{ norm: string; ts: number }>({ norm: '', ts: 0 });

  const speakIdRef = useRef(0);
  const speakQueueGenRef = useRef(0);
  const pendingSpeaksRef = useRef(0);
  const speechQueueRef = useRef<Promise<void>>(Promise.resolve());
  const speakStartTsRef = useRef(0);
  const speakDoneRef = useRef<(() => void) | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const voicesCacheRef = useRef<SpeechSynthesisVoice[]>([]);
  const neuralTtsDownUntilRef = useRef(0);
  const beginTurnRef = useRef<() => void>(() => {});
  const finalizeRef = useRef<() => void>(() => {});

  const stopActiveAudio = useCallback(() => {
    if (ttsAbortRef.current) {
      try {
        ttsAbortRef.current.abort();
      } catch {
        // ignore abort error
      }
      ttsAbortRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
        audioElRef.current.pause();
        audioElRef.current.removeAttribute('src');
        audioElRef.current.load();
      } catch {
        // ignore audio cleanup errors
      }
      audioElRef.current = null;
    }
    if (audioUrlRef.current) {
      try {
        URL.revokeObjectURL(audioUrlRef.current);
      } catch {
        // ignore
      }
      audioUrlRef.current = null;
    }
  }, []);

  // Pre-warm browser SpeechSynthesis voices so fallback voice selection is instant on first turn
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      try {
        const list = window.speechSynthesis.getVoices();
        if (list.length > 0) voicesCacheRef.current = list;
      } catch {
        // ignore
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  const playEarcon = useCallback((kind: 'ready' | 'sent') => {
    if (!optsRef.current.replyEnabled || speakingRef.current) return;
    const ctx = ctxRef.current;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      if (kind === 'ready') {
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.085);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.022, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
      } else {
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(480, now + 0.06);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.018, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.075);
      }
    } catch {
      // Earcons are purely optional feedback
    }
  }, []);

  // ---------------------------------------------------------------- recognition
  const stopRecognition = useCallback(() => {
    recGenRef.current += 1; // invalidates every handler of the old recognizer
    const rec = recRef.current;
    recRef.current = null;
    if (!rec) return;
    rec.onresult = null;
    rec.onend = null;
    rec.onerror = null;
    try {
      (rec.abort || rec.stop).call(rec);
    } catch {
      // ignore
    }
  }, []);

  const startRecognition = useCallback(() => {
    const Ctor =
      typeof window !== 'undefined'
        ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
        : null;
    if (typeof Ctor !== 'function' || recRef.current) return;

    const gen = ++recGenRef.current;
    try {
      const rec = new (Ctor as new () => BrowserSpeechRecognition)();
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.lang = optsRef.current.languageTag || 'en-IN';

      rec.onresult = (ev) => {
        if (gen !== recGenRef.current || lockedRef.current || Date.now() < ignoreResultsUntilRef.current) return;
        let combined = committedRef.current;
        const confs: number[] = [];
        for (let i = 0; i < ev.results.length; i++) {
          const alt = ev.results[i]?.[0];
          if (alt?.transcript) combined += (combined ? ' ' : '') + alt.transcript.trim();
          if (ev.results[i]?.isFinal && typeof alt?.confidence === 'number' && alt.confidence > 0) {
            confs.push(alt.confidence);
          }
        }
        const clean = combined.trim();
        if (!clean || clean === transcriptRef.current) return;
        // Foreground speaker filter: ignore browser SpeechRecognition text triggered solely by distant background voices
        if (analyserRef.current && !hasSpokenRef.current && Date.now() - lastNearFieldTsRef.current > 1250) {
          return;
        }
        transcriptRef.current = clean;
        confidencesRef.current = confs;
        setLiveTranscript(clean);
        markSpeech(clean.length >= 4);
      };
      rec.onerror = () => {};
      rec.onend = () => {
        if (gen !== recGenRef.current) return;
        // Browsers end continuous recognition on their own (silence / time limit): keep the turn alive
        recRef.current = null;
        committedRef.current = transcriptRef.current;
        if (micOnRef.current && !lockedRef.current) setTimeout(() => startRecognition(), 150);
      };
      rec.start();
      recRef.current = rec;
    } catch {
      recRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------------- turn lifecycle
  const markSpeech = (fireInterrupt = false) => {
    const now = Date.now();
    if (!hasSpokenRef.current) {
      turnStartRef.current = now;
    }
    hasSpokenRef.current = true;
    lastSpeechTsRef.current = now;
    setHoldingForMore(false);
    setHearingSpeech(true);
    if (fireInterrupt && !speechStartFiredRef.current) {
      speechStartFiredRef.current = true;
      optsRef.current.onSpeechStart();
    }
  };

  const stopRecorder = useCallback((discard: boolean) => {
    discardRef.current = discard;
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  const resetTurnState = () => {
    hasSpokenRef.current = false;
    speechStartFiredRef.current = false;
    confirmFramesRef.current = 0;
    speechFramesRef.current = 0;
    foregroundFramesRef.current = 0;
    turnPeakRmsRef.current = 0;
    committedRef.current = '';
    transcriptRef.current = '';
    confidencesRef.current = [];
    lastSpeechTsRef.current = Date.now();
    turnStartRef.current = Date.now();
    setLiveTranscript('');
    setHearingSpeech(false);
    setHoldingForMore(false);
  };

  const emit = useCallback((utterance: VoiceUtterance) => {
    const norm = normalize(utterance.text);
    const last = lastEmittedRef.current;
    const now = Date.now();
    // Same words again within a few seconds is an echo/late recognizer event, not a new request
    if (norm && norm === last.norm && now - last.ts < DEDUPE_WINDOW_MS) return;
    if (norm) lastEmittedRef.current = { norm, ts: now };
    ignoreResultsUntilRef.current = now + POST_EMIT_IGNORE_MS;
    playEarcon('sent');
    optsRef.current.onUtterance(utterance);
  }, [playEarcon]);

  /** Unlock and start the next turn. Called only after a turn is fully handled, so state can never double-fire. */
  const cycle = () => {
    if (!micOnRef.current || speakingRef.current) return;
    lockedRef.current = false;
    beginTurnRef.current();
  };

  const beginTurn = useCallback(() => {
    if (!micOnRef.current || lockedRef.current || speakingRef.current || pendingSpeaksRef.current > 0 || !streamRef.current) return;
    if (recorderRef.current && recorderRef.current.state === 'recording') return;

    resetTurnState();
    discardRef.current = false;
    startRecognition();

    if (typeof MediaRecorder === 'undefined') return;
    try {
      const preferred = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      // Prefer the high-passed, noise-gated, speech-leveled stream for cleaner transcription & smaller uploads
      const recStream = processedStreamRef.current || streamRef.current;
      const recorderOptions: MediaRecorderOptions = preferred
        ? { mimeType: preferred, audioBitsPerSecond: 32_000 }
        : { audioBitsPerSecond: 32_000 };
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(recStream, recorderOptions);
      } catch {
        recorder = preferred ? new MediaRecorder(recStream, { mimeType: preferred }) : new MediaRecorder(recStream);
      }
      const mine: Blob[] = [];
      chunksRef.current = mine;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) mine.push(ev.data);
      };
      recorder.onstop = async () => {
        const shouldDiscard = discardRef.current;
        const mimeType = recorder.mimeType || 'audio/webm';
        const hint = transcriptRef.current.trim();
        const confs = confidencesRef.current;
        const frames = speechFramesRef.current;
        const fgFrames = foregroundFramesRef.current;
        const turnPeak = turnPeakRmsRef.current;
        const blob = new Blob(mine, { type: mimeType });
        // Unknown/missing browser STT confidence (common on mobile & non-English speech) MUST be treated as 0 (low),
        // never 1 — otherwise garbled browser text skips Gemini native audio transcription.
        const avgConf = confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : 0;

        if (shouldDiscard) {
          cycle();
          return;
        }
        // Noise / click / room hum / faint distant background chatter: discard silently
        const { startThreshold } = computeVadThresholds(noiseFloorRef.current);
        const primaryFloor =
          primarySpeakerRmsRef.current > 0.035
            ? Math.max(startThreshold, Math.min(0.062, primarySpeakerRmsRef.current * 0.38))
            : startThreshold;
        const likelyBackgroundOnly =
          fgFrames < 3 && turnPeak < primaryFloor * 0.88 && hint.length < 4;
        if (
          likelyBackgroundOnly ||
          (blob.size < 600 && hint.length < 2) ||
          (hint.length < 2 && (frames < 6 || blob.size < 1800))
        ) {
          stopRecognition();
          cycle();
          return;
        }

        // Adapt primary speaker reference loudness from confirmed foreground speech
        if (fgFrames >= 3 && turnPeak >= startThreshold * 1.1) {
          primarySpeakerRmsRef.current = primarySpeakerRmsRef.current
            ? primarySpeakerRmsRef.current * 0.72 + turnPeak * 0.28
            : turnPeak;
        }

        // lockedRef stays true until the whole turn is handled, so the VAD cannot re-finalize it
        stopRecognition();
        // Default to audio-first server STT (gemini-3.5-transcribe / Whisper) whenever MediaRecorder captured real audio,
        // so browser SpeechRecognition is only a live preview caption and never corrupts Indian English / regional speech.
        const preferServerAudio = optsRef.current.alwaysAttachAudio !== false;
        const nonEnglishTag = !(optsRef.current.languageTag || 'en-IN').toLowerCase().startsWith('en');
        const needsAudio =
          preferServerAudio ||
          nonEnglishTag ||
          hint.length < 3 ||
          avgConf < LOW_CONFIDENCE;
        let audio: VoiceUtterance['audio'];
        if (needsAudio && blob.size >= 1100) {
          try {
            const base64 = await blobToBase64(blob);
            if (base64) audio = { base64, mimeType };
          } catch {
            // fall back to text only
          }
        }
        if (hint.length >= 3 || audio) emit({ text: hint, audio });
        cycle();
      };
      recorderRef.current = recorder;
      recorder.start(200);
    } catch {
      // Recording is optional: recognition still works
    }
  }, [emit, startRecognition, stopRecognition]);
  beginTurnRef.current = beginTurn;

  const finalizeTurn = useCallback(() => {
    if (lockedRef.current) return;
    lockedRef.current = true;
    setHoldingForMore(false);
    setAudioLevel(0);

    if (recorderRef.current && recorderRef.current.state === 'recording') {
      stopRecorder(false); // onstop emits the utterance
      return;
    }
    // No recorder available: emit what recognition heard
    const hint = transcriptRef.current.trim();
    stopRecognition();
    if (hint.length >= 3) emit({ text: hint });
    cycle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emit, stopRecognition, stopRecorder]);
  finalizeRef.current = finalizeTurn;

  // ---------------------------------------------------------------- speech output
  const cancelSpeech = useCallback(() => {
    speakQueueGenRef.current += 1;
    speakIdRef.current += 1;
    pendingSpeaksRef.current = 0;
    stopActiveAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    const done = speakDoneRef.current;
    speakDoneRef.current = null;
    speakingRef.current = false;
    lockedRef.current = false;
    setIsSpeaking(false);
    done?.();
  }, [stopActiveAudio]);

  const pickVoice = (lang: string): SpeechSynthesisVoice | null => {
    const live = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis.getVoices() : [];
    const voices = live.length > 0 ? live : voicesCacheRef.current;
    if (!voices.length) return null;
    const targetLower = lang.toLowerCase();
    const base = targetLower.split('-')[0];
    const exact = voices.filter((v) => v.lang.toLowerCase() === targetLower);
    const loose = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
    const pool = exact.length ? exact : loose.length ? loose : voices;

    const scoreVoice = (v: SpeechSynthesisVoice): number => {
      const name = v.name.toLowerCase();
      let score = 0;
      if (v.lang.toLowerCase() === targetLower) score += 18;
      if (/natural|neural|online/i.test(name)) score += 60;
      if (/google/i.test(name)) score += 45;
      if (/enhanced|premium|siri|neerja|swara|sobhana|veena|lekha|heera|ava|aria|jenny|samantha|karen|moira|tessa/i.test(name)) {
        score += 35;
      }
      if (/female|woman|girl|neerja|swara|sobhana|veena|lekha|heera|ava|aria|jenny|zira|samantha|sara/i.test(name)) {
        score += 18;
      }
      if (/espeak|festival|mbrola|flite/i.test(name)) score -= 45;
      return score;
    };

    return [...pool].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || null;
  };

  const speakSingleUtterance = useCallback(
    (
      cleaned: string,
      queueGen: number,
      opts?: { localOnly?: boolean; customApiKey?: string }
    ): Promise<void> => {
      if (
        queueGen !== speakQueueGenRef.current ||
        typeof window === 'undefined' ||
        !optsRef.current.replyEnabled
      ) {
        return Promise.resolve();
      }
      const myId = ++speakIdRef.current;
      speakStartTsRef.current = Date.now();
      lockedRef.current = true;
      speakingRef.current = true;
      setIsSpeaking(true);
      stopRecognition();
      stopRecorder(true);
      resetTurnState();

      const hasMalayalam = /[\u0D00-\u0D7F]/.test(cleaned);
      const hasHindi = /[\u0900-\u097F]/.test(cleaned);
      const hasArabic = /[\u0600-\u06FF]/.test(cleaned);
      const lang = hasMalayalam
        ? 'ml-IN'
        : hasHindi
        ? 'hi-IN'
        : hasArabic
        ? 'ar-AE'
        : optsRef.current.languageTag.startsWith('en')
        ? optsRef.current.languageTag
        : 'en-IN';
      const chunks = splitSentences(cleaned);

      return new Promise<void>((resolve) => {
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          clearTimeout(safety);
          stopActiveAudio();
          if (speakIdRef.current !== myId) {
            resolve();
            return;
          }
          speakDoneRef.current = null;
          // Only drop speaking state & re-arm the mic when no further queued utterances remain
          if (pendingSpeaksRef.current <= 1) {
            speakingRef.current = false;
            lockedRef.current = false;
            ignoreResultsUntilRef.current = Date.now() + POST_TTS_COOLDOWN_MS;
            setIsSpeaking(false);
            if (micOnRef.current) setTimeout(() => beginTurnRef.current(), POST_TTS_COOLDOWN_MS);
          }
          resolve();
        };
        speakDoneRef.current = finish;
        const estMs = Math.min(52_000, Math.max(4500, cleaned.split(/\s+/).length * 500 + 8500));
        const safety = setTimeout(finish, estMs);

        const speakWithBrowserFallback = () => {
          if (
            finished ||
            speakIdRef.current !== myId ||
            queueGen !== speakQueueGenRef.current ||
            !('speechSynthesis' in window)
          ) {
            finish();
            return;
          }
          const voice = pickVoice(lang);
          const speakChunk = (i: number) => {
            if (finished || speakIdRef.current !== myId || queueGen !== speakQueueGenRef.current || i >= chunks.length) {
              finish();
              return;
            }
            const u = new SpeechSynthesisUtterance(chunks[i]);
            u.lang = voice?.lang || lang;
            if (voice) u.voice = voice;
            u.rate = 1.03;
            u.pitch = 1.06;
            u.onend = () => speakChunk(i + 1);
            u.onerror = () => finish();
            window.speechSynthesis.speak(u);
          };
          speakChunk(0);
        };

        const runNeuralTts = async () => {
          if (opts?.localOnly || (!opts?.customApiKey && Date.now() < neuralTtsDownUntilRef.current)) {
            speakWithBrowserFallback();
            return;
          }
          const controller = new AbortController();
          ttsAbortRef.current = controller;
          const fetchTimer = setTimeout(() => controller.abort(), 10_500);
          try {
            const res = await fetch('/api/ai/tts', {
              method: 'POST',
              credentials: 'include',
              signal: controller.signal,
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: cleaned,
                lang,
                customApiKey: opts?.customApiKey || undefined
              })
            });
            clearTimeout(fetchTimer);
            if (finished || speakIdRef.current !== myId || queueGen !== speakQueueGenRef.current) {
              finish();
              return;
            }
            if (!res.ok) {
              const retryHeader = Number(res.headers.get('retry-after') || '0');
              const cooldownMs =
                res.status === 429
                  ? Math.max(60_000, (Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : 180) * 1000)
                  : res.status === 401
                  ? 8_000
                  : 45_000;
              if (!opts?.customApiKey) {
                neuralTtsDownUntilRef.current = Date.now() + cooldownMs;
              }
              speakWithBrowserFallback();
              return;
            }
            const blob = await res.blob();
            if (finished || speakIdRef.current !== myId || queueGen !== speakQueueGenRef.current || blob.size < 128) {
              if (blob.size < 128 && !finished) speakWithBrowserFallback();
              else finish();
              return;
            }
            const url = URL.createObjectURL(blob);
            audioUrlRef.current = url;
            const audio = new Audio(url);
            audioElRef.current = audio;
            audio.onended = () => finish();
            audio.onerror = () => {
              stopActiveAudio();
              speakWithBrowserFallback();
            };
            try {
              await audio.play();
            } catch {
              // Autoplay blocked or unsupported — cleanly fall back to browser SpeechSynthesis
              stopActiveAudio();
              speakWithBrowserFallback();
            }
          } catch {
            clearTimeout(fetchTimer);
            if (finished || speakIdRef.current !== myId || queueGen !== speakQueueGenRef.current) {
              finish();
              return;
            }
            speakWithBrowserFallback();
          }
        };

        void runNeuralTts();
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stopActiveAudio, stopRecognition, stopRecorder]
  );

  /**
   * Speaks text sequentially by default so Asha always finishes what she started telling
   * the seller before moving to the next utterance or step. Pass `{ interrupt: true }` only
   * when an explicit user override should stop the current utterance.
   */
  const speak = useCallback(
    (
      text: string,
      opts?: { interrupt?: boolean; localOnly?: boolean; customApiKey?: string }
    ): Promise<void> => {
      if (typeof window === 'undefined' || !optsRef.current.replyEnabled) {
        return Promise.resolve();
      }
      const cleaned = cleanTextForSpeech(text);
      if (!cleaned) return Promise.resolve();

      if (opts?.interrupt) {
        cancelSpeech();
      }
      const queueGen = speakQueueGenRef.current;
      pendingSpeaksRef.current += 1;

      const nextPromise = speechQueueRef.current
        .catch(() => {})
        .then(() =>
          speakSingleUtterance(cleaned, queueGen, {
            localOnly: opts?.localOnly,
            customApiKey: opts?.customApiKey
          })
        )
        .finally(() => {
          pendingSpeaksRef.current = Math.max(0, pendingSpeaksRef.current - 1);
          if (pendingSpeaksRef.current === 0 && speakingRef.current) {
            speakingRef.current = false;
            lockedRef.current = false;
            setIsSpeaking(false);
            if (micOnRef.current) setTimeout(() => beginTurnRef.current(), POST_TTS_COOLDOWN_MS);
          }
        });
      speechQueueRef.current = nextPromise;
      return nextPromise;
    },
    [cancelSpeech, speakSingleUtterance]
  );

  const waitForSpeechIdle = useCallback((): Promise<void> => {
    return speechQueueRef.current.catch(() => {});
  }, []);

  // ---------------------------------------------------------------- mic + VAD
  const teardown = useCallback(() => {
    micOnRef.current = false;
    lockedRef.current = false;
    if (vadRef.current) {
      clearInterval(vadRef.current);
      vadRef.current = null;
    }
    stopRecognition();
    stopRecorder(true);
    stopActiveAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    speakQueueGenRef.current += 1;
    speakIdRef.current += 1;
    pendingSpeaksRef.current = 0;
    speakDoneRef.current?.();
    speakDoneRef.current = null;
    speakingRef.current = false;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    processedStreamRef.current?.getTracks().forEach((t) => t.stop());
    processedStreamRef.current = null;
    voiceGateRef.current = null;
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    analyserRef.current = null;
    primarySpeakerRmsRef.current = 0;
    setIsMicOn(false);
    setIsSpeaking(false);
    setHearingSpeech(false);
    setHoldingForMore(false);
    setAudioLevel(0);
    setLiveTranscript('');
    transcriptRef.current = '';
    committedRef.current = '';
    hasSpokenRef.current = false;
  }, [stopActiveAudio, stopRecognition, stopRecorder]);

  const start = useCallback(async () => {
    if (micOnRef.current) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      optsRef.current.onError('Microphone recording is not supported in this browser. You can type below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
      });
      streamRef.current = stream;
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);

      // High-pass filter at 85Hz removes AC/fan/traffic rumble and mic handling thumps before VAD and encoding
      const highPass = ctx.createBiquadFilter();
      highPass.type = 'highpass';
      highPass.frequency.value = 85;
      highPass.Q.value = 0.7;

      // Analyser taps the UNCOMPRESSED high-passed signal so VAD sees true physical proximity
      // between the close primary speaker and distant background voices
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.35;

      // Soft foreground voice gate attenuates distant background chatter by ~10dB during silence/chatter
      // and snaps open in 8ms on foreground speech, followed by gentle leveling ONLY on the gated foreground voice
      const voiceGate = ctx.createGain();
      voiceGate.gain.value = GATE_IDLE_GAIN;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -24;
      compressor.knee.value = 18;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.15;

      source.connect(highPass);
      highPass.connect(analyser);
      highPass.connect(voiceGate);
      voiceGate.connect(compressor);

      if (typeof ctx.createMediaStreamDestination === 'function') {
        const dest = ctx.createMediaStreamDestination();
        compressor.connect(dest);
        processedStreamRef.current = dest.stream;
      } else {
        processedStreamRef.current = null;
      }

      ctxRef.current = ctx;
      analyserRef.current = analyser;
      voiceGateRef.current = voiceGate;

      // Stop cleanly if the OS/browser revokes the mic (unplugged headset, permission change)
      stream.getAudioTracks().forEach((track) => {
        track.onended = () => {
          if (micOnRef.current) {
            teardown();
            optsRef.current.onError('The microphone was disconnected. Tap the mic to start again.');
          }
        };
      });

      micOnRef.current = true;
      noiseFloorRef.current = 0.008;
      speechBandFloorRef.current = 0.025;
      primarySpeakerRmsRef.current = 0;
      setIsMicOn(true);
      playEarcon('ready');

      const samples = new Uint8Array(analyser.fftSize);
      const freqBins = new Uint8Array(analyser.frequencyBinCount);
      const binHz = ctx.sampleRate / analyser.fftSize;
      const speechLowBin = Math.max(1, Math.floor(300 / binHz));
      const speechHighBin = Math.min(freqBins.length - 1, Math.ceil(3400 / binHz));
      const speechBinCount = Math.max(1, speechHighBin - speechLowBin + 1);

      vadRef.current = setInterval(() => {
        const node = analyserRef.current;
        if (!micOnRef.current || !node) return;
        node.getByteTimeDomainData(samples);
        let sumSq = 0;
        for (let i = 0; i < samples.length; i++) {
          const n = (samples[i] - 128) / 128;
          sumSq += n * n;
        }
        const rms = Math.sqrt(sumSq / samples.length);

        // Compute human voice-band energy (300Hz–3400Hz) so non-speech rumbles & distant hum don't trigger VAD
        node.getByteFrequencyData(freqBins);
        let bandSum = 0;
        for (let b = speechLowBin; b <= speechHighBin; b++) {
          bandSum += freqBins[b];
        }
        const speechBand = bandSum / (speechBinCount * 255);

        const { startThreshold, continueThreshold } = computeVadThresholds(noiseFloorRef.current);
        // Primary-speaker dominance floor: once we learn the close speaker's loudness, require new turns
        // to be near-field foreground speech (~38% of primary speaker peak, capped so soft speech still works)
        const primaryFloor =
          primarySpeakerRmsRef.current > 0.035
            ? Math.max(startThreshold, Math.min(0.062, primarySpeakerRmsRef.current * 0.38))
            : startThreshold;
        const speechBandThreshold = Math.max(0.042, speechBandFloorRef.current * 1.42);
        const hasVoiceBand = speechBand >= speechBandThreshold;

        // Echo-safe barge-in: Asha finishes what she is saying unless the close primary speaker
        // talks loudly and continuously for ~350ms past the grace period (never triggered by speaker echo/background)
        if (speakingRef.current) {
          const pastGrace = Date.now() - speakStartTsRef.current >= BARGE_IN_GRACE_MS;
          const bargeRmsThreshold = Math.max(startThreshold * 3.8, primarySpeakerRmsRef.current * 0.85, 0.085);
          if (pastGrace && rms > bargeRmsThreshold && speechBand > Math.max(0.08, speechBandFloorRef.current * 2.4)) {
            bargeFramesRef.current += 1;
            if (bargeFramesRef.current >= 7) {
              bargeFramesRef.current = 0;
              cancelSpeech();
              ignoreResultsUntilRef.current = 0;
              beginTurnRef.current();
            }
          } else {
            bargeFramesRef.current = 0;
          }
          setAudioLevel(0);
          return;
        }
        if (lockedRef.current) return;

        const now = Date.now();
        if (now < ignoreResultsUntilRef.current) {
          setAudioLevel(0);
          return;
        }

        // Slowly decay primary-speaker reference while idle (~60s half-life) so a softer speaker can take over naturally
        if (!hasSpokenRef.current && primarySpeakerRmsRef.current > 0.035) {
          primarySpeakerRmsRef.current *= 0.9994;
        }

        // Drive soft foreground voice gate (fast 8ms open on near-field speech, gentle 420ms hangover close)
        const isForegroundEnergy = rms > primaryFloor * 0.85 && hasVoiceBand;
        if (isForegroundEnergy) {
          lastNearFieldTsRef.current = now;
          gateOpenUntilRef.current = now + GATE_HANGOVER_MS;
        }
        const gateNode = voiceGateRef.current;
        const audioCtx = ctxRef.current;
        if (gateNode && audioCtx) {
          const wantOpen = hasSpokenRef.current || now <= gateOpenUntilRef.current;
          gateNode.gain.setTargetAtTime(
            wantOpen ? GATE_OPEN_GAIN : GATE_IDLE_GAIN,
            audioCtx.currentTime,
            wantOpen ? 0.008 : 0.11
          );
        }

        setAudioLevel(Math.min(1, rms * 9));

        // Dual-threshold near-field hysteresis:
        // - Starting a turn requires BOTH foreground RMS above primaryFloor AND human speech-band energy
        // - Continuing an already-started turn uses softer continueThreshold so trailing words are never clipped
        const isForegroundStart = rms > primaryFloor && hasVoiceBand;
        const isContinueVoice =
          hasSpokenRef.current &&
          (rms > Math.max(continueThreshold, primaryFloor * 0.58) || (rms > continueThreshold && hasVoiceBand));

        // Require sustained foreground speech (~150ms / 3 frames, or immediate very strong onset)
        // before confirming a spoken turn so brief clicks/taps/background blips never trigger "Listening…" loops
        const veryStrongOnset = isForegroundStart && rms > Math.max(primaryFloor * 1.75, 0.055);
        if (isForegroundStart || isContinueVoice) {
          confirmFramesRef.current += 1;
          speechFramesRef.current += 1;
          if (rms > turnPeakRmsRef.current) turnPeakRmsRef.current = rms;
          if (isForegroundStart) foregroundFramesRef.current += 1;
          if (veryStrongOnset || confirmFramesRef.current >= 3 || hasSpokenRef.current) {
            markSpeech(foregroundFramesRef.current >= 3 || confirmFramesRef.current >= 4);
          }
        } else {
          confirmFramesRef.current = 0;
          if (!hasSpokenRef.current) {
            // Track room noise & ambient background chatter floor only while primary speaker is silent
            noiseFloorRef.current = noiseFloorRef.current * 0.96 + rms * 0.04;
            speechBandFloorRef.current = speechBandFloorRef.current * 0.96 + speechBand * 0.04;
          }
        }

        const silenceElapsed = now - lastSpeechTsRef.current;
        const turnElapsed = now - turnStartRef.current;
        const { requiredMs: requiredSilence } = computeRequiredSilenceMs({
          transcript: transcriptRef.current,
          turnElapsedMs: turnElapsed
        });

        if (hasSpokenRef.current && silenceElapsed >= 650 && silenceElapsed < requiredSilence) {
          setHoldingForMore(true);
        }
        if (hasSpokenRef.current && (silenceElapsed >= requiredSilence || turnElapsed >= MAX_TURN_MS)) {
          finalizeRef.current();
          return;
        }
        // Only roll the idle buffer during genuine silence so we never clip a seller who just started speaking
        if (
          !hasSpokenRef.current &&
          rms < startThreshold * 0.7 &&
          now - turnStartRef.current >= IDLE_RESET_MS
        ) {
          turnStartRef.current = now;
          stopRecorder(true); // onstop(discard) starts the next turn
          stopRecognition();
        }
      }, VAD_INTERVAL_MS);

      beginTurn();
    } catch (err) {
      teardown();
      optsRef.current.onError(
        'Please allow microphone permission so Asha can hear your voice.',
        err instanceof Error ? `${err.name}: ${err.message}` : String(err)
      );
    }
  }, [beginTurn, cancelSpeech, playEarcon, stopRecognition, stopRecorder, teardown]);

  const toggle = useCallback(() => {
    if (micOnRef.current) teardown();
    else void start();
  }, [start, teardown]);

  /** Manually finish and send the current spoken turn immediately (for impatient users on long hold). */
  const sendNow = useCallback(() => {
    if (!micOnRef.current || lockedRef.current || !hasSpokenRef.current) return;
    finalizeRef.current();
  }, []);

  /** Re-arm listening after the chat finished handling an utterance without speaking back. */
  const resume = useCallback(() => {
    if (!micOnRef.current || speakingRef.current) return;
    lockedRef.current = false;
    setTimeout(() => beginTurnRef.current(), 100);
  }, []);

  // When the seller switches languages mid-session, immediately update the active recognizer's language
  useEffect(() => {
    if (!micOnRef.current || lockedRef.current || hasSpokenRef.current || !recRef.current) return;
    if (recRef.current.lang !== (options.languageTag || 'en-IN')) {
      stopRecognition();
      setTimeout(() => {
        if (micOnRef.current && !lockedRef.current) startRecognition();
      }, 120);
    }
  }, [options.languageTag, startRecognition, stopRecognition]);

  useEffect(() => () => teardown(), [teardown]);

  return {
    isMicOn,
    hearingSpeech,
    holdingForMore,
    isSpeaking,
    audioLevel,
    liveTranscript,
    micOnRef,
    speakingRef,
    start,
    stop: teardown,
    toggle,
    speak,
    waitForSpeechIdle,
    cancelSpeech,
    sendNow,
    resume
  };
}
