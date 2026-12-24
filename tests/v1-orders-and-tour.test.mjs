import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadTs } from './helpers/load-ts.mjs';

if (typeof globalThis.CSS === 'undefined') {
  globalThis.CSS = { escape: (s) => String(s).replace(/([^a-zA-Z0-9_-])/g, '\\$1') };
}

const { isVoiceAssistantEnabled } = loadTs('src/lib/feature-flags.ts');
const { canAccessStoreAssistant } = loadTs('src/lib/accounts.ts');
const { computeOrderTotals, generateOrderNumber } = loadTs('src/lib/commerce.ts');
const {
  createOrder,
  getOrdersByOwner,
  updateOrder,
  updateOrderStatus,
  deleteOrder,
  filterOrdersByDateRange,
  summarizeOrders
} = loadTs('src/lib/orders-db.ts');
const { formatCopy } = loadTs('src/lib/i18n.ts');
const { chooseTourCardPlacement, resolveTourSteps } = loadTs('src/lib/guided-tour.ts');
const { tryInstantCopilotFastPath } = loadTs('src/lib/store-assistant.ts');
const { planNavigationChoreography } = loadTs('src/lib/ui-choreographer.ts');

test('isVoiceAssistantEnabled defaults to false and respects env toggles', () => {
  const prevServer = process.env.ENABLE_VOICE_ASSISTANT;
  const prevPublic = process.env.NEXT_PUBLIC_ENABLE_VOICE_ASSISTANT;
  try {
    delete process.env.ENABLE_VOICE_ASSISTANT;
    delete process.env.NEXT_PUBLIC_ENABLE_VOICE_ASSISTANT;
    assert.equal(isVoiceAssistantEnabled(), false);

    process.env.ENABLE_VOICE_ASSISTANT = 'true';
    assert.equal(isVoiceAssistantEnabled(), true);

    process.env.ENABLE_VOICE_ASSISTANT = 'false';
    assert.equal(isVoiceAssistantEnabled(), false);

    delete process.env.ENABLE_VOICE_ASSISTANT;
    process.env.NEXT_PUBLIC_ENABLE_VOICE_ASSISTANT = '1';
    assert.equal(isVoiceAssistantEnabled(), true);
  } finally {
    if (prevServer === undefined) delete process.env.ENABLE_VOICE_ASSISTANT;
    else process.env.ENABLE_VOICE_ASSISTANT = prevServer;
    if (prevPublic === undefined) delete process.env.NEXT_PUBLIC_ENABLE_VOICE_ASSISTANT;
    else process.env.NEXT_PUBLIC_ENABLE_VOICE_ASSISTANT = prevPublic;
  }
});

test('computeOrderTotals calculates subtotal, delivery fees, pickup = 0, and rejects unavailable items', () => {
  const baseProducts = [
    { id: 'p1', name: 'Chocolate Cake', description: '', price: 500, unit: '1 Kg', imageUrl: '', inStock: true },
    { id: 'p2', name: 'Brownie Box', description: '', price: 250, unit: 'Box', imageUrl: '', inStock: true },
    { id: 'p3', name: 'Sold Out Tart', description: '', price: 150, unit: '1 Pc', imageUrl: '', inStock: false }
  ];

  // Free delivery
  const freeOut = computeOrderTotals(
    { products: baseProducts, deliverySettings: { method: 'both', feeMode: 'free', flatFee: 50, freeAboveThreshold: 0 } },
    [{ productId: 'p1', quantity: 2 }],
    'delivery'
  );
  assert.equal(freeOut.subtotal, 1000);
  assert.equal(freeOut.deliveryFee, 0);
  assert.equal(freeOut.total, 1000);
  assert.equal(freeOut.deliveryFeeMode, 'free');

  // Flat delivery below threshold
  const flatBelow = computeOrderTotals(
    { products: baseProducts, deliverySettings: { method: 'both', feeMode: 'flat', flatFee: 60, freeAboveThreshold: 800 } },
    [{ productId: 'p2', quantity: 2 }],
    'delivery'
  );
  assert.equal(flatBelow.subtotal, 500);
  assert.equal(flatBelow.deliveryFee, 60);
  assert.equal(flatBelow.total, 560);

  // Flat delivery waived above threshold
  const flatAbove = computeOrderTotals(
    { products: baseProducts, deliverySettings: { method: 'both', feeMode: 'flat', flatFee: 60, freeAboveThreshold: 800 } },
    [{ productId: 'p1', quantity: 2 }],
    'delivery'
  );
  assert.equal(flatAbove.subtotal, 1000);
  assert.equal(flatAbove.deliveryFee, 0);
  assert.equal(flatAbove.total, 1000);

  // Pickup always has deliveryFee = 0 even with flat delivery configured
  const pickupOut = computeOrderTotals(
    { products: baseProducts, deliverySettings: { method: 'both', feeMode: 'flat', flatFee: 60, freeAboveThreshold: 0 } },
    [{ productId: 'p2', quantity: 1 }],
    'pickup'
  );
  assert.equal(pickupOut.deliveryFee, 0);
  assert.equal(pickupOut.total, 250);

  // Chat fee mode
  const chatOut = computeOrderTotals(
    { products: baseProducts, deliverySettings: { method: 'both', feeMode: 'chat', flatFee: 0, freeAboveThreshold: 0 } },
    [{ productId: 'p1', quantity: 1 }],
    'delivery'
  );
  assert.equal(chatOut.deliveryFeeMode, 'chat');
  assert.equal(chatOut.deliveryFee, 0);

  // Rejects missing and sold-out products
  assert.throws(
    () => computeOrderTotals({ products: baseProducts, deliverySettings: { flatFee: 0, freeAboveThreshold: 0 } }, [{ productId: 'missing', quantity: 1 }], 'delivery'),
    /not found/i
  );
  assert.throws(
    () => computeOrderTotals({ products: baseProducts, deliverySettings: { flatFee: 0, freeAboveThreshold: 0 } }, [{ productId: 'p3', quantity: 1 }], 'delivery'),
    /sold out/i
  );
});

test('orders-db persists, filters by owner, updates status, and summarizes orders', async () => {
  const prevDir = process.env.KADALINK_DATA_DIR;
  const prevBlob = process.env.BLOB_READ_WRITE_TOKEN;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kadalink-orders-test-'));
  try {
    process.env.KADALINK_DATA_DIR = tempDir;
    delete process.env.BLOB_READ_WRITE_TOKEN;
    const { saveUser, getUserByEmail } = loadTs('src/lib/db.ts', { fresh: true });

    const orderNo = generateOrderNumber();
    assert.match(orderNo, /^KL-\d{4}$/);

    const now = new Date().toISOString();
    await createOrder({
      id: 'ord-test-1',
      orderNumber: orderNo,
      storeId: 'st-1',
      storeSlug: 'sweet-bakes',
      storeName: 'Sweet Bakes',
      ownerEmail: 'baker@example.com',
      currency: 'INR',
      customerName: 'Asha Menon',
      customerPhone: '919876543210',
      fulfillment: 'delivery',
      address: 'MG Road, Kochi',
      paymentMethod: 'chat',
      paymentChannel: 'whatsapp_checkout',
      items: [{ productId: 'p1', name: 'Cake', price: 500, quantity: 1 }],
      subtotal: 500,
      deliveryFee: 0,
      deliveryFeeMode: 'chat',
      total: 500,
      status: 'pending',
      createdAt: now,
      updatedAt: now
    });

    await createOrder({
      id: 'ord-test-2',
      orderNumber: 'KL-9999',
      storeId: 'st-2',
      storeSlug: 'other-shop',
      storeName: 'Other Shop',
      ownerEmail: 'other@example.com',
      currency: 'INR',
      customerName: 'Rahul',
      customerPhone: '919876500000',
      fulfillment: 'pickup',
      paymentMethod: 'cod',
      paymentChannel: 'whatsapp_checkout',
      items: [{ productId: 'p2', name: 'Chips', price: 150, quantity: 2 }],
      subtotal: 300,
      deliveryFee: 0,
      deliveryFeeMode: 'free',
      total: 300,
      status: 'pending',
      createdAt: now,
      updatedAt: now
    });

    const bakerOrders = await getOrdersByOwner('BAKER@example.com');
    assert.equal(bakerOrders.length, 1);
    assert.equal(bakerOrders[0].id, 'ord-test-1');

    const updated = await updateOrderStatus('ord-test-1', 'delivered');
    assert.equal(updated?.status, 'delivered');

    const afterOrders = await getOrdersByOwner('baker@example.com');
    const summary = summarizeOrders(afterOrders);
    assert.deepEqual(summary, { total: 1, pending: 0, delivered: 1, cancelled: 0 });
  } finally {
    if (prevDir === undefined) delete process.env.KADALINK_DATA_DIR;
    else process.env.KADALINK_DATA_DIR = prevDir;
    if (prevBlob === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = prevBlob;
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('resolveTourSteps returns v1 steps across Home, Onboarding, Dashboard, Orders, Editor, and Storefront', () => {
  const homeNew = resolveTourSteps({ pathname: '/', isSignedIn: false, hasStores: false });
  assert.equal(homeNew[0].targets[0], 'cta-create-store');

  const homeReturning = resolveTourSteps({ pathname: '/', isSignedIn: true, hasStores: true });
  assert.equal(homeReturning[0].targets[0], 'cta-returning-dashboard');
  assert.ok(homeReturning.some((s) => s.targets.includes('cta-home-orders') && s.optional));

  const onbProducts = resolveTourSteps({ pathname: '/onboarding', isSignedIn: true, onboardingStep: 'products' });
  const photoStep = onbProducts.find((s) => s.id === 'onb-photo');
  assert.ok(photoStep);
  assert.deepEqual(photoStep.targets, ['onb-photo-camera', 'onb-photo-gallery']);
  assert.equal(photoStep.optional, true);

  const onbPreview = resolveTourSteps({ pathname: '/onboarding', isSignedIn: true, onboardingStep: 'review' });
  assert.equal(onbPreview.length, 1);
  assert.equal(onbPreview[0].id, 'onb-preview-publish');
  assert.deepEqual(onbPreview[0].targets, ['onb-publish']);
  assert.equal(onbPreview[0].noBackdrop, true);
  assert.equal(onbPreview.some((s) => s.targets.includes('btn-onb-more-details')), false);

  const onbPhoneModal = resolveTourSteps({
    pathname: '/onboarding',
    isSignedIn: true,
    onboardingStep: 'review',
    publishPhoneModalOpen: true
  });
  assert.deepEqual(onbPhoneModal.map((s) => s.id), ['onb-phone-modal', 'onb-confirm-publish']);
  assert.equal(Boolean(onbPhoneModal[0].noBackdrop), false);

  const dashStores = resolveTourSteps({ pathname: '/dashboard', isSignedIn: true, dashboardView: 'stores' });
  assert.deepEqual(dashStores[0].targets, ['btn-copy-store-*', 'btn-share-whatsapp-*']);

  const dashOrders = resolveTourSteps({ pathname: '/dashboard', isSignedIn: true, dashboardView: 'orders' });
  assert.ok(dashOrders.some((s) => s.targets.includes('orders-store-filter') && s.optional));

  const dashEditor = resolveTourSteps({ pathname: '/dashboard', isSignedIn: true, dashboardView: 'editor' });
  assert.deepEqual(dashEditor[0].targets, ['tab-products', 'tab-share', 'tab-settings']);

  const storefront = resolveTourSteps({ pathname: '/store/sweet-bakes' });
  assert.equal(storefront[0].targets[0], 'btn-sf-add-*');
});

test('AI assistant fast-path and choreographer support Unified Orders Dashboard and Share tab', () => {
  const stores = [
    { id: 's1', slug: 'sweet-bakes', name: 'Sweet Bakes', whatsappNumber: '919876543210', products: [] }
  ];

  const ordersRes = tryInstantCopilotFastPath({
    message: 'show my orders',
    stores,
    draftState: { products: [] },
    origin: 'http://localhost:3000'
  });
  assert.equal(ordersRes?.uiDirectives[0]?.type, 'navigate');
  assert.equal(ordersRes?.uiDirectives[0]?.path, '/dashboard?view=orders');

  const ordersChoreo = planNavigationChoreography({
    currentPath: '/',
    targetPath: '/dashboard?view=orders'
  });
  assert.equal(ordersChoreo.postLand?.selector, '[data-ai-target="tab-dashboard-orders"]');

  const shareChoreo = planNavigationChoreography({
    currentPath: '/dashboard',
    targetPath: '/dashboard?store=sweet-bakes&tab=share',
    storeSlug: 'sweet-bakes',
    tab: 'share'
  });
  assert.equal(shareChoreo.postLand?.selector, '[data-ai-target="tab-share"]');
});

test('canAccessStoreAssistant allowlists only Hashim and Sinan emails', () => {
  assert.equal(canAccessStoreAssistant('ckmuhammedsinan@gmail.com'), true);
  assert.equal(canAccessStoreAssistant('  CKMuhammedSinan@gmail.com '), true);
  assert.equal(canAccessStoreAssistant('hashimck7@gmail.com'), true);
  assert.equal(canAccessStoreAssistant('HashimCK7@gmail.com'), true);

  assert.equal(canAccessStoreAssistant(''), false);
  assert.equal(canAccessStoreAssistant('sinan@gmail.com'), false);
  assert.equal(canAccessStoreAssistant('other@example.com'), false);
});

test('formatCopy interpolates variables regardless of order and keeps unknown placeholders intact', () => {
  assert.equal(
    formatCopy('Hi {name}, order #{orderNumber} is {status}.', {
      status: 'Delivered',
      name: 'Asha',
      orderNumber: 'KL-1001'
    }),
    'Hi Asha, order #KL-1001 is Delivered.'
  );
  assert.equal(formatCopy('Total {missing} ok', { other: '1' }), 'Total {missing} ok');
});

test('resolveTourSteps translates across ml/hi/ar, avoids mentioning Asha in default, and chooseTourCardPlacement avoids covering low targets', () => {
  const mlSteps = resolveTourSteps({ pathname: '/onboarding', isSignedIn: true, onboardingStep: 'country' }, 'ml');
  assert.ok(mlSteps.length >= 2);
  assert.match(mlSteps[1].title, /കടയുടെ|പേര്/);

  const hiSteps = resolveTourSteps({ pathname: '/store/sweet-bakes' }, 'hi');
  assert.ok(hiSteps[0].title.length > 0);
  assert.notEqual(hiSteps[0].title, resolveTourSteps({ pathname: '/store/sweet-bakes' }, 'en')[0].title);

  const arSteps = resolveTourSteps({ pathname: '/login' }, 'ar');
  assert.notEqual(arSteps[0].title, resolveTourSteps({ pathname: '/login' }, 'en')[0].title);

  const defaultSteps = resolveTourSteps({ pathname: '/unknown-page' }, 'en');
  assert.equal(/asha/i.test(defaultSteps[0].description), false);

  assert.equal(chooseTourCardPlacement([], 700), 'bottom');
  assert.equal(chooseTourCardPlacement([{ top: 120, height: 48 }], 700), 'bottom');
  assert.equal(chooseTourCardPlacement([{ top: 560, height: 56 }], 700), 'top');
});

test('saveUser with onboardingDraft: undefined deletes leftover onboardingDraft from disk JSON', async () => {
  const prevDir = process.env.KADALINK_DATA_DIR;
  const prevBlob = process.env.BLOB_READ_WRITE_TOKEN;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kadalink-draft-test-'));
  try {
    process.env.KADALINK_DATA_DIR = tempDir;
    delete process.env.BLOB_READ_WRITE_TOKEN;
    const { saveUser, getUserByEmail } = loadTs('src/lib/db.ts', { fresh: true });

    const baseUser = {
      id: 'usr-draft-1',
      name: 'Draft Seller',
      email: 'draftseller@example.com',
      role: 'seller',
      locale: 'en',
      createdAt: new Date().toISOString(),
      onboardingDraft: {
        id: 'store-11111111-1111-1111-1111-111111111111',
        step: 'products',
        locale: 'en',
        whatsappNumber: '919876543210',
        name: 'Temporary Bake',
        country: 'IN',
        currency: 'INR',
        method: 'both',
        feeMode: 'chat',
        fee: '',
        products: [],
        productName: '',
        productPrice: '',
        productPhoto: ''
      }
    };

    await saveUser(baseUser);
    let saved = await getUserByEmail('draftseller@example.com');
    assert.equal(saved?.onboardingDraft?.name, 'Temporary Bake');

    await saveUser({ ...saved, onboardingDraft: undefined });
    const cleared = await getUserByEmail('draftseller@example.com');
    assert.equal(cleared?.onboardingDraft, undefined);
    assert.equal('onboardingDraft' in cleared, false);
  } finally {
    if (prevDir === undefined) delete process.env.KADALINK_DATA_DIR;
    else process.env.KADALINK_DATA_DIR = prevDir;
    if (prevBlob === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = prevBlob;
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('getSavedClientLanguage distinguishes unset vs explicit selection and subscribeClientLanguage notifies immediately', () => {
  const store = new Map();
  const prevWindow = globalThis.window;
  const prevLocalStorage = globalThis.localStorage;
  const prevCustomEvent = globalThis.CustomEvent;
  try {
    const fakeStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k)
    };
    const fakeWindow = {
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true
    };
    globalThis.localStorage = fakeStorage;
    globalThis.window = fakeWindow;
    globalThis.CustomEvent = class FakeCustomEvent {
      constructor(type, init) {
        this.type = type;
        this.detail = init?.detail;
      }
    };

    const i18nMod = loadTs('src/lib/i18n.ts', { fresh: true });
    assert.equal(i18nMod.getSavedClientLanguage(), null);
    assert.equal(i18nMod.getClientLanguage(), 'en');

    let calls = 0;
    const unsub = i18nMod.subscribeClientLanguage(() => {
      calls += 1;
    });
    i18nMod.setClientLanguage('ml');
    assert.equal(i18nMod.getSavedClientLanguage(), 'ml');
    assert.equal(i18nMod.getClientLanguage(), 'ml');
    assert.equal(calls, 1);
    unsub();
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLocalStorage;
    if (prevCustomEvent === undefined) delete globalThis.CustomEvent;
    else globalThis.CustomEvent = prevCustomEvent;
  }
});

test('all v1-copy dictionaries define non-empty strings across en, ml, hi, and ar', () => {
  const v1Copy = loadTs('src/lib/v1-copy.ts');
  const dicts = [
    v1Copy.HOME_EXTRA_COPY,
    v1Copy.HOW_IT_WORKS_DEMO_COPY,
    v1Copy.STOREFRONT_EXTRA_COPY,
    v1Copy.ONBOARDING_EXTRA_COPY,
    v1Copy.SHARE_MODAL_COPY,
    v1Copy.CAMERA_MODAL_COPY
  ];
  for (const dict of dicts) {
    for (const loc of ['en', 'ml', 'hi', 'ar']) {
      assert.ok(dict[loc], `Missing locale ${loc}`);
      for (const [k, val] of Object.entries(dict[loc])) {
        assert.equal(typeof val, 'string', `${loc}.${k} must be a string`);
        assert.ok(val.trim().length > 0, `${loc}.${k} must be non-empty`);
      }
    }
  }
});

test('selectStatusProducts excludes out-of-stock items and prioritizes items with photos up to limit', () => {
  const { selectStatusProducts } = loadTs('src/lib/share-store.ts');
  const picked = selectStatusProducts(
    {
      products: [
        { id: '1', name: 'Text Only A', price: 100, imageUrl: '', inStock: true },
        { id: '2', name: 'Sold Out Photo', price: 200, imageUrl: '/uploads/x.jpg', inStock: false },
        { id: '3', name: 'Photo Item B', price: 300, imageUrl: '/uploads/b.jpg', inStock: true },
        { id: '4', name: 'Photo Item C', price: 400, imageUrl: '/uploads/c.jpg', inStock: true },
        { id: '5', name: 'Text Only D', price: 500, imageUrl: '', inStock: true },
        { id: '6', name: 'Text Only E', price: 600, imageUrl: '', inStock: true }
      ]
    },
    4
  );
  assert.deepEqual(
    picked.map((p) => p.id),
    ['3', '4', '1', '5']
  );
});

test('StoreSetup removes Try a Test Order link and CartDrawer places WhatsApp order directly without message review screen', () => {
  const setupSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/StoreSetup.tsx'), 'utf8');
  assert.doesNotMatch(setupSrc, /link-onb-test-store/);
  assert.doesNotMatch(setupSrc, /\?test=1/);

  const cartSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/CartDrawer.tsx'), 'utf8');
  assert.doesNotMatch(cartSrc, /btn-checkout-review/);
  assert.doesNotMatch(cartSrc, /stage === 'message'/);
  assert.match(cartSrc, /btn-checkout-place-order/);
  assert.match(cartSrc, /overflow-y-auto/);

  const sfSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/StorefrontView.tsx'), 'utf8');
  assert.doesNotMatch(sfSrc, /TourModeButton/);
  assert.doesNotMatch(sfSrc, /overflow-x-auto no-scrollbar/);
  assert.match(sfSrc, /data-ai-target="owner-edit-store"/);
});

test('orders-db updateOrder saves/clears sellerNote, deleteOrder removes order, and filterOrdersByDateRange filters inclusively', async () => {
  const prevDir = process.env.KADALINK_DATA_DIR;
  const prevBlob = process.env.BLOB_READ_WRITE_TOKEN;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kadalink-orders-v2-test-'));
  try {
    process.env.KADALINK_DATA_DIR = tempDir;
    delete process.env.BLOB_READ_WRITE_TOKEN;

    await createOrder({
      id: 'ord-note-1',
      orderNumber: 'KL-2001',
      storeId: 'st-1',
      storeSlug: 'sweet-bakes',
      storeName: 'Sweet Bakes',
      ownerEmail: 'seller@example.com',
      currency: 'INR',
      customerName: 'Nadia',
      customerPhone: '919876543210',
      fulfillment: 'delivery',
      address: 'Kochi',
      notes: 'Ring bell',
      paymentMethod: 'upi',
      paymentChannel: 'whatsapp_checkout',
      items: [{ productId: 'p1', name: 'Cake', price: 500, quantity: 1 }],
      subtotal: 500,
      deliveryFee: 0,
      deliveryFeeMode: 'free',
      total: 500,
      status: 'pending',
      createdAt: new Date(2026, 11, 10, 10, 30, 0).toISOString(),
      updatedAt: new Date(2026, 11, 10, 10, 30, 0).toISOString()
    });

    await createOrder({
      id: 'ord-note-2',
      orderNumber: 'KL-2002',
      storeId: 'st-1',
      storeSlug: 'sweet-bakes',
      storeName: 'Sweet Bakes',
      ownerEmail: 'seller@example.com',
      currency: 'INR',
      customerName: 'Arjun',
      customerPhone: '919876543211',
      fulfillment: 'pickup',
      paymentMethod: 'cod',
      paymentChannel: 'whatsapp_checkout',
      items: [{ productId: 'p2', name: 'Cookies', price: 200, quantity: 1 }],
      subtotal: 200,
      deliveryFee: 0,
      deliveryFeeMode: 'free',
      total: 200,
      status: 'delivered',
      createdAt: new Date(2026, 11, 14, 15, 0, 0).toISOString(),
      updatedAt: new Date(2026, 11, 14, 15, 0, 0).toISOString()
    });

    const withNote = await updateOrder('ord-note-1', { sellerNote: '  Paid advance  ' });
    assert.equal(withNote?.sellerNote, 'Paid advance');
    assert.equal(withNote?.status, 'pending');
    assert.equal(withNote?.notes, 'Ring bell');

    const clearedNote = await updateOrder('ord-note-1', { sellerNote: '   ' });
    assert.equal(clearedNote?.sellerNote, undefined);

    const allOrders = await getOrdersByOwner('seller@example.com');
    assert.equal(filterOrdersByDateRange(allOrders, {}).length, 2);
    assert.deepEqual(
      filterOrdersByDateRange(allOrders, { from: '2026-12-10', to: '2026-12-10' }).map((o) => o.id),
      ['ord-note-1']
    );
    assert.deepEqual(
      filterOrdersByDateRange(allOrders, { from: '2026-12-11', to: '2026-12-14' }).map((o) => o.id),
      ['ord-note-2']
    );

    const deleted = await deleteOrder('ord-note-1');
    assert.equal(deleted, true);
    assert.equal(await deleteOrder('ord-note-1'), false);
    const remaining = await getOrdersByOwner('seller@example.com');
    assert.deepEqual(remaining.map((o) => o.id), ['ord-note-2']);
  } finally {
    if (prevDir === undefined) delete process.env.KADALINK_DATA_DIR;
    else process.env.KADALINK_DATA_DIR = prevDir;
    if (prevBlob === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = prevBlob;
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('ORDERS_COPY defines non-empty 4-locale strings and DEVELOPMENT_CHECKLIST.md + AGENTS.md exist', () => {
  const { ORDERS_COPY } = loadTs('src/lib/v1-copy.ts');
  for (const loc of ['en', 'ml', 'hi', 'ar']) {
    assert.ok(ORDERS_COPY[loc]);
    for (const [k, val] of Object.entries(ORDERS_COPY[loc])) {
      assert.equal(typeof val, 'string', `ORDERS_COPY.${loc}.${k} must be a string`);
      assert.ok(val.trim().length > 0, `ORDERS_COPY.${loc}.${k} must be non-empty`);
    }
  }
  assert.equal(fs.existsSync(path.join(process.cwd(), 'DEVELOPMENT_CHECKLIST.md')), true);
  assert.equal(fs.existsSync(path.join(process.cwd(), 'AGENTS.md')), true);
});

test('Home page is a dynamic Server Component hydrating initial stores without guest flash and Dashboard keeps loading active on sign-in', () => {
  const homePageSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/page.tsx'), 'utf8');
  assert.doesNotMatch(homePageSrc, /'use client'/);
  assert.match(homePageSrc, /export const dynamic = 'force-dynamic'/);
  assert.match(homePageSrc, /cookies\(\)/);
  assert.match(homePageSrc, /SESSION_COOKIE/);
  assert.match(homePageSrc, /getStoresByOwner/);
  assert.match(homePageSrc, /<HomeClient/);

  const homeClientSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/HomeClient.tsx'), 'utf8');
  assert.match(homeClientSrc, /<Navbar initialUser=\{user\}/);

  const dashSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/dashboard/page.tsx'), 'utf8');
  assert.match(dashSrc, /onSuccess=\{\(u\) => \{\s*setLoading\(true\);\s*setUser\(u\);\s*void loadUserStores/);
});
