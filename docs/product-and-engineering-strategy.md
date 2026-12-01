# KadaLink — Principal Product & Engineering Strategy Memo

> **Status:** Reference & Alignment Document (Do Not Implement Features Automatically)  
> **Operating Rule:** No features or changes from this document will be built until explicitly prioritized and greenlit by the founder.  
> **Context:** Synthesis of stakeholder discussions, Kerala market research (home bakers & unorganized retail), current production codebase (`kadalink.vercel.app`), and next-step validation plans.

---

## 1. Executive Synthesis (Principal PM + Principal Engineer Perspective)

KadaLink is solving a real, high-frequency pain point for **WhatsApp-first solo merchants** across unorganized retail (starting with home bakers, expanding to boutiques, jewellery, crafts, and art):

> *“Too many repetitive DMs asking for photos, prices, and availability—without wanting the complexity of Shopify, customer logins, or payment gateway fees.”*

### The Core Strategic Shift in Your Notes
Right now, the product asks for **commitment before value** (Account → WhatsApp Number → Country → Delivery → Products).  
Your stakeholder feedback points directly toward the single highest-leverage activation fix:

> **Invert the funnel to Value-First, Commitment-Last:**  
> Let the merchant upload product photos first, see a **real, full-screen themed preview of their store**, feel the *“Whoa, I actually have a website!”* moment—and **only then** ask for the WhatsApp number and Publish tap.

---

## 2. Current Codebase Reality vs. Stakeholder Notes (Gap Analysis)

Grounded in the current codebase (`src/components/StoreSetup.tsx`, `src/app/page.tsx`, `src/app/dashboard/page.tsx`):

| Area | Current State in Code | Stakeholder Insight / Target Direction | Principal PM / Eng Assessment |
| :--- | :--- | :--- | :--- |
| **Language & Step Flow** | Language-first selector (`en`, `ml`, `hi`, `ar`) + one-question-at-a-time wizard (`StoreSetup.tsx`). | Keep language setup & single-question pace; move 3-step explainer to top of landing page (already placed above hero CTA in `src/app/page.tsx`). | **Aligned.** Ensure wording in Malayalam/English feels conversational (tested with non-tech sellers like Nadha). |
| **Product Creation Order** | `productName` → `productPrice` → `productPhoto` (`StoreSetup.tsx`). | **Image-first flow:** Capture/pick image *before* typing product name/price; support camera + gallery (camera `capture="environment"` + gallery just shipped). | **High-impact UX win.** Sellers physically hold the item or already have photos in WhatsApp/Gallery. Starting with the photo matches their mental model. |
| **3 Photos Requirement** | Currently allows publishing with 1 product (`Add a product` → `Add another` up to 3). | Require/guide toward **3 photos** so the storefront doesn't look empty. | **Watch the friction trade-off!** Forcing 3 full product entries *before* preview can hurt completion if a tester only has 1 photo ready. **Recommended pattern:** Allow batch-adding 3 photos first (or fast loop), or require 3 items for *Themes* while letting 1 item reach Preview if needed—test this explicitly with Nadha. |
| **WhatsApp Number Timing** | Mandatory at Step 3 (`phone`) right after Google sign-in, *before* store name or products. | Allow moving forward without WhatsApp number initially; collect it **after trust is built** (at/just before Publish or order activation). | **Critical trust fix.** First-time sellers hesitate to hand over their personal WhatsApp number before seeing what the site actually looks like. |
| **Pickup & Delivery Setup** | Mandatory wizard steps (`fulfillment` → `fee` → `feeAmount`) before adding products. | Confusing during onboarding. Real delivery rates vary widely (e.g., Edayannur → Pappinisseri ≈ ₹280). Make optional; seller handles/decides via WhatsApp. | **Remove from onboarding.** Default new stores to `method: 'both'`, `feeMode: 'chat'` ("Seller confirms delivery/pickup in WhatsApp") and keep fee configuration strictly inside **Store Settings**. |
| **Theme Customization** | Hidden from onboarding, available anytime in Dashboard (`TEMPLATES`). | Unlock/pitch themes **only after 3 products** are added—never block initial launch with theme picking. | **Smart progression gate.** Keeps Day-1 launch < 3 minutes while turning "Add 3 products → Unlock Themes" into a natural retention hook. |
| **Store Preview & Publish** | `case 'review'` renders a plain summary card + product bullet list, not the real storefront. | **Full, real themed Store Preview** + **prominent highlighted Publish button** + reduce repetitive copy/screens. | **Biggest "Aha!" gap right now.** Seeing a plain list feels like filling a form; seeing an actual branded mini-website triggers pride and sharing. |

---

## 3. Proposed Future Onboarding Flow (Draft Spec — Not Built Yet)

Target: **Tap "Create Store" → Live Themed Preview in under 3 minutes.**

1. **Language Choice** *(Instant native script UI: English, മലയാളം, हिन्दी, العربية)*
2. **Sign In (Google 1-Click)** *(Low-friction identity so draft never gets lost)*
3. **Store Name** *(Auto-reserves preview slug + applies clean default theme)*
4. **Add 3 Products (Image-First Loop)**
   - Step A: 📸 **Take Photo / Choose from Gallery** *(Image first)*
   - Step B: **Product Name** *(Short prompt with bakery/shop example)*
   - Step C: **Price** *(Currency auto-preset from locale/region, editable later)*
   - *(Repeat up to 3 items — milestone progress visible: 1/3, 2/3, 3/3)*
5. **Full Interactive Store Preview**
   - Renders the real storefront view (same component buyers see)
   - Sticky highlighted footer bar: **`✨ Publish My Store`**
6. **Trust Handoff at Publish (Collect WhatsApp Number)**
   - *"Where should customer orders arrive?"* → Country code + WhatsApp number + **Go Live Now**
   - *(Optional fallback later: allow publishing preview link and prompting WhatsApp setup before enabling live checkout)*
7. **Post-Publish Success & Growth Loop**
   - Copy store link + Share to WhatsApp status/group + **"Add 3+ items / Customize Theme in Store Settings"**

---

## 4. Principal Engineer Architecture Guardrails (For Future Builds)

When greenlit to implement these changes, hold to these technical standards:

1. **Single Source of Truth for Storefront Preview (Zero UI Drift)**
   - Extract a pure presentational `<StorefrontRenderer store={...} previewMode={true} />` shared by `/store/[slug]` and the setup Preview screen.
   - Do **not** build a separate simplified preview component or duplicate theme styling.
2. **Client-Side Image Compression Before `/api/upload` (Critical for Tier-2/3 Mobile Networks)**
   - Using `capture="environment"` on modern phones creates 4MB–12MB photos. On 4G in semi-urban/rural Kerala, uploading 3 raw photos sequentially will stall onboarding and inflate Vercel Blob storage usage.
   - Add a lightweight browser `<canvas>` resize/compress step (`maxWidth: 1200px`, JPEG/WebP quality `0.8`, target `< 250KB`) inside the upload helper before `POST /api/upload`.
3. **Safe Optional `whatsappNumber` Data Model**
   - Ensure DB/JSON types and `/api/stores` allow a store draft or early preview state without `whatsappNumber` while enforcing a strict guard on `/store/[slug]` checkout (`CartDrawer.tsx`) so buyers never trigger an empty `https://wa.me/?text=...` link.
   - Country/currency should default sensibly (`IN` / `INR` or user/IP-inferred default, editable in Store Settings) rather than blocking onboarding with extra country/currency questions.
4. **Silent Smart Defaults for Fulfillment**
   - Default new stores to `{ method: 'both', feeMode: 'chat', flatFee: 0 }` so the cart clearly tells buyers: *"Delivery / pickup confirmed by seller on WhatsApp."* Zero delivery-fee friction during initial setup.
5. **Analytics / Drop-off Instrumentation**
   - Before scaling outreach via `bake_kerala`, log basic step-level funnel events (`setup_start` → `photo_uploaded` → `preview_viewed` → `whatsapp_entered` → `store_published` → `link_shared`) so we know *quantitatively* where sellers hesitate instead of guessing.

---

## 5. Business Model, GTM & Growth Strategy (Principal PM View)

### A. Market Wedge & Expansion Path
- **Beachhead (Phase 1): Kerala Home Bakers**
  - **Why this wedge wins:** High visual purchase intent, custom/made-to-order SKUs, urgent "price & flavour DM" pain, dense offline/WhatsApp referral network (Umma alone knows 10+ home bakers), plus direct distribution leverage via **`bake_kerala` (10k IG followers, ~50% bakers/aspiring bakers)**.
  - **Realistic goal for Phase 1:** Get 15–30 real active bakers sharing their KadaLink URL in their Instagram bio and WhatsApp status, generating real buyer orders.
- **Horizontal Expansion (Phase 2): Unorganized Retail**
  - Dresses/boutiques, handmade jewellery, resin/craft makers, custom paintings/gifts.
  - **Architecture readiness:** Do *not* hardcode bakery-only terminology in the platform core. Keep templates & sample presets modular so new categories only require copy/theme presets.

### B. Team Split & Sales Dynamics
- **Founder / Tech Lead:** Product architecture, rapid UX iteration from user tests, analytics, reliability.
- **Achikaka2 (Product / Marketing / Community):** Seller interviews, WhatsApp group seeding, `bake_kerala` content funnels, capturing real seller objections (e.g., Sabira, Nadha).
- **Salesperson / Field Onboarding (Later):**
  - Do **not** hire/pay commissions prematurely before activation & retention are proven.
  - Once self-serve onboarding works and paid add-ons are validated, an incentivized onboarding rep (per active published store with X orders, or % share of paid tier) scales cleanly.

### C. Community Moat ("Beyond YouTube")
YouTube tutorials teach skills passively; KadaLink can own the **business-building layer** for home entrepreneurs:
- **Peer Playbooks & Pricing Benchmarks:** Real local data (e.g., sharing verified parcel/auto delivery ranges like *Edayannur → Pappinisseri ~₹280* so beginners don't underprice).
- **Mentor-Beginner Circles (Micro-Masterclasses):** Connect veteran home bakers (like Umma's network / Sabira) with beginners via structured WhatsApp/live Q&As on costing, packaging, photography with a phone, and seasonal pre-orders (Vishu, Onam, Eid, Christmas).
- **Local Discovery Directory (Later):** Once 50+ verified stores exist per district, buyers can discover trusted home bakers/makers nearby—creating organic buyer demand, not just a link-in-bio tool.

### D. Monetization & Compliance Roadmap (Run Free First → Layer High-Trust Value)
- **Phase 1 (Now): 100% Free** to maximize store creation, link sharing, and habit formation.
- **Phase 2 (Future Value-Add Revenue Streams):**
  1. **UPI AutoPay / Pro Subscriptions:** Custom domains, unlimited products, order analytics, seasonal catalog themes, WhatsApp broadcast templates. *(Engineering note: UPI AutoPay recurring mandates via Razorpay/Cashfree Subscriptions require registered entity/KYC).*
  2. **Compliance-as-a-Service (High-Trust Differentiator):** Guided **FSSAI Basic Registration**, hygiene checklists, and packaging/labeling compliance for home food sellers—monetized as an assisted setup fee or partner referral. *(Keep this operational/concierge first before building software around it).*

---

## 6. Prioritized Parking Lot (What To Test vs. What To Defer)

### Immediate Validation Step (Zero Code First)
- **Run "The Nadha Test" (Unassisted Usability Session):**
  - Sit silently next to Nadha (do **not** guide her taps).
  - Observe: Where does she pause? Which question confuses her? Does she understand what "Publish" creates? Can she share the store link back to WhatsApp on her own?
  - Log every hesitation, repeated text, or navigation dead-end.

### Candidate Next Build Queue *(Awaiting Explicit Greenlight)*
- **P0 (Activation & Trust):**
  1. Reorder product capture to **Image-First** (Camera/Gallery → Name → Price).
  2. Remove **Pickup/Delivery fee questions** from onboarding (silent default to WhatsApp confirmation; move to Settings).
  3. Move **WhatsApp number collection** from Step 3 to Publish/post-preview.
  4. Replace text summary review with **Full Live Themed Store Preview** + high-visibility **Publish Store** CTA.
  5. Audit & trim repetitive text/screens identified during the Nadha test.
- **P1 (Quality & Retention):**
  6. Client-side photo compression on upload for fast 4G performance.
  7. Gate/unlock **Theme Customization** after 3 products are added.
- **P2 / Later Horizon (Explicitly Deferred):**
  - Paid plans & UPI AutoPay billing infrastructure.
  - FSSAI registration workflow / partner service.
  - Commission tracking portal for onboarding sales reps.
  - Community directory, masterclass platform, multi-vertical starter kits (`bake_kerala` co-branded onboarding).
