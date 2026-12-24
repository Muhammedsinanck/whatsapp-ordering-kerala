'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  MessageCircle,
  Store
} from 'lucide-react';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { useLocalizedCopy } from '@/lib/i18n';
import { MCP_UPLOAD_COPY } from '@/lib/v1-copy';

interface UploadProductItem {
  id: string;
  name: string;
  price: number;
  unit: string;
  imageUrl: string;
}

interface McpPhotoUploadClientProps {
  valid: boolean;
  token?: string;
  storeName?: string;
  storeSlug?: string;
  currency?: string;
  products?: UploadProductItem[];
  requestedProductIds?: string[];
}

export default function McpPhotoUploadClient({
  valid,
  token = '',
  storeName = '',
  storeSlug = '',
  currency = 'INR',
  products = [],
  requestedProductIds = []
}: McpPhotoUploadClientProps) {
  const { copy: c, isRTL } = useLocalizedCopy(MCP_UPLOAD_COPY);
  const [imageMap, setImageMap] = useState<Record<string, string>>(() =>
    Object.fromEntries(products.map((p) => [p.id, p.imageUrl || '']))
  );
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState('');
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const requestedSet = new Set(requestedProductIds);
  const requestedProducts = requestedProductIds.length > 0
    ? products.filter((p) => requestedSet.has(p.id))
    : products;
  const otherProducts = requestedProductIds.length > 0
    ? products.filter((p) => !requestedSet.has(p.id))
    : [];

  const handleFileSelected = async (productId: string, file?: File | null) => {
    if (!file) return;
    setErrorMsg('');
    setUploadingId(productId);
    try {
      const formData = new FormData();
      formData.append('token', token);
      formData.append('target', 'product');
      formData.append('productId', productId);
      formData.append('file', file);

      const res = await fetch('/api/mcp/upload-photo', { method: 'POST', body: formData });
      const data = (await res.json()) as { ok?: boolean; imageUrl?: string; error?: string };
      if (!res.ok || !data.ok || !data.imageUrl) {
        setErrorMsg(data.error || c.uploadFailed);
        return;
      }
      setImageMap((prev) => ({ ...prev, [productId]: data.imageUrl! }));
      setSavedIds((prev) => ({ ...prev, [productId]: true }));
    } catch {
      setErrorMsg(c.uploadFailed);
    } finally {
      setUploadingId(null);
      const input = inputRefs.current[productId];
      if (input) input.value = '';
    }
  };

  const renderProductRow = (product: UploadProductItem) => {
    const imgUrl = imageMap[product.id];
    const isUploading = uploadingId === product.id;
    const isSaved = savedIds[product.id];

    return (
      <div
        key={product.id}
        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-16 h-16 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
            {imgUrl ? (
              <img src={imgUrl} alt={product.name} className="w-full h-full object-cover" />
            ) : (
              <ImagePlus className="w-5 h-5 text-slate-400" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-sm font-bold text-slate-900 truncate">{product.name}</div>
            <div className="text-xs text-slate-500">
              {currency} {product.price}
              {product.unit ? ` · ${product.unit}` : ''}
            </div>
            <div className="flex items-center gap-1.5 pt-0.5">
              {isSaved ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                  <CheckCircle2 className="w-3 h-3" />
                  {c.savedBadge}
                </span>
              ) : !imgUrl ? (
                <span className="text-[11px] text-slate-400">{c.noPhoto}</span>
              ) : null}
            </div>
          </div>
        </div>

        <input
          ref={(el) => {
            inputRefs.current[product.id] = el;
          }}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => void handleFileSelected(product.id, e.target.files?.[0])}
        />

        <button
          type="button"
          disabled={isUploading}
          data-ai-target={`btn-mcp-upload-${product.id}`}
          data-ai-action={`Upload product photo for ${product.name}`}
          onClick={() => inputRefs.current[product.id]?.click()}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold whitespace-nowrap transition-colors disabled:opacity-60"
        >
          {isUploading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{c.uploadingBtn}</span>
            </>
          ) : (
            <>
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{imgUrl ? c.replaceBtn : c.uploadBtn}</span>
            </>
          )}
        </button>
      </div>
    );
  };

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <Link
            href="/"
            data-ai-target="nav-mcp-upload-home"
            data-ai-action="Go to KadaLink Home page"
            className="flex items-center gap-2 shrink-0"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-sm">
              <MessageCircle className="w-4 h-4 fill-white" />
            </div>
            <span className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight">
              Kada<span className="text-emerald-600">Link</span>
            </span>
          </Link>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="max-w-2xl w-full mx-auto p-4 my-6 space-y-5">
        {!valid ? (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-extrabold text-slate-900">{c.invalidTitle}</h1>
            <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">{c.invalidDesc}</p>
            <Link
              href="/"
              data-ai-target="link-mcp-upload-invalid-home"
              data-ai-action="Return to KadaLink Home page"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
            >
              {c.backHome}
            </Link>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Store className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      {c.storeLabel}
                    </div>
                    <h1 className="text-lg font-black text-slate-900 truncate">{storeName}</h1>
                  </div>
                </div>
                <Link
                  href={`/store/${storeSlug}`}
                  data-ai-target="link-mcp-upload-live-store"
                  data-ai-action="Open live storefront"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold whitespace-nowrap"
                >
                  <span>{c.viewLiveStore}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{c.subtitle}</p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <section className="space-y-2.5">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 px-1">
                {c.requestedHeading}
              </h2>
              <div className="space-y-2.5">{requestedProducts.map(renderProductRow)}</div>
            </section>

            {otherProducts.length > 0 && (
              <section className="space-y-2.5 pt-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 px-1">
                  {c.otherHeading}
                </h2>
                <div className="space-y-2.5">{otherProducts.map(renderProductRow)}</div>
              </section>
            )}

            <p className="text-center text-[11px] text-slate-400">{c.linkExpires}</p>
          </>
        )}
      </main>

      <footer className="py-4 text-center text-[11px] text-slate-400">KadaLink</footer>
    </div>
  );
}
