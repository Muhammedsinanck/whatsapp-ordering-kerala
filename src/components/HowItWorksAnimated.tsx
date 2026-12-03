'use client';

import React, { useEffect, useState } from 'react';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import { Store, Share2, Link2, CheckCircle2, Sparkles } from 'lucide-react';
import type { SupportedLanguage } from '@/lib/i18n';
import { TRANSLATIONS } from '@/lib/i18n';

interface HowItWorksAnimatedProps {
  lang: SupportedLanguage;
}

export default function HowItWorksAnimated({ lang }: HowItWorksAnimatedProps) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const [activeStep, setActiveStep] = useState(0);
  const [holdCount, setHoldCount] = useState(0);

  // Calm, unhurried auto-advance; tapping a step gives extra reading time then continues
  useEffect(() => {
    const delay = holdCount > 0 ? 7500 : 4500;
    const timer = setTimeout(() => {
      setHoldCount(0);
      setActiveStep((prev) => (prev + 1) % 3);
    }, delay);
    return () => clearTimeout(timer);
  }, [activeStep, holdCount]);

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
    setActiveStep(idx);
    setHoldCount((c) => c + 1);
  };

  return (
    <section
      id="how-it-works"
      className="overflow-hidden py-10 sm:py-14 border-y border-slate-100 bg-slate-50/70 scroll-mt-20"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Non-Repetitive Section Heading */}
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
                  className="relative z-10 flex flex-col items-center gap-2 text-center group cursor-pointer focus:outline-none"
                >
                  <span
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center border transition-all duration-300 ${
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
                    className={`text-[11px] sm:text-xs font-extrabold leading-tight transition-colors px-1 ${
                      isCurrent ? 'text-slate-900' : 'text-slate-500 group-hover:text-slate-700'
                    }`}
                  >
                    {step.num}. {step.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Animated Step Stage */}
          <div
            onClick={() => setHoldCount((c) => c + 1)}
            className="min-w-0 rounded-3xl bg-white border border-slate-200/90 shadow-sm p-4 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-8 items-center cursor-pointer"
          >
            <div className="min-w-0 md:col-span-6 text-center md:text-start">
              <div key={`copy-${activeStep}`} className="animate-step-caption space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span>Step {activeStep + 1} / 3</span>
                </span>
                <h3 className="text-base sm:text-2xl font-black text-slate-900 leading-snug">
                  {steps[activeStep].title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto md:mx-0">
                  {steps[activeStep].desc}
                </p>
              </div>
            </div>

            <div className="min-w-0 md:col-span-6 flex items-center justify-center">
              <div
                key={`scene-${activeStep}`}
                className="animate-step-caption w-full min-w-0 max-w-[300px] min-h-[118px] rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 flex flex-col justify-center overflow-hidden"
              >
                {activeStep === 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                      <span className="flex items-center gap-1.5 text-slate-800">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Noora&apos;s Spice Box</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                        Live
                      </span>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200 p-2.5 flex items-center gap-2.5 shadow-2xs">
                      <img
                        src="/images/demos/food-mango-pickle.jpg"
                        alt="Sample product"
                        className="w-11 h-11 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 truncate">Homemade Mango Pickle</p>
                        <p className="text-[11px] font-extrabold text-emerald-700">₹220 · 500 gm</p>
                      </div>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    </div>
                  </div>
                )}

                {activeStep === 1 && (
                  <div className="space-y-2.5">
                    <div className="rounded-xl bg-white border border-emerald-200 px-3 py-2 flex items-center gap-2 shadow-2xs">
                      <Link2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="text-[11px] font-mono font-bold text-slate-800 truncate" dir="ltr">
                        kadalink.vercel.app/store/noora
                      </span>
                    </div>
                    <div className="flex items-center justify-center gap-2 text-[10px] font-bold">
                      <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                        Instagram Bio
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        WhatsApp Status
                      </span>
                    </div>
                  </div>
                )}

                {activeStep === 2 && (
                  <div className="rounded-2xl bg-[#dcf8c6] border border-emerald-300/70 p-3 shadow-2xs space-y-1 text-slate-900">
                    <div className="flex items-center justify-between text-[10px] font-extrabold text-emerald-900">
                      <span className="flex items-center gap-1.5">
                        <WhatsAppIcon />
                        <span>Auto WhatsApp Order</span>
                      </span>
                      <span>Just now</span>
                    </div>
                    <p className="text-xs font-bold">2 × Homemade Mango Pickle — ₹440</p>
                    <p className="text-[10px] text-slate-700 truncate">Rahul · Calicut</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
