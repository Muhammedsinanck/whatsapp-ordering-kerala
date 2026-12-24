import fs from 'fs';
import path from 'path';
import { put, list } from '@vercel/blob';
import type { Order, OrderStatus } from '@/types';
import { decryptVaultPayload, encryptVaultPayload, getVaultBlobPath } from '@/lib/vault';
import { BLOB_WRITE_TIMEOUT_MS, isBlobAvailable, reportBlobFailure, withBlobTimeout } from '@/lib/blob-health';

const BUNDLED_DATA_DIR = path.join(process.cwd(), 'data');
const isVercel = Boolean(process.env.VERCEL);

function getDataDir(): string {
  return process.env.KADALINK_DATA_DIR || (isVercel ? path.join('/tmp', 'kadalink-data') : BUNDLED_DATA_DIR);
}

function getOrdersFile(): string {
  return path.join(getDataDir(), 'orders.json');
}

let memoryOrders: Order[] | null = null;
let memoryDataDir = '';
let lastOrdersSync = 0;
const CACHE_TTL_MS = 3000;

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (err) {
      console.warn('Could not create orders DATA_DIR:', err);
    }
  }
}

function readLocalOrders(): Order[] {
  const dir = getDataDir();
  ensureDir(dir);
  const file = getOrdersFile();
  try {
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Order[]) : [];
    }
  } catch (err) {
    console.error('Error reading local orders:', err);
  }
  return [];
}

function writeLocalOrders(orders: Order[]): void {
  const dir = getDataDir();
  ensureDir(dir);
  try {
    fs.writeFileSync(getOrdersFile(), JSON.stringify(orders, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not write local orders file:', err);
  }
}

function freshBlobUrl(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}`;
}

async function writeEncryptedOrdersBlob(orders: Order[]): Promise<void> {
  const vaultPath = getVaultBlobPath('orders');
  await put(vaultPath, encryptVaultPayload(orders), {
    access: 'public',
    contentType: 'application/octet-stream',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60
  });
}

async function readOrdersFromBlob(): Promise<Order[] | null> {
  const vaultPath = getVaultBlobPath('orders');
  const { blobs } = await list({ prefix: vaultPath });
  const encryptedBlob = blobs.find((b) => b.pathname === vaultPath);
  if (!encryptedBlob) return null;
  const res = await fetch(freshBlobUrl(encryptedBlob.url), { cache: 'no-store' });
  if (!res.ok) return null;
  const decrypted = decryptVaultPayload<Order[]>(await res.text());
  return Array.isArray(decrypted) ? decrypted : null;
}

export async function getAllOrders(): Promise<Order[]> {
  const now = Date.now();
  const dir = getDataDir();
  if (memoryDataDir !== dir) {
    memoryOrders = null;
    memoryDataDir = dir;
    lastOrdersSync = 0;
  }

  if (memoryOrders && now - lastOrdersSync < CACHE_TTL_MS) {
    return memoryOrders;
  }

  if (isBlobAvailable()) {
    try {
      const cloudOrders = await withBlobTimeout(readOrdersFromBlob(), 'orders read');
      if (cloudOrders) {
        writeLocalOrders(cloudOrders);
        memoryOrders = cloudOrders;
        lastOrdersSync = now;
        return cloudOrders;
      }
    } catch (err) {
      reportBlobFailure('orders read', err);
    }
  }

  const local = readLocalOrders();
  memoryOrders = local;
  lastOrdersSync = now;
  return local;
}

async function persistOrders(orders: Order[]): Promise<void> {
  memoryDataDir = getDataDir();
  memoryOrders = orders;
  lastOrdersSync = Date.now();
  writeLocalOrders(orders);

  if (isBlobAvailable()) {
    try {
      await withBlobTimeout(writeEncryptedOrdersBlob(orders), 'orders write', BLOB_WRITE_TIMEOUT_MS);
    } catch (err) {
      reportBlobFailure('orders write', err);
    }
  }
}

export async function getOrdersByOwner(ownerEmail: string): Promise<Order[]> {
  const orders = await getAllOrders();
  const normalized = ownerEmail.trim().toLowerCase();
  return orders
    .filter((o) => o.ownerEmail.toLowerCase() === normalized)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function getOrderById(id: string): Promise<Order | undefined> {
  const orders = await getAllOrders();
  return orders.find((o) => o.id === id);
}

export async function createOrder(order: Order): Promise<Order> {
  const orders = await getAllOrders();
  const updated = [order, ...orders];
  await persistOrders(updated);
  return order;
}

export interface OrderUpdatePatch {
  status?: OrderStatus;
  sellerNote?: string;
}

export async function updateOrder(id: string, patch: OrderUpdatePatch): Promise<Order | null> {
  const orders = await getAllOrders();
  const idx = orders.findIndex((o) => o.id === id);
  if (idx < 0) return null;

  const updatedOrder: Order = {
    ...orders[idx],
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    updatedAt: new Date().toISOString()
  };

  if (patch.sellerNote !== undefined) {
    const cleanNote = patch.sellerNote.trim().slice(0, 500);
    if (cleanNote) {
      updatedOrder.sellerNote = cleanNote;
    } else {
      delete updatedOrder.sellerNote;
    }
  }

  const nextOrders = [...orders];
  nextOrders[idx] = updatedOrder;
  await persistOrders(nextOrders);
  return updatedOrder;
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<Order | null> {
  return updateOrder(id, { status });
}

export async function deleteOrder(id: string): Promise<boolean> {
  const orders = await getAllOrders();
  const nextOrders = orders.filter((o) => o.id !== id);
  if (nextOrders.length === orders.length) return false;
  await persistOrders(nextOrders);
  return true;
}

export { filterOrdersByDateRange } from '@/lib/commerce';

export function summarizeOrders(orders: Pick<Order, 'status'>[]): {
  total: number;
  pending: number;
  delivered: number;
  cancelled: number;
} {
  let pending = 0;
  let delivered = 0;
  let cancelled = 0;
  for (const o of orders) {
    if (o.status === 'delivered') delivered += 1;
    else if (o.status === 'cancelled') cancelled += 1;
    else pending += 1;
  }
  return {
    total: orders.length,
    pending,
    delivered,
    cancelled
  };
}

let orderWrite = Promise.resolve();

export function withOrderWrite<T>(operation: () => Promise<T>): Promise<T> {
  const result = orderWrite.then(operation);
  orderWrite = result.then(() => undefined, () => undefined);
  return result;
}
