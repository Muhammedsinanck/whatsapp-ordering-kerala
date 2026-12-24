'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AI_CURSOR_CANCEL_EVENT,
  AI_CURSOR_EVENT,
  type AiCursorEventDetail,
  type AiCursorKind
} from '@/lib/ai-cursor';

interface Ring {
  top: number;
  left: number;
  width: number;
  height: number;
}

const KIND_STYLES: Record<AiCursorKind, { ring: string; chip: string; pulse: string }> = {
  click: {
    ring: 'border-amber-400 shadow-[0_0_0_6px_rgba(251,191,36,0.28)]',
    chip: 'bg-slate-900 text-white border border-amber-400/50',
    pulse: 'bg-amber-300/45 border-amber-200'
  },
  busy: {
    ring: 'border-emerald-400 shadow-[0_0_0_6px_rgba(52,211,153,0.28)]',
    chip: 'bg-emerald-700 text-white border border-emerald-300/50',
    pulse: 'bg-emerald-300/45 border-emerald-200'
  },
  success: {
    ring: 'border-emerald-500 shadow-[0_0_0_6px_rgba(16,185,129,0.3)]',
    chip: 'bg-emerald-600 text-white border border-emerald-200/60',
    pulse: 'bg-emerald-400/45 border-white'
  },
  danger: {
    ring: 'border-rose-500 shadow-[0_0_0_6px_rgba(244,63,94,0.3)]',
    chip: 'bg-rose-600 text-white border border-rose-200/60',
    pulse: 'bg-rose-400/45 border-white'
  }
};

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function isVisibleElement(el: Element | null): el is Element {
  if (!el || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/**
 * Renders the animated assistant mouse pointer + target highlight ring + click ripple.
 * Supports primary + fallback selectors, click press animation, and graceful fallback banner
 * when a step targets a screen transition so the seller can ALWAYS see what Asha is doing.
 */
export default function AiCursorOverlay() {
  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [ring, setRing] = useState<Ring | null>(null);
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<AiCursorKind>('click');
  const [clicking, setClicking] = useState(false);
  const [rippleKey, setRippleKey] = useState(0);
  const [reduced, setReduced] = useState(false);

  const queueRef = useRef<AiCursorEventDetail[]>([]);
  const runningRef = useRef(false);
  const cancelGenRef = useRef(0);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const trackRef = useRef<{ el: Element | null; raf: number }>({ el: null, raf: 0 });

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    setReduced(Boolean(mq?.matches));
  }, []);

  useEffect(() => {
    const stopTracking = () => {
      cancelAnimationFrame(trackRef.current.raf);
      trackRef.current.el = null;
    };

    const startTracking = (el: Element) => {
      stopTracking();
      trackRef.current.el = el;
      const tick = () => {
        const current = trackRef.current.el;
        if (!current || !current.isConnected) return;
        const r = current.getBoundingClientRect();
        setRing({ top: r.top - 6, left: r.left - 6, width: r.width + 12, height: r.height + 12 });
        trackRef.current.raf = requestAnimationFrame(tick);
      };
      tick();
    };

    const queryAny = (selectors: string[]): Element | null => {
      for (const sel of selectors) {
        if (!sel) continue;
        try {
          const el = document.querySelector(sel);
          if (isVisibleElement(el)) return el;
        } catch {
          // ignore invalid selector
        }
      }
      return null;
    };

    const waitForElement = async (
      selectors: string[],
      waitMs: number,
      gen: number
    ): Promise<Element | null> => {
      const immediate = queryAny(selectors);
      if (immediate) return immediate;
      const deadline = Date.now() + waitMs;
      while (Date.now() < deadline && gen === cancelGenRef.current) {
        await sleep(90);
        const found = queryAny(selectors);
        if (found) return found;
      }
      return null;
    };

    const play = async (step: AiCursorEventDetail, gen: number) => {
      const selectors = [step.selector, ...(step.fallbackSelectors || [])];
      const el = await waitForElement(selectors, step.waitMs ?? 3000, gen);
      if (gen !== cancelGenRef.current) {
        step.resolve();
        return;
      }

      if (!el && !step.showFallbackToast) {
        step.resolve();
        return;
      }

      let target: { x: number; y: number };
      if (el) {
        el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
        await sleep(reduced ? 40 : 180);
        if (gen !== cancelGenRef.current) {
          step.resolve();
          return;
        }
        const rect = el.getBoundingClientRect();
        target = {
          x: Math.max(24, Math.min(rect.left + rect.width * 0.52, window.innerWidth - 28)),
          y: Math.max(24, Math.min(rect.top + rect.height * 0.5, window.innerHeight - 28))
        };
      } else {
        target = {
          x: Math.round(window.innerWidth * 0.45),
          y: Math.min(130, Math.round(window.innerHeight * 0.2))
        };
      }

      setKind(step.kind || 'click');
      setLabel(step.label || '');
      setVisible(true);
      if (!lastPosRef.current) {
        const start = { x: 48, y: window.innerHeight - 68 };
        lastPosRef.current = start;
        setPos(start);
        await sleep(25);
      }
      setPos(target);
      lastPosRef.current = target;
      await sleep(reduced ? 40 : 340);
      if (gen !== cancelGenRef.current) {
        step.resolve();
        return;
      }

      if (el) startTracking(el);
      setClicking(true);
      setRippleKey((k) => k + 1);
      await sleep(180);
      setClicking(false);

      await sleep(Math.max(200, (step.holdMs ?? 1000) - 180));
      stopTracking();
      setRing(null);
      step.resolve();
    };

    const drain = async () => {
      if (runningRef.current) return;
      runningRef.current = true;
      const gen = cancelGenRef.current;
      while (queueRef.current.length > 0 && gen === cancelGenRef.current) {
        const next = queueRef.current.shift()!;
        await play(next, gen);
      }
      runningRef.current = false;
      await sleep(450);
      if (!runningRef.current && queueRef.current.length === 0) {
        setVisible(false);
        setLabel('');
        setRing(null);
        lastPosRef.current = null;
      }
    };

    const onCursor = (e: Event) => {
      const detail = (e as CustomEvent<AiCursorEventDetail>).detail;
      if (!detail?.selector) return;
      queueRef.current.push(detail);
      void drain();
    };

    const onCancel = () => {
      cancelGenRef.current += 1;
      for (const item of queueRef.current) item.resolve();
      queueRef.current = [];
      stopTracking();
      setRing(null);
      setVisible(false);
      setLabel('');
      setClicking(false);
      lastPosRef.current = null;
    };

    window.addEventListener(AI_CURSOR_EVENT, onCursor);
    window.addEventListener(AI_CURSOR_CANCEL_EVENT, onCancel);
    return () => {
      window.removeEventListener(AI_CURSOR_EVENT, onCursor);
      window.removeEventListener(AI_CURSOR_CANCEL_EVENT, onCancel);
      stopTracking();
    };
  }, [reduced]);

  if (!visible) return null;
  const styles = KIND_STYLES[kind];
  const flipLeft = typeof window !== 'undefined' && pos.x > window.innerWidth - 240;
  const flipUp = typeof window !== 'undefined' && pos.y > window.innerHeight - 108;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[90] overflow-hidden">
      {ring && (
        <div
          className={`absolute rounded-2xl border-[3px] transition-all duration-150 ${styles.ring}`}
          style={{ top: ring.top, left: ring.left, width: ring.width, height: ring.height }}
        />
      )}

      <div
        className="absolute top-0 left-0"
        style={{
          transform: `translate(${pos.x}px, ${pos.y}px)`,
          transition: reduced ? 'none' : 'transform 320ms cubic-bezier(0.22, 0.85, 0.28, 1)'
        }}
      >
        <span
          key={rippleKey}
          className={`absolute -left-5 -top-5 h-10 w-10 rounded-full border-2 animate-ping ${styles.pulse}`}
        />
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          className={`relative drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)] transition-transform duration-150 ${
            clicking ? 'scale-90 -rotate-6' : 'scale-100'
          }`}
        >
          <path
            d="M3 2l7.5 19 2.7-7.8L21 10.5 3 2z"
            fill="#0f172a"
            stroke="#ffffff"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
        {label && (
          <span
            className={`absolute ${flipLeft ? 'right-7' : 'left-7'} ${
              flipUp ? 'bottom-5' : 'top-5'
            } w-max max-w-[210px] sm:max-w-[260px] whitespace-normal rounded-xl px-3 py-1.5 text-[11px] font-extrabold leading-snug shadow-2xl ${styles.chip}`}
          >
            {label}
          </span>
        )}
      </div>
      <span className="sr-only" role="status" aria-live="polite">
        {label}
      </span>
    </div>
  );
}
