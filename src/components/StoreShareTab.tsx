'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink, MessageCircle, QrCode, Share2 } from 'lucide-react';
import { formatCopy, useLocalizedCopy } from '@/lib/i18n';
import { SHARE_TAB_COPY } from '@/lib/v1-copy';
import type { Store } from '@/types';
import {
  buildShareCaption,
  canShareFilesNatively,
  copyText,
  createQrDataUrl,
  createStatusCard,
  downloadBlob,
  downloadDataUrl,
  shareCardNatively,
  storePublicUrl,
  whatsAppShareUrl
} from '@/lib/share-store';

interface StoreShareTabProps {
  store: Store;
}

export default function StoreShareTab({ store }: StoreShareTabProps) {
  const { isRTL, copy } = useLocalizedCopy(SHARE_TAB_COPY);
  const url = storePublicUrl(store);
  const caption = buildShareCaption(store, url);
  const [qr, setQr] = useState('');
  const [card, setCard] = useState<Blob | null>(null);
  const [cardUrl, setCardUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState('');
  const [canShareNative, setCanShareNative] = useState(false);
  const cardUrlRef = useRef('');

  useEffect(() => {
    setCanShareNative(canShareFilesNatively());
  }, []);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const qrData = await createQrDataUrl(url).catch(() => '');
      if (!alive) return;
      setQr(qrData);
      const blob = qrData ? await createStatusCard(store, url, qrData).catch(() => null) : null;
      if (!alive) return;
      setCard(blob);
      if (blob) {
        if (cardUrlRef.current) URL.revokeObjectURL(cardUrlRef.current);
        const href = URL.createObjectURL(blob);
        cardUrlRef.current = href;
        setCardUrl(href);
      }
    })();
    return () => {
      alive = false;
      if (cardUrlRef.current) {
        URL.revokeObjectURL(cardUrlRef.current);
        cardUrlRef.current = '';
      }
    };
  }, [store, url]);

  const handleCopyLink = async () => {
    const ok = await copyText(url);
    setCopied(ok);
    setNote(ok ? copy.copiedNote : copy.copyFailedNote);
    if (ok) setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadStatus = () => {
    if (!card) return;
    downloadBlob(card, `${store.slug}-whatsapp-status.png`);
    setNote(copy.savedStatusNote);
  };

  const handleShareStatusNative = async () => {
    if (!card) return;
    if (await shareCardNatively(card, store, caption)) {
      setNote(copy.shareSheetNote);
      return;
    }
    handleDownloadStatus();
  };

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="space-y-5">
      {/* Quick Link + WhatsApp Share Card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {formatCopy(copy.shareTitle, { storeName: store.name })}
            </h3>
            <p className="text-xs text-slate-500">
              {copy.shareSubtitle}
            </p>
          </div>
          <a
            href={`/store/${store.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            data-ai-target="link-share-tab-open-store"
            data-ai-action={`Open live storefront for ${store.name}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{copy.openStore}</span>
          </a>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div
            dir="ltr"
            className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-mono text-slate-700 truncate"
          >
            {url}
          </div>
          <button
            type="button"
            data-ai-target="btn-share-tab-copy"
            data-ai-action={`Copy public store link for ${store.name}`}
            onClick={() => void handleCopyLink()}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-900 cursor-pointer shrink-0"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? copy.copied : copy.copyLink}</span>
          </button>
          <a
            href={whatsAppShareUrl(caption)}
            target="_blank"
            rel="noopener noreferrer"
            data-ai-target="link-share-tab-whatsapp"
            data-ai-action={`Share ${store.name} store link on WhatsApp`}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1fb958] px-4 py-2 text-xs font-extrabold text-white shadow-xs shrink-0"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            <span>{copy.shareWhatsApp}</span>
          </a>
        </div>

        {note && (
          <p role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-900">
            {note}
          </p>
        )}
      </div>

      {/* QR Code + WhatsApp Status Photo Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* QR Code Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
              <QrCode className="w-4 h-4" />
              <span>{copy.qrTitle}</span>
            </div>
            <p className="text-xs text-slate-500">
              {copy.qrDesc}
            </p>
          </div>

          <div className="flex items-center justify-center rounded-2xl border border-slate-100 bg-slate-50 p-4">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={`QR code for ${store.name}`} className="h-44 w-44 rounded-xl bg-white p-2 shadow-2xs" />
            ) : (
              <div className="h-44 w-44 animate-pulse rounded-xl bg-slate-200" />
            )}
          </div>

          <button
            type="button"
            data-ai-target="btn-share-tab-download-qr"
            data-ai-action={`Download QR code PNG for ${store.name}`}
            disabled={!qr}
            onClick={() => qr && downloadDataUrl(qr, `${store.slug}-qr-code.png`)}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{copy.downloadQr}</span>
          </button>
        </div>

        {/* WhatsApp Status Photo Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
              <Share2 className="w-4 h-4" />
              <span>{copy.statusTitle}</span>
            </div>
            <p className="text-xs text-slate-500">
              {copy.statusDesc}
            </p>
          </div>

          <div className="flex items-center justify-center rounded-2xl border border-slate-100 bg-slate-50 p-3">
            {cardUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cardUrl}
                alt={`WhatsApp Status poster for ${store.name}`}
                className="h-72 w-[162px] sm:h-80 sm:w-[180px] rounded-2xl border border-slate-200 object-cover shadow-md"
              />
            ) : (
              <div className="h-72 w-[162px] sm:h-80 sm:w-[180px] animate-pulse rounded-2xl bg-slate-200" />
            )}
          </div>

          <div className="space-y-2">
            {canShareNative ? (
              <>
                <button
                  type="button"
                  data-ai-target="btn-share-tab-post-status"
                  data-ai-action={`Share ${store.name} Status photo natively`}
                  disabled={!card}
                  onClick={() => void handleShareStatusNative()}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb958] text-xs font-extrabold text-white shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <MessageCircle className="w-4 h-4 fill-white" />
                  <span>{copy.postStatus}</span>
                </button>
                <button
                  type="button"
                  data-ai-target="btn-share-tab-download-status"
                  data-ai-action={`Download WhatsApp Status photo for ${store.name}`}
                  disabled={!card}
                  onClick={handleDownloadStatus}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-900 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>{copy.downloadPhoto}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                data-ai-target="btn-share-tab-download-status"
                data-ai-action={`Download WhatsApp Status photo for ${store.name}`}
                disabled={!card}
                onClick={handleDownloadStatus}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-extrabold text-white shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{copy.downloadPhoto}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
