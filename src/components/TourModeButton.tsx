'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';
import { useGuidedTour } from '@/components/GuidedTourProvider';
import { useLocalizedCopy } from '@/lib/i18n';
import { TOUR_UI_COPY } from '@/lib/v1-copy';

interface TourModeButtonProps {
  bottomClassName?: string;
  placement?: 'floating' | 'inline';
  compactMobile?: boolean;
}

function HelperAvatar({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const isSm = size === 'sm';
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 via-teal-500 to-emerald-600 text-white shadow-md ${
        isSm ? 'h-6 w-6 ring-1 ring-emerald-200' : 'h-9 w-9 sm:h-10 sm:w-10 ring-2 ring-emerald-200'
      }`}
    >
      <svg
        viewBox="0 0 36 36"
        className={isSm ? 'h-4 w-4' : 'h-6 w-6'}
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M9 17.5C9 12.25 13.03 8 18 8C22.97 8 27 12.25 27 17.5"
          stroke="white"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <rect x="6.5" y="16" width="3.5" height="6" rx="1.75" fill="#FDE68A" />
        <rect x="26" y="16" width="3.5" height="6" rx="1.75" fill="#FDE68A" />
        <circle cx="18" cy="18.5" r="7" fill="white" fillOpacity="0.96" />
        <circle cx="15.6" cy="17.4" r="1.15" fill="#065F46" />
        <circle cx="20.4" cy="17.4" r="1.15" fill="#065F46" />
        <path
          d="M15.3 20.4C16.1 21.6 17.2 22.1 18 22.1C18.8 22.1 19.9 21.6 20.7 20.4"
          stroke="#059669"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`animate-pulse absolute -top-0.5 -right-0.5 flex items-center justify-center rounded-full bg-amber-400 text-slate-950 ring-white shadow-xs ${
          isSm ? 'h-3 w-3 ring-1' : 'h-4 w-4 ring-2'
        }`}
      >
        <Sparkles className={isSm ? 'h-2 w-2' : 'h-2.5 w-2.5'} />
      </span>
    </span>
  );
}

export default function TourModeButton({
  bottomClassName = 'bottom-[max(1rem,env(safe-area-inset-bottom))]',
  placement = 'floating',
  compactMobile = false
}: TourModeButtonProps) {
  const { isActive, toggleTour } = useGuidedTour();
  const { isRTL, copy } = useLocalizedCopy(TOUR_UI_COPY);

  if (isActive) return null;

  if (placement === 'inline') {
    return (
      <button
        type="button"
        dir={isRTL ? 'rtl' : 'ltr'}
        data-ai-target="btn-tour-mode"
        data-ai-action="Toggle Guided Tour Mode to highlight next steps on this page"
        aria-pressed={isActive}
        aria-label={copy.startAria}
        title={copy.startAria}
        onClick={toggleTour}
        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-white/95 hover:bg-emerald-50 text-slate-900 pl-1 pr-2 sm:pr-2.5 py-0.5 shadow-sm transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
      >
        <HelperAvatar size="sm" />
        <span className={`text-[11px] font-extrabold text-slate-900 ${compactMobile ? 'hidden sm:inline' : ''}`}>
          {copy.guideMe}
        </span>
      </button>
    );
  }

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className={`fixed ${bottomClassName} end-4 z-[60]`}>
      <button
        type="button"
        data-ai-target="btn-tour-mode"
        data-ai-action="Toggle Guided Tour Mode to highlight next steps on this page"
        aria-pressed={isActive}
        aria-label={copy.startAria}
        title={copy.startAria}
        onClick={toggleTour}
        className="group inline-flex items-center gap-2 rounded-full border-2 border-emerald-500/90 bg-white/95 hover:bg-emerald-50 text-slate-900 pl-1.5 pr-3.5 py-1.5 shadow-[0_12px_32px_-6px_rgba(5,150,105,0.45)] backdrop-blur-md transition-all hover:-translate-y-0.5 active:scale-95 cursor-pointer"
      >
        <HelperAvatar size="md" />

        <span className="text-start leading-tight">
          <span className="block text-[9px] font-black uppercase tracking-wider text-emerald-700">
            {copy.guideBadge}
          </span>
          <span className="block text-xs font-black text-slate-900 whitespace-nowrap">
            {copy.guideMe}
          </span>
        </span>
      </button>
    </div>
  );
}
