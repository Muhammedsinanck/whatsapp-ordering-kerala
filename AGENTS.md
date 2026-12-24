# KadaLink Workspace Rules (Antigravity)

Follow these project rules on every task in this repository:

1. **Follow & Iterate the Development Checklist:**
   - Always review [DEVELOPMENT_CHECKLIST.md](./DEVELOPMENT_CHECKLIST.md) before designing, editing, or shipping code.
   - Whenever you catch a bug, UX friction point, mobile overflow, or i18n gap, fix the root cause cleanly and append an entry to the **Lessons Learned Log** in [DEVELOPMENT_CHECKLIST.md](./DEVELOPMENT_CHECKLIST.md).

2. **Mobile-First & Clean UX Discipline:**
   - Design every UI for `360px+` mobile viewports first; keep primary actions unclipped (`flex-wrap`), use logical CSS (`start-*`/`end-*`, `ps-*`/`pe-*`), keep live storefront views free of seller tour buttons (`Guide Me`), and avoid multi-step confirmations where a 1-tap action suffices (such as direct WhatsApp checkout).

3. **Scalable 4-Locale Localization (`en`, `ml`, `hi`, `ar`):**
   - Put all shared UI copy in typed `defineCopy` dictionaries in [src/lib/v1-copy.ts](./src/lib/v1-copy.ts) and consume via `useLanguage()` / `useLocalizedCopy()` and `formatCopy()` from [src/lib/i18n.ts](./src/lib/i18n.ts).
   - Never let saved store/draft defaults overwrite an explicit `getSavedClientLanguage()` preference.

4. **Security & Data Invariants:**
   - Keep AI chatbot endpoints and UI allowlisted strictly via `canAccessStoreAssistant()` in [src/lib/accounts.ts](./src/lib/accounts.ts).
   - Enforce strictly 1 meaningful `onboardingDraft` per user and delete falsy drafts cleanly in `saveUser`.
   - Every `<button>` and `<Link>` in `src/**/*.tsx` must declare `data-ai-target` and `data-ai-action`.

5. **Verification & Server Hygiene:**
   - Verify every change with `npm run typecheck`, `npm test`, and `npm run build` (always stop any running `next dev` task before building, then restart with `KADALINK_DATA_DIR=.kadalink-data npm run dev` and verify `http://localhost:3000/api/auth/session`).
