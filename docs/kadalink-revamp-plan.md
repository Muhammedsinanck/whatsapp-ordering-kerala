# KadaLink Revamp Plan — Rephrased Requirements & Industry-Standard Architecture

> **Prepared from:** `kadalinkimprovement.txt` + Stakeholder & Usability Feedback  
> **Perspective:** Senior Principal Engineer & Principal Product Manager  
> **Core Constraint:** Initial merchants have **low technical literacy** (home bakers, neighborhood makers, boutique owners). Every label, step, and interaction must work effortlessly on a phone in under 3 minutes with zero jargon.

---

## 1. Rephrased Product Requirements (Clear, Unambiguous Specs)

### R1. Intent-Aware Authentication & Entry Flow
- **Google Sign-In First During Store Setup:** If a user enters store creation (`/signup` or `/onboarding`) while signed out, prompt **1-click Google Sign-In** immediately (with a native-script language switcher easily accessible at the top, no extra blocking screen).
- **Respect Login Intent (`Login` vs. `Create Store`):**
  - If Google Sign-In is clicked **from the Seller Login button / Login modal without store-creation intent**, authenticate and return the user to the **Front Page (`/`)** (rather than forcing them into store onboarding). On the front page, the header seamlessly updates to show **See your stores** and **+ New Store**.
  - If Google Sign-In is clicked **from Store Setup / Create Store**, authenticate and route them straight back into **`/onboarding`** to continue building their store.
  - Platform Admins continue routing to `/admin`.

### R2. Homepage Simplification — "Crafted Themes" Section
- **De-clutter the Themes Showcase:** The current homepage cards contain too many mini-UI mockups, badges, and long descriptions that overwhelm non-technical visitors.
- **Target UX:** A shorter, calm 4-card overview showing only:
  1. Visual color swatch/header accent strip
  2. Theme name (e.g., *Sweet Tooth Studio*, *Malabar Heritage*)
  3. 2–3 word specialty tag (*Home Bakers*, *Boutiques*)
  4. Single clean **"Preview Demo →"** link.

### R3. Trust-First, Simplified Store Onboarding Flow
**Design Philosophy:** Show merchants their **real live-looking storefront first** so they trust the product, *before* asking for sensitive contact details (WhatsApp number) or complex logistics.

#### Step Sequence
1. **Language & Google Sign-In (if signed out):** Quick language selector pills (`English | മലയാളം | हिन्दी | العربية`) + 1-click Google OAuth returning straight to `/onboarding`.
2. **Business Country & Store Name (Before Adding Products):**
   - Ask **"Where is your business based?"** with **India 🇮🇳 (Rupees ₹ INR)** selected by default.
   - Ask **"What is your store called?"** right before adding products so the preview URL (`/store/your-name`) and storefront header are ready immediately.
3. **Streamlined Product Creation (`Product 1`, `Product 2`, `Product 3`) — Single Screen per Product:**
   - **No multi-page splits** per item: show **Photo Upload**, **Product Name**, and **Price** together on one clean card.
   - **Image Upload (Camera + Gallery, Optional):**
     - Image is **optional** (merchants can save a product without a photo).
     - Provide industry-standard dual touch targets: **📸 Take Photo** (`capture="environment"` for mobile rear camera) and **🖼️ Upload / Choose from Gallery**, with **automatic client-side image compression** so mobile 4G uploads finish fast without timeouts.
     - **Smart Visual Nudge on Upload:** As soon as a product photo finishes uploading, highlight/pulse the remaining fields & CTA (*"Photo ready! Add name & price below to put this item on your website"*), gently guiding non-technical sellers to complete the card and launch.
   - **Price & Currency Control:** Default currency to **₹ INR (Rupees)** based on India, while giving an inline currency selector right next to the price input so international or Gulf-based sellers can switch currency in one tap.
   - **Product Count Rules:** At least **1 product** is required to preview/publish; guide merchants through adding **up to 3 products** (`1/3`, `2/3`, `3/3` visual tracker) so the store looks complete without hard-blocking someone testing with just 1 item.
4. **Delivery & Pickup Questions Disabled in Onboarding:**
   - **Remove** Pickup vs. Delivery selection and Delivery Cost questions from onboarding (and disable delivery fee inputs in settings for now).
   - **Default behavior:** Stores silently default to direct seller–buyer coordination on WhatsApp (`method: 'both'`, `feeMode: 'chat'`). Real-world rates vary too much by distance; buyers and sellers confirm delivery directly in chat.

### R4. Revamped "Preview & Launch Your Store" (Direct Buyer View)
- **Replace the plain text summary card** with an **actual, interactive Direct Buyer View** rendered using the real Storefront component inside a clean preview frame:
  - Sellers immediately experience scrolling their own website, seeing their uploaded product photos and ₹ prices, and tapping **Add to Cart**.
  - Include a clear **"+ Add More Details / Edit Products"** action right above/alongside the preview (allowing sellers to add more items, edit store tagline/description, or adjust anything before going live).
- **Collect Business WhatsApp Number at Launch (Trust-Earned Moment):**
  - Right at the highlighted Publish bar: prompt for **Business WhatsApp Number** (with country calling code selector defaulted to `+91` / store country) so orders land in their chat.
  - Pair with a **high-contrast, subtly pulsing/highlighted Primary Publish Button** (*"🚀 Publish & Send Website to Customers"*) so the final step is unmistakable.

### R5. Dashboard Revamp — Non-Tech Friendly & Industry Standard
Revamp all four merchant workspace sections inside `/dashboard`:
1. **See Your Stores:** Clean store cards showing store identity, status badge (`Live`), product count, short URL, **1-tap Copy Link**, **Share to WhatsApp**, **View Live Store**, and primary **Manage Store** CTA.
2. **Product Catalog:** Plain-English cards showing formatted prices (`formatPrice`), clear **In Stock / Sold Out** status toggle, labeled **Edit** and **Delete** controls, and an **Image-First Add/Edit Modal** (Camera + Gallery + compression, Name & Price upfront, optional packaging/category/description cleanly collapsed under *"More details (optional)"*).
3. **Store Settings:** Grouped into clean plain-language sections (**Store Identity**, **WhatsApp & Currency**). Delivery cost configuration is disabled/hidden in UI and replaced with a reassuring WhatsApp-coordination note (*"Delivery pickup & charges are finalized directly with buyers in WhatsApp"*).
4. **Themes:** Sleek visual theme cards with live header/card/button previews. Guided progression rule: **Custom theme switching unlocks once a store has at least 3 products** (with a clear `X/3 products added` progress bar and a 1-click `+ Add Product` shortcut when `< 3`, while defaulting initial stores cleanly).

---

## 2. Technical Architecture & Industry Best Practices

| Principle | Architectural Implementation |
| :--- | :--- |
| **Zero Preview Drift (DRY Storefront)** | Extract `<StorefrontView />` (`src/components/StorefrontView.tsx`) as the single shared UI component for both live `/store/[slug]` and onboarding `Preview & Launch`. |
| **Mobile-First Image Compression** | Add `compressImageFile()` (`src/lib/image-upload.ts`) using HTML5 `<canvas>` to resize camera captures (`4MB–12MB`) down to `<= 1200px` JPEG/WebP (`~120–250KB`) before `POST /api/upload`. |
| **Safe OAuth Redirect Validation** | Store optional `next` target (`/onboarding` or `/`) inside an `HttpOnly` OAuth cookie (`kadalink_oauth_next`), strictly allow-listed to relative internal paths to prevent open-redirect vulnerabilities. |
| **Graceful Non-Breaking Data Model** | Preserve existing `StoreDeliverySettings` in JSON/DB schemas and APIs so seeded/legacy stores continue working seamlessly while onboarding and dashboard UI simplify around WhatsApp-first defaults. |
| **Accessible Visual Cues** | Instead of harsh infinite blinking (which violates WCAG accessibility guidelines), combine a crisp ring glow + subtle emerald indicator badge + auto-scroll/focus guide when a photo finishes uploading or when ready to Publish. |
