# KadaLink Development Checklist & Lessons Learned

> **Living Document Rule (Antigravity Iteration Protocol):**
> Consult this checklist before designing, editing, or shipping any feature. Whenever a bug, UI regression, mobile layout issue, or edge case is discovered, fix the root cause and append a concise rule to the **Lessons Learned Log** below so we never repeat the same mistake.

---

## 1. Pre-Implementation & Architecture Checklist
- [ ] **Single Source of Truth for State:** Shared UI state (language, drafts, auth, stores) must read from one canonical store/hook (`useLanguage()`, `/api/onboarding`, `/api/stores`). Never cache stale shadow state in component state that can override explicit user choices.
- [ ] **Viewport Zone Ownership:** Before adding any floating UI (`Guide Me`, `Ask Asha`, `View Cart`, bottom `Publish` bar), verify every screen's bottom-right and full-width bottom bars so two sticky elements never compete for the same viewport zone.
- [ ] **Strict Allowlist & Access Control:** AI chatbot UI (`GlobalSellerChatbot.tsx`) and endpoints (`/api/ai/assistant`, `/api/ai/onboarding-voice`, `/api/ai/tts`) remain strictly restricted to allowlisted accounts via `canAccessStoreAssistant()` (`403` + hidden UI for all other users). Never leak allowlisted feature hints (like "ask Asha") into public fallback copy.
- [ ] **Single Draft Invariant:** Enforce at most 1 meaningful unfinished draft per user (`onboardingDraft`). Auto-purge empty or already-published drafts in `GET`/`PUT /api/onboarding`, clear `onboardingDraft` explicitly in `saveUser` when `undefined`, and never prefill phone numbers from `user.businessWhatsapp` on fresh store setups.
- [ ] **Manual Deletion Flows:** Stores (`DELETE /api/stores/[slug]`), cart items, drafts (`DELETE /api/onboarding`), and orders (`DELETE /api/orders/[id]`) must have explicit, confirmation-gated manual controls with zero hidden side effects.

## 2. Mobile-First (`360px+`) & RTL UI/UX Checklist
- [ ] **Zero Horizontal Clipping on Primary Actions:** Never hide critical actions (`Edit Store`, `LanguageSwitcher`, `View Cart`) inside `overflow-x-auto no-scrollbar` strips when wrapping or placing primary actions first keeps them 100% visible at `360px` width across all languages.
- [ ] **Full Language Labels on Mobile:** `LanguageSwitcher` must use flexible width + `whitespace-nowrap` so `English`, `മലയാളം`, `हिन्दी`, and `العربية` never truncate.
- [ ] **Clean Buyer Storefront:** Never render seller onboarding helpers (`Guide Me` / `TourModeButton`) on the live buyer storefront (`/store/[slug]`) or preview mode (`previewMode`).
- [ ] **Flush Native Cart Bar & Scrollable Modals:** Live storefront cart bars sit flush at `bottom-0` (never floating mid-screen). All interactive `<dialog>` drawers (`CartDrawer`) must include `overflow-y-auto overscroll-contain` so buttons stay reachable when a mobile software keyboard opens.
- [ ] **Progressive Disclosure on Dense Screens:** Keep mobile dashboards calm (e.g., fold counts into 1 tab strip, hide store selector when there is only 1 store, reveal custom date `<input type="date">` pickers only when `Custom date` is selected).
- [ ] **Logical RTL Spacing:** Use `start-*` / `end-*`, `ps-*` / `pe-*`, `ms-*` / `me-*`, `border-s-*`, and `sm:text-start` so Arabic (`dir="rtl"`) mirrors cleanly alongside LTR languages.
- [ ] **Guided Tour UX Discipline:** Use dark spotlight cutouts (`pointer-events-none`) to isolate target controls during setup, auto-start tour on `/onboarding` & `/signup`, place non-overlapping mobile cards using `visualViewport`, and keep Store Preview unshaded with a subtle highlight around `Publish` instead of obscuring the preview.

## 3. Multi-Language (`i18n`) Scalability Checklist
- [ ] **4-Locale Type Safety:** Define every UI copy namespace via `defineCopy` in [src/lib/v1-copy.ts](src/lib/v1-copy.ts) requiring complete keys for `en`, `ml`, `hi`, and `ar`.
- [ ] **Reactive Hooks & Placeholder Formatting:** Read localized text via `useLanguage()` or `useLocalizedCopy()` and interpolate dynamic variables with `formatCopy(template, vars)` so word order adapts cleanly per language.
- [ ] **Respect Explicit User Language Selection:** Use `getSavedClientLanguage()` to distinguish an explicit user language selection from default fallback; saved store/draft locales must never overwrite a language the user actively picked on screen or in prior steps.
- [ ] **Web Platform Honesty:** Do not invent impossible browser behaviors (e.g., desktop browsers cannot open WhatsApp Status pre-filled with an image via a `wa.me` URL). On supported mobile browsers (`canShareFilesNatively()`), promote OS native `navigator.share({ files })` first; otherwise provide a clean 1-tap `Download WhatsApp Status` poster (`selectStatusProducts`, bottom QR card).

## 4. Verification & Build Discipline
- [ ] **Accessibility & AI Control Manifest:** Every `<button>` and `<Link>` in `src/**/*.tsx` MUST declare both `data-ai-target` and `data-ai-action` (enforced by `tests/voice-and-manifest.test.mjs`).
- [ ] **Check Local Date Parsing:** Parse `YYYY-MM-DD` date filters using explicit local year/month/day boundaries (`new Date(y, m - 1, d, ...)`) rather than UTC `new Date(ymd)` to avoid timezone off-by-one bugs.
- [ ] **Pre-Commit Gate:** Run `npm run typecheck` (exit 0) and `npm test` (all tests pass).
- [ ] **Build Isolation:** Always stop any running `next dev` background task BEFORE running `npm run build` (both share `.next/`), then restart `KADALINK_DATA_DIR=.kadalink-data npm run dev` and confirm `curl -sf http://localhost:3000/api/auth/session` responds `200 OK`.

---

## 5. Lessons Learned Log (Iterate Every Task)

| Date | Area | Mistake / Issue Found | Root Cause | Permanent Prevention Rule |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-15 | Onboarding Drafts | Create Store prefilled old published phone numbers and ghost drafts. | `saveUser` spread `{ ...prev, ...next }` without deleting `undefined` keys, `StoreSetup` copied `user.businessWhatsapp` automatically, and `GET /api/onboarding` didn't purge empty/published drafts. | Delete `onboardingDraft` explicitly when falsy in `saveUser`, purge empty/published drafts on API read/write, and never auto-prefill phone from profile on new drafts. |
| 2026-12-15 | Mobile Header | `LanguageSwitcher` clipped `"മലയാളം"` and `"English"` on mobile. | Fixed `w-[100px]` trigger + `truncate` class clipped multi-script labels. | Use `min-w-[126px] w-auto` + `whitespace-nowrap` and verify native scripts on narrow viewports. |
| 2026-12-15 | Global i18n | Language switches flickered or reverted when entering Onboarding or Storefront. | Independent `useState('en')` hooks + `draft.locale`/`store.locale` overwrote `kadalink_lang`. | Single `useSyncExternalStore` in `i18n.ts`; only fall back to store/draft locale when `getSavedClientLanguage() === null`. |
| 2026-12-15 | Tour & Cart Zone | Floating bottom-right `Guide Me` overlapped `View Cart` and preview controls. | Fixed bottom-right launcher rendered globally on every route without checking footer action bars. | Use explicit zone ownership: hide `Guide Me` completely on `/store/*` live view & preview, and simplify Tour calls on preview. |
| 2026-12-15 | Mobile Owner Bar | `Edit Store` was cut off on narrow mobile storefront views. | Single-row `overflow-x-auto no-scrollbar` pushed `Edit Store` to the far right edge off-screen. | Wrap owner actions cleanly on mobile and place primary `Edit Store` CTA first (`flex-1 sm:flex-initial`). |
| 2026-12-15 | Checkout & Share | Extra "Review WhatsApp message" step & Status chat-redirect button confused users. | Extra intermediate confirmation stage & falling back to `api.whatsapp.com/send?text=...` during image status sharing. | Submit orders directly to WhatsApp from checkout; separate text chat sharing from image Status sharing (native file share on mobile, clean download on desktop). |
| 2026-12-15 | Orders Dashboard | Duplicate KPI cards + stacked filters overwhelmed mobile screens; lacked date filter, notes & deletion. | Desktop-first KPI boxes duplicated status tabs, and `Order` lacked `sellerNote` & `DELETE /api/orders/[id]`. | Merge counts into single scrollable status tabs, use progressive disclosure for custom dates, add inline seller notes, and support confirmation-gated `DELETE`. |
| 2026-12-15 | Bundle Safety | Importing `filterOrdersByDateRange` from `orders-db.ts` broke client build with `Module not found: fs / node:crypto`. | `'use client'` component imported a server persistence file (`fs`, `node:crypto`). | Keep pure client-safe helpers (date filtering, currency formatting) in client-safe modules like `src/lib/commerce.ts`; never import `*-db.ts` from Client Components. |
| 2026-12-15 | Auth & Store Flash | Home page briefly showed "Create Your Store" before switching to existing stores for returning sellers. | `src/app/page.tsx` was statically prerendered as `'use client'` and fetched session + stores sequentially after mount. | Hydrate authenticated landing state (`user`, `stores`, `pendingOrders`) in a dynamic Server Component (`force-dynamic` + `cookies()`) and set `loading = true` before fetching after modal sign-in. |
| 2026-12-25 | Cloud Persistence | Stores created via Claude MCP on Vercel returned 404 when opened ("not found"). | Vercel Blob (`kadalink-store`) hit its Hobby usage threshold and became suspended; writes silently fell back to the writing lambda's ephemeral `/tmp` disk. | Use Neon Postgres (`DATABASE_URL` via `src/lib/postgres.ts`) as the primary production database for stores, users, and orders with atomic SQL and instant read-after-write consistency; never silently succeed writes to ephemeral `/tmp` on Vercel when cloud storage is unavailable. |
