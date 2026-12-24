'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink, MessageCircle, QrCode, Share2, X } from 'lucide-react';
import type { Store } from '@/types';
import type { ShareChannel } from '@/lib/store-assistant';
import {
  buildShareCaption,
  canShareFilesNatively,
  copyText,
  createQrDataUrl,
  createStatusCard,
  downloadBlob,
  openWhatsAppShare,
  shareCardNatively,
  storePublicUrl,
  whatsAppShareUrl
} from '@/lib/share-store';
import { registerOpenOverlay } from '@/lib/ui-window-manager';
import { isVoiceAssistantEnabled } from '@/lib/feature-flags';
import { formatCopy, useLocalizedCopy } from '@/lib/i18n';
import { SHARE_MODAL_COPY } from '@/lib/v1-copy';

interface Props {
  store: Store;
  channel: ShareChannel;
  autoTrigger?: boolean;
  onClose: () => void;
}

/**
 * Unified Share Dialog for KadaLink (voice & manual).
 * Generates a free 1080x1920 WhatsApp Status card + scannable QR on Canvas,
 * uses a single native WhatsApp share link (zero duplicate fallback buttons),
 * and registers with ui-window-manager so "close this" dismisses it by voice.
 */
export default function AssistantSharePanel({ store, channel, autoTrigger = false, onClose }: Props) {
  const { isRTL, copy } = useLocalizedCopy(SHARE_MODAL_COPY);
  const voiceEnabled = isVoiceAssistantEnabled();
  const url = storePublicUrl(store);
  const caption = buildShareCaption(store, url);
  const [qr, setQr] = useState('');
  const [card, setCard] = useState<Blob | null>(null);
  const [cardUrl, setCardUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [note, setNote] = useState('');
  const [canShareNative, setCanShareNative] = useState(false);
  const cardUrlRef = useRef('');
  const autoTriggeredRef = useRef(false);

  useEffect(() => {
    setCanShareNative(canShareFilesNatively());
  }, []);

  useEffect(() => {
    return registerOpenOverlay('share_panel', `Share "${store.name}" window`, onClose);
  }, [store.name, onClose]);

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
        const href = URL.createObjectURL(blob);
        cardUrlRef.current = href;
        setCardUrl(href);
      }
    })();
    void copyText(channel === 'copy_link' ? url : caption).then((ok) => alive && setCopied(ok));
    return () => {
      alive = false;
      if (cardUrlRef.current) URL.revokeObjectURL(cardUrlRef.current);
    };
  }, [store, url, caption, channel]);

  const handleCopy = async () => {
    const ok = await copyText(caption);
    setCopied(ok);
    setNote(ok ? copy.copiedNote : copy.copyFailedNote);
  };

  const triggerAutoWhatsAppChat = () => {
    void copyText(caption).then((ok) => ok && setCopied(true));
    const opened = openWhatsAppShare(caption);
    if (opened) {
      setPopupBlocked(false);
      setNote(copy.waOpenedNote);
    } else {
      setPopupBlocked(true);
      setNote(copy.popupBlockedNote);
    }
  };

  const handleDownloadStatus = () => {
    if (!card) return;
    downloadBlob(card, `${store.slug}-whatsapp-status.png`);
    setNote(copy.statusSavedNote);
  };

  const handleShareStatusNative = async () => {
    if (!card) return;
    if (await shareCardNatively(card, store, caption)) {
      setNote(copy.statusSharedNote);
      return;
    }
    handleDownloadStatus();
  };

  // Auto-trigger only if explicitly enabled by voice flow
  useEffect(() => {
    if (!autoTrigger || autoTriggeredRef.current) return;
    if (channel === 'whatsapp_chat') {
      autoTriggeredRef.current = true;
      const timer = setTimeout(() => triggerAutoWhatsAppChat(), 380);
      return () => clearTimeout(timer);
    }
    if (channel === 'whatsapp_status' && card) {
      autoTriggeredRef.current = true;
      const timer = setTimeout(() => {
        handleDownloadStatus();
      }, 420);
      return () => clearTimeout(timer);
    }
    if (channel === 'copy_link') {
      autoTriggeredRef.current = true;
      void copyText(url).then((ok) => {
        if (ok) {
          setCopied(true);
          setNote(copy.linkCopiedNote);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoTrigger, channel, card]);

  const primary =
    channel === 'whatsapp_status'
      ? 'status'
      : channel === 'whatsapp_chat'
      ? 'chat'
      : channel === 'copy_link'
      ? 'copy'
      : 'qr';
  const glow = (name: string) =>
    primary === name || (name === 'chat' && popupBlocked) ? 'ring-4 ring-amber-300 animate-pulse' : '';

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 p-3">
      <div
        role="dialog"
        aria-label={copy.dialogAria}
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-4">
          <div className="flex items-center gap-2 font-extrabold text-slate-900 text-sm">
            <Share2 className="h-4 w-4 text-emerald-600" />
            <span>{formatCopy(copy.shareTitle, { storeName: store.name })}</span>
          </div>
          <button
            type="button"
            data-ai-target="btn-close-share-panel"
            data-ai-action="Close the Share Store dialog"
            onClick={onClose}
            aria-label={copy.closeAria}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3 min-w-0">
            {cardUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cardUrl}
                alt="WhatsApp status card preview"
                className="h-52 w-[117px] shrink-0 rounded-xl border border-slate-200 object-cover shadow-sm"
              />
            ) : (
              <div className="h-52 w-[117px] shrink-0 animate-pulse rounded-xl bg-slate-100" />
            )}
            <div className="min-w-0 space-y-1.5 text-xs text-slate-600">
              <p className="font-bold text-slate-900">{copy.statusCardReady}</p>
              <p dir="ltr" className="break-all font-mono text-[11px] text-slate-500">{url}</p>
              {copied && (
                <p className="inline-flex items-center gap-1 font-bold text-emerald-700">
                  <Check className="h-3.5 w-3.5" /> {copy.linkCaptionCopied}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-2">
            {canShareNative ? (
              <>
                <button
                  type="button"
                  data-ai-target="share-status-native"
                  data-ai-action="Share the generated WhatsApp Status card image via mobile share menu"
                  onClick={() => void handleShareStatusNative()}
                  disabled={!card}
                  className={`flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb958] py-3 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer ${glow('status')}`}
                >
                  <MessageCircle className="h-4 w-4 fill-white" /> {copy.shareStatusNative}
                </button>
                <button
                  type="button"
                  data-ai-target="share-status"
                  data-ai-action="Download the generated WhatsApp Status card image"
                  onClick={handleDownloadStatus}
                  disabled={!card}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 py-2.5 text-xs font-bold text-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-4 w-4" /> {copy.postStatus}
                </button>
              </>
            ) : (
              <button
                type="button"
                data-ai-target="share-status"
                data-ai-action="Download the generated WhatsApp Status card image"
                onClick={handleDownloadStatus}
                disabled={!card}
                className={`flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-3 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer ${glow('status')}`}
              >
                <Download className="h-4 w-4" /> {copy.postStatus}
              </button>
            )}

            <a
              href={whatsAppShareUrl(caption)}
              target="_blank"
              rel="noopener noreferrer"
              data-ai-target="share-chat"
              data-ai-action="Send the store link to friends and customers on WhatsApp"
              onClick={() => {
                void copyText(caption).then((ok) => ok && setCopied(true));
                setPopupBlocked(false);
                setNote(copy.waOpenedNote);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-extrabold text-white transition-colors ${
                popupBlocked ? 'bg-[#25D366] hover:bg-[#1fb958]' : 'bg-slate-900 hover:bg-slate-800'
              } ${glow('chat')}`}
            >
              <Share2 className="h-4 w-4" /> {copy.sendFriends || 'Send to friends on WhatsApp'}
            </a>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-ai-target="share-copy"
                data-ai-action="Copy the store link to clipboard"
                onClick={() => void handleCopy()}
                className={`flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer ${glow('copy')}`}
              >
                <Copy className="h-3.5 w-3.5" /> {copy.copyLink}
              </button>
              <a
                href={`/store/${store.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                data-ai-target="link-share-preview-store"
                data-ai-action="Open live customer storefront in new tab"
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" /> {copy.openStore}
              </a>
            </div>
          </div>

          {qr && (
            <div
              data-ai-target="share-qr"
              className={`flex items-center gap-3 rounded-2xl border border-slate-200 p-3 ${glow('qr')}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="Store QR code" className="h-24 w-24 rounded-lg" />
              <p className="flex items-start gap-1.5 text-xs text-slate-600">
                <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                {copy.qrTip}
              </p>
            </div>
          )}

          {note && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{note}</p>}
          {voiceEnabled && (
            <p className="text-center text-[11px] text-slate-500">
              {copy.voiceTip}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
