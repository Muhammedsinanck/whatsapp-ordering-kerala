import type { Store } from '@/types';

export function normalizePhone(input: string) {
  const raw = input.trim().normalize('NFKC').replace(/[٠-٩۰-۹०-९]/g, char => {
    const code = char.charCodeAt(0);
    const zero = code >= 0x0966 ? 0x0966 : code >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(code - zero);
  });
  if (!/^\+?[\d\s().-]+$/.test(raw)) return '';
  const digits = raw.replace(/\D/g, '');
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : '';
}

export const RESERVED_SLUGS = new Set(['admin','api','login','signup','dashboard','onboarding','setup','store','stores','static','assets']);

export function slugFromName(name: string) {
  const slug = name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0,48).replace(/-$/, '');
  return slug.length >= 3 && !RESERVED_SLUGS.has(slug) ? slug : 'shop';
}

export function availableStoreSlug(name: string, draftId: string, stores: Pick<Store, 'slug'>[]) {
  const links = new Set(stores.map(store => store.slug.toLowerCase()));
  const readable = slugFromName(name);
  const base = readable === 'shop' ? 'shop-' + draftId.slice(-8) : readable;
  let slug = base;
  for (let suffix = 2; links.has(slug); suffix++) slug = base + '-' + suffix;
  return slug;
}

export function formatPrice(value: number, store: Pick<Store, 'currency' | 'locale'>) {
  const currency = store.currency && store.currency !== '₹' ? store.currency : 'INR';
  try {
    return new Intl.NumberFormat(store.locale || 'en-IN', {
      style: 'currency', currency, minimumFractionDigits: Number.isInteger(value) ? 0 : 2
    }).format(value);
  } catch {
    return (store.currency || '₹') + ' ' + value.toFixed(2);
  }
}
