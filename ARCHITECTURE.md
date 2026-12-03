# KadaLink — Visual Product & AI Architecture

> **Visual-first guide** to the WhatsApp Ordering Storefront, Auth/Storage, Checkout, and **Asha** Seller AI Copilot.

---

## 1. Whole Product Architecture

```mermaid
flowchart LR
    subgraph Buyers ["Buyers (No Login Needed)"]
        B1["1. Open /store/slug"]
        B2["2. Pick Theme & Language"]
        B3["3. Cart & WhatsApp Order"]
    end

    subgraph Sellers ["Sellers (Desktop & Mobile)"]
        S1["1. Google / Email Login"]
        S2["2. Setup or AI Chat Builder"]
        S3["3. Manage Items, Photos & Links"]
    end

    subgraph Core ["Next.js 15 App Router & APIs"]
        API["API Routes (/api/*)"]
        SEC["HMAC Cookie + scrypt + RBAC"]
        DB["Serialized Queue -> db.ts"]
        AI["Gemini Flash Cascade / Groq / Fallback"]
        IMG["Cloudflare Flux / Pollinations Flux"]
    end

    subgraph Data ["Cloud & External"]
        BLOB["Vercel Blob CDN & JSON"]
        WA["WhatsApp (wa.me)"]
    end

    B1 --> B2 --> B3 --> WA
    S1 --> S2 --> S3 --> API
    B1 --> API
    API --> SEC --> DB --> BLOB
    API --> AI
    API --> IMG --> BLOB
```

---

## 2. How a Customer Orders on WhatsApp (6 Steps)

```mermaid
sequenceDiagram
    autonumber
    participant Buyer
    participant Storefront as StorefrontView & CartDrawer
    participant API as GET /api/stores/[slug]
    participant WA as WhatsApp App

    Buyer->>Storefront: Browse items & tap Add to Cart (saved to localStorage)
    Buyer->>Storefront: Switch language (EN / ML / HI / AR with RTL)
    Buyer->>Storefront: Tap View Cart
    Storefront->>API: Fetch latest stock & prices before checkout
    API-->>Storefront: Verified products + delivery settings
    Buyer->>Storefront: Enter name, address & payment mode -> Place Order on WhatsApp
    Storefront->>WA: Open https://wa.me/PHONE?text=ENCODED_ORDER_SUMMARY
```

**Steps:**
1. Buyer opens `/store/<slug>` with zero login (`localStorage` saves cart per store).
2. `LanguageSwitcher` switches UI & RTL (`ar`) live across checkout copy.
3. Tapping **View Cart** silently syncs live prices & stock from `/api/stores/[slug]`.
4. Cart calculates subtotal, delivery fee, and pickup/delivery options.
5. `CartDrawer` formats a clean multilingual order text.
6. Buyer taps **Place Order on WhatsApp**, opening `wa.me` straight to the seller's chat.

---

## 3. Security, Login & Data Sync (6 Steps)

```mermaid
sequenceDiagram
    autonumber
    participant User
    participant OAuth as Auth API (/api/auth/*)
    participant Cookie as Cookies (identity + profile)
    participant Queue as db.ts (withStoreWrite)
    participant Blob as Vercel Blob / data/*.json

    User->>OAuth: Sign in via Google OAuth 2.0 or Email/Password (scrypt)
    OAuth->>Cookie: Set httpOnly HMAC kadalink_identity + kadalink_user_session
    User->>OAuth: Mutate store or open /admin
    OAuth->>OAuth: Verify HMAC signature + isAdminEmail / ownerEmail
    OAuth->>Queue: Run inside serialized Promise write queue
    Queue->>Blob: Update memory cache + local JSON + Vercel Blob
```

**Steps:**
1. User authenticates via Google OAuth 2.0 (CSRF `state` validated) or `scrypt`-hashed password.
2. [`session.ts`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/lib/session.ts) sets an `httpOnly` HMAC-SHA256 identity cookie + readable profile cookie.
3. Protected routes authorize only from the signed HTTP-only cookie (`SESSION_COOKIE`).
4. Public storefront reads strip `ownerEmail` and compute `canManage` on the server.
5. All store writes run sequentially through [`withStoreWrite`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/lib/db.ts#L860-L864) to protect slug uniqueness.
6. Stores and users sync across memory cache, local `data/`, and **Vercel Blob**.

---

## 4. Two Ways Sellers Build & Edit Stores

```mermaid
flowchart TD
    Start["1. Signed-in Seller"] --> Choice{"2. Choose Path"}
    Choice -->|"Guided Wizard"| Wizard["/onboarding -> StoreSetup.tsx (4 Steps + Live Preview)"]
    Choice -->|"AI Assistant (Every Screen)"| Chat["GlobalSellerChatbot (Asha)"]
    Choice -->|"Store Link Bar"| Direct["/store/slug Sticky Owner Bar -> /dashboard?store=slug"]
    Wizard --> Editor["3. SellerStoreEditor (/dashboard & /admin)"]
    Chat --> Editor
    Direct --> Editor
    Editor --> Live["4. Live Catalog, Settings, 6 Themes & Share QR"]
```

**Steps:**
1. Signed-in seller starts on `/onboarding`, `/dashboard`, or any storefront `/store/<slug>`.
2. Non-technical owners can either follow the 4-step visual wizard, chat with **Asha** on any screen, or click **Edit Store** on their storefront bar.
3. [`SellerStoreEditor.tsx`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/components/SellerStoreEditor.tsx) serves both `/dashboard` and `/admin` (`isAdminMode`).
4. Canvas compression (`image-upload.ts`) shrinks large camera photos (> 300 KB) before upload.
5. Share modal creates instant copy links, WhatsApp status invites, and QR codes.

---

## 5. Seller AI Copilot (**Asha**) & Low-Cost Image Pipeline (7 Steps)

```mermaid
sequenceDiagram
    autonumber
    participant Seller
    participant Widget as GlobalSellerChatbot (Every Screen)
    participant AIAPI as POST /api/ai/assistant
    participant LLM as Gemini Flash Cascade / Groq / Local Fallback
    participant ImgAPI as POST /api/ai/generate-image
    participant Stores as /api/stores & /api/stores/[slug]

    Seller->>Widget: Ask stats, link, create, edit, photo change, or delete
    Widget->>AIAPI: Send message + history + activeStoreSlug + draftState
    AIAPI->>AIAPI: Auth check + load seller live stores from db.ts
    AIAPI->>LLM: Inject 4 SOP Objectives + live stores JSON (Strict JSON mode)
    LLM-->>AIAPI: reply + actions + draftPatch + photoPrompt
    AIAPI-->>Widget: Return sanitized actions (sanitizeUnifiedCopilotOutput)
    Seller->>Widget: Upload/Generate Photo (Cloudflare Flux / Pollinations -> Blob) & Tap Confirm
    Widget->>Stores: Persist store + broadcast kadalink-stores-changed
```

**Steps:**
1. Seller opens **Store Assistant** from the bottom corner of any page ([`GlobalSellerChatbot.tsx`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/components/GlobalSellerChatbot.tsx)).
2. [`/api/ai/assistant`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/app/api/ai/assistant/route.ts) authenticates the session and loads only the seller's real stores.
3. [`buildSellerCopilotPrompt`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/lib/store-assistant.ts#L142-L231) injects **Asha**'s persona and 4 SOP objectives (Stats/Links, Create Q&A, Edit/Photo, Safe Delete).
4. Requests try **Gemini Cascade** (`gemini-flash-lite-latest` → `gemini-3.8-flash` → `gemini-3.1-flash-lite`), **Groq Llama 3.3**, or the **$0 built-in parser**.
5. [`sanitizeUnifiedCopilotOutput`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/lib/store-assistant.ts#L233-L529) validates store slugs, product IDs, prices, phones, and themes.
6. Whenever a product lacks a photo (or seller asks to change an image), an inline card triggers camera/file upload or [`/api/ai/generate-image`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/app/api/ai/generate-image/route.ts) (**Cloudflare Flux** / **Pollinations Flux** → **Vercel Blob**).
7. Nothing saves without seller tap on **Create & Launch**, **Apply & Save**, or **Yes, Delete Store**, followed by live screen sync via `kadalink-stores-changed`.

---

## 6. Quick Reference Map

| Module | Link | Role |
|---|---|---|
| **Root & Global Copilot** | [`layout.tsx`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/app/layout.tsx) | Mounts [`GlobalSellerChatbot.tsx`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/components/GlobalSellerChatbot.tsx) across every screen |
| **Storefront & Cart** | [`StorefrontView.tsx`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/components/StorefrontView.tsx) | Store UI, Owner Mode bar, [`CartDrawer.tsx`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/components/CartDrawer.tsx) |
| **Seller & Admin Editor** | [`SellerStoreEditor.tsx`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/components/SellerStoreEditor.tsx) | Shared catalog, settings & theme editor for `/dashboard` & `/admin` |
| **AI SOP & Sanitizer** | [`store-assistant.ts`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/lib/store-assistant.ts) | Prompts, questionnaire state, output guardrails, offline parser |
| **Auth & Storage** | [`session.ts`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/lib/session.ts), [`db.ts`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/lib/db.ts) | HMAC sessions, `scrypt` passwords, serialized Vercel Blob JSON store |
| **Phone, Slugs & Media** | [`commerce.ts`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/lib/commerce.ts), [`image-upload.ts`](file:///home/sinanck/Desktop/Side%20gigs/WhatsappOrderingWebsite/src/lib/image-upload.ts) | Multilingual phone normalization, unique slugs, canvas compression |
