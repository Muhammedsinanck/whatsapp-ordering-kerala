import type { OrderItem, Store } from '@/types';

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

export function generateOrderNumber(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `KL-${digits}`;
}

export interface ComputedOrderTotals {
  resolvedItems: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  deliveryFeeMode: 'flat' | 'free' | 'chat';
  total: number;
}

/**
 * Authoritatively resolves cart items against the live store catalog and computes subtotal,
 * delivery fee, and order total using the store's configured delivery settings.
 */
export function computeOrderTotals(
  store: Pick<Store, 'products' | 'deliverySettings'>,
  items: Array<{ productId: string; quantity: number }>,
  fulfillment: 'delivery' | 'pickup'
): ComputedOrderTotals {
  const byId = new Map((store.products || []).map((p) => [p.id, p]));
  const mergedQuantities = new Map<string, number>();

  for (const item of items) {
    if (!item || typeof item.productId !== 'string') continue;
    const qty = Math.floor(Number(item.quantity));
    if (!Number.isFinite(qty) || qty <= 0) continue;
    const clamped = Math.min(99, (mergedQuantities.get(item.productId) || 0) + qty);
    mergedQuantities.set(item.productId, clamped);
  }

  const resolvedItems: OrderItem[] = [];
  for (const [productId, quantity] of mergedQuantities.entries()) {
    const product = byId.get(productId);
    if (!product) {
      throw new Error(`Product "${productId}" was not found in this store.`);
    }
    if (!product.inStock) {
      throw new Error(`"${product.name}" is currently sold out.`);
    }
    resolvedItems.push({
      productId: product.id,
      name: product.name,
      price: Number(product.price),
      quantity,
      unit: product.unit || undefined
    });
  }

  if (resolvedItems.length === 0) {
    throw new Error('Add at least one in-stock item to place an order.');
  }

  const subtotal = Number(
    resolvedItems.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)
  );
  const settings = store.deliverySettings || {
    method: 'both',
    feeMode: 'chat',
    flatFee: 0,
    freeAboveThreshold: 0
  };
  const deliveryFeeMode: 'flat' | 'free' | 'chat' =
    settings.feeMode === 'flat' || settings.feeMode === 'free' ? settings.feeMode : 'chat';

  let deliveryFee = 0;
  if (fulfillment === 'delivery' && deliveryFeeMode === 'flat') {
    const threshold = Number(settings.freeAboveThreshold) || 0;
    const isFreeAbove = threshold > 0 && subtotal >= threshold;
    deliveryFee = isFreeAbove ? 0 : Math.max(0, Number(settings.flatFee) || 0);
  }

  deliveryFee = Number(deliveryFee.toFixed(2));
  const total = Number((subtotal + deliveryFee).toFixed(2));

  return {
    resolvedItems,
    subtotal,
    deliveryFee,
    deliveryFeeMode,
    total
  };
}

function parseLocalDateBound(ymd: string | undefined, endOfDay: boolean): number | null {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd.trim())) return null;
  const [y, m, d] = ymd.trim().split('-').map(Number);
  const dt = endOfDay
    ? new Date(y, m - 1, d, 23, 59, 59, 999)
    : new Date(y, m - 1, d, 0, 0, 0, 0);
  const ts = dt.getTime();
  return Number.isFinite(ts) ? ts : null;
}

/** Client-safe inclusive local YYYY-MM-DD filter for orders. */
export function filterOrdersByDateRange<T extends { createdAt: string }>(
  orders: T[],
  range: { from?: string; to?: string }
): T[] {
  const fromTs = parseLocalDateBound(range.from, false);
  const toTs = parseLocalDateBound(range.to, true);
  if (fromTs === null && toTs === null) return orders;

  return orders.filter((order) => {
    const ts = Date.parse(order.createdAt);
    if (!Number.isFinite(ts)) return false;
    if (fromTs !== null && ts < fromTs) return false;
    if (toTs !== null && ts > toTs) return false;
    return true;
  });
}
