import { aiTarget, productCardSelector, slugTarget, storeCardSelector, type AiCursorStep } from '@/lib/ai-cursor';
import type { StoreAssistantAction } from '@/lib/store-assistant';

/**
 * Pure, testable UI Choreography Planner (inspired by Playwright / browser-agent guided execution).
 *
 * Separates "what should the mouse pointer click and highlight before/after an action?" from React components,
 * guaranteeing consistent visible cursor + automatic page navigation feedback across every route.
 */

export interface NavigationChoreographyPlan {
  preClick?: AiCursorStep;
  postLand?: AiCursorStep;
}

const TAB_LABELS: Record<string, string> = {
  products: 'Products',
  share: 'Share & QR',
  settings: 'Store Settings',
  template: 'Website Themes',
  'ai-usage': 'AI Usage & Analytics'
};

export function planNavigationChoreography(opts: {
  currentPath: string;
  targetPath: string;
  storeSlug?: string;
  tab?: 'products' | 'share' | 'settings' | 'template' | 'ai-usage';
  openAddProductModal?: boolean;
}): NavigationChoreographyPlan {
  const { currentPath, targetPath, storeSlug, tab, openAddProductModal } = opts;
  const curBase = (currentPath || '/').split('?')[0];
  const targetBase = (targetPath || '/').split('?')[0];

  // 1. Navigating to Store Setup (/onboarding)
  if (targetBase.startsWith('/onboarding')) {
    const preClick: AiCursorStep | undefined =
      curBase === '/'
        ? {
            selector: aiTarget('cta-create-store'),
            fallbackSelectors: [aiTarget('nav-onboarding')],
            label: 'Opening Store Setup',
            kind: 'click',
            waitMs: 250,
            holdMs: 280
          }
        : curBase === '/dashboard'
        ? {
            selector: aiTarget('cta-new-store'),
            label: 'Starting a new store',
            kind: 'click',
            waitMs: 250,
            holdMs: 280
          }
        : undefined;

    return {
      preClick,
      postLand: {
        selector: aiTarget('onb-phone'),
        fallbackSelectors: [
          aiTarget('onb-product-name'),
          aiTarget('onb-name'),
          aiTarget('page-onboarding')
        ],
        label: 'Store Setup is ready here',
        kind: 'busy',
        waitMs: 3200,
        holdMs: 900,
        showFallbackToast: true
      }
    };
  }

  // 2. Navigating to Live Customer Storefront (/store/<slug>)
  if (targetBase.startsWith('/store/')) {
    const slug = storeSlug || targetBase.replace('/store/', '').split('/')[0];
    const preClick: AiCursorStep | undefined =
      curBase === '/dashboard' && slug
        ? {
            selector: aiTarget(`btn-view-live-${slug}`),
            fallbackSelectors: [storeCardSelector(slug)],
            label: 'Opening your live storefront',
            kind: 'click',
            waitMs: 250,
            holdMs: 280
          }
        : undefined;

    return {
      preClick,
      postLand: {
        selector: aiTarget('storefront-header'),
        fallbackSelectors: [aiTarget('page-storefront')],
        label: 'Here is your live customer store',
        kind: 'success',
        waitMs: 3500,
        holdMs: 1200,
        showFallbackToast: true
      }
    };
  }

  // 3. Navigating to Unified Orders Dashboard (/dashboard?view=orders)
  if (targetBase === '/dashboard' && targetPath.includes('view=orders')) {
    const preClick: AiCursorStep | undefined =
      curBase === '/dashboard'
        ? {
            selector: aiTarget('tab-dashboard-orders'),
            label: 'Opening Unified Orders Dashboard',
            kind: 'click',
            waitMs: 250,
            holdMs: 280
          }
        : {
            selector: aiTarget('nav-dashboard'),
            fallbackSelectors: [aiTarget('nav-account'), aiTarget('cta-home-orders')],
            label: 'Opening Orders Dashboard',
            kind: 'click',
            waitMs: 250,
            holdMs: 280
          };

    return {
      preClick,
      postLand: {
        selector: aiTarget('tab-dashboard-orders'),
        fallbackSelectors: [aiTarget('page-dashboard')],
        label: 'Unified Orders Dashboard',
        kind: 'success',
        waitMs: 3000,
        holdMs: 900,
        showFallbackToast: true
      }
    };
  }

  // 4. Navigating to a specific store inside /dashboard?store=<slug>&tab=<tab>
  if (targetBase === '/dashboard' && storeSlug) {
    const targetTab = tab || 'products';
    const tabLabel = TAB_LABELS[targetTab] || 'Products';
    const preClick: AiCursorStep | undefined =
      curBase === '/dashboard'
        ? {
            selector: storeCardSelector(storeSlug),
            fallbackSelectors: [aiTarget(`tab-${targetTab}`)],
            label: `Selecting store · ${tabLabel}`,
            kind: 'click',
            waitMs: 250,
            holdMs: 280
          }
        : undefined;

    const postLand: AiCursorStep = openAddProductModal
      ? {
          selector: aiTarget('btn-add-product'),
          fallbackSelectors: [aiTarget('tab-products'), aiTarget('page-dashboard')],
          label: 'Opening Add Product form',
          kind: 'click',
          waitMs: 3200,
          holdMs: 900,
          showFallbackToast: true
        }
      : {
          selector: aiTarget(`tab-${targetTab}`),
          fallbackSelectors: [aiTarget('page-dashboard')],
          label: `Opened ${tabLabel}`,
          kind: 'click',
          waitMs: 3200,
          holdMs: 850,
          showFallbackToast: true
        };

    return { preClick, postLand };
  }

  // 4. Navigating to All Stores Dashboard (/dashboard)
  if (targetBase === '/dashboard') {
    const preClick: AiCursorStep | undefined =
      curBase === '/dashboard'
        ? {
            selector: aiTarget('btn-back-all-stores'),
            label: 'Returning to All Stores',
            kind: 'click',
            waitMs: 250,
            holdMs: 280
          }
        : {
            selector: aiTarget('nav-dashboard'),
            fallbackSelectors: [aiTarget('nav-account')],
            label: 'Opening Your Stores',
            kind: 'click',
            waitMs: 250,
            holdMs: 280
          };

    return {
      preClick,
      postLand: {
        selector: aiTarget('page-dashboard'),
        label: 'Your Stores Dashboard',
        kind: 'success',
        waitMs: 3000,
        holdMs: 900,
        showFallbackToast: true
      }
    };
  }

  // 5. Navigating Home (/)
  if (targetBase === '/') {
    return {
      preClick:
        curBase !== '/'
          ? {
              selector: aiTarget('nav-home'),
              label: 'Going to Home page',
              kind: 'click',
              waitMs: 250,
              holdMs: 280
            }
          : undefined,
      postLand: {
        selector: aiTarget('page-home'),
        fallbackSelectors: [aiTarget('cta-create-store')],
        label: 'KadaLink Home',
        kind: 'success',
        waitMs: 2500,
        holdMs: 800,
        showFallbackToast: true
      }
    };
  }

  return {};
}

export function planActionCursorStep(action: StoreAssistantAction): AiCursorStep {
  switch (action.type) {
    case 'update_product': {
      const parts: string[] = [];
      if (action.patch.name) parts.push(`rename to "${action.patch.name}"`);
      if (action.patch.price !== undefined) parts.push(`price \u2192 ${action.patch.price}`);
      if (action.patch.inStock !== undefined) parts.push(action.patch.inStock ? 'back in stock' : 'mark sold out');
      if (action.patch.imageUrl) parts.push('new photo');
      if (action.patch.description !== undefined) parts.push('new description');
      return {
        selector: action.productId ? productCardSelector(action.productId) : aiTarget('tab-products'),
        fallbackSelectors: [aiTarget('tab-products'), aiTarget('page-dashboard')],
        label: `Updating "${action.productName}"${parts.length ? ': ' + parts.join(', ') : ''}`,
        kind: 'click',
        holdMs: 1200,
        showFallbackToast: true
      };
    }
    case 'add_product':
      return {
        selector: aiTarget(`staged-add-${slugTarget(action.product.name)}`),
        fallbackSelectors: [aiTarget('btn-add-product'), aiTarget('tab-products')],
        label: `Adding "${action.product.name}" (${action.product.price})`,
        kind: 'success',
        holdMs: 1200,
        showFallbackToast: true
      };
    case 'delete_product':
      return {
        selector: action.productId ? productCardSelector(action.productId) : aiTarget('tab-products'),
        fallbackSelectors: [aiTarget('tab-products')],
        label: `Removing "${action.productName}"`,
        kind: 'danger',
        holdMs: 1300,
        showFallbackToast: true
      };
    case 'update_store':
      return action.patch.templateId
        ? {
            selector: aiTarget(`theme-card-${action.patch.templateId}`),
            fallbackSelectors: [aiTarget('tab-template')],
            label: `Selecting theme "${action.patch.templateId}"`,
            kind: 'click',
            holdMs: 1200,
            showFallbackToast: true
          }
        : {
            selector: aiTarget('tab-settings'),
            fallbackSelectors: [aiTarget('page-dashboard')],
            label: `Updating "${action.storeName}" settings`,
            kind: 'click',
            holdMs: 1150,
            showFallbackToast: true
          };
    case 'delete_store':
      return {
        selector: storeCardSelector(action.storeSlug),
        fallbackSelectors: [aiTarget('page-dashboard')],
        label: `Selecting "${action.storeName}" for deletion`,
        kind: 'danger',
        holdMs: 1500,
        waitMs: 4000,
        showFallbackToast: true
      };
    case 'create_store':
      return {
        selector: aiTarget('onb-publish'),
        fallbackSelectors: [aiTarget('chat-confirm'), aiTarget('page-onboarding')],
        label: `Ready to launch "${action.storeDraft.name}" (${action.storeDraft.products.length} items)`,
        kind: 'success',
        holdMs: 1500,
        waitMs: 2500,
        showFallbackToast: true
      };
  }
}
