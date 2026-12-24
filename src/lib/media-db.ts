import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { ensureKadalinkSchema, getSql, isPostgresAvailable } from '@/lib/postgres';
import { decryptVaultPayload, encryptVaultPayload, sniffImageMime } from '@/lib/vault';

export const MAX_MEDIA_BYTES = 4 * 1024 * 1024;
const MEDIA_ID_RE = /^med_[a-z0-9_]+$/;
const BUNDLED_DATA_DIR = path.join(process.cwd(), 'data');
const isVercel = Boolean(process.env.VERCEL);

function getMediaDir(): string {
  const base = process.env.KADALINK_DATA_DIR || (isVercel ? path.join('/tmp', 'kadalink-data') : BUNDLED_DATA_DIR);
  return path.join(base, 'media');
}

function ensureLocalMediaDir(): string {
  const dir = getMediaDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export interface SavedMediaAsset {
  id: string;
  path: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  byteSize: number;
}

export interface LoadedMediaAsset {
  id: string;
  mimeType: string;
  buffer: Buffer;
  byteSize: number;
}

export async function saveMediaAsset(input: {
  ownerEmail: string;
  buffer: Buffer;
  filename?: string;
}): Promise<SavedMediaAsset> {
  const { ownerEmail, buffer } = input;
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Image data is empty.');
  }
  if (buffer.length > MAX_MEDIA_BYTES) {
    throw new Error('Image must be 4 MB or smaller.');
  }
  const mimeType = sniffImageMime(buffer);
  if (!mimeType) {
    throw new Error('Only valid JPG, PNG, WebP, or GIF images are supported.');
  }

  const id = `med_${Date.now().toString(36)}_${randomBytes(6).toString('hex')}`;
  const cleanFilename = (input.filename || 'product-image').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);

  if (isPostgresAvailable()) {
    await ensureKadalinkSchema();
    const sql = await getSql();
    await sql(
      `INSERT INTO kadalink_media (id, owner_email, mime_type, data, byte_size, filename, created_at)
       VALUES ($1, $2, $3, decode($4, 'base64'), $5, $6, NOW())`,
      [
        id,
        ownerEmail.trim().toLowerCase(),
        mimeType,
        buffer.toString('base64'),
        buffer.length,
        cleanFilename
      ]
    );
    return { id, path: `/api/media/${id}`, mimeType, byteSize: buffer.length };
  }

  if (isVercel && !process.env.KADALINK_DATA_DIR) {
    throw new Error('Cloud media storage is unavailable on Vercel.');
  }

  const dir = ensureLocalMediaDir();
  fs.writeFileSync(path.join(dir, `${id}.bin`), buffer);
  fs.writeFileSync(
    path.join(dir, `${id}.json`),
    JSON.stringify({ id, ownerEmail: ownerEmail.trim().toLowerCase(), mimeType, byteSize: buffer.length, filename: cleanFilename }),
    'utf8'
  );
  return { id, path: `/api/media/${id}`, mimeType, byteSize: buffer.length };
}

export async function getMediaAsset(id: string): Promise<LoadedMediaAsset | null> {
  if (typeof id !== 'string' || !MEDIA_ID_RE.test(id)) return null;

  if (isPostgresAvailable()) {
    await ensureKadalinkSchema();
    const sql = await getSql();
    const rows = await sql(
      `SELECT id, mime_type, byte_size, encode(data, 'base64') AS data_b64
       FROM kadalink_media
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    const row = rows[0];
    if (!row || typeof row.data_b64 !== 'string') return null;
    const buffer = Buffer.from(row.data_b64, 'base64');
    return {
      id: String(row.id),
      mimeType: String(row.mime_type || 'application/octet-stream'),
      buffer,
      byteSize: Number(row.byte_size || buffer.length)
    };
  }

  const dir = getMediaDir();
  const binPath = path.join(dir, `${id}.bin`);
  const metaPath = path.join(dir, `${id}.json`);
  if (!fs.existsSync(binPath) || !fs.existsSync(metaPath)) return null;
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as { mimeType?: string; byteSize?: number };
    const buffer = fs.readFileSync(binPath);
    return {
      id,
      mimeType: meta.mimeType || 'application/octet-stream',
      buffer,
      byteSize: meta.byteSize || buffer.length
    };
  } catch {
    return null;
  }
}

export function decodeBase64Image(input: string): Buffer | null {
  if (typeof input !== 'string') return null;
  let clean = input.trim();
  if (!clean) return null;
  const dataUrlMatch = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,(.+)$/i.exec(clean);
  if (dataUrlMatch) {
    clean = dataUrlMatch[1];
  }
  clean = clean.replace(/\s+/g, '');
  if (!clean || !/^[A-Za-z0-9+/=_-]+$/.test(clean)) return null;
  // Rough upper-bound guard before allocating decoded Buffer
  if (clean.length > Math.ceil((MAX_MEDIA_BYTES * 4) / 3) + 16) return null;
  try {
    const normalized = clean.replace(/-/g, '+').replace(/_/g, '/');
    const buf = Buffer.from(normalized, 'base64');
    if (buf.length === 0 || buf.length > MAX_MEDIA_BYTES) return null;
    return buf;
  } catch {
    return null;
  }
}

function isDisallowedRemoteHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim();
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }
  if (lower.startsWith('[')) {
    const inner = lower.slice(1, -1);
    if (inner === '::1' || inner === '::' || inner.startsWith('fe80:') || inner.startsWith('fc') || inner.startsWith('fd')) {
      return true;
    }
    return false;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

export async function fetchExternalImageSafely(rawUrl: string): Promise<Buffer> {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error('sourceImageUrl must be a valid https:// URL.');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('sourceImageUrl must be a valid https:// URL.');
  }
  if (parsed.protocol !== 'https:' || isDisallowedRemoteHost(parsed.hostname)) {
    throw new Error('Only public https:// image URLs are allowed.');
  }

  const res = await fetch(parsed.toString(), {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000)
  });

  if (res.url) {
    const finalParsed = new URL(res.url);
    if (finalParsed.protocol !== 'https:' || isDisallowedRemoteHost(finalParsed.hostname)) {
      throw new Error('Image redirect pointed to a disallowed host.');
    }
  }

  if (!res.ok) {
    throw new Error(`Could not download image (HTTP ${res.status}).`);
  }

  const contentLength = Number(res.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_MEDIA_BYTES) {
    throw new Error('Remote image exceeds the 4 MB limit.');
  }

  const ab = await res.arrayBuffer();
  if (ab.byteLength === 0 || ab.byteLength > MAX_MEDIA_BYTES) {
    throw new Error('Remote image is empty or exceeds the 4 MB limit.');
  }
  const buffer = Buffer.from(ab);
  if (!sniffImageMime(buffer)) {
    throw new Error('Downloaded file is not a valid JPG, PNG, WebP, or GIF image.');
  }
  return buffer;
}

export interface MediaUploadTokenPayload {
  typ: 'media-upload';
  email: string;
  role: 'admin' | 'seller';
  storeSlug: string;
  productIds?: string[];
  exp: number;
}

export function issueMediaUploadToken(input: {
  email: string;
  role: 'admin' | 'seller';
  storeSlug: string;
  productIds?: string[];
  ttlSeconds?: number;
}): { token: string; expiresAt: string } {
  const ttl = input.ttlSeconds ?? 1800;
  const expSec = Math.floor(Date.now() / 1000) + ttl;
  const payload: MediaUploadTokenPayload = {
    typ: 'media-upload',
    email: input.email.trim().toLowerCase(),
    role: input.role,
    storeSlug: input.storeSlug.trim(),
    productIds: Array.isArray(input.productIds) && input.productIds.length > 0 ? input.productIds : undefined,
    exp: expSec
  };
  const envelope = encryptVaultPayload(payload);
  const token = `klu1.${Buffer.from(envelope, 'utf8').toString('base64url')}`;
  return { token, expiresAt: new Date(expSec * 1000).toISOString() };
}

export function verifyMediaUploadToken(token: string): MediaUploadTokenPayload | null {
  if (typeof token !== 'string' || !token.startsWith('klu1.')) return null;
  try {
    const raw = Buffer.from(token.slice(5), 'base64url').toString('utf8');
    const payload = decryptVaultPayload<MediaUploadTokenPayload>(raw);
    if (!payload || payload.typ !== 'media-upload' || !payload.email || !payload.storeSlug) return null;
    if (!Number.isFinite(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
