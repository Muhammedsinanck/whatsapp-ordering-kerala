'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, RefreshCw, Upload, X } from 'lucide-react';
import { registerOpenOverlay } from '@/lib/ui-window-manager';
import { formatCopy, useLocalizedCopy } from '@/lib/i18n';
import { CAMERA_MODAL_COPY } from '@/lib/v1-copy';

interface CameraCaptureModalProps {
  isOpen: boolean;
  productName?: string;
  onClose: () => void;
  onCaptureFile: (file: File) => void | Promise<void>;
}

/**
 * Automatic in-app camera capture modal for non-technical users.
 * Opens the rear camera cleanly when permitted, with a one-tap Upload/Native Camera fallback.
 */
export default function CameraCaptureModal({
  isOpen,
  productName,
  onClose,
  onCaptureFile,
}: CameraCaptureModalProps) {
  const { isRTL, copy } = useLocalizedCopy(CAMERA_MODAL_COPY);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraError, setCameraError] = useState('');
  const [starting, setStarting] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState('');
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    return registerOpenOverlay('camera_modal', 'Camera photo capture window', onClose);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setCapturedUrl('');
      setCapturedFile(null);
      setCameraError('');
      return;
    }

    let cancelled = false;
    async function startCamera() {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(copy.unsupportedError);
        return;
      }
      setStarting(true);
      setCameraError('');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setCameraError(copy.permissionError);
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    }

    void startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen]);

  const handleTakeSnapshot = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const safeName = (productName || 'product').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'product';
        const file = new File([blob], `${safeName}-${Date.now()}.jpg`, { type: 'image/jpeg' });
        setCapturedFile(file);
        setCapturedUrl(URL.createObjectURL(blob));
      },
      'image/jpeg',
      0.9
    );
  };

  const handleConfirmCapture = async () => {
    if (!capturedFile || submitting) return;
    setSubmitting(true);
    try {
      stopCamera();
      await onCaptureFile(capturedFile);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleFallbackFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || submitting) return;
    setSubmitting(true);
    try {
      stopCamera();
      await onCaptureFile(file);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      <div className="max-w-md w-full rounded-3xl bg-slate-950 border border-slate-800 text-white shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold truncate">
                {productName ? formatCopy(copy.photoForProduct, { productName }) : copy.takeProductPhoto}
              </h3>
              <p className="text-[11px] text-slate-400">{copy.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            data-ai-target="btn-camera-close"
            data-ai-action="Close camera modal"
            onClick={onClose}
            aria-label={copy.closeAria}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Viewfinder or Captured Preview */}
        <div className="relative aspect-[4/3] bg-black flex items-center justify-center overflow-hidden">
          {capturedUrl ? (
            <img src={capturedUrl} alt="Captured preview" className="w-full h-full object-cover" />
          ) : cameraError ? (
            <div className="p-6 text-center space-y-3">
              <Camera className="w-10 h-10 text-slate-500 mx-auto" />
              <p className="text-xs text-slate-300 leading-relaxed">{cameraError}</p>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="w-full h-full object-cover"
              />
              {starting && (
                <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2 text-xs text-slate-200">
                  <div className="w-7 h-7 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                  <span>{copy.startingCamera}</span>
                </div>
              )}
            </>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Controls */}
        <div className="p-4 bg-slate-900 space-y-3">
          {capturedUrl ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-ai-target="btn-camera-retake"
                data-ai-action="Discard preview and retake product photo"
                disabled={submitting}
                onClick={() => {
                  setCapturedUrl('');
                  setCapturedFile(null);
                }}
                className="min-h-12 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{copy.retake}</span>
              </button>
              <button
                type="button"
                data-ai-target="btn-camera-use-photo"
                data-ai-action="Save and use the captured photo for the product"
                disabled={submitting}
                onClick={() => void handleConfirmCapture()}
                className="min-h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>{submitting ? copy.saving : copy.useThisPhoto}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {!cameraError && (
                <button
                  type="button"
                  data-ai-target="btn-camera-capture"
                  data-ai-action="Take snapshot with live camera"
                  disabled={starting}
                  onClick={handleTakeSnapshot}
                  className="min-h-12 w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 text-sm font-black flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-5 h-5" />
                  <span>{copy.capturePhoto}</span>
                </button>
              )}

              <label className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handleFallbackFile(e)}
                  className="hidden"
                  disabled={submitting}
                />
                <Upload className="w-4 h-4" />
                <span>{submitting ? copy.uploading : copy.chooseOrTakePhoto}</span>
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
