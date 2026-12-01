'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { LANGUAGES, SupportedLanguage, getClientLanguage, setClientLanguage } from '@/lib/i18n';
import { Languages, ChevronDown, Check, Sparkles } from 'lucide-react';

interface LanguageSwitcherProps {
  className?: string;
  value?: SupportedLanguage;
  onChange?: (lang: SupportedLanguage) => void;
  variant?: 'default' | 'storefront';
}

const SCRIPT_HINTS: Record<SupportedLanguage, { glyph: string; label: string }> = {
  en: { glyph: 'A', label: 'A · English' },
  ml: { glyph: 'അ', label: 'അ · മലയാളം' },
  hi: { glyph: 'अ', label: 'अ · हिन्दी' },
  ar: { glyph: 'ع', label: 'ع · العربية' }
};

export default function LanguageSwitcher({
  className = '',
  value,
  onChange,
  variant = 'default'
}: LanguageSwitcherProps) {
  const [internalLang, setInternalLang] = useState<SupportedLanguage>('en');
  const [isOpen, setIsOpen] = useState(false);
  const [hintIdx, setHintIdx] = useState(0);

  const currentLang = value ?? internalLang;

  useEffect(() => {
    setInternalLang(getClientLanguage());

    const handleLangChange = (e: Event) => {
      const customEvent = e as CustomEvent<SupportedLanguage>;
      if (customEvent.detail) {
        setInternalLang(customEvent.detail);
      }
    };

    window.addEventListener('language-change', handleLangChange);
    return () => window.removeEventListener('language-change', handleLangChange);
  }, []);

  // Cycle across the OTHER scripts first so visitors immediately spot their own language
  // right inside the switcher pill even before tapping it.
  const cycleHints = useMemo(() => {
    const others = LANGUAGES.filter((l) => l.code !== currentLang).map((l) => SCRIPT_HINTS[l.code]);
    return [
      ...others,
      {
        glyph: SCRIPT_HINTS[currentLang].glyph,
        label: currentLang === 'en' ? 'Change Language' : SCRIPT_HINTS[currentLang].label
      }
    ];
  }, [currentLang]);

  useEffect(() => {
    if (isOpen) return;
    const interval = setInterval(() => {
      setHintIdx((prev) => (prev + 1) % cycleHints.length);
    }, 1500);
    return () => clearInterval(interval);
  }, [cycleHints.length, isOpen]);

  useEffect(() => {
    setHintIdx(0);
  }, [currentLang]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  const selected = LANGUAGES.find((l) => l.code === currentLang) || LANGUAGES[0];
  const activeHint = cycleHints[hintIdx % cycleHints.length] || SCRIPT_HINTS.ml;
  const isStorefront = variant === 'storefront';

  const handleSelect = (code: SupportedLanguage) => {
    setClientLanguage(code);
    setInternalLang(code);
    onChange?.(code);
    setIsOpen(false);
  };

  return (
    <div className={`relative text-start ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`group inline-flex items-center gap-1.5 sm:gap-2 rounded-2xl px-2 sm:px-2.5 py-1.5 transition-all duration-200 cursor-pointer select-none border ${
          isStorefront
            ? 'bg-white/95 hover:bg-white text-slate-900 border-white shadow-md ring-2 ring-emerald-400/50 hover:ring-emerald-400 active:scale-[0.98]'
            : 'bg-gradient-to-r from-emerald-50 via-white to-amber-50/70 hover:from-emerald-100/80 hover:via-white hover:to-amber-100/70 text-slate-900 border-emerald-300 hover:border-emerald-500 shadow-xs hover:shadow-md ring-1 ring-emerald-500/15 active:scale-[0.98]'
        }`}
        aria-label={`Change language (${selected.name})`}
        aria-expanded={isOpen}
      >
        {/* Catchy Translate Badge with Rotating Native Script Glyph */}
        <span className="relative flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 text-white shadow-sm group-hover:scale-105 transition-transform">
          <Languages className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span
            key={`glyph-${activeHint.glyph}`}
            className="animate-lang-hint absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-amber-300 text-slate-950 text-[8.5px] font-black leading-none ring-2 ring-white shadow-2xs"
          >
            {activeHint.glyph}
          </span>
        </span>

        {/* Always-Visible Active Language + Animated Script Pill */}
        <span className="flex flex-col items-start min-w-[78px] sm:min-w-[96px] leading-tight text-start">
          <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-black text-slate-900 whitespace-nowrap">
            <span>{selected.flag}</span>
            <span>{selected.nativeName}</span>
          </span>
          <span
            key={`hint-${activeHint.label}`}
            className="animate-lang-hint inline-flex items-center gap-1 rounded-md bg-emerald-600/10 px-1.5 py-[1px] text-[9.5px] font-extrabold text-emerald-800 whitespace-nowrap mt-0.5"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span>{activeHint.label}</span>
          </span>
        </span>

        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100/90 text-emerald-800 group-hover:bg-emerald-200 transition-colors">
          <ChevronDown
            className={`w-3 h-3 stroke-[2.5] transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute end-0 mt-2 w-64 max-w-[calc(100vw-1rem)] rounded-2xl bg-white shadow-2xl border border-emerald-200/80 py-1.5 z-50 animate-scaleUp text-slate-900 overflow-hidden">
            <div className="px-3.5 py-2.5 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-100">
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-900">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Language · ഭാഷ · भाषा · اللغة</span>
              </div>
            </div>

            <div className="p-1.5 space-y-1">
              {LANGUAGES.map((lang) => {
                const isSelected = currentLang === lang.code;
                const glyph = SCRIPT_HINTS[lang.code].glyph;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    lang={lang.code}
                    onClick={() => handleSelect(lang.code)}
                    className={`w-full text-start px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-900 font-bold ring-1 ring-emerald-300 shadow-2xs'
                        : 'text-slate-700 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-black text-slate-700">
                        {glyph}
                      </span>
                      <div className="min-w-0 leading-tight">
                        <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 truncate">
                          <span>{lang.flag}</span>
                          <span>{lang.nativeName}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-semibold">
                          {lang.name}
                        </div>
                      </div>
                    </div>
                    {isSelected ? (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500">
                        {lang.code}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
