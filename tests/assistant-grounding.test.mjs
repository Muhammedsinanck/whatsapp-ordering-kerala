import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTs } from './helpers/load-ts.mjs';

const {
  sanitizeUnifiedCopilotOutput,
  isConfirmPhrase,
  isCancelPhrase,
  detectSpokenLanguage,
  resolveShareDirective
} = loadTs('src/lib/store-assistant.ts');

const STORES = [
  {
    id: 'st-1',
    slug: 'malabar-handloom',
    name: 'Malabar Handloom',
    whatsappNumber: '919846123456',
    currency: 'INR',
    country: 'IN',
    locale: 'en',
    templateId: 'boutique-elegance',
    products: [
      { id: 'p-1', name: 'Premium Cotton Saree', price: 1500, inStock: true, imageUrl: '', description: '', unit: '1pc' }
    ]
  },
  {
    id: 'st-2',
    slug: 'centry-handlooms',
    name: 'Centry handlooms',
    whatsappNumber: '919846123456',
    currency: 'INR',
    country: 'IN',
    locale: 'en',
    templateId: 'boutique-elegance',
    products: [
      { id: 'p-2', name: 'Designer Cotton Fabric', price: 800, inStock: true, imageUrl: '', description: '', unit: '1m' }
    ]
  },
  {
    id: 'st-3',
    slug: 'abdul-store',
    name: "Abdul's Store",
    whatsappNumber: '919846123456',
    currency: 'INR',
    country: 'IN',
    locale: 'en',
    templateId: 'modern-minimal',
    products: []
  }
];

test('drops hallucinated /store/<slug> navigation and orphan AI photos for uncreated stores', () => {
  const out = sanitizeUnifiedCopilotOutput({
    stores: STORES,
    activeStoreSlug: 'centry-handlooms',
    currentPath: '/',
    draftState: { products: [] },
    userText: 'I would like to create a new store I am a home baker who creates pizza and Malabar snacks',
    parsed: {
      reply: 'Setting up your home bakery store!',
      uiDirectives: [
        { type: 'navigate', path: '/store/malabar-pizza-snacks', storeSlug: 'malabar-pizza-snacks' },
        { type: 'generate_ai_photo', productName: 'Homemade Pizza' },
        { type: 'generate_ai_photo', productName: 'Authentic Malabar Snacks' }
      ],
      actions: []
    },
    mode: 'gemini'
  });

  assert.deepEqual(out.uiDirectives, []);
  assert.deepEqual(out.actions, []);
});

test('drops unprompted navigation on greetings and Q&A', () => {
  const helloOut = sanitizeUnifiedCopilotOutput({
    stores: STORES,
    currentPath: '/',
    draftState: { products: [] },
    userText: 'hello',
    parsed: {
      reply: 'Hello! Welcome to KadaLink.',
      uiDirectives: [{ type: 'navigate', path: '/onboarding' }],
      actions: []
    },
    mode: 'gemini'
  });
  assert.deepEqual(helloOut.uiDirectives, []);

  const qaOut = sanitizeUnifiedCopilotOutput({
    stores: [],
    currentPath: '/dashboard',
    draftState: { products: [] },
    userText: "so I don't have any stores",
    parsed: {
      reply: "That's right, you don't have any stores yet.",
      uiDirectives: [{ type: 'navigate', path: '/dashboard' }],
      actions: []
    },
    mode: 'gemini'
  });
  assert.deepEqual(qaOut.uiDirectives, []);
});

test('matches speech-typo store names ("century handloom") without colliding unrelated names ("malabar-pizza-snacks")', () => {
  const typoOut = sanitizeUnifiedCopilotOutput({
    stores: STORES,
    draftState: { products: [] },
    userText: 'delete century handloom',
    parsed: {
      reply: 'Ready to delete Centry handlooms.',
      actions: [{ type: 'delete_store', storeName: 'century handloom' }]
    },
    mode: 'gemini'
  });
  assert.equal(typoOut.actions.length, 1);
  assert.equal(typoOut.actions[0].storeSlug, 'centry-handlooms');

  const unrelatedOut = sanitizeUnifiedCopilotOutput({
    stores: STORES,
    draftState: { products: [] },
    userText: 'delete malabar pizza snacks',
    parsed: {
      reply: 'Store not found.',
      actions: [{ type: 'delete_store', storeSlug: 'malabar-pizza-snacks' }]
    },
    mode: 'gemini'
  });
  assert.equal(unrelatedOut.actions.length, 0);
});

test('preserves all distinct delete_store actions and deduplicates repeated ones', () => {
  const out = sanitizeUnifiedCopilotOutput({
    stores: STORES,
    draftState: { products: [] },
    userText: 'delete all three stores',
    parsed: {
      reply: 'Ready to delete all 3 stores.',
      actions: [
        { type: 'delete_store', storeSlug: 'malabar-handloom' },
        { type: 'delete_store', storeSlug: 'centry-handlooms' },
        { type: 'delete_store', storeSlug: 'abdul-store' },
        { type: 'delete_store', storeSlug: 'abdul-store' }
      ]
    },
    mode: 'gemini'
  });
  assert.deepEqual(
    out.actions.map((a) => a.storeSlug),
    ['malabar-handloom', 'centry-handlooms', 'abdul-store']
  );
});

test('recognizes natural and STT-corrupted approval phrases without false positives', () => {
  for (const ok of [
    'yes',
    'yes delete',
    'yes  you can do',
    'iss do that',
    'ok delete them',
    'yes please save all changes',
    'sheri cheyyu',
    'haan kar do'
  ]) {
    assert.equal(isConfirmPhrase(ok), true, `expected confirm: ${ok}`);
  }
  for (const no of [
    'delete all stores',
    'delete Abdul Store',
    'yes and change price to 300',
    'hello',
    'create a new store'
  ]) {
    assert.equal(isConfirmPhrase(no), false, `expected NOT confirm: ${no}`);
  }
  assert.equal(isCancelPhrase('no cancel'), true);
  assert.equal(isCancelPhrase('venda'), true);
});

test('detects spoken language switches and native scripts', () => {
  assert.equal(detectSpokenLanguage('ഞാൻ മലയാളത്തിലാണ് ഇനി സംസാരിക്കുക.'), 'ml');
  assert.equal(detectSpokenLanguage('Please speak in Malayalam'), 'ml');
  assert.equal(detectSpokenLanguage('switch to Hindi'), 'hi');
  assert.equal(detectSpokenLanguage('مرحبا'), 'ar');
  assert.equal(detectSpokenLanguage('hello'), null);
});

test('share directive resolves both explicit share and "the link of the website"', () => {
  const a = resolveShareDirective({
    text: 'Can you share the link of the website?',
    stores: STORES,
    activeStoreSlug: 'centry-handlooms'
  });
  assert.equal(a?.directive.type, 'share_store');
  assert.equal(a?.directive.storeSlug, 'centry-handlooms');

  const b = resolveShareDirective({
    text: 'the link of the website',
    stores: STORES,
    activeStoreSlug: 'centry-handlooms'
  });
  assert.equal(b?.directive.type, 'share_store');
  assert.equal(b?.directive.storeSlug, 'centry-handlooms');
});

test('never claims "Launching live!" when WhatsApp number is missing; asks honestly and opens /onboarding', () => {
  const draft = {
    name: 'Malabar Crust & Spice',
    products: [
      { id: 'd1', name: 'Royal Malabari Biryani', price: 320 },
      { id: 'd2', name: 'Kerala Style Pizza', price: 380 }
    ]
  };
  const out = sanitizeUnifiedCopilotOutput({
    stores: [],
    currentPath: '/',
    draftState: draft,
    userText: 'yes published life',
    parsed: {
      reply: 'Launching your Malabar Crust & Spice store live right now with your AI photos!',
      readyToLaunch: true,
      actions: [],
      uiDirectives: []
    },
    mode: 'gemini'
  });
  assert.equal(out.actions.length, 0);
  assert.match(out.reply, /WhatsApp number/i);
  assert.doesNotMatch(out.reply, /Launching your .* live right now/i);
  assert.ok(out.uiDirectives.some((d) => d.type === 'navigate' && d.path === '/onboarding'));
});

test('generates AI photos for create_draft products when requested during store launch', () => {
  const draft = {
    name: 'Malabar Crust & Spice',
    products: [
      { id: 'd1', name: 'Royal Malabari Biryani', price: 320 },
      { id: 'd2', name: 'Kerala Style Pizza', price: 380 }
    ]
  };
  const out = sanitizeUnifiedCopilotOutput({
    stores: [],
    currentPath: '/',
    draftState: draft,
    userText: 'I am ready to longest so you generate image yourself also',
    parsed: {
      reply: 'Launching your store now and generating stunning AI photos for all 2 items.',
      readyToLaunch: true,
      actions: [],
      uiDirectives: []
    },
    mode: 'gemini'
  });
  const photoDirs = out.uiDirectives.filter((d) => d.type === 'generate_ai_photo');
  assert.equal(photoDirs.length, 2);
  assert.equal(photoDirs[0].targetType, 'create_draft');
  assert.ok(out.uiDirectives.some((d) => d.type === 'navigate' && d.path === '/onboarding'));
});

test('"where is the site" / "show live" opens live store when published, or /onboarding honestly when still a draft', () => {
  const liveOut = sanitizeUnifiedCopilotOutput({
    stores: STORES,
    activeStoreSlug: 'centry-handlooms',
    currentPath: '/dashboard',
    draftState: { products: [] },
    userText: 'show live',
    parsed: { reply: 'Here is your live store!', actions: [], uiDirectives: [] },
    mode: 'gemini'
  });
  assert.ok(liveOut.uiDirectives.some((d) => d.type === 'navigate' && d.path === '/store/centry-handlooms'));

  const draftOut = sanitizeUnifiedCopilotOutput({
    stores: [],
    currentPath: '/',
    draftState: { name: 'Malabar Crust', products: [{ id: 'd1', name: 'Pizza', price: 300 }] },
    userText: "where is that I can't see",
    parsed: { reply: 'Here is your live store preview!', actions: [], uiDirectives: [] },
    mode: 'gemini'
  });
  assert.ok(draftOut.uiDirectives.some((d) => d.type === 'navigate' && d.path === '/onboarding'));
  assert.match(draftOut.reply, /still a draft|Before I can publish it live/i);
  assert.match(draftOut.reply, /WhatsApp number/i);
});

test('renames a draft product in place without adding duplicates or nagging tips', () => {
  const out = sanitizeUnifiedCopilotOutput({
    stores: [],
    currentPath: '/onboarding',
    draftState: {
      name: 'Malabar Crust',
      products: [
        { id: 'd1', name: 'Royal Mulberry Biryani', price: 320 },
        { id: 'd2', name: 'Kerala Style Pizza', price: 380 }
      ]
    },
    userText: "it's not Mulberry biriyani it is Malabari biryani",
    parsed: {
      reply: 'Corrected to Royal Malabari Biryani!',
      updateDraftProducts: [{ fromName: 'Royal Mulberry Biryani', name: 'Royal Malabari Biryani' }],
      addDraftProducts: [
        { name: 'Royal Malabari Biryani', price: 320 },
        { name: 'Kerala Style Pizza', price: 380 }
      ]
    },
    mode: 'gemini'
  });
  assert.equal(out.draftState.products.length, 2);
  assert.equal(out.draftState.products[0].name, 'Royal Malabari Biryani');
  assert.doesNotMatch(out.reply, /already in your list/i);
});
