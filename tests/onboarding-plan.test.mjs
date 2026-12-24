import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTs } from './helpers/load-ts.mjs';

const { planOnboardingVoice, ASK_PHONE, ASK_PHONE_AGAIN } = loadTs('src/lib/onboarding-voice-plan.ts');
const { parseOnboardingRules, spokenNumber } = loadTs('src/lib/onboarding-voice.ts');

const snap = (over = {}) => ({
  step: 'country', name: '', country: 'IN', productName: '', productPrice: '', productsCount: 0, hasPhone: false, ...over
});
const ctx = (over = {}) => ({ step: 'country', signedIn: true, productsCount: 0, hasPhone: false, ...over });
const types = (plan) => plan.map((p) => p.type);

test('shop name on step 1 fills the name and moves on to products by itself', () => {
  const ops = parseOnboardingRules('My shop name is Sweet Bakes in India next', ctx());
  const plan = planOnboardingVoice(ops, snap());
  assert.deepEqual(types(plan), ['set_fields', 'go', 'say']); // then prompts for the first product
  assert.equal(plan[0].changes.name, 'Sweet Bakes');
  assert.equal(plan[1].step, 'products');
  assert.equal(plan[2].error, false);
});

test('"next" without a shop name asks for the name instead of failing silently', () => {
  const plan = planOnboardingVoice({ command: 'next' }, snap());
  assert.equal(plan.at(-1).type, 'say');
  assert.equal(plan.at(-1).error, true);
});

test('a complete spoken product is saved automatically', () => {
  const ops = parseOnboardingRules('add chocolate cake 500', ctx({ step: 'products' }));
  const plan = planOnboardingVoice(ops, snap({ step: 'products', name: 'Shop' }));
  assert.deepEqual(types(plan), ['set_fields', 'save_product']);
  assert.equal(plan[1].thenPreview, false);
});

test('the third product opens the preview and asks for the WhatsApp number', () => {
  const ops = { products: [{ name: 'Brownies', price: 250 }] };
  const plan = planOnboardingVoice(ops, snap({ step: 'products', name: 'Shop', productsCount: 2 }));
  assert.equal(plan.find((p) => p.type === 'save_product').thenPreview, true);
  assert.equal(plan.at(-1).type, 'say');
  assert.equal(plan.at(-1).message, ASK_PHONE);
});

test('publish without a WhatsApp number asks for it instead of publishing', () => {
  const plan = planOnboardingVoice({ command: 'publish' }, snap({ step: 'review', name: 'Shop', productsCount: 3 }));
  assert.ok(!types(plan).includes('publish'));
  assert.equal(plan.at(-1).message, ASK_PHONE);
});

test('publish with a known number publishes', () => {
  const plan = planOnboardingVoice(
    { command: 'publish' },
    snap({ step: 'review', name: 'Shop', productsCount: 3, hasPhone: true })
  );
  assert.deepEqual(types(plan), ['publish']);
});

test('a spoken number is split into calling code + national digits', () => {
  const plan = planOnboardingVoice({ phone: '919846123456' }, snap({ step: 'review', productsCount: 1 }));
  const phone = plan.find((p) => p.type === 'set_phone');
  assert.equal(phone.callingCode, '+91');
  assert.equal(phone.national, '9846123456');
});

test('an incomplete number is asked for again', () => {
  const ops = parseOnboardingRules('my whatsapp number is 98461', ctx({ step: 'review' }));
  assert.equal(ops.phoneUnclear, true);
  const plan = planOnboardingVoice(ops, snap({ step: 'review', productsCount: 1 }));
  assert.ok(plan.some((p) => p.type === 'say' && p.message === ASK_PHONE_AGAIN));
});

test('"back" never mixes with filling', () => {
  const plan = planOnboardingVoice({ command: 'back', name: 'X' }, snap({ step: 'products' }));
  assert.deepEqual(plan, [{ type: 'go', step: 'country' }]);
});

test('spoken prices', () => {
  assert.equal(spokenNumber('two fifty'), 250);
  assert.equal(spokenNumber('one thousand five hundred'), 1500);
  assert.equal(spokenNumber('hello'), undefined);
});

test('2-turn product entry: product name without price fills name and asks price, then bare price saves it', () => {
  const ops1 = parseOnboardingRules('Chicken Tikka Pizza', ctx({ step: 'products', name: 'Malabar Crust' }));
  assert.equal(ops1.productName, 'Chicken Tikka Pizza');
  const plan1 = planOnboardingVoice(ops1, snap({ step: 'products', name: 'Malabar Crust' }));
  assert.deepEqual(types(plan1), ['set_fields', 'say']);
  assert.equal(plan1[0].changes.productName, 'Chicken Tikka Pizza');

  const ops2 = parseOnboardingRules('350', ctx({ step: 'products', name: 'Malabar Crust', productName: 'Chicken Tikka Pizza' }));
  const plan2 = planOnboardingVoice(ops2, snap({ step: 'products', name: 'Malabar Crust', productName: 'Chicken Tikka Pizza' }));
  assert.deepEqual(types(plan2), ['set_fields', 'save_product']);
  assert.equal(plan2[0].changes.productPrice, '350');
});

test('voice AI photo request on onboarding emits generate_photo step', () => {
  const ops = parseOnboardingRules('add an AI photo for this product', ctx({ step: 'products', name: 'Malabar Crust', productName: 'Pizza' }));
  assert.equal(ops.generatePhoto, true);
  const plan = planOnboardingVoice(ops, snap({ step: 'products', name: 'Malabar Crust', productName: 'Pizza' }));
  assert.ok(types(plan).includes('generate_photo'));
});

test('phone + publish from products step moves to preview and publishes in one turn', () => {
  const plan = planOnboardingVoice(
    { phone: '919846123456', command: 'publish' },
    snap({ step: 'products', name: 'Malabar Crust', productsCount: 1 })
  );
  assert.deepEqual(types(plan), ['set_phone', 'preview', 'publish']);
});
