import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadTs } from './helpers/load-ts.mjs';

const {
  computeRequiredSilenceMs,
  computeVadThresholds,
  BARE_FAST_SILENCE_MS,
  COMPLETE_SILENCE_MS,
  LONG_SENTENCE_SILENCE_MS,
  SHORT_FRAGMENT_SILENCE_MS,
  TRAILING_HOLD_MS
} = loadTs('src/lib/voice-endpointing.ts');

const { sanitizeVisibleControls, formatVisibleControlsForPrompt } = loadTs('src/lib/ui-action-manifest.ts');
const {
  sanitizeUnifiedCopilotOutput,
  phoneticKey,
  tryInstantCopilotFastPath,
  applyAssistantActions
} = loadTs('src/lib/store-assistant.ts');
const { sanitizeImageUrl } = loadTs('src/lib/vault.ts');
const {
  detectStoreVertical,
  getStoreImageGenerationTips,
  detectProgressIntent,
  getInteractiveProgressMessages,
  buildLiveNarratorFeed,
  analyzeStoreImprovements
} = loadTs('src/lib/store-tips.ts');
const {
  normalizeTtsText,
  buildTtsStylePrompt,
  pcm16ToWav
} = loadTs('src/lib/voice-tts.ts');
const {
  registerOpenOverlay,
  getOpenOverlays,
  closeOverlay,
  closeUnwantedOverlays,
  detectCloseWindowIntent,
  isPlanPivotPhrase,
  detectPhotoChoiceIntent,
  detectStopMicIntent
} = loadTs('src/lib/ui-window-manager.ts');
const {
  isQuotaExhaustedError,
  parseRetryAfterSeconds,
  markQuotaExhausted,
  markModelQuotaExhausted,
  getQuotaCooldown,
  getModelQuotaCooldown,
  clearQuotaState,
  buildManualGuidesForContext,
  buildQuotaExhaustedReply
} = loadTs('src/lib/ai-quota.ts');

test('endpointing keeps crisp 1-word commands snappy while giving long sentences generous breathing room', () => {
  assert.equal(computeRequiredSilenceMs({ transcript: 'yes', turnElapsedMs: 900 }).requiredMs, BARE_FAST_SILENCE_MS);
  assert.equal(computeRequiredSilenceMs({ transcript: 'cancel', turnElapsedMs: 1200 }).requiredMs, BARE_FAST_SILENCE_MS);

  // Mid-sentence connectors hold 3.1s so the seller is never cut off mid-thought
  assert.equal(
    computeRequiredSilenceMs({ transcript: 'Create a store called Malabar Crust and', turnElapsedMs: 3200 }).requiredMs,
    TRAILING_HOLD_MS
  );
  assert.equal(
    computeRequiredSilenceMs({ transcript: 'my whatsapp number is 91 98461', turnElapsedMs: 3500 }).requiredMs,
    TRAILING_HOLD_MS
  );

  // Short starter fragment ("Malabar Crust") waits 2.5s before finalizing; trailing verb ("I want") waits 3.1s
  assert.equal(
    computeRequiredSilenceMs({ transcript: 'Malabar Crust', turnElapsedMs: 1200 }).requiredMs,
    SHORT_FRAGMENT_SILENCE_MS
  );
  assert.equal(
    computeRequiredSilenceMs({ transcript: 'I want', turnElapsedMs: 1200 }).requiredMs,
    TRAILING_HOLD_MS
  );

  // Long multi-clause sentence gets extended hold
  assert.equal(
    computeRequiredSilenceMs({
      transcript: 'I want to add chicken pizza 350 rupees and malabari biryani 280 rupees to my menu',
      turnElapsedMs: 9500
    }).requiredMs,
    LONG_SENTENCE_SILENCE_MS
  );

  // Normal complete sentence gets ~1.85s (nearly 2x the old 950ms)
  assert.equal(
    computeRequiredSilenceMs({ transcript: 'Open my store settings', turnElapsedMs: 2200 }).requiredMs,
    COMPLETE_SILENCE_MS
  );
});

test('dual-threshold VAD hysteresis uses a softer continuation level than start level', () => {
  const { startThreshold, continueThreshold } = computeVadThresholds(0.01);
  assert.ok(continueThreshold < startThreshold);
});

test('visible UI control manifest sanitizes IDs, bounds size, and formats cleanly for prompts', () => {
  const cleaned = sanitizeVisibleControls([
    { id: 'btn-add-product', kind: 'button', action: 'Open Add Product form' },
    { id: 'onb-publish', kind: 'button', action: 'Publish store live', requiresConfirm: true },
    { id: 'bad selector !@#', kind: 'button', action: 'Should be rejected' },
    { id: 'btn-add-product', kind: 'button', action: 'Duplicate should be skipped' }
  ]);
  assert.equal(cleaned.length, 2);
  const promptText = formatVisibleControlsForPrompt(cleaned);
  assert.match(promptText, /\[btn-add-product\] \(button\): Open Add Product form/);
  assert.match(promptText, /\[onb-publish\] \(button, needs-confirm\): Publish store live/);
});

test('click_control directive allows verified safe controls and blocks hallucinated or confirm-gated controls', () => {
  const controls = [
    { id: 'btn-add-product', kind: 'button', action: 'Open Add Product form' },
    { id: 'onb-publish', kind: 'button', action: 'Publish store live', requiresConfirm: true }
  ];
  const out = sanitizeUnifiedCopilotOutput({
    stores: [],
    currentPath: '/dashboard',
    draftState: { products: [] },
    userText: 'click add product',
    visibleControls: controls,
    parsed: {
      reply: 'Clicking Add Product now!',
      uiDirectives: [
        { type: 'click_control', targetId: 'btn-add-product', reason: 'Opening Add Product' },
        { type: 'click_control', targetId: 'onb-publish', reason: 'Should be blocked' },
        { type: 'click_control', targetId: 'does-not-exist', reason: 'Should be blocked' }
      ],
      actions: []
    },
    mode: 'gemini'
  });

  assert.equal(out.uiDirectives.length, 1);
  assert.deepEqual(out.uiDirectives[0], {
    type: 'click_control',
    targetId: 'btn-add-product',
    reason: 'Opening Add Product'
  });
});

test('sanitizeImageUrl preserves local AI upload URLs (/uploads/ai-products/...) and rejects unsafe schemes', () => {
  assert.equal(
    sanitizeImageUrl('/uploads/ai-products/1796594049531-malabar-biryani.jpg'),
    '/uploads/ai-products/1796594049531-malabar-biryani.jpg'
  );
  assert.equal(sanitizeImageUrl('https://cdn.example.com/a.webp'), 'https://cdn.example.com/a.webp');
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
});

test('store-specific voice tips match store vertical and spoken language', () => {
  assert.equal(detectStoreVertical({ storeName: 'Malabar Pizza Fusion', productNames: ['Biryani Pizza'] }), 'bakery_food');
  assert.equal(detectStoreVertical({ storeName: 'Centry Handlooms', productNames: ['Cotton Saree'] }), 'fashion_handloom');
  assert.equal(detectStoreVertical({ storeName: 'Zari Jewels', productNames: ['Jhumka Earrings'] }), 'jewellery');

  const enTips = getStoreImageGenerationTips({ storeName: 'Malabar Pizza Fusion', productNames: ['Pizza'], locale: 'en' });
  assert.ok(enTips.length >= 2 && /WhatsApp Status/i.test(enTips[0]));

  const mlTips = getStoreImageGenerationTips({ storeName: 'Malabar Pizza Fusion', productNames: ['Biryani'], locale: 'ml' });
  assert.ok(mlTips.length >= 1 && /[\u0D00-\u0D7F]/.test(mlTips[0]));
});

test('new store draft photos never bleed onto existing stores, while phone gate blocks publishing until number is given', () => {
  const existing = [
    {
      id: 'st-old',
      slug: 'malabar-fusion',
      name: 'Malabar Fusion',
      whatsappNumber: '919876543210',
      products: [{ id: 'p1', name: 'Malabar Biryani', price: 250, inStock: true, imageUrl: '', description: '', unit: '' }]
    }
  ];
  const out = sanitizeUnifiedCopilotOutput({
    stores: existing,
    activeStoreSlug: 'malabar-fusion',
    currentPath: '/',
    draftState: { products: [] },
    userText: 'Create Malabar Pizza Fusion with Malabar Biryani Pizza 499 and generate photos',
    parsed: {
      reply: 'Created Malabar Pizza Fusion and queued AI photos!',
      draftPatch: { name: 'Malabar Pizza Fusion' },
      addDraftProducts: [{ name: 'Malabar Biryani Pizza', price: 499 }],
      readyToLaunch: true,
      uiDirectives: [
        { type: 'generate_ai_photo', storeSlug: 'malabar-fusion', productName: 'Malabar Biryani' },
        { type: 'generate_ai_photo', targetType: 'create_draft', productName: 'Malabar Biryani Pizza' }
      ],
      actions: []
    },
    mode: 'gemini'
  });

  // Draft photo is allowed before phone gate, but existing store photo bleed is blocked
  const photoDirs = out.uiDirectives.filter((d) => d.type === 'generate_ai_photo');
  assert.equal(photoDirs.length, 1);
  assert.equal(photoDirs[0].targetType, 'create_draft');
  assert.equal(photoDirs[0].productName, 'Malabar Biryani Pizza');
  // Publish is still blocked until WhatsApp number is provided
  assert.equal(out.actions.length, 0);
  assert.match(out.reply, /WhatsApp number/i);
});

test('interactive progress narrator picks context-specific spoken status cues in multiple languages', () => {
  assert.equal(detectProgressIntent('delete my bakery store'), 'delete');
  assert.equal(detectProgressIntent('where is my store'), 'search');
  assert.equal(detectProgressIntent('generate product images'), 'photo');

  const [del1] = getInteractiveProgressMessages({ text: 'delete centry handlooms', locale: 'en' });
  assert.match(del1, /delet/i);

  const [searchMl] = getInteractiveProgressMessages({ text: 'open my store', locale: 'ml' });
  assert.match(searchMl, /[\u0D00-\u0D7F]/);

  const [photoEn] = getInteractiveProgressMessages({ intent: 'photo', locale: 'en' });
  assert.match(photoEn, /image/i);
});

test('phoneticKey matches accented Indian English pronunciations without false collisions', () => {
  assert.equal(phoneticKey('fusion'), phoneticKey('fashion'));
  assert.equal(phoneticKey('biryani'), phoneticKey('biriyani'));
  assert.equal(phoneticKey('centry'), phoneticKey('century'));
  assert.equal(phoneticKey('pizza'), phoneticKey('pissa'));

  assert.notEqual(phoneticKey('snacks'), phoneticKey('handloom'));
  assert.notEqual(phoneticKey('bakery'), phoneticKey('pickle'));
});

test('phonetic store matching resolves accented store names and blocks non-pending hallucinated deletions', () => {
  const stores = [
    {
      id: 'st-1',
      slug: 'malabar-pizza-fusion',
      name: 'Malabar Pizza Fusion',
      tagline: '',
      description: '',
      whatsappNumber: '919846123456',
      country: 'IN',
      currency: 'INR',
      locale: 'en',
      templateId: 'kerala-heritage',
      products: []
    },
    {
      id: 'st-2',
      slug: 'malabar-handloom-store',
      name: 'Malabar Handloom Store',
      tagline: '',
      description: '',
      whatsappNumber: '919846123456',
      country: 'IN',
      currency: 'INR',
      locale: 'en',
      templateId: 'boutique-elegance',
      products: []
    }
  ];

  // 1. Accented "pizza fashion" with hallucinated deletion reply & NO pending confirmation -> caught & overridden!
  const guarded = sanitizeUnifiedCopilotOutput({
    stores,
    currentPath: '/dashboard',
    draftState: { products: [] },
    mode: 'gemini',
    userText: 'pizza fashion',
    hasPendingConfirmation: false,
    parsed: {
      reply: 'Applying your approved changes now… Malabar Pizza Fusion has been permanently deleted.',
      spokenReply: 'Malabar Pizza Fusion has been permanently deleted.',
      actions: [],
      uiDirectives: []
    }
  });
  assert.match(guarded.reply, /Nothing has been changed or deleted yet/i);
  assert.match(guarded.reply, /Malabar Pizza Fusion/i);

  // 2. Phonetic store target on an actual delete_store action ("pizza fashion" -> resolves to Malabar Pizza Fusion)
  const matched = sanitizeUnifiedCopilotOutput({
    stores,
    currentPath: '/dashboard',
    draftState: { products: [] },
    mode: 'gemini',
    userText: 'delete pizza fashion',
    hasPendingConfirmation: false,
    parsed: {
      reply: 'Ready to delete Malabar Pizza Fusion. Say Yes to confirm.',
      actions: [{ type: 'delete_store', storeSlug: 'pizza fashion', storeName: 'pizza fashion' }],
      uiDirectives: []
    }
  });
  assert.equal(matched.actions.length, 1);
  assert.equal(matched.actions[0].type, 'delete_store');
  assert.equal(matched.actions[0].storeSlug, 'malabar-pizza-fusion');

  // 3. No false collision: "malabar-pizza-snacks" must NOT match "malabar-handloom-store"
  const noCollide = sanitizeUnifiedCopilotOutput({
    stores: [stores[1]],
    currentPath: '/dashboard',
    draftState: { products: [] },
    mode: 'gemini',
    userText: 'open malabar pizza snacks',
    hasPendingConfirmation: false,
    parsed: {
      reply: 'Opening store.',
      actions: [{ type: 'delete_store', storeSlug: 'malabar-pizza-snacks', storeName: 'Malabar Pizza Snacks' }],
      uiDirectives: []
    }
  });
  assert.equal(noCollide.actions.length, 0);
});

test('a pure question never replays earlier deletions, draft creation or AI photo jobs from history', () => {
  const stores = [
    {
      id: 'st-9',
      slug: 'kanchi-silks',
      name: 'Kanchi Silks',
      whatsappNumber: '919846123456',
      country: 'IN',
      currency: 'INR',
      locale: 'en',
      templateId: 'boutique-elegance',
      products: []
    }
  ];
  const out = sanitizeUnifiedCopilotOutput({
    stores,
    currentPath: '/dashboard',
    draftState: { products: [] },
    mode: 'gemini',
    userText: "Hello, why it's not moving?",
    hasPendingConfirmation: false,
    parsed: {
      reply: "1) Deleting Kanchi Silks. 2) Creating 'Kanchi Vasantham' with 3 sarees and generating photos.",
      actions: [{ type: 'delete_store', storeSlug: 'kanchi-silks', storeName: 'Kanchi Silks' }],
      draftPatch: { name: 'Kanchi Vasantham' },
      addDraftProducts: [{ name: 'Temple Border Silk Saree', price: 8500 }],
      uiDirectives: [
        { type: 'navigate', path: '/onboarding' },
        { type: 'generate_ai_photo', productName: 'Temple Border Silk Saree', targetType: 'create_draft' }
      ]
    }
  });
  assert.equal(out.actions.length, 0);
  assert.equal(out.uiDirectives.filter((d) => d.type === 'generate_ai_photo').length, 0);
  assert.equal(out.draftState.products.length, 0);
  assert.match(out.reply, /Nothing new was changed/i);

  // A real instruction phrased politely is still executed
  const real = sanitizeUnifiedCopilotOutput({
    stores,
    currentPath: '/dashboard',
    draftState: { products: [] },
    mode: 'gemini',
    userText: 'can you delete kanchi silks',
    hasPendingConfirmation: false,
    parsed: {
      reply: 'Ready to delete Kanchi Silks. Say Yes to confirm.',
      actions: [{ type: 'delete_store', storeSlug: 'kanchi-silks', storeName: 'Kanchi Silks' }],
      uiDirectives: []
    }
  });
  assert.equal(real.actions.length, 1);
});

test('canonical action-to-route navigation upgrades generic dashboard routes and enforces exact tabs', () => {
  const stores = [
    {
      id: 'st-20',
      slug: 'malabar-bakes',
      name: 'Malabar Bakes',
      whatsappNumber: '919846123456',
      country: 'IN',
      currency: 'INR',
      locale: 'en',
      templateId: 'bakery-fresh',
      products: [{ id: 'p-1', name: 'Plum Cake', price: 350, inStock: true, imageUrl: '' }]
    }
  ];

  // Theme edit emitted generic /dashboard -> upgraded to tab=template
  const themeOut = sanitizeUnifiedCopilotOutput({
    stores,
    currentPath: '/',
    draftState: { products: [] },
    mode: 'gemini',
    userText: 'change malabar bakes theme to jewel luxe',
    parsed: {
      reply: 'Ready to switch theme.',
      actions: [{ type: 'update_store', storeSlug: 'malabar-bakes', patch: { templateId: 'jewel-luxe' } }],
      uiDirectives: [{ type: 'navigate', path: '/dashboard' }]
    }
  });
  const themeNav = themeOut.uiDirectives.find((d) => d.type === 'navigate');
  assert.equal(themeNav?.path, '/dashboard?store=malabar-bakes&tab=template');

  // Product edit with no navigate directive -> adds tab=products
  const prodOut = sanitizeUnifiedCopilotOutput({
    stores,
    currentPath: '/',
    draftState: { products: [] },
    mode: 'gemini',
    userText: 'update plum cake price to 400',
    parsed: {
      reply: 'Ready to update Plum Cake.',
      actions: [{ type: 'update_product', storeSlug: 'malabar-bakes', productId: 'p-1', productName: 'Plum Cake', patch: { price: 400 } }],
      uiDirectives: []
    }
  });
  assert.equal(prodOut.uiDirectives.find((d) => d.type === 'navigate')?.path, '/dashboard?store=malabar-bakes&tab=products');

  // Remove draft product cleanly
  const rmDraft = sanitizeUnifiedCopilotOutput({
    stores,
    currentPath: '/onboarding',
    draftState: {
      name: 'Malabar Bakes',
      products: [
        { id: 'd1', name: 'Plum Cake', price: 350 },
        { id: 'd2', name: 'Mango Tart', price: 200 }
      ]
    },
    mode: 'gemini',
    userText: 'remove mango tart',
    parsed: {
      reply: 'Removed Mango Tart.',
      removeDraftProducts: ['Mango Tart'],
      actions: [],
      uiDirectives: []
    }
  });
  assert.equal(rmDraft.draftState.products.length, 1);
  assert.equal(rmDraft.draftState.products[0].name, 'Plum Cake');
});

test('every <button> and <Link> across src/ declares data-ai-target and data-ai-action', () => {
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((ent) => {
      const full = path.join(dir, ent.name);
      return ent.isDirectory() ? walk(full) : full.endsWith('.tsx') ? [full] : [];
    });
  const missing = [];
  for (const file of walk(path.join(process.cwd(), 'src'))) {
    const text = fs.readFileSync(file, 'utf8');
    const re = /<(button|Link)\b/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      let depth = 0;
      let i = m.index;
      let inSq = false;
      let inDq = false;
      let inBt = false;
      let tag = '';
      while (i < text.length) {
        const ch = text[i];
        if (ch === "'" && !inDq && !inBt) inSq = !inSq;
        else if (ch === '"' && !inSq && !inBt) inDq = !inDq;
        else if (ch === '`' && !inSq && !inDq) inBt = !inBt;
        else if (!inSq && !inDq && !inBt) {
          if (ch === '{') depth += 1;
          else if (ch === '}') depth = Math.max(0, depth - 1);
          else if (ch === '>' && depth === 0) {
            tag = text.slice(m.index, i + 1);
            break;
          }
        }
        i += 1;
      }
      if (!tag.includes('data-ai-target') || !tag.includes('data-ai-action')) {
        missing.push(`${path.relative(process.cwd(), file)}:L${text.slice(0, m.index).split('\n').length}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test('voice-tts returns clean speech without meta-instruction leaks and valid RIFF/WAVE headers from PCM16', () => {
  assert.equal(normalizeTtsText('Hello **world** 🎉 https://kadalink.vercel.app/store/abc'), 'Hello world your link');

  const enPrompt = buildTtsStylePrompt('Welcome to Malabar Pizza!', 'en-IN');
  assert.equal(enPrompt, 'Welcome to Malabar Pizza!');
  assert.doesNotMatch(enPrompt, /say warmly|conversational rhythm/i);

  const mlPrompt = buildTtsStylePrompt('സ്വാഗതം!', 'ml-IN');
  assert.equal(mlPrompt, 'സ്വാഗതം!');
  assert.doesNotMatch(mlPrompt, /Malayalam|warmly/i);

  const longInput = 'a'.repeat(700);
  assert.equal(normalizeTtsText(longInput).length, 480);

  const fakePcm = Buffer.alloc(4800, 0x12);
  const wav = pcm16ToWav(fakePcm, 24000, 1);
  assert.equal(wav.length, 44 + 4800);
  assert.equal(wav.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(wav.subarray(8, 12).toString('ascii'), 'WAVE');
  assert.equal(wav.subarray(12, 16).toString('ascii'), 'fmt ');
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.subarray(36, 40).toString('ascii'), 'data');
  assert.equal(wav.readUInt32LE(40), 4800);
});

test('buildLiveNarratorFeed personalizes tips to store/products and analyzeStoreImprovements gives concrete post-setup advice', () => {
  const enFeed = buildLiveNarratorFeed({
    intent: 'photo',
    storeName: 'Malabar Pizza Kitchen',
    productNames: ['Malabar Biryani Pizza'],
    locale: 'en'
  });
  assert.ok(enFeed.length >= 8, `expected rich narrator feed, got ${enFeed.length}`);
  assert.equal(new Set(enFeed).size, enFeed.length, 'feed items must not repeat');
  assert.match(enFeed[0], /image|photo/i);
  assert.match(enFeed[1], /Malabar Pizza Kitchen/i);

  const mlFeed = buildLiveNarratorFeed({
    intent: 'create',
    storeName: 'Malabar Handloom',
    productNames: ['Kasavu Saree'],
    locale: 'ml'
  });
  assert.ok(mlFeed.length >= 5);
  assert.equal(new Set(mlFeed).size, mlFeed.length);
  assert.match(mlFeed[0], /[\u0D00-\u0D7F]/);

  const plan = analyzeStoreImprovements(
    {
      name: 'Malabar Snacks',
      tagline: '',
      description: '',
      templateId: 'bakery-fresh',
      products: [{ id: 'p1', name: 'Unnakaya', price: 40, imageUrl: '', inStock: true, description: '', unit: '' }]
    },
    'en'
  );
  assert.ok(plan.tips.length >= 2);
  assert.match(plan.tips[0], /Unnakaya/);
  assert.match(plan.spokenSummary, /Malabar Snacks/);
});

test('ui-window-manager closes open share/camera overlays by voice, enforces single-focus, and detects photo choice & plan pivots', () => {
  let shareClosed = false;
  let chatClosed = false;
  const unregChat = registerOpenOverlay('chat_drawer', 'Assistant panel', () => {
    chatClosed = true;
  });
  const unregShare = registerOpenOverlay('share_panel', 'Share Store window', () => {
    shareClosed = true;
  });

  assert.equal(getOpenOverlays().length, 2);
  assert.deepEqual(detectCloseWindowIntent('close this share window'), { isClose: true, target: 'share_panel' });
  assert.deepEqual(detectCloseWindowIntent('close it'), { isClose: true });
  assert.deepEqual(detectCloseWindowIntent('close my store'), { isClose: false });

  // Closing top overlay prefers non-chat modal (share_panel) before chat_drawer
  const res = closeOverlay();
  assert.deepEqual(res.closedIds, ['share_panel']);
  assert.equal(shareClosed, true);
  assert.equal(chatClosed, false);

  // Single-focus cleanup closes remaining overlays except kept ones
  closeUnwantedOverlays([]);
  assert.equal(chatClosed, true);
  assert.equal(getOpenOverlays().length, 0);
  unregChat();
  unregShare();

  // Photo-first choice detection & dynamic plan pivots
  assert.equal(detectPhotoChoiceIntent('I have the product right in front of me'), 'camera');
  assert.equal(detectPhotoChoiceIntent('upload from my phone gallery'), 'upload');
  assert.equal(detectPhotoChoiceIntent('you generate an AI photo'), 'ai');
  assert.equal(isPlanPivotPhrase('actually forget that, open my dashboard instead'), true);
  assert.equal(isPlanPivotPhrase('add chocolate cake for 400'), false);

  // Fast-path deterministic close_overlay directive
  const fastClose = tryInstantCopilotFastPath({
    message: 'close the share window',
    stores: [],
    draftState: { products: [] },
    origin: 'http://localhost:3000'
  });
  assert.ok(fastClose);
  assert.equal(fastClose.uiDirectives[0]?.type, 'close_overlay');
  assert.equal(fastClose.uiDirectives[0]?.target, 'share_panel');
});

test('ai-quota detects 429 exhaustion, isolates per-key circuit breakers, and builds screen-aware manual guides', () => {
  clearQuotaState();

  assert.equal(isQuotaExhaustedError(429, ''), true);
  assert.equal(isQuotaExhaustedError(200, 'RESOURCE_EXHAUSTED: You exceeded your current quota'), true);
  assert.equal(isQuotaExhaustedError(500, 'Internal error'), false);
  assert.equal(parseRetryAfterSeconds('95', ''), 95);
  assert.equal(parseRetryAfterSeconds(null, 'Please retry in 45s'), 45);
  assert.equal(parseRetryAfterSeconds(null, 'Please retry in 12.2s.'), 13);
  assert.equal(parseRetryAfterSeconds(null, 'Please retry in 15h54m51.217s.'), 1800);

  const keyA = 'key-alpha-exhausted';
  const keyB = 'key-beta-fresh';

  // Per-model cooldown MUST NOT poison sibling healthy models on the same key
  markModelQuotaExhausted(keyA, 'llm', 'gemini-3.5-flash', { retryAfterSeconds: 600, reason: '20/day limit' });
  assert.equal(getModelQuotaCooldown(keyA, 'llm', 'gemini-3.5-flash').exhausted, true);
  assert.equal(getModelQuotaCooldown(keyA, 'llm', 'gemini-3.5-flash-lite').exhausted, false);
  assert.equal(getQuotaCooldown(keyA, 'llm').exhausted, false);

  markQuotaExhausted(keyA, 'llm', { retryAfterSeconds: 120, reason: '429 quota exceeded' });

  // Exhausted key A trips immediately; fresh key B and other scopes stay isolated
  assert.equal(getQuotaCooldown(keyA, 'llm').exhausted, true);
  assert.equal(getQuotaCooldown(keyB, 'llm').exhausted, false);
  assert.equal(getQuotaCooldown(keyA, 'tts').exhausted, false);
  clearQuotaState(keyA, 'llm');
  assert.equal(getQuotaCooldown(keyA, 'llm').exhausted, false);
  assert.equal(getModelQuotaCooldown(keyA, 'llm', 'gemini-3.5-flash').exhausted, false);

  const dashGuides = buildManualGuidesForContext({
    currentPath: '/dashboard',
    activeStoreSlug: 'malabar-pizza',
    stores: [{ slug: 'malabar-pizza', name: 'Malabar Pizza', products: [] }]
  });
  assert.ok(dashGuides.some((g) => g.targetId === 'btn-editor-add-product'));
  assert.ok(dashGuides.some((g) => g.actionType === 'open_api_key'));

  const onbGuides = buildManualGuidesForContext({
    currentPath: '/onboarding',
    draftState: { name: 'Malabar Pizza', products: [{ id: 'p1', name: 'Pizza', price: 299 }] }
  });
  assert.ok(onbGuides.some((g) => g.targetId === 'onb-phone'));

  const copy = buildQuotaExhaustedReply('llm', 120);
  assert.match(copy.reply, /Manual Guide Mode/i);
  clearQuotaState();
});

test('applyAssistantActions attaches generated photos even when productId is empty/stale and detectStopMicIntent catches stop phrases', () => {
  assert.equal(detectStopMicIntent("you can stop the recording I can't speak any more"), true);
  assert.equal(detectStopMicIntent('turn off the mic please'), true);
  assert.equal(detectStopMicIntent('add Malabar Biryani Pizza for 449'), false);

  const store = {
    id: 'st-pizza',
    slug: 'crust-co-pizza-house',
    name: 'Crust & Co. Pizza House',
    whatsappNumber: '919876543210',
    products: [
      { id: 'prod-real-1', name: 'Malabar Biryani Fusion Pizza', price: 449, imageUrl: '', inStock: true, description: '', unit: '1 Unit' }
    ]
  };
  const updated = applyAssistantActions(store, [
    {
      type: 'update_product',
      storeSlug: 'crust-co-pizza-house',
      storeName: 'Crust & Co. Pizza House',
      productId: 'stale-or-empty-id',
      productName: 'Malabar Biryani Fusion Pizza',
      summary: 'Update photo',
      patch: { imageUrl: '/uploads/ai-products/pizza.jpg' }
    }
  ]);
  assert.equal(updated.products[0].imageUrl, '/uploads/ai-products/pizza.jpg');
});

test('image generation pipeline prioritizes latest 2026 SOTA models and enhanced bright studio prompts', async () => {
  const {
    GEMINI_IMAGE_MODELS,
    OPENAI_IMAGE_MODELS,
    POLLINATIONS_STUDIO_MODELS,
    CLOUDFLARE_IMAGE_MODELS,
    HF_ROUTER_IMAGE_MODELS,
    HF_SOTA_SPACE_BACKENDS
  } = loadTs('src/lib/ai-image-models.ts');
  const {
    IMAGE_PROMPT_ENHANCER_MODEL,
    buildEnhancedProductPhotoPrompt
  } = loadTs('src/lib/ai-image-prompt.ts');

  assert.equal(IMAGE_PROMPT_ENHANCER_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(GEMINI_IMAGE_MODELS[0], 'gemini-3.1-flash-image');
  assert.ok(GEMINI_IMAGE_MODELS.includes('gemini-3-pro-image'));
  assert.equal(OPENAI_IMAGE_MODELS[0], 'gpt-image-1.5');
  assert.equal(POLLINATIONS_STUDIO_MODELS[0], 'black-forest-labs/flux-3-1-image');
  assert.ok(POLLINATIONS_STUDIO_MODELS.includes('google/gemini-3.1-flash-image'));
  assert.ok(POLLINATIONS_STUDIO_MODELS.includes('tongyi-mai/z-image-turbo'));
  assert.equal(CLOUDFLARE_IMAGE_MODELS[0], '@cf/black-forest-labs/flux-2-dev');
  assert.equal(HF_ROUTER_IMAGE_MODELS[0], 'black-forest-labs/FLUX.1-dev');
  assert.ok(HF_ROUTER_IMAGE_MODELS.includes('Qwen/Qwen-Image'));
  assert.equal(HF_SOTA_SPACE_BACKENDS[0].id, 'flux-2-klein-9b');
  assert.ok(HF_SOTA_SPACE_BACKENDS.some((b) => b.id === 'z-image-turbo'));
  assert.ok(HF_SOTA_SPACE_BACKENDS.some((b) => b.id === 'flux-2-dev'));
  assert.ok(HF_SOTA_SPACE_BACKENDS.some((b) => b.id === 'qwen-image'));

  const sareePrompt = await buildEnhancedProductPhotoPrompt({
    productName: 'Kanchipuram Silk Saree',
    storeName: 'Kochi Silk Studio',
    category: 'Sarees'
  });
  assert.equal(sareePrompt.enhancedBy, 'dictionary');
  assert.match(sareePrompt.prompt, /Kanchipuram|mulberry silk/i);
  assert.match(sareePrompt.prompt, /bright/i);
  assert.match(sareePrompt.negativePrompt, /dark muddy shadows/i);

  const {
    emitImageGeneratingStart,
    emitImageGeneratingEnd,
    getActiveImageGenerations,
    isProductGeneratingImage,
    clearAllImageGenerations
  } = loadTs('src/lib/image-generation-state.ts');
  clearAllImageGenerations();
  const key = emitImageGeneratingStart({
    productName: 'Kanchipuram Silk Saree',
    productId: 'prod-silk-1',
    storeSlug: 'kochi-silk'
  });
  const active = getActiveImageGenerations();
  assert.equal(active.length, 1);
  assert.equal(
    isProductGeneratingImage(active, { productId: 'prod-silk-1', productName: 'Other', storeSlug: 'kochi-silk' }),
    true
  );
  assert.equal(
    isProductGeneratingImage(active, { productName: 'kanchipuram silk saree', storeSlug: 'kochi-silk' }),
    true
  );
  assert.equal(
    isProductGeneratingImage(active, { productName: 'kanchipuram silk saree', storeSlug: 'other-store' }),
    false
  );
  emitImageGeneratingEnd({ key, productName: 'Kanchipuram Silk Saree', storeSlug: 'kochi-silk' });
  assert.equal(getActiveImageGenerations().length, 0);
});

test('unified share panel has a single WhatsApp send button, legacy ShareStoreModal is removed, and text mode supports mid-task barge-in', () => {
  const sharePanelPath = path.join(process.cwd(), 'src/components/AssistantSharePanel.tsx');
  const legacyModalPath = path.join(process.cwd(), 'src/components/ShareStoreModal.tsx');
  const chatbotPath = path.join(process.cwd(), 'src/components/GlobalSellerChatbot.tsx');

  assert.equal(fs.existsSync(legacyModalPath), false, 'duplicate ShareStoreModal.tsx should be removed');

  const sharePanelSrc = fs.readFileSync(sharePanelPath, 'utf8');
  assert.match(sharePanelSrc, /Send to friends on WhatsApp/);
  assert.doesNotMatch(sharePanelSrc, /Tap once to open WhatsApp/);
  assert.doesNotMatch(sharePanelSrc, /link-share-wa-fallback/);

  const chatbotSrc = fs.readFileSync(chatbotPath, 'utf8');
  assert.doesNotMatch(
    chatbotSrc,
    /disabled=\{thinking \|\| !input\.trim\(\)\}/,
    'text send button must not be disabled while thinking so mid-task text updates work'
  );
  assert.match(chatbotSrc, /triggerInFlightInterruption\('text'\)/);

  const { registerOpenOverlay, closeOverlay } = loadTs('src/lib/ui-window-manager.ts');
  let closed = false;
  const unreg = registerOpenOverlay('share_panel', 'Share window', () => {
    closed = true;
  });
  const res = closeOverlay('store_share_modal');
  assert.equal(closed, true);
  assert.deepEqual(res.closedIds, ['share_panel']);
  unreg();

  const { buildSellerCopilotPrompt } = loadTs('src/lib/store-assistant.ts');
  const prompt = buildSellerCopilotPrompt({
    stores: [],
    draftState: { name: 'Kochi Silk', products: [] },
    origin: 'http://localhost:3000',
    interruptedContext: {
      originalRequest: 'Add Kanchipuram Silk Saree for 4500 and generate AI photo',
      completedSteps: ['Added Kanchipuram Silk Saree'],
      activePhotoGeneration: 'Kanchipuram Silk Saree'
    }
  });
  assert.match(prompt, /LIVE MID-TASK UPDATE \/ BARGE-IN/);
  assert.match(prompt, /Background AI photo currently generating: "Kanchipuram Silk Saree"/);

  const { resolvePublicOrigin, storePublicUrl, buildShareCaption } = loadTs('src/lib/share-store.ts');
  assert.equal(resolvePublicOrigin('http://localhost:3000'), 'https://kadalink.vercel.app');
  assert.equal(resolvePublicOrigin('http://127.0.0.1:3000'), 'https://kadalink.vercel.app');
  assert.equal(resolvePublicOrigin('https://myshop.example.com/'), 'https://myshop.example.com');
  const pubUrl = storePublicUrl({ slug: 'kanchipuram-silks-hub' }, 'http://localhost:3000');
  assert.equal(pubUrl, 'https://kadalink.vercel.app/store/kanchipuram-silks-hub');
  const caption = buildShareCaption(
    {
      name: 'Kanchipuram Silks Hub',
      slug: 'kanchipuram-silks-hub',
      tagline: 'Exquisite handpicked silk sarees straight from Tamil Nadu',
      currency: 'INR',
      products: [
        { id: '1', name: 'Traditional Zari Work Kanchipuram Silk Saree', price: 3500, inStock: true },
        { id: '2', name: 'Bridal Contrast Border Saree', price: 5400, inStock: true }
      ]
    },
    pubUrl
  );
  assert.doesNotMatch(caption, /localhost:3000/);
  assert.match(caption, /\*Kanchipuram Silks Hub\*/);
  assert.match(caption, /Traditional Zari Work Kanchipuram Silk Saree/);
  assert.match(caption, /https:\/\/kadalink\.vercel\.app\/store\/kanchipuram-silks-hub/);
});
