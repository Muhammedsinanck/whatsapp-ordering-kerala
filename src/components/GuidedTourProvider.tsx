'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronLeft, ChevronRight, Compass, SkipForward, Sparkles, X } from 'lucide-react';
import {
  chooseTourCardPlacement,
  resolveTourSteps,
  TOUR_CONTEXT_EVENT,
  type TourPageContext,
  type TourStep
} from '@/lib/guided-tour';
import { canAccessStoreAssistant } from '@/lib/accounts';
import { formatCopy, useLocalizedCopy } from '@/lib/i18n';
import { TOUR_UI_COPY } from '@/lib/v1-copy';
import TourModeButton from '@/components/TourModeButton';

interface GuidedTourContextValue {
  isActive: boolean;
  startTour: () => void;
  stopTour: () => void;
  toggleTour: () => void;
  currentStep: TourStep | null;
}

const GuidedTourContext = createContext<GuidedTourContextValue>({
  isActive: false,
  startTour: () => {},
  stopTour: () => {},
  toggleTour: () => {},
  currentStep: null
});

export function useGuidedTour(): GuidedTourContextValue {
  return useContext(GuidedTourContext);
}

interface HighlightBox {
  targetId: string;
  top: number;
  left: number;
  width: number;
  height: number;
}

interface ViewportMetrics {
  width: number;
  height: number;
  keyboardInset: number;
}

function isOnboardingPath(pathname: string): boolean {
  return pathname.startsWith('/onboarding') || pathname.startsWith('/signup');
}

function readViewportMetrics(): ViewportMetrics {
  if (typeof window === 'undefined') {
    return { width: 390, height: 844, keyboardInset: 0 };
  }
  const vv = window.visualViewport;
  const width = vv ? Math.round(vv.width) : window.innerWidth;
  const height = vv ? Math.round(vv.height) : window.innerHeight;
  const keyboardInset = vv ? Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop))) : 0;
  return { width, height, keyboardInset };
}

function findTargetElement(id: string): HTMLElement | null {
  if (id.endsWith('*')) {
    const prefix = id.slice(0, -1);
    const list = Array.from(document.querySelectorAll<HTMLElement>(`[data-ai-target^="${CSS.escape(prefix)}"]`));
    return (
      list.find((el) => {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        return (rect.width > 0 || rect.height > 0) && style.display !== 'none' && style.visibility !== 'hidden';
      }) || null
    );
  }
  return document.querySelector<HTMLElement>(`[data-ai-target="${CSS.escape(id)}"]`);
}

function measureVisibleTargets(targets: string[]): HighlightBox[] {
  if (typeof document === 'undefined') return [];
  const boxes: HighlightBox[] = [];
  for (const id of targets) {
    const el = findTargetElement(id);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) continue;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    boxes.push({
      targetId: id,
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height
    });
  }
  return boxes;
}

export function GuidedTourProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const { lang, isRTL, copy } = useLocalizedCopy(TOUR_UI_COPY);
  const [isActive, setIsActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [pageCtx, setPageCtx] = useState<Omit<TourPageContext, 'pathname'>>({});
  const [boxes, setBoxes] = useState<HighlightBox[]>([]);
  const [hasChatbotPill, setHasChatbotPill] = useState(false);
  const [viewport, setViewport] = useState<ViewportMetrics>({ width: 390, height: 844, keyboardInset: 0 });
  const prevCtxRef = useRef<Omit<TourPageContext, 'pathname'>>({});

  // Check allowlist session state so bottom-right Guide pill stacks cleanly with Ask Asha when shown
  useEffect(() => {
    let active = true;
    const refreshSession = () => {
      void fetch('/api/auth/session', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { user?: { email?: string } | null } | null) => {
          if (!active) return;
          setHasChatbotPill(canAccessStoreAssistant(data?.user?.email));
        })
        .catch(() => {
          if (active) setHasChatbotPill(false);
        });
    };
    refreshSession();
    window.addEventListener('auth-state-changed', refreshSession);
    return () => {
      active = false;
      window.removeEventListener('auth-state-changed', refreshSession);
    };
  }, []);

  useEffect(() => {
    const onContext = (e: Event) => {
      const detail = (e as CustomEvent<Partial<TourPageContext>>).detail;
      if (!detail) return;
      const prev = prevCtxRef.current;
      const merged = { ...prev, ...detail };
      const subStepChanged =
        merged.onboardingStep !== prev.onboardingStep ||
        merged.publishPhoneModalOpen !== prev.publishPhoneModalOpen ||
        merged.onboardingPublished !== prev.onboardingPublished ||
        merged.dashboardView !== prev.dashboardView;
      prevCtxRef.current = merged;
      setPageCtx(merged);
      if (subStepChanged) {
        setStepIndex(0);
      }
    };
    window.addEventListener(TOUR_CONTEXT_EVENT, onContext);
    return () => window.removeEventListener(TOUR_CONTEXT_EVENT, onContext);
  }, []);

  // Automatically enter Tour Mode whenever entering Store Creation (/onboarding or /signup)
  useEffect(() => {
    setStepIndex(0);
    prevCtxRef.current = {};
    setPageCtx({});
    setIsActive(isOnboardingPath(pathname));
  }, [pathname]);

  const allSteps = useMemo(
    () => resolveTourSteps({ pathname, ...pageCtx }, lang),
    [pathname, pageCtx, lang]
  );

  // Filter to steps that have at least one visible DOM target when tour is active
  const [visibleSteps, setVisibleSteps] = useState<TourStep[]>(allSteps);

  const recomputeBoxes = useCallback(() => {
    if (!isActive) {
      setBoxes([]);
      return;
    }
    setViewport(readViewportMetrics());
    const available = allSteps.filter((step) => measureVisibleTargets(step.targets).length > 0);
    const effective = available.length > 0 ? available : allSteps;
    setVisibleSteps(effective);
    const clampedIdx = Math.min(stepIndex, Math.max(0, effective.length - 1));
    const activeStep = effective[clampedIdx];
    if (!activeStep) {
      setBoxes([]);
      return;
    }
    const measured = measureVisibleTargets(activeStep.targets);
    setBoxes(measured);
  }, [isActive, allSteps, stepIndex]);

  useEffect(() => {
    if (!isActive) {
      setBoxes([]);
      return;
    }
    recomputeBoxes();
    const interval = setInterval(recomputeBoxes, 250);
    window.addEventListener('resize', recomputeBoxes);
    window.addEventListener('scroll', recomputeBoxes, true);
    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', recomputeBoxes);
      vv.addEventListener('scroll', recomputeBoxes);
    }
    return () => {
      clearInterval(interval);
      window.removeEventListener('resize', recomputeBoxes);
      window.removeEventListener('scroll', recomputeBoxes, true);
      if (vv) {
        vv.removeEventListener('resize', recomputeBoxes);
        vv.removeEventListener('scroll', recomputeBoxes);
      }
    };
  }, [isActive, recomputeBoxes]);

  const currentStep = isActive && visibleSteps.length > 0
    ? visibleSteps[Math.min(stepIndex, visibleSteps.length - 1)]
    : null;

  // Scroll primary target into view when step changes
  useEffect(() => {
    if (!isActive || !currentStep) return;
    const el = currentStep.targets.map(findTargetElement).find(Boolean);
    if (el) {
      const rect = el.getBoundingClientRect();
      const vp = readViewportMetrics();
      if (rect.top < 80 || rect.bottom > vp.height - 200) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [isActive, currentStep?.id]);

  // Auto-advance if user clicks a highlighted button with autoAdvanceOnClick
  useEffect(() => {
    if (!isActive || !currentStep?.autoAdvanceOnClick) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const hit = currentStep.targets.some((id) => {
        if (id.endsWith('*')) {
          const el = target.closest<HTMLElement>('[data-ai-target]');
          return Boolean(el?.dataset.aiTarget?.startsWith(id.slice(0, -1)));
        }
        return Boolean(target.closest(`[data-ai-target="${CSS.escape(id)}"]`));
      });
      if (hit) {
        setTimeout(() => {
          setStepIndex((prev) => (prev + 1 < visibleSteps.length ? prev + 1 : 0));
        }, 180);
      }
    };
    document.addEventListener('click', onDocClick, true);
    return () => document.removeEventListener('click', onDocClick, true);
  }, [isActive, currentStep, visibleSteps.length]);

  const startTour = useCallback(() => {
    setStepIndex(0);
    setIsActive(true);
  }, []);

  const stopTour = useCallback(() => {
    setIsActive(false);
    setBoxes([]);
  }, []);

  const toggleTour = useCallback(() => {
    setIsActive((prev) => {
      if (!prev) setStepIndex(0);
      return !prev;
    });
  }, []);

  const safeIdx = Math.min(stepIndex, Math.max(0, visibleSteps.length - 1));
  const isLastStep = safeIdx >= visibleSteps.length - 1;
  const placement = chooseTourCardPlacement(boxes, viewport.height);

  const hideFloatingLauncher =
    pathname.startsWith('/store/') ||
    (isOnboardingPath(pathname) && pageCtx.onboardingStep === 'review' && !pageCtx.onboardingPublished);

  const buttonBottomClass = hasChatbotPill
    ? 'bottom-[calc(max(1rem,env(safe-area-inset-bottom))+3.75rem)]'
    : 'bottom-[max(1rem,env(safe-area-inset-bottom))]';

  const value = useMemo(
    () => ({ isActive, startTour, stopTour, toggleTour, currentStep }),
    [isActive, startTour, stopTour, toggleTour, currentStep]
  );

  return (
    <GuidedTourContext.Provider value={value}>
      {children}

      {/* Floating bottom-right Guide helper button (yields to inline zone on storefront & preview) */}
      {!hideFloatingLauncher && <TourModeButton bottomClassName={buttonBottomClass} />}

      {isActive && (
        <>
          {/* Darkened backdrop with bright SVG cutout spotlighting active target(s) — skipped when keeping preview bright */}
          {!currentStep?.noBackdrop && (
            <svg
              aria-hidden="true"
              className="fixed inset-0 z-[68] h-full w-full pointer-events-none"
              width={viewport.width}
              height={viewport.height}
              viewBox={`0 0 ${viewport.width} ${viewport.height}`}
              preserveAspectRatio="none"
            >
              <defs>
                <mask id="kadalink-tour-spotlight-mask">
                  <rect x="0" y="0" width={viewport.width} height={viewport.height} fill="white" />
                  {boxes.map((box) => (
                    <rect
                      key={`cut-${box.targetId}`}
                      x={Math.max(2, box.left - 8)}
                      y={Math.max(2, box.top - 8)}
                      width={box.width + 16}
                      height={box.height + 16}
                      rx="16"
                      ry="16"
                      fill="black"
                    />
                  ))}
                </mask>
              </defs>
              <rect
                x="0"
                y="0"
                width={viewport.width}
                height={viewport.height}
                fill={boxes.length > 0 ? 'rgba(2, 6, 23, 0.74)' : 'rgba(2, 6, 23, 0.45)'}
                mask="url(#kadalink-tour-spotlight-mask)"
              />
            </svg>
          )}

          {/* Non-blocking spotlight rings around one or multiple targets */}
          {boxes.map((box, idx) => (
            <div
              key={box.targetId}
              aria-hidden="true"
              style={{
                position: 'fixed',
                top: Math.max(2, box.top - 8),
                left: Math.max(2, box.left - 8),
                width: box.width + 16,
                height: box.height + 16,
                zIndex: 70
              }}
              className={
                currentStep?.noBackdrop
                  ? 'pointer-events-none rounded-2xl border-[3px] border-amber-400 shadow-[0_0_0_6px_rgba(16,185,129,0.35),0_0_32px_rgba(251,191,36,0.75)] animate-pulse'
                  : 'pointer-events-none rounded-2xl border-[3px] border-amber-400 shadow-[0_0_0_4px_rgba(16,185,129,0.45),0_0_30px_rgba(251,191,36,0.35)] animate-pulse'
              }
            >
              {currentStep?.noBackdrop && (
                <span className="absolute -inset-1 rounded-2xl border-2 border-amber-300/70 animate-ping" />
              )}
              {boxes.length > 1 && (
                <span className="absolute -top-3 -left-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[10px] font-black text-slate-950 shadow">
                  {idx + 1}
                </span>
              )}
            </div>
          ))}

          {/* Floating Guided Tour UI */}
          {currentStep &&
            (currentStep.noBackdrop ? (
              <aside
                role="region"
                lang={lang}
                dir={isRTL ? 'rtl' : 'ltr'}
                aria-label="Guided Tour"
                className="fixed bottom-[calc(max(5.25rem,env(safe-area-inset-bottom)+4.75rem))] left-1/2 -translate-x-1/2 z-[75] w-[calc(100vw-1.5rem)] max-w-md rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-slate-950/95 via-emerald-950/95 to-slate-950/95 text-white px-3.5 py-2.5 shadow-[0_14px_34px_-6px_rgba(5,150,105,0.55)] backdrop-blur-md"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-black text-amber-200 leading-snug">
                        {currentStep.title}
                      </h3>
                      <p className="mt-0.5 text-[11px] sm:text-xs text-slate-200 leading-relaxed">
                        {currentStep.description}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-ai-target="btn-tour-close"
                    data-ai-action="Close Guided Tour Mode"
                    onClick={stopTour}
                    aria-label={copy.closeAria}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 h-3.5 w-3.5 rotate-45 border-r-2 border-b-2 border-amber-400 bg-slate-950"
                />
              </aside>
            ) : (
              <aside
                role="region"
                lang={lang}
                dir={isRTL ? 'rtl' : 'ltr'}
                aria-label="Guided Tour"
                style={
                  placement === 'bottom'
                    ? { bottom: `calc(max(0.85rem, env(safe-area-inset-bottom)) + ${viewport.keyboardInset}px)` }
                    : undefined
                }
                className={`fixed left-1/2 -translate-x-1/2 z-[75] w-[calc(100vw-1.25rem)] max-w-md rounded-2xl border-2 border-emerald-400 bg-slate-950/95 text-white p-3.5 sm:p-4 shadow-2xl backdrop-blur-md ${
                  placement === 'top' ? 'top-[max(0.75rem,env(safe-area-inset-top))]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
                      <Compass className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                        <span>
                          {formatCopy(copy.stepOf, { current: safeIdx + 1, total: visibleSteps.length })}
                        </span>
                        {currentStep.optional && (
                          <span className="rounded-full bg-amber-400/20 border border-amber-300/40 px-2 py-0.5 text-amber-200">
                            {copy.optional}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-black text-white leading-snug">{currentStep.title}</h3>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-ai-target="btn-tour-close"
                    data-ai-action="Close Guided Tour Mode"
                    onClick={stopTour}
                    aria-label={copy.closeAria}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-2 text-xs text-slate-200 leading-relaxed">{currentStep.description}</p>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {safeIdx > 0 && (
                      <button
                        type="button"
                        data-ai-target="btn-tour-prev"
                        data-ai-action="Go to previous Guided Tour step"
                        onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <ChevronLeft className={`h-3.5 w-3.5 ${isRTL ? 'rotate-180' : ''}`} />
                        <span>{copy.back}</span>
                      </button>
                    )}

                    {currentStep.optional && (
                      <button
                        type="button"
                        data-ai-target="btn-tour-skip"
                        data-ai-action="Skip this optional Guided Tour step"
                        onClick={() => {
                          if (isLastStep) stopTour();
                          else setStepIndex((i) => i + 1);
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-400/15 hover:bg-amber-400/25 px-3 py-1.5 text-xs font-bold text-amber-200 cursor-pointer"
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                        <span>{copy.skip}</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    data-ai-target="btn-tour-next"
                    data-ai-action={isLastStep ? 'Finish Guided Tour' : 'Advance to next Guided Tour step'}
                    onClick={() => {
                      if (isLastStep) stopTour();
                      else setStepIndex((i) => i + 1);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3.5 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
                  >
                    <span>{isLastStep ? copy.done : copy.next}</span>
                    {!isLastStep && <ChevronRight className={`h-3.5 w-3.5 ${isRTL ? 'rotate-180' : ''}`} />}
                  </button>
                </div>
              </aside>
            ))}
        </>
      )}
    </GuidedTourContext.Provider>
  );
}
