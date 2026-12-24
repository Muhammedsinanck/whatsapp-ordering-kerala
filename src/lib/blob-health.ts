/**
 * Shared circuit breaker for Vercel Blob persistence.
 * When a Blob store is suspended or blocked, retrying it on every read/write adds several seconds
 * of latency (which shows up as blank / frozen screens in the app). Tripping the breaker routes
 * traffic straight to local disk until the cooldown expires.
 *
 * - Hard blocks (suspended / forbidden / unauthorized) disable Blob for 6 hours: a suspended store
 *   never comes back within minutes, so retrying every 5 minutes only re-introduces 5-9s stalls.
 * - Slow responses are capped by `withBlobTimeout` so a sick Blob can never hold a page hostage;
 *   two consecutive timeouts disable Blob for 5 minutes.
 */

const HARD_BLOCK_COOLDOWN_MS = 6 * 60 * 60 * 1000;
const SOFT_COOLDOWN_MS = 5 * 60 * 1000;
export const BLOB_READ_TIMEOUT_MS = 2500;
export const BLOB_WRITE_TIMEOUT_MS = 4000;

let disabledUntil = 0;
let lastWarnAt = 0;
let consecutiveTimeouts = 0;

export function isBlobAvailable(): boolean {
  if (process.env.KADALINK_DATA_DIR || !process.env.BLOB_READ_WRITE_TOKEN) return false;
  return Date.now() >= disabledUntil;
}

export class BlobTimeoutError extends Error {
  constructor(context: string, ms: number) {
    super(`Blob ${context} timed out after ${ms}ms`);
    this.name = 'BlobTimeoutError';
  }
}

/** Races a Blob operation against a deadline so slow Blob I/O falls back to local disk quickly. */
export function withBlobTimeout<T>(op: Promise<T>, context: string, ms: number = BLOB_READ_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new BlobTimeoutError(context, ms)), ms);
  });
  // Swallow late rejections from the losing operation so they never surface as unhandled
  op.catch(() => {});
  return Promise.race([op, deadline])
    .then((value) => {
      consecutiveTimeouts = 0;
      return value;
    })
    .finally(() => {
      if (timer) clearTimeout(timer);
    });
}

export function reportBlobFailure(context: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  const isHardBlock = /suspended|blocked|forbidden|unauthorized|402|403/i.test(msg);
  const isTimeout = err instanceof BlobTimeoutError;
  let note = ' Falling back to local storage.';
  if (isHardBlock) {
    disabledUntil = Date.now() + HARD_BLOCK_COOLDOWN_MS;
    note = ' Using local storage for 6 hours (restart the server after re-enabling Blob).';
  } else if (isTimeout) {
    consecutiveTimeouts += 1;
    if (consecutiveTimeouts >= 2) {
      disabledUntil = Date.now() + SOFT_COOLDOWN_MS;
      consecutiveTimeouts = 0;
      note = ' Blob is slow; using local storage for 5 minutes.';
    }
  }
  const now = Date.now();
  if (now - lastWarnAt > 30_000) {
    lastWarnAt = now;
    console.warn(`[KadaLink Blob] ${context} failed (${msg.slice(0, 140)}).${note}`);
  }
}
