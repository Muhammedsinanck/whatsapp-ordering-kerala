'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Flag, ShieldAlert, X } from 'lucide-react';
import { STORE_TRUST_COPY } from '@/lib/v1-copy';
import type { SupportedLanguage } from '@/lib/i18n';
import type { StoreReportReason } from '@/types';

interface StoreReportBarProps {
  storeSlug: string;
  storeName: string;
  locale: SupportedLanguage;
  variant?: 'bar' | 'inline';
  previewMode?: boolean;
}

const REASON_OPTIONS: Array<{
  value: StoreReportReason;
  labelKey:
    | 'reasonImpersonation'
    | 'reasonScam'
    | 'reasonCounterfeit'
    | 'reasonInappropriate'
    | 'reasonOther';
}> = [
  { value: 'impersonation', labelKey: 'reasonImpersonation' },
  { value: 'scam_fraud', labelKey: 'reasonScam' },
  { value: 'counterfeit', labelKey: 'reasonCounterfeit' },
  { value: 'inappropriate', labelKey: 'reasonInappropriate' },
  { value: 'other', labelKey: 'reasonOther' }
];

export default function StoreReportBar({
  storeSlug,
  storeName,
  locale,
  variant = 'bar',
  previewMode = false
}: StoreReportBarProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<StoreReportReason>('impersonation');
  const [details, setDetails] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const copy = STORE_TRUST_COPY[locale] || STORE_TRUST_COPY.en;
  const isRtl = locale === 'ar';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (previewMode) return null;

  const openModal = () => {
    setError('');
    setSubmitted(false);
    setOpen(true);
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/stores/${encodeURIComponent(storeSlug)}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason,
          details: details.trim() || undefined,
          reporterContact: contact.trim() || undefined
        })
      });
      if (res.status === 429) {
        setError(copy.rateLimited);
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || copy.errorFallback);
        return;
      }
      setSubmitted(true);
      setDetails('');
      setContact('');
    } catch {
      setError(copy.errorFallback);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {variant === 'bar' ? (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          data-ai-target="store-trust-bar"
          className="relative z-40 w-full bg-slate-950 text-slate-300 border-t border-slate-800 px-3 py-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] leading-tight shrink-0"
        >
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-slate-400">{copy.independentSeller}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-400">{copy.poweredBy}</span>
            <Link
              href="/"
              data-ai-target="link-trust-bar-home"
              data-ai-action="Open KadaLink Home page"
              className="font-bold text-white hover:text-emerald-400 transition-colors"
            >
              KadaLink
            </Link>
          </div>
          <button
            type="button"
            data-ai-target="btn-store-report-open"
            data-ai-action={`Report ${storeName} webpage to KadaLink Trust and Safety`}
            onClick={openModal}
            className="inline-flex items-center gap-1 font-semibold text-rose-300 hover:text-rose-200 underline underline-offset-2 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Flag className="w-3 h-3 shrink-0" />
            <span>{copy.reportStore}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          data-ai-target="btn-store-report-open"
          data-ai-action={`Report ${storeName} webpage to KadaLink Trust and Safety`}
          onClick={openModal}
          className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700 font-semibold underline underline-offset-2 cursor-pointer whitespace-nowrap"
        >
          <Flag className="w-3 h-3 shrink-0" />
          <span>{copy.reportStore}</span>
        </button>
      )}

      {open && (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(ev) => {
            if (ev.target === ev.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="store-report-modal-title"
            className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto bg-white text-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 id="store-report-modal-title" className="text-base font-extrabold text-slate-900 leading-tight">
                    {copy.modalTitle}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 break-words">
                    {storeName} · <span className="font-mono">/store/{storeSlug}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-ai-target="btn-store-report-close"
                data-ai-action="Close report webpage dialog"
                onClick={() => setOpen(false)}
                aria-label={copy.closeBtn}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {submitted ? (
              <div className="space-y-4 py-2 text-center">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900">{copy.successTitle}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{copy.successDesc}</p>
                </div>
                <button
                  type="button"
                  data-ai-target="btn-store-report-done"
                  data-ai-action="Dismiss report confirmation message"
                  onClick={() => setOpen(false)}
                  className="w-full min-h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer"
                >
                  {copy.closeBtn}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">{copy.modalSubtitle}</p>

                <fieldset className="space-y-2">
                  <legend className="text-xs font-bold text-slate-800 mb-1.5">{copy.reasonLabel}</legend>
                  <div className="grid gap-2">
                    {REASON_OPTIONS.map((opt) => {
                      const active = reason === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          data-ai-target={`btn-store-report-reason-${opt.value}`}
                          data-ai-action={`Select report reason: ${copy[opt.labelKey]}`}
                          aria-pressed={active}
                          onClick={() => setReason(opt.value)}
                          className={`w-full text-start px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            active
                              ? 'border-rose-500 bg-rose-50 text-rose-900 shadow-2xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>{copy[opt.labelKey]}</span>
                          <span
                            className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                              active ? 'border-rose-600 bg-rose-600' : 'border-slate-300'
                            }`}
                          >
                            {active && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <label className="grid gap-1 text-xs font-bold text-slate-800">
                  <span>{copy.detailsLabel}</span>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={details}
                    onChange={(ev) => setDetails(ev.target.value)}
                    placeholder={copy.detailsPlaceholder}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-normal text-slate-900 focus:outline-none focus:border-rose-500"
                  />
                </label>

                <label className="grid gap-1 text-xs font-bold text-slate-800">
                  <span>{copy.contactLabel}</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={contact}
                    onChange={(ev) => setContact(ev.target.value)}
                    placeholder={copy.contactPlaceholder}
                    className="w-full min-h-10 rounded-xl border border-slate-300 px-3 py-2 text-xs font-normal text-slate-900 focus:outline-none focus:border-rose-500"
                  />
                </label>

                {error && (
                  <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    data-ai-target="btn-store-report-cancel"
                    data-ai-action="Cancel report submission and close dialog"
                    onClick={() => setOpen(false)}
                    className="flex-1 sm:flex-initial min-h-11 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    {copy.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    data-ai-target="btn-store-report-submit"
                    data-ai-action={`Submit webpage report for ${storeName}`}
                    disabled={submitting}
                    className="flex-1 sm:flex-initial min-h-11 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-xs font-bold text-white shadow-sm cursor-pointer"
                  >
                    {submitting ? copy.submittingBtn : copy.submitBtn}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
