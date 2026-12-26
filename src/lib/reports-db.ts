import fs from 'fs';
import path from 'path';
import type { StoreReport } from '@/types';
import { ensureKadalinkSchema, getSql, isPostgresAvailable } from '@/lib/postgres';

const BUNDLED_DATA_DIR = path.join(process.cwd(), 'data');
const isVercel = Boolean(process.env.VERCEL);

function getDataDir(): string {
  return process.env.KADALINK_DATA_DIR || (isVercel ? path.join('/tmp', 'kadalink-data') : BUNDLED_DATA_DIR);
}

function getReportsFile(): string {
  return path.join(getDataDir(), 'store-reports.json');
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (err) {
      console.warn('Could not create store reports DATA_DIR:', err);
    }
  }
}

function parseReportPayload(row: Record<string, unknown> | undefined): StoreReport | null {
  if (!row || row.payload === undefined || row.payload === null) return null;
  if (typeof row.payload === 'string') {
    try {
      return JSON.parse(row.payload) as StoreReport;
    } catch {
      return null;
    }
  }
  return row.payload as StoreReport;
}

function readLocalReports(): StoreReport[] {
  const dir = getDataDir();
  ensureDir(dir);
  const file = getReportsFile();
  try {
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoreReport[]) : [];
    }
  } catch (err) {
    console.error('Error reading local store reports:', err);
  }
  return [];
}

function writeLocalReports(reports: StoreReport[]): void {
  const dir = getDataDir();
  ensureDir(dir);
  try {
    fs.writeFileSync(getReportsFile(), JSON.stringify(reports, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not write local store reports file:', err);
  }
}

let writeQueue: Promise<unknown> = Promise.resolve();

export function withReportWrite<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function sortNewestFirst(reports: StoreReport[]): StoreReport[] {
  return [...reports].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function getAllStoreReports(): Promise<StoreReport[]> {
  if (isPostgresAvailable()) {
    await ensureKadalinkSchema();
    const sql = await getSql();
    const rows = await sql('SELECT payload FROM kadalink_store_reports ORDER BY created_at DESC');
    return sortNewestFirst(
      rows.map((r) => parseReportPayload(r)).filter((r): r is StoreReport => r !== null)
    );
  }
  return sortNewestFirst(readLocalReports());
}

export async function getStoreReportsBySlug(slug: string): Promise<StoreReport[]> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return [];
  if (isPostgresAvailable()) {
    await ensureKadalinkSchema();
    const sql = await getSql();
    const rows = await sql(
      'SELECT payload FROM kadalink_store_reports WHERE LOWER(store_slug) = $1 ORDER BY created_at DESC',
      [normalized]
    );
    return sortNewestFirst(
      rows.map((r) => parseReportPayload(r)).filter((r): r is StoreReport => r !== null)
    );
  }
  return sortNewestFirst(
    readLocalReports().filter((r) => r.storeSlug.toLowerCase() === normalized)
  );
}

export async function getStoreReportsByStoreId(storeId: string): Promise<StoreReport[]> {
  const normalized = storeId.trim();
  if (!normalized) return [];
  if (isPostgresAvailable()) {
    await ensureKadalinkSchema();
    const sql = await getSql();
    const rows = await sql(
      'SELECT payload FROM kadalink_store_reports WHERE store_id = $1 ORDER BY created_at DESC',
      [normalized]
    );
    return sortNewestFirst(
      rows.map((r) => parseReportPayload(r)).filter((r): r is StoreReport => r !== null)
    );
  }
  return sortNewestFirst(readLocalReports().filter((r) => r.storeId === normalized));
}

export async function createStoreReport(report: StoreReport): Promise<StoreReport> {
  if (isPostgresAvailable()) {
    await ensureKadalinkSchema();
    const sql = await getSql();
    await sql(
      `INSERT INTO kadalink_store_reports (id, store_id, store_slug, reason, payload, created_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::timestamptz)`,
      [report.id, report.storeId, report.storeSlug, report.reason, JSON.stringify(report), report.createdAt]
    );
    return report;
  }

  const current = readLocalReports();
  current.unshift(report);
  writeLocalReports(current);
  return report;
}

export function summarizeStoreReports(reports: StoreReport[]): {
  totalReports: number;
  reportedStores: number;
  countByStoreId: Record<string, number>;
  countBySlug: Record<string, number>;
  reportsByStoreId: Record<string, StoreReport[]>;
} {
  const countByStoreId: Record<string, number> = {};
  const countBySlug: Record<string, number> = {};
  const reportsByStoreId: Record<string, StoreReport[]> = {};

  for (const report of sortNewestFirst(reports)) {
    countByStoreId[report.storeId] = (countByStoreId[report.storeId] || 0) + 1;
    const slugKey = report.storeSlug.toLowerCase();
    countBySlug[slugKey] = (countBySlug[slugKey] || 0) + 1;
    if (!reportsByStoreId[report.storeId]) {
      reportsByStoreId[report.storeId] = [];
    }
    reportsByStoreId[report.storeId].push(report);
  }

  return {
    totalReports: reports.length,
    reportedStores: Object.keys(countByStoreId).length,
    countByStoreId,
    countBySlug,
    reportsByStoreId
  };
}
