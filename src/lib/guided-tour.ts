import type { SupportedLanguage } from '@/lib/i18n';
import { TOUR_STEPS_COPY, type TourStepId } from '@/lib/v1-copy';

export interface TourStep {
  id: TourStepId;
  title: string;
  description: string;
  /** One or more `data-ai-target` attribute values to highlight simultaneously. */
  targets: string[];
  optional?: boolean;
  autoAdvanceOnClick?: boolean;
  noBackdrop?: boolean;
}

export interface TourPageContext {
  pathname: string;
  hasStores?: boolean;
  isSignedIn?: boolean;
  onboardingStep?: string;
  onboardingPublished?: boolean;
  publishPhoneModalOpen?: boolean;
  dashboardView?: 'stores' | 'orders' | 'editor';
  editorTab?: string;
}

export const TOUR_CONTEXT_EVENT = 'kadalink-tour-context';

export function emitTourContext(detail: Partial<TourPageContext>): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(TOUR_CONTEXT_EVENT, { detail }));
}

/**
 * Picks mobile-friendly Tour card placement so the spotlighted element is never covered
 * by the floating card on smaller screens.
 */
export function chooseTourCardPlacement(
  boxes: Array<{ top: number; height: number }>,
  viewportHeight: number
): 'top' | 'bottom' {
  if (!boxes.length || !Number.isFinite(viewportHeight) || viewportHeight <= 0) {
    return 'bottom';
  }
  const minTop = Math.min(...boxes.map((b) => b.top));
  const maxBottom = Math.max(...boxes.map((b) => b.top + b.height));
  if (maxBottom > viewportHeight - 210 && minTop > 180) {
    return 'top';
  }
  return 'bottom';
}

function localizedStep(
  lang: SupportedLanguage,
  id: TourStepId,
  targets: string[],
  opts?: { optional?: boolean; autoAdvanceOnClick?: boolean; noBackdrop?: boolean }
): TourStep {
  const dict = TOUR_STEPS_COPY[lang] || TOUR_STEPS_COPY.en;
  const text = dict[id] || TOUR_STEPS_COPY.en[id];
  return {
    id,
    title: text.title,
    description: text.description,
    targets,
    ...(opts?.optional ? { optional: true } : {}),
    ...(opts?.autoAdvanceOnClick ? { autoAdvanceOnClick: true } : {}),
    ...(opts?.noBackdrop ? { noBackdrop: true } : {})
  };
}

/**
 * Pure resolver returning context-accurate, localized Guided Tour steps for every v1 screen.
 * Multi-target steps highlight both choices (e.g., Camera + Upload File, or Copy Link + Share on WhatsApp).
 * Optional steps include `optional: true` so the Tour Guide shows an explicit Skip button.
 */
export function resolveTourSteps(
  ctx: TourPageContext,
  lang: SupportedLanguage = 'en'
): TourStep[] {
  const base = (ctx.pathname || '/').split('?')[0];
  const step = (
    id: TourStepId,
    targets: string[],
    opts?: { optional?: boolean; autoAdvanceOnClick?: boolean; noBackdrop?: boolean }
  ) => localizedStep(lang, id, targets, opts);

  // 1. Home page
  if (base === '/') {
    if (ctx.isSignedIn && ctx.hasStores) {
      return [
        step('home-returning-dashboard', ['cta-returning-dashboard'], { autoAdvanceOnClick: true }),
        step('home-returning-orders', ['cta-home-orders'], { optional: true }),
        step('home-profile', ['nav-account'], { optional: true })
      ];
    }

    return [
      step('home-create-store', ['cta-create-store'], { autoAdvanceOnClick: true }),
      step('home-login', ['nav-login-btn', 'nav-account'], { optional: true })
    ];
  }

  // 2. Onboarding / Signup flow
  if (base.startsWith('/onboarding') || base.startsWith('/signup')) {
    if (ctx.onboardingPublished) {
      return [
        step('onb-done-wa', ['published-share-whatsapp']),
        step('onb-done-extras', ['btn-onb-copy-link', 'published-share-status'], { optional: true }),
        step('onb-done-dashboard', ['link-onb-done-dashboard'], { optional: true })
      ];
    }

    if (!ctx.isSignedIn || ctx.onboardingStep === 'account') {
      return [step('onb-google', ['link-onb-google-signin'], { autoAdvanceOnClick: true })];
    }

    if (ctx.onboardingStep === 'country' || ctx.onboardingStep === 'name') {
      return [
        step('onb-country', ['onb-country'], { optional: true }),
        step('onb-name', ['onb-name']),
        step('onb-next', ['onb-next'], { autoAdvanceOnClick: true })
      ];
    }

    if (ctx.onboardingStep === 'review') {
      if (ctx.publishPhoneModalOpen) {
        return [
          step('onb-phone-modal', ['onb-phone']),
          step('onb-confirm-publish', ['btn-onb-confirm-publish'], { autoAdvanceOnClick: true })
        ];
      }

      return [
        step('onb-preview-publish', ['onb-publish'], { autoAdvanceOnClick: true, noBackdrop: true })
      ];
    }

    // Products step
    return [
      step('onb-photo', ['onb-photo-camera', 'onb-photo-gallery'], { optional: true }),
      step('onb-prod-name', ['onb-product-name']),
      step('onb-prod-price', ['onb-product-price']),
      step(
        'onb-prod-save',
        ['btn-onb-save-add-next', 'btn-onb-save-go-preview', 'btn-onb-save-preview', 'onb-preview'],
        { autoAdvanceOnClick: true }
      )
    ];
  }

  // 3. Dashboard (Stores list, Unified Orders, or Store Editor)
  if (base.startsWith('/dashboard')) {
    if (!ctx.isSignedIn) {
      return [step('dash-signin', ['btn-dashboard-signin'], { autoAdvanceOnClick: true })];
    }

    if (ctx.dashboardView === 'orders') {
      return [
        step('orders-store-filter', ['orders-store-filter'], { optional: true }),
        step('orders-status-filter', ['orders-status-filter'], { optional: true }),
        step('orders-update-status', ['orders-status-*', 'orders-whatsapp-*'], { optional: true })
      ];
    }

    if (ctx.dashboardView === 'editor') {
      return [
        step('editor-tabs', ['tab-products', 'tab-share', 'tab-settings']),
        step(
          'editor-add-product',
          ['btn-add-product', 'btn-editor-add-first-product', 'btn-share-tab-download-qr', 'btn-save-settings-top'],
          { optional: true }
        )
      ];
    }

    // Stores List
    return [
      step('dash-quick-share', ['btn-copy-store-*', 'btn-share-whatsapp-*']),
      step('dash-open-editor', ['btn-manage-*']),
      step('dash-orders-tab', ['tab-dashboard-orders'], { optional: true })
    ];
  }

  // 4. Buyer Storefront (/store/[slug])
  if (base.startsWith('/store/')) {
    return [
      step('sf-add-to-cart', ['btn-sf-add-*']),
      step('sf-view-cart', ['btn-sf-view-cart', 'btn-sf-header-cart', 'link-sf-whatsapp-chat'], { optional: true })
    ];
  }

  // 5. Seller Login (/login)
  if (base.startsWith('/login')) {
    return [
      step('login-google', ['btn-login-google', 'link-login-dashboard'], { autoAdvanceOnClick: true }),
      step('login-new-store', ['link-login-start-store', 'link-login-onboarding'], { optional: true })
    ];
  }

  return [step('default-tour', ['nav-home'], { optional: true })];
}
