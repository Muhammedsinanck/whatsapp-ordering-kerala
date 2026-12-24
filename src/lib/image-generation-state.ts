'use client';

export interface ActiveImageGenItem {
  key: string;
  productName: string;
  productId?: string;
  storeSlug?: string;
  startedAt: number;
}

export const IMAGE_GENERATING_EVENT = 'kadalink-image-generating-changed';

const activeJobs = new Map<string, ActiveImageGenItem>();

function normalizeText(value?: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function makeJobKey(params: { productName: string; productId?: string; storeSlug?: string }): string {
  const slug = normalizeText(params.storeSlug) || 'draft';
  const idOrName = params.productId?.trim() || normalizeText(params.productName) || 'item';
  return `${slug}::${idOrName}`;
}

function broadcast(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(IMAGE_GENERATING_EVENT, {
      detail: { active: getActiveImageGenerations() }
    })
  );
}

export function getActiveImageGenerations(): ActiveImageGenItem[] {
  const now = Date.now();
  // Auto-prune stale jobs (> 3 minutes) so UI highlights can never get stuck
  for (const [k, item] of activeJobs.entries()) {
    if (now - item.startedAt > 180_000) {
      activeJobs.delete(k);
    }
  }
  return Array.from(activeJobs.values());
}

export function emitImageGeneratingStart(params: {
  productName: string;
  productId?: string;
  storeSlug?: string;
}): string {
  const key = makeJobKey(params);
  activeJobs.set(key, {
    key,
    productName: params.productName.trim(),
    productId: params.productId?.trim() || undefined,
    storeSlug: params.storeSlug?.trim() || undefined,
    startedAt: Date.now()
  });
  broadcast();
  return key;
}

export function emitImageGeneratingEnd(params: {
  productName: string;
  productId?: string;
  storeSlug?: string;
  key?: string;
}): void {
  const key = params.key || makeJobKey(params);
  activeJobs.delete(key);
  broadcast();
}

export function clearAllImageGenerations(): void {
  activeJobs.clear();
  broadcast();
}

export function isProductGeneratingImage(
  active: ActiveImageGenItem[],
  target: { productId?: string; productName?: string; storeSlug?: string }
): boolean {
  if (!active.length) return false;
  const targetId = target.productId?.trim() || '';
  const targetName = normalizeText(target.productName);
  const targetSlug = normalizeText(target.storeSlug);

  return active.some((job) => {
    const jobSlug = normalizeText(job.storeSlug);
    if (targetSlug && jobSlug && targetSlug !== jobSlug) {
      return false;
    }
    if (targetId && job.productId && targetId === job.productId) {
      return true;
    }
    const jobName = normalizeText(job.productName);
    if (!targetName || !jobName) return false;
    if (targetName === jobName) return true;
    if (targetName.length >= 4 && jobName.length >= 4) {
      return targetName.includes(jobName) || jobName.includes(targetName);
    }
    return false;
  });
}

export function subscribeImageGenerating(
  listener: (active: ActiveImageGenItem[]) => void
): () => void {
  listener(getActiveImageGenerations());
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener(getActiveImageGenerations());
  window.addEventListener(IMAGE_GENERATING_EVENT, handler);
  return () => window.removeEventListener(IMAGE_GENERATING_EVENT, handler);
}
