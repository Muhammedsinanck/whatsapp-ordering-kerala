'use client';

import React, { useState, useEffect } from 'react';
import { LANGUAGES, SupportedLanguage, getClientLanguage, setClientLanguage } from '@/lib/i18n';
import { Languages, ChevronDown, Check, Sparkles } from 'lucide-react';

interface LanguageSwitcherProps {
  className?: string;
  value?: SupportedLanguage;
  onChange?: (lang: SupportedLanguage) => void;
  variant?: 'default' | 'storefront';
}

const SCRIPT_HINTS: Record<SupportedLanguage, { glyph: string; label: string }> = {
  en: { glyph: 'A', label: 'English' },
  ml: { glyph: 'അ', label: 'മലയാളം' },
  hi: { glyph: 'अ', label: 'हिन्दी' },
  ar: { glyph: 'ع', label: 'العربية' }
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

  useEffect(() => {
    if (isOpen) return;
    const interval = setInterval(() => {
      setHintIdx((prev) => (prev + 1) % LANGUAGES.length);
    }, 1800);
    return () => clearInterval(interval);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  const selected = LANGUAGES.find((l) => l.code === currentLang) || LANGUAGES[0];
  const cyclingOption = LANGUAGES[hintIdx % LANGUAGES.length] || LANGUAGES[0];
  const activeHint = SCRIPT_HINTS[cyclingOption.code] || SCRIPT_HINTS.en;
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
        className={`group w-[114px] sm:w-[144px] h-9 inline-flex items-center justify-between gap-1 rounded-2xl px-1.5 sm:px-2.5 transition-all duration-200 cursor-pointer select-none border shrink-0 ${
          isStorefront
            ? 'bg-white/95 hover:bg-white text-slate-900 border-white shadow-md ring-2 ring-emerald-400/50 hover:ring-emerald-400 active:scale-[0.98]'
            : 'bg-gradient-to-r from-emerald-50 via-white to-amber-50/70 hover:from-emerald-100/80 hover:via-white hover:to-amber-100/70 text-slate-900 border-emerald-300 hover:border-emerald-500 shadow-xs hover:shadow-md ring-1 ring-emerald-500/15 active:scale-[0.98]'
        }`}
        aria-label={`Select language (current: ${selected.name})`}
        aria-expanded={isOpen}
      >
        <span className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          {/* Fixed Translate Badge with Rotating Language Script Glyph */}
          <span className="relative flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 text-white shadow-2xs">
            <Languages className="w-3.5 h-3.5" />
            <span
              key={`glyph-${activeHint.glyph}`}
              className="animate-lang-hint absolute -top-1 -right-1 flex h-3.5 min-w-3.5 px-1 items-center justify-center rounded-full bg-amber-300 text-slate-950 text-[8px] font-black leading-none ring-2 ring-white shadow-2xs"
            >
              {activeHint.glyph}
            </span>
          </span>

          {/* Fixed-width rotating language options only (no current language pinned, no "Change Language") */}
          <span className="min-w-0 flex-1 overflow-hidden">
            <span
              key={`opt-${cyclingOption.code}`}
              lang={cyclingOption.code}
              className="animate-lang-hint block truncate text-[10.5px] sm:text-xs font-extrabold text-slate-900"
            >
              {activeHint.label}
            </span>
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
                <span>English · മലയാളം · हिन्दी · العربية</span>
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
