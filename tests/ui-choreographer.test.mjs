import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTs } from './helpers/load-ts.mjs';

// Minimal CSS.escape polyfill for Node test environment
if (typeof globalThis.CSS === 'undefined') {
  globalThis.CSS = { escape: (s) => String(s).replace(/([^a-zA-Z0-9_-])/g, '\\$1') };
}

const { planNavigationChoreography, planActionCursorStep } = loadTs('src/lib/ui-choreographer.ts');

test('choreographs pre-click + post-land cursor when navigating from Home to Store Setup', () => {
  const plan = planNavigationChoreography({ currentPath: '/', targetPath: '/onboarding' });
  assert.equal(plan.preClick?.selector, '[data-ai-target="cta-create-store"]');
  assert.equal(plan.postLand?.showFallbackToast, true);
  assert.ok(plan.postLand?.fallbackSelectors?.includes('[data-ai-target="page-onboarding"]'));
});

test('choreographs store card selection and tab landing on Dashboard', () => {
  const plan = planNavigationChoreography({
    currentPath: '/dashboard',
    targetPath: '/dashboard?store=centry-handlooms&tab=settings',
    storeSlug: 'centry-handlooms',
    tab: 'settings'
  });
  assert.equal(plan.preClick?.selector, '#store-card-centry-handlooms');
  assert.equal(plan.postLand?.selector, '[data-ai-target="tab-settings"]');
});

test('choreographs opening live storefront with storefront-header landing highlight', () => {
  const plan = planNavigationChoreography({
    currentPath: '/dashboard',
    targetPath: '/store/centry-handlooms',
    storeSlug: 'centry-handlooms'
  });
  assert.equal(plan.preClick?.selector, '[data-ai-target="btn-view-live-centry-handlooms"]');
  assert.equal(plan.postLand?.selector, '[data-ai-target="storefront-header"]');
});

test('plans visible cursor steps for create_store, delete_store, and theme updates', () => {
  const createStep = planActionCursorStep({
    type: 'create_store',
    summary: 'Create Malabar Crust',
    storeDraft: { name: 'Malabar Crust', whatsappNumber: '919846123456', products: [{ name: 'Pizza', price: 300 }] }
  });
  assert.equal(createStep.selector, '[data-ai-target="onb-publish"]');
  assert.ok(createStep.fallbackSelectors?.includes('[data-ai-target="chat-confirm"]'));

  const themeStep = planActionCursorStep({
    type: 'update_store',
    storeSlug: 'centry-handlooms',
    storeName: 'Centry handlooms',
    summary: 'Switch theme',
    patch: { templateId: 'jewel-luxe' }
  });
  assert.equal(themeStep.selector, '[data-ai-target="theme-card-jewel-luxe"]');

  const deleteStep = planActionCursorStep({
    type: 'delete_store',
    storeId: 'st-2',
    storeSlug: 'centry-handlooms',
    storeName: 'Centry handlooms',
    productCount: 3,
    summary: 'Delete Centry handlooms'
  });
  assert.equal(deleteStep.selector, '#store-card-centry-handlooms');
  assert.equal(deleteStep.kind, 'danger');
});
