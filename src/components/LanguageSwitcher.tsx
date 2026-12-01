'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { LANGUAGES, SupportedLanguage, getClientLanguage, setClientLanguage } from '@/lib/i18n';
import { Languages, ChevronDown, Check } from 'lucide-react';

interface LanguageSwitcherProps {
  className?: string;
  value?: SupportedLanguage;
  onChange?: (lang: SupportedLanguage) => void;
  variant?: 'default' | 'storefront';
}

const SCRIPT_HINTS: Record<SupportedLanguage, { glyph: string; label: string }> = {
  en: { glyph: 'A', label: 'English · Lang' },
  ml: { glyph: 'അ', label: 'മലയാളം · ഭാഷ' },
  hi: { glyph: 'अ', label: 'हिन्दी · भाषा' },
  ar: { glyph: 'ع', label: 'العربية · اللغة' }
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

  // Build hints prioritizing the OTHER available languages so users immediately see
  // that this button lets them switch scripts (e.g., when UI is in English, cycles Malayalam/Hindi/Arabic).
  const cycleHints = useMemo(() => {
    const others = LANGUAGES.filter((l) => l.code !== currentLang).map((l) => SCRIPT_HINTS[l.code]);
    return [...others, SCRIPT_HINTS[currentLang]];
  }, [currentLang]);

  useEffect(() => {
    if (isOpen) return;
    const interval = setInterval(() => {
      setHintIdx((prev) => (prev + 1) % cycleHints.length);
    }, 1700);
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
        className={`inline-flex items-center gap-2 rounded-xl px-2 sm:px-2.5 py-1.5 transition-all cursor-pointer select-none border ${
          isStorefront
            ? 'bg-white/95 hover:bg-white text-slate-900 border-white/60 shadow-sm'
            : 'bg-slate-50 hover:bg-emerald-50/70 text-slate-800 border-slate-200 hover:border-emerald-300 shadow-2xs'
        }`}
        aria-label={`Change language (${selected.name})`}
        aria-expanded={isOpen}
      >
        {/* Translate icon + animated multi-script glyph badge */}
        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-2xs">
          <Languages className="w-4 h-4" />
          <span
            key={`glyph-${activeHint.glyph}`}
            className="animate-lang-hint absolute -bottom-1 -right-1 flex h-3.5 min-w-3.5 px-0.5 items-center justify-center rounded-full bg-amber-300 text-slate-950 text-[8px] font-black leading-none ring-1 ring-white"
          >
            {activeHint.glyph}
          </span>
        </span>

        {/* Visible text on both mobile and desktop: active language + rotating other-language hint */}
        <span className="flex flex-col items-start min-w-[78px] sm:min-w-[92px] leading-tight text-start">
          <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-extrabold text-slate-900 whitespace-nowrap">
            <span>{selected.flag}</span>
            <span>{selected.nativeName}</span>
          </span>
          <span
            key={`hint-${activeHint.label}`}
            className="animate-lang-hint text-[9.5px] font-bold text-emerald-700 whitespace-nowrap"
          >
            {activeHint.label}
          </span>
        </span>

        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-slate-500 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-emerald-700' : ''
          }`}
        />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute end-0 mt-2 w-60 max-w-[calc(100vw-1rem)] rounded-2xl bg-white shadow-xl border border-slate-200 py-1.5 z-50 animate-scaleUp text-slate-900">
            <div className="px-3.5 py-2 border-b border-slate-100">
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                <Languages className="w-3.5 h-3.5 text-emerald-600" />
                <span>Language · ഭാഷ · भाषा · اللغة</span>
              </div>
            </div>

            <div className="p-1 space-y-0.5">
              {LANGUAGES.map((lang) => {
                const isSelected = currentLang === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    lang={lang.code}
                    onClick={() => handleSelect(lang.code)}
                    className={`w-full text-start px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-900 font-bold ring-1 ring-emerald-200'
                        : 'text-slate-700 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base leading-none shrink-0">{lang.flag}</span>
                      <div className="min-w-0 leading-tight">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {lang.nativeName}
                        </div>
                        <div className="text-[10px] text-slate-500 font-semibold">
                          {lang.name} ({lang.code.toUpperCase()})
                        </div>
                      </div>
                    </div>
                    {isSelected ? (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold uppercase text-slate-400">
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
