import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';

const LOCAL_FALLBACK_SECRET = randomBytes(32).toString('hex');

function getBaseSecret(): string {
  const secret =
    process.env.KADALINK_VAULT_SECRET ||
    process.env.KADALINK_SESSION_SECRET ||
    process.env.GOOGLE_CLIENT_SECRET ||
    (!process.env.VERCEL ? LOCAL_FALLBACK_SECRET : '');

  if (!secret) {
    throw new Error('Set KADALINK_SESSION_SECRET (or KADALINK_VAULT_SECRET) in production environment variables.');
  }
  return secret;
}

function getVaultKey(): Buffer {
  return createHmac('sha256', getBaseSecret())
    .update('kadalink-vault-aes256gcm:v1')
    .digest();
}

export function getVaultBlobPath(dataset: 'users' | 'stores' | 'orders' | 'ai-usage' | 'ai-chat-logs'): string {
  const tag = createHmac('sha256', getBaseSecret())
    .update(`kadalink-vault-path:v1:${dataset}`)
    .digest('hex')
    .slice(0, 16);
  return `kadalink-data/vault/${dataset}-${tag}.enc`;
}

export function hmacVaultDigest(domain: string, value: string): string {
  return createHmac('sha256', getBaseSecret())
    .update(`${domain}:${value}`)
    .digest('base64url');
}

interface EncryptedEnvelope {
  v: 1;
  iv: string;
  tag: string;
  data: string;
}

export function encryptVaultPayload<T>(payload: T): string {
  const key = getVaultKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  const envelope: EncryptedEnvelope = {
    v: 1,
    iv: iv.toString('base64url'),
    tag: tag.toString('base64url'),
    data: encrypted.toString('base64url'),
  };
  return JSON.stringify(envelope);
}

export function decryptVaultPayload<T>(raw: string): T | null {
  try {
    const parsed = JSON.parse(raw) as Partial<EncryptedEnvelope>;
    if (
      parsed?.v !== 1 ||
      typeof parsed.iv !== 'string' ||
      typeof parsed.tag !== 'string' ||
      typeof parsed.data !== 'string'
    ) {
      return null;
    }

    const key = getVaultKey();
    const iv = Buffer.from(parsed.iv, 'base64url');
    const tag = Buffer.from(parsed.tag, 'base64url');
    const ciphertext = Buffer.from(parsed.data, 'base64url');

    if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
      return null;
    }

    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8')) as T;
  } catch {
    return null;
  }
}

const SAFE_IMAGE_URL_RE =
  /^(?:https:\/\/[^\s"'<>]+|\/api\/media\/[a-zA-Z0-9_-]+|\/(?:images|uploads)\/[a-zA-Z0-9._\-\/]+|data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+)$/;

export function sanitizeImageUrl(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 3_000_000) return fallback;
  return SAFE_IMAGE_URL_RE.test(trimmed) ? trimmed : fallback;
}

export function sniffImageMime(
  bytes: Uint8Array
): 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif' | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // GIF87a / GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return 'image/gif';
  }

  // RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}
