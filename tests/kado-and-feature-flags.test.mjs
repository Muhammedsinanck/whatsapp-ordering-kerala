import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTs } from './helpers/load-ts.mjs';

const { isAiImageGeneratorEnabled, parseBooleanFlag } = loadTs('src/lib/feature-flags.ts');
const { isKadoApiKey, buildKadoSafetyIdentifier } = loadTs('src/lib/kado.ts');
const { parseRetryAfterSeconds } = loadTs('src/lib/ai-quota.ts');
const { sanitizeUnifiedCopilotOutput } = loadTs('src/lib/store-assistant.ts');

test('isAiImageGeneratorEnabled defaults to false and respects env toggles', () => {
  const prevServer = process.env.ENABLE_AI_IMAGE_GENERATOR;
  const prevPublic = process.env.NEXT_PUBLIC_ENABLE_AI_IMAGE_GENERATOR;
  try {
    delete process.env.ENABLE_AI_IMAGE_GENERATOR;
    delete process.env.NEXT_PUBLIC_ENABLE_AI_IMAGE_GENERATOR;
    assert.equal(isAiImageGeneratorEnabled(), false);

    for (const truthy of ['true', '1', 'yes', 'on', 'TRUE']) {
      process.env.ENABLE_AI_IMAGE_GENERATOR = truthy;
      assert.equal(isAiImageGeneratorEnabled(), true, `expected ${truthy} to enable`);
    }

    for (const falsy of ['false', '0', 'no', 'off', 'FALSE']) {
      process.env.ENABLE_AI_IMAGE_GENERATOR = falsy;
      assert.equal(isAiImageGeneratorEnabled(), false, `expected ${falsy} to disable`);
    }

    delete process.env.ENABLE_AI_IMAGE_GENERATOR;
    process.env.NEXT_PUBLIC_ENABLE_AI_IMAGE_GENERATOR = 'true';
    assert.equal(isAiImageGeneratorEnabled(), true);
    assert.equal(parseBooleanFlag(undefined, false), false);
  } finally {
    if (prevServer === undefined) delete process.env.ENABLE_AI_IMAGE_GENERATOR;
    else process.env.ENABLE_AI_IMAGE_GENERATOR = prevServer;
    if (prevPublic === undefined) delete process.env.NEXT_PUBLIC_ENABLE_AI_IMAGE_GENERATOR;
    else process.env.NEXT_PUBLIC_ENABLE_AI_IMAGE_GENERATOR = prevPublic;
  }
});

test('isKadoApiKey and buildKadoSafetyIdentifier handle keys and opaque seller IDs', () => {
  assert.equal(isKadoApiKey('kado_live_abc123'), true);
  assert.equal(isKadoApiKey('  kado_test_xyz '), true);
  assert.equal(isKadoApiKey('AIzaSy123'), false);
  assert.equal(isKadoApiKey('gsk_123'), false);
  assert.equal(isKadoApiKey(''), false);

  const prevOverride = process.env.KADO_SAFETY_IDENTIFIER;
  try {
    delete process.env.KADO_SAFETY_IDENTIFIER;
    const idA = buildKadoSafetyIdentifier('Seller@Example.com');
    const idB = buildKadoSafetyIdentifier('  seller@example.com ');
    assert.equal(idA, idB);
    assert.match(idA, /^kl_[a-f0-9]{32}$/);
    assert.equal(idA.includes('seller'), false);
    assert.equal(buildKadoSafetyIdentifier(''), 'kl_anonymous');

    process.env.KADO_SAFETY_IDENTIFIER = 'my_shared_dev_user';
    assert.equal(buildKadoSafetyIdentifier('Seller@Example.com'), 'my_shared_dev_user');
  } finally {
    if (prevOverride === undefined) delete process.env.KADO_SAFETY_IDENTIFIER;
    else process.env.KADO_SAFETY_IDENTIFIER = prevOverride;
  }
});

test('parseRetryAfterSeconds parses Kado ISO reset timestamps', () => {
  const futureIso = new Date(Date.now() + 90_000).toISOString();
  const sec = parseRetryAfterSeconds(
    null,
    `This workspace has reached its daily managed-user allowance. Resets at ${futureIso}.`
  );
  assert.ok(sec >= 80 && sec <= 100, `expected ~90s, got ${sec}`);
});

test('sanitizeUnifiedCopilotOutput strips generate_ai_photo when allowAiImageGeneration is false but preserves open_camera', () => {
  const stores = [
    {
      id: 'st-1',
      slug: 'sweet-bakes',
      name: 'Sweet Bakes',
      tagline: '',
      description: '',
      whatsappNumber: '919876543210',
      ownerEmail: 'seller@example.com',
      ownerName: 'Seller',
      templateId: 'bakery-fresh',
      deliverySettings: { flatFee: 0, freeAboveThreshold: 0, method: 'both', feeMode: 'chat' },
      products: [
        { id: 'p1', name: 'Chocolate Cake', description: '', price: 500, unit: '1 kg', imageUrl: '', inStock: true }
      ],
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z'
    }
  ];

  const outDisabled = sanitizeUnifiedCopilotOutput({
    stores,
    activeStoreSlug: 'sweet-bakes',
    currentPath: '/dashboard?store=sweet-bakes&tab=products',
    draftState: { products: [] },
    userText: 'generate AI photo for Chocolate Cake',
    parsed: {
      reply: 'Queued photo.',
      actions: [],
      uiDirectives: [{ type: 'generate_ai_photo', storeSlug: 'sweet-bakes', productName: 'Chocolate Cake' }]
    },
    mode: 'kado',
    allowAiImageGeneration: false
  });
  assert.equal(outDisabled.uiDirectives.filter((d) => d.type === 'generate_ai_photo').length, 0);

  const outCamera = sanitizeUnifiedCopilotOutput({
    stores,
    activeStoreSlug: 'sweet-bakes',
    currentPath: '/dashboard?store=sweet-bakes&tab=products',
    draftState: { products: [] },
    userText: 'open camera for Chocolate Cake',
    parsed: {
      reply: 'Opening camera!',
      actions: [],
      uiDirectives: [{ type: 'open_camera', storeSlug: 'sweet-bakes', productName: 'Chocolate Cake' }]
    },
    mode: 'kado',
    allowAiImageGeneration: false
  });
  assert.equal(outCamera.uiDirectives.filter((d) => d.type === 'open_camera').length, 1);
});
