import QRCode from 'qrcode';
import type { Store } from '@/types';
import { TEMPLATES } from '@/lib/templates';
import { formatPrice } from '@/lib/commerce';

export const DEFAULT_PUBLIC_ORIGIN = 'https://kadalink.vercel.app';

export function isLocalOrigin(origin: string): boolean {
  return /^https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(?::\d+)?$/i.test(
    origin.trim()
  );
}

/**
 * Resolves a real public shareable origin so WhatsApp links, QR codes, and status cards
 * never leak unreachable `http://localhost:3000` URLs to customers.
 */
export function resolvePublicOrigin(runtimeOrigin?: string): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  if (configured && !isLocalOrigin(configured)) return configured;
  const candidate = (runtimeOrigin ?? (typeof window !== 'undefined' ? window.location.origin : ''))
    .trim()
    .replace(/\/+$/, '');
  if (candidate && !isLocalOrigin(candidate)) return candidate;
  return DEFAULT_PUBLIC_ORIGIN;
}

export function storePublicUrl(store: Pick<Store, 'slug'>, runtimeOrigin?: string): string {
  return `${resolvePublicOrigin(runtimeOrigin)}/store/${store.slug}`;
}

export function buildShareCaption(store: Store, url: string): string {
  const tagline = store.tagline?.trim();
  const available = (store.products || []).filter((p) => p && p.name && p.inStock !== false);
  const featured = available.slice(0, 3);

  const lines: string[] = [`\u2728 *${store.name}*`];
  if (tagline) lines.push(tagline);
  lines.push('');

  if (featured.length > 0) {
    lines.push('\uD83D\uDECD\uFE0F *Featured Items:*');
    for (const p of featured) {
      lines.push(`\u2022 ${p.name} \u2014 ${formatPrice(p.price, store)}`);
    }
    if (available.length > featured.length) {
      const extra = available.length - featured.length;
      lines.push(`\u2026and ${extra} more item${extra === 1 ? '' : 's'}!`);
    }
    lines.push('');
  }

  lines.push('Browse & order directly on WhatsApp \uD83D\uDC47');
  lines.push(url);
  return lines.join('\n');
}

export async function createQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, { margin: 1, width: 480, errorCorrectionLevel: 'M' });
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 6000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else {
      line = test;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  return lines.slice(0, maxLines);
}

export function selectStatusProducts(store: Store, limit = 4) {
  const available = (store.products || []).filter((p) => p && p.name && p.inStock !== false);
  const withPhoto = available.filter((p) => Boolean(p.imageUrl?.trim()));
  const withoutPhoto = available.filter((p) => !p.imageUrl?.trim());
  return [...withPhoto, ...withoutPhoto].slice(0, limit);
}

export function canShareFilesNatively(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof File === 'undefined') {
    return false;
  }
  try {
    const probe = new File([''], 'status.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/** Renders a clean 1080x1920 WhatsApp Status poster showing available products and a bottom QR card. */
export async function createStatusCard(store: Store, url: string, qrDataUrl: string): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const accent = (TEMPLATES[store.templateId] || TEMPLATES['modern-minimal']).accentColor;
  const allAvailable = (store.products || []).filter((p) => p && p.name && p.inStock !== false);
  const featured = selectStatusProducts(store, 4);

  // Clean light canvas background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  // Top branded header band (y = 0..420)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, W, 420, [0, 0, 56, 56]);
  ctx.clip();
  const hdrBg = ctx.createLinearGradient(0, 0, W, 420);
  hdrBg.addColorStop(0, '#064e3b');
  hdrBg.addColorStop(1, accent);
  ctx.fillStyle = hdrBg;
  ctx.fillRect(0, 0, W, 420);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.arc(W - 90, 90, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Top badge pill
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 220, 68, 440, 56, 28);
  ctx.fill();
  ctx.fillStyle = '#ecfdf5';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText('ORDER ON WHATSAPP', W / 2, 106);

  // Store name + optional 1-line tagline
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px system-ui, sans-serif';
  const nameLines = wrapLines(ctx, store.name || 'Store', W - 140, 2);
  const nameStartY = nameLines.length === 1 ? 235 : 200;
  nameLines.forEach((line, idx) => ctx.fillText(line, W / 2, nameStartY + idx * 96));

  if (store.tagline?.trim()) {
    ctx.fillStyle = 'rgba(236,253,245,0.92)';
    ctx.font = '600 36px system-ui, sans-serif';
    const tagLine = wrapLines(ctx, store.tagline.trim(), W - 180, 1)[0] || '';
    if (tagLine) {
      ctx.fillText(tagLine, W / 2, nameStartY + nameLines.length * 96 + 24);
    }
  }

  // Section header
  ctx.fillStyle = '#065f46';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('AVAILABLE IN OUR STORE', W / 2, 488);

  const loadedImages = await Promise.all(
    featured.map((p) => (p.imageUrl ? loadImage(p.imageUrl) : Promise.resolve(null)))
  );

  const drawPlaceholderThumb = (x: number, y: number, w: number, h: number, radius: number | number[], name: string) => {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.clip();
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#059669';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((name.trim().charAt(0) || 'S').toUpperCase(), x + w / 2, y + h / 2 + 24);
    ctx.restore();
  };

  if (featured.length === 0) {
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(70, 560, W - 140, 260, 36);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Browse our catalog &', W / 2, 670);
    ctx.fillText('order directly on WhatsApp', W / 2, 730);
  } else if (featured.length <= 2) {
    const cardX = 70;
    const cardW = W - 140;
    const cardH = 270;
    const gap = 36;
    const totalH = featured.length * cardH + (featured.length - 1) * gap;
    const startY = 535 + Math.max(0, (660 - totalH) / 2);

    featured.forEach((product, idx) => {
      const cy = startY + idx * (cardH + gap);
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(cardX, cy, cardW, cardH, 34);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cardX, cy, cardW, cardH, 34);
      ctx.stroke();

      const imgX = cardX + 30;
      const imgY = cy + 31;
      const imgSize = 208;
      const img = loadedImages[idx];
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(imgX, imgY, imgSize, imgSize, 26);
        ctx.clip();
        const scale = Math.max(imgSize / img.width, imgSize / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, imgX + (imgSize - dw) / 2, imgY + (imgSize - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        drawPlaceholderThumb(imgX, imgY, imgSize, imgSize, 26, product.name);
      }

      ctx.textAlign = 'left';
      const textX = imgX + imgSize + 36;
      const textMaxW = cardX + cardW - textX - 32;
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 42px system-ui, sans-serif';
      const pLines = wrapLines(ctx, product.name, textMaxW, 2);
      pLines.forEach((line, lIdx) => ctx.fillText(line, textX, cy + 92 + lIdx * 52));

      if (product.unit?.trim()) {
        ctx.fillStyle = '#64748b';
        ctx.font = '600 28px system-ui, sans-serif';
        ctx.fillText(product.unit.trim(), textX, cy + 190);
      }

      ctx.fillStyle = '#047857';
      ctx.font = '900 48px system-ui, sans-serif';
      ctx.fillText(formatPrice(product.price, store), textX, cy + 236);
    });
  } else {
    // 3 or 4 products in clean 2x2 grid
    const gridLeft = 70;
    const gap = 32;
    const cardW = (W - 140 - gap) / 2;
    const cardH = 368;
    const startY = 530;

    featured.forEach((product, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = gridLeft + col * (cardW + gap);
      const cy = startY + row * (cardH + gap);

      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(cx, cy, cardW, cardH, 32);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cardW, cardH, 32);
      ctx.stroke();

      const imgH = 208;
      const img = loadedImages[idx];
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(cx, cy, cardW, imgH, [32, 32, 0, 0]);
        ctx.clip();
        const scale = Math.max(cardW / img.width, imgH / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, cx + (cardW - dw) / 2, cy + (imgH - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        drawPlaceholderThumb(cx, cy, cardW, imgH, [32, 32, 0, 0], product.name);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 32px system-ui, sans-serif';
      const pLines = wrapLines(ctx, product.name, cardW - 44, 2);
      pLines.forEach((line, lIdx) => ctx.fillText(line, cx + 22, cy + imgH + 46 + lIdx * 38));

      ctx.fillStyle = '#047857';
      ctx.font = '900 38px system-ui, sans-serif';
      ctx.fillText(formatPrice(product.price, store), cx + 22, cy + cardH - 28);
    });
  }

  // Optional "+N more items" pill when store has > 4 in-stock products
  if (allAvailable.length > featured.length) {
    const extraCount = allAvailable.length - featured.length;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d1fae5';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 220, 1316, 440, 48, 24);
    ctx.fill();
    ctx.fillStyle = '#065f46';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText(`+${extraCount} more item${extraCount === 1 ? '' : 's'} in our store`, W / 2, 1349);
  }

  // Dedicated Bottom QR Card (y = 1392..1840)
  const qrCardX = 70;
  const qrCardY = 1392;
  const qrCardW = W - 140;
  const qrCardH = 440;

  ctx.save();
  ctx.shadowColor = 'rgba(5, 150, 105, 0.16)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(qrCardX, qrCardY, qrCardW, qrCardH, 44);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(qrCardX, qrCardY, qrCardW, qrCardH, 44);
  ctx.stroke();

  const qr = await loadImage(qrDataUrl);
  const qrBoxSize = 330;
  const qrBoxX = qrCardX + 46;
  const qrBoxY = qrCardY + (qrCardH - qrBoxSize) / 2;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28);
  ctx.fill();
  ctx.stroke();
  if (qr) {
    ctx.drawImage(qr, qrBoxX + 20, qrBoxY + 20, qrBoxSize - 40, qrBoxSize - 40);
  }

  const infoX = qrBoxX + qrBoxSize + 44;
  const infoW = qrCardX + qrCardW - infoX - 40;
  ctx.textAlign = 'left';

  ctx.fillStyle = '#ecfdf5';
  ctx.beginPath();
  ctx.roundRect(infoX, qrCardY + 62, 260, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#047857';
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText('SCAN TO ORDER', infoX + 24, qrCardY + 95);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('Scan QR or visit link', infoX, qrCardY + 178);

  const shortUrl = url.replace(/^https?:\/\//, '');
  const displayUrl = shortUrl.length > 30 ? `${shortUrl.slice(0, 29)}\u2026` : shortUrl;
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.roundRect(infoX, qrCardY + 216, infoW, 64, 18);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText(displayUrl, infoX + 20, qrCardY + 258);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 28px system-ui, sans-serif';
  ctx.fillText('Instant WhatsApp Ordering · KadaLink', infoX, qrCardY + 344);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png', 0.92));
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function whatsAppShareUrl(text: string): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
}

/** Opens WhatsApp share in a new tab. Returns false if the browser popup blocker blocked it. */
export function openWhatsAppShare(text: string): boolean {
  try {
    const win = window.open(whatsAppShareUrl(text), '_blank', 'noopener,noreferrer');
    return Boolean(win);
  } catch {
    return false;
  }
}

/** Opens the native share sheet with the card image (mobile). Returns false when unsupported or cancelled. */
export async function shareCardNatively(blob: Blob, store: Store, caption: string): Promise<boolean> {
  try {
    const file = new File([blob], `${store.slug}-whatsapp-status.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: caption });
      return true;
    }
  } catch {
    // user cancelled or unsupported
  }
  return false;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
