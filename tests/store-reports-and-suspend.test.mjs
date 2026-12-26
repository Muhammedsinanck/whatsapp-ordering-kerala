import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadTs } from './helpers/load-ts.mjs';

test('store reports persist, filter, and summarize counts accurately in isolated storage', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kadalink-reports-'));
  const prevDir = process.env.KADALINK_DATA_DIR;
  process.env.KADALINK_DATA_DIR = tmpDir;

  try {
    const reportsDb = loadTs('src/lib/reports-db.ts');
    const now = Date.now();

    await reportsDb.withReportWrite(() =>
      reportsDb.createStoreReport({
        id: 'rep-1',
        storeId: 'store-fake-1',
        storeSlug: 'fake-brand',
        storeName: 'Fake Brand',
        ownerEmail: 'scammer@example.com',
        reason: 'impersonation',
        details: 'Cloned our official Shopify store.',
        reporterContact: 'founder@realbrand.com',
        createdAt: new Date(now - 2000).toISOString()
      })
    );

    await reportsDb.withReportWrite(() =>
      reportsDb.createStoreReport({
        id: 'rep-2',
        storeId: 'store-fake-1',
        storeSlug: 'fake-brand',
        storeName: 'Fake Brand',
        ownerEmail: 'scammer@example.com',
        reason: 'scam_fraud',
        details: 'Asked for prepaid UPI.',
        createdAt: new Date(now - 1000).toISOString()
      })
    );

    await reportsDb.withReportWrite(() =>
      reportsDb.createStoreReport({
        id: 'rep-3',
        storeId: 'store-other-2',
        storeSlug: 'other-shop',
        storeName: 'Other Shop',
        ownerEmail: 'other@example.com',
        reason: 'counterfeit',
        createdAt: new Date(now).toISOString()
      })
    );

    const all = await reportsDb.getAllStoreReports();
    assert.equal(all.length, 3);
    assert.equal(all[0].id, 'rep-3'); // newest first

    const bySlug = await reportsDb.getStoreReportsBySlug('FAKE-BRAND');
    assert.equal(bySlug.length, 2);
    assert.equal(bySlug[0].id, 'rep-2');

    const byStoreId = await reportsDb.getStoreReportsByStoreId('store-fake-1');
    assert.equal(byStoreId.length, 2);

    const summary = reportsDb.summarizeStoreReports(all);
    assert.equal(summary.totalReports, 3);
    assert.equal(summary.reportedStores, 2);
    assert.equal(summary.countByStoreId['store-fake-1'], 2);
    assert.equal(summary.countByStoreId['store-other-2'], 1);
    assert.equal(summary.countBySlug['fake-brand'], 2);
    assert.equal(summary.reportsByStoreId['store-fake-1'].length, 2);
  } finally {
    if (prevDir === undefined) delete process.env.KADALINK_DATA_DIR;
    else process.env.KADALINK_DATA_DIR = prevDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('store suspended state persists cleanly via db saveStore / getStoreBySlug', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kadalink-suspend-'));
  const prevDir = process.env.KADALINK_DATA_DIR;
  process.env.KADALINK_DATA_DIR = tmpDir;

  try {
    const db = loadTs('src/lib/db.ts');
    const now = new Date().toISOString();
    const store = {
      id: 'store-susp-1',
      slug: 'susp-test',
      name: 'Susp Test Store',
      tagline: '',
      description: '',
      whatsappNumber: '919876543210',
      ownerEmail: 'seller@example.com',
      ownerName: 'Seller',
      templateId: 'modern-minimal',
      deliverySettings: { flatFee: 0, freeAboveThreshold: 0 },
      products: [],
      createdAt: now,
      updatedAt: now
    };

    await db.saveStore(store);
    await db.saveStore({
      ...store,
      suspended: true,
      suspendedAt: now,
      suspendedReason: 'Brand impersonation / Fake clone',
      suspendedBy: 'admin@example.com'
    });

    const suspended = await db.getStoreBySlug('susp-test');
    assert.ok(suspended);
    assert.equal(suspended.suspended, true);
    assert.equal(suspended.suspendedReason, 'Brand impersonation / Fake clone');

    await db.saveStore({
      ...suspended,
      suspended: false,
      suspendedAt: undefined,
      suspendedReason: undefined,
      suspendedBy: undefined
    });

    const restored = await db.getStoreBySlug('susp-test');
    assert.ok(restored);
    assert.equal(restored.suspended, false);
    assert.equal(restored.suspendedReason, undefined);
  } finally {
    if (prevDir === undefined) delete process.env.KADALINK_DATA_DIR;
    else process.env.KADALINK_DATA_DIR = prevDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('all storefront views render tamper-proof StoreReportBar outside sandboxed custom iframes', () => {
  const customCodeView = fs.readFileSync('src/components/CustomCodeStorefrontView.tsx', 'utf8');
  const iframeIdx = customCodeView.indexOf('<iframe');
  const reportBarIdx = customCodeView.indexOf('<StoreReportBar');
  assert.ok(iframeIdx >= 0, 'CustomCodeStorefrontView should contain iframe');
  assert.ok(reportBarIdx > iframeIdx, 'StoreReportBar must be rendered outside/after iframe in host DOM');

  const customView = fs.readFileSync('src/components/CustomStorefrontView.tsx', 'utf8');
  assert.match(customView, /<StoreReportBar[\s\S]*storeSlug=\{store\.slug\}/);

  const defaultView = fs.readFileSync('src/components/StorefrontView.tsx', 'utf8');
  assert.match(defaultView, /<StoreReportBar[\s\S]*variant="inline"/);
});
