'use client';

import React, { useState, useEffect } from 'react';
import { LANGUAGES, SupportedLanguage, getClientLanguage, setClientLanguage } from '@/lib/i18n';
import { Globe, ChevronDown } from 'lucide-react';

export default function LanguageSwitcher({ className = '' }: { className?: string }) {
  const [currentLang, setCurrentLang] = useState<SupportedLanguage>('en');
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setCurrentLang(getClientLanguage());

    const handleLangChange = (e: Event) => {
      const customEvent = e as CustomEvent<SupportedLanguage>;
      if (customEvent.detail) {
        setCurrentLang(customEvent.detail);
      }
    };

    window.addEventListener('language-change', handleLangChange);
    return () => window.removeEventListener('language-change', handleLangChange);
  }, []);

  const selected = LANGUAGES.find((l) => l.code === currentLang) || LANGUAGES[0];

  return (
    <div className={`relative text-start ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:text-emerald-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-all cursor-pointer"
        aria-label="Change language" aria-expanded={isOpen}
      >
        <span className="text-sm leading-none">{selected.flag}</span>
        <span className="hidden sm:inline font-semibold">{selected.nativeName}</span>
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute end-0 mt-2 w-44 rounded-2xl bg-white shadow-xl border border-slate-200 py-1.5 z-50 animate-scaleUp">
            <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-100">
              Select Language
            </div>
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  setClientLanguage(lang.code);
                  setCurrentLang(lang.code);
                  setIsOpen(false);
                }}
                className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors ${
                  currentLang === lang.code
                    ? 'bg-emerald-50 text-emerald-800 font-bold'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span>{lang.flag}</span>
                  <span>{lang.nativeName}</span>
                </div>
                {currentLang === lang.code && (
                  <span className="text-emerald-600 text-xs font-black">✓</span>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
