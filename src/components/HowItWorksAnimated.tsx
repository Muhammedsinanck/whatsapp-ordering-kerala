'use client';

import React, { useEffect, useState } from 'react';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  MousePointerClick,
  Pause,
  Play,
  Share2,
  Sparkles,
  Store,
} from 'lucide-react';
import type { SupportedLanguage } from '@/lib/i18n';
import { TRANSLATIONS } from '@/lib/i18n';

interface HowItWorksAnimatedProps {
  lang: SupportedLanguage;
}

/** Senior-friendly animated 3-step onboarding walkthrough with explicit Back/Next & Pause controls. */
export default function HowItWorksAnimated({ lang }: HowItWorksAnimatedProps) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const isRtl = lang === 'ar';
  const [activeStep, setActiveStep] = useState(0);
  const [holdCount, setHoldCount] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Calm auto-advance; pauses if user clicks Pause, or lingers 8s after manual interaction
  useEffect(() => {
    if (isPaused) return;
    const delay = holdCount > 0 ? 8000 : 5000;
    const timer = setTimeout(() => {
      setHoldCount(0);
      setActiveStep((prev) => (prev + 1) % 3);
    }, delay);
    return () => clearTimeout(timer);
  }, [activeStep, holdCount, isPaused]);

  const steps = [
    {
      num: 1,
      title: t.howStep1Title,
      desc: t.howStep1Desc,
      icon: Store,
    },
    {
      num: 2,
      title: t.howStep2Title,
      desc: t.howStep2Desc,
      icon: Share2,
    },
    {
      num: 3,
      title: t.howStep3Title,
      desc: t.howStep3Desc,
      icon: WhatsAppIcon,
    },
  ];

  const handleSelectStep = (idx: number) => {
    setActiveStep((idx + 3) % 3);
    setHoldCount((c) => c + 1);
  };

  const PrevArrow = isRtl ? ArrowRight : ArrowLeft;
  const NextArrow = isRtl ? ArrowLeft : ArrowRight;

  return (
    <section
      id="how-it-works"
      className="overflow-hidden py-10 sm:py-14 border-y border-slate-100 bg-slate-50/70 scroll-mt-20"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <h2 className="text-center text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
          {t.how3Steps}
        </h2>

        {/* Connected 3-Node Progress Stepper */}
        <div className="space-y-5">
          <div className="relative grid grid-cols-3 gap-2 sm:gap-4 max-w-2xl mx-auto">
            <div
              aria-hidden="true"
              className="absolute top-5 left-[16%] right-[16%] h-0.5 bg-slate-200 z-0"
            >
              <div
                style={{ width: `${(activeStep / 2) * 100}%` }}
                className="h-full bg-emerald-600 transition-all duration-500 ease-out"
              />
            </div>

            {steps.map((step, idx) => {
              const isCurrent = idx === activeStep;
              const isPassed = idx < activeStep;
              const IconComp = step.icon;
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => handleSelectStep(idx)}
                  aria-current={isCurrent ? 'step' : undefined}
                  className="relative z-10 flex flex-col items-center gap-2 text-center group cursor-pointer focus:outline-none min-h-[44px]"
                >
                  <span
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center border-2 transition-all duration-300 ${
                      isCurrent
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/25 scale-105'
                        : isPassed
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-white text-slate-500 border-slate-200 group-hover:border-slate-300'
                    }`}
                  >
                    {idx === 2 ? <WhatsAppIcon /> : <IconComp className="w-4 h-4" />}
                  </span>
                  <span
                    className={`text-xs sm:text-sm font-extrabold leading-tight transition-colors px-1 ${
                      isCurrent ? 'text-slate-900' : 'text-slate-500 group-hover:text-slate-700'
                    }`}
                  >
                    {step.num}. {step.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Interactive Step Card + Clear Back/Next Navigation */}
          <div className="min-w-0 rounded-3xl bg-white border border-slate-200/90 shadow-sm p-4 sm:p-8 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-8 items-center">
              {/* Left: Readable Copy */}
              <div className="min-w-0 md:col-span-6 text-center md:text-start">
                <div key={`copy-${activeStep}`} className="animate-step-caption space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-800">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>
                      {activeStep + 1} / 3
                    </span>
                  </span>
                  <h3 className="text-lg sm:text-2xl font-black text-slate-900 leading-snug">
                    {steps[activeStep].title}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-md mx-auto md:mx-0">
                    {steps[activeStep].desc}
                  </p>
                </div>
              </div>

              {/* Right: Expressive Animated Visual Story */}
              <div className="min-w-0 md:col-span-6 flex items-center justify-center">
                <div
                  key={`scene-${activeStep}`}
                  className="animate-step-caption w-full min-w-0 max-w-[320px] min-h-[146px] rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5 sm:p-4 flex flex-col justify-center overflow-hidden shadow-inner"
                >
                  {activeStep === 0 && (
                    <div className="space-y-2.5">
                      <div
                        style={{ animationDelay: '0ms' }}
                        className="animate-soft-pop flex items-center justify-between gap-2 text-xs font-bold text-slate-700"
                      >
                        <span className="flex items-center gap-1.5 text-slate-900 truncate">
                          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="truncate">Noora&apos;s Spice Box</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold shrink-0">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
                          Live
                        </span>
                      </div>

                      <div
                        style={{ animationDelay: '220ms' }}
                        className="animate-soft-pop rounded-xl bg-white border border-emerald-200 p-2.5 flex items-center gap-3 shadow-xs"
                      >
                        <img
                          src="/images/demos/food-mango-pickle.jpg"
                          alt="Homemade Mango Pickle"
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-100"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            Homemade Mango Pickle
                          </p>
                          <p className="text-xs font-extrabold text-emerald-700">₹220 · 500 gm</p>
                        </div>
                        <div className="relative shrink-0">
                          <span className="absolute -inset-1 rounded-full bg-emerald-400/40 animate-tap-pulse" />
                          <CheckCircle2 className="relative w-5 h-5 text-emerald-600" />
                        </div>
                      </div>
                    </div>
                  )}

                  {activeStep === 1 && (
                    <div className="space-y-3">
                      <div
                        style={{ animationDelay: '0ms' }}
                        className="animate-soft-pop rounded-xl bg-white border border-emerald-300 px-3 py-2 flex items-center justify-between gap-2 shadow-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Link2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="text-[11px] font-mono font-bold text-slate-800 truncate" dir="ltr">
                            kadalink.vercel.app/store/noora
                          </span>
                        </div>
                        <span className="relative inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold shrink-0">
                          <Copy className="w-2.5 h-2.5" />
                          <span>Share</span>
                          <MousePointerClick className="w-3.5 h-3.5 text-amber-300 animate-finger-tap" />
                        </span>
                      </div>

                      <div
                        style={{ animationDelay: '240ms' }}
                        className="animate-soft-pop flex items-center justify-center gap-2 text-[11px] font-bold"
                      >
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          <Check className="w-3 h-3" />
                          <span>Instagram Bio</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <Check className="w-3 h-3" />
                          <span>WhatsApp Status</span>
                        </span>
                      </div>
                    </div>
                  )}

                  {activeStep === 2 && (
                    <div className="space-y-2">
                      <div
                        style={{ animationDelay: '0ms' }}
                        className="animate-soft-pop rounded-2xl bg-[#dcf8c6] border border-emerald-300/80 p-3 shadow-xs space-y-1.5 text-slate-900"
                      >
                        <div className="flex items-center justify-between text-[11px] font-extrabold text-emerald-900">
                          <span className="flex items-center gap-1.5">
                            <WhatsAppIcon />
                            <span>Auto WhatsApp Order</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-white/70 text-[10px]">
                            Just now
                          </span>
                        </div>
                        <div
                          style={{ animationDelay: '180ms' }}
                          className="animate-soft-pop rounded-lg bg-white/75 px-2.5 py-1.5 text-xs font-extrabold text-slate-900"
                        >
                          2 × Mango Pickle — ₹440
                        </div>
                        <p
                          style={{ animationDelay: '320ms' }}
                          className="animate-soft-pop text-[11px] font-semibold text-slate-700 truncate"
                        >
                          Customer: Rahul · Calicut
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Senior-Friendly Controls: Back | Pause/Play | Next */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleSelectStep(activeStep - 1)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-800 text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer"
              >
                <PrevArrow className="w-4 h-4 shrink-0" />
                <span>{t.back}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? 'Resume automatic steps' : 'Pause automatic steps'}
                className="inline-flex min-h-[40px] items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
              >
                {isPaused ? <Play className="w-3.5 h-3.5 text-emerald-700" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{isPaused ? 'Play' : 'Pause'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectStep(activeStep + 1)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
              >
                <span>{t.next}</span>
                <NextArrow className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
