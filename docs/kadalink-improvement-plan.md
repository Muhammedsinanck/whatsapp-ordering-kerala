# KadaLink mobile storefront and onboarding plan

**Status** · Proposed for review  
**Inputs** · [Annotated improvement requirements](../kadalinkimprovement.txt) · [Interactive screen mocks](kadalink-mocks.html)

Open the mocks in a browser and follow **Seller setup** or **Buyer order**. The setup screens demonstrate the four language choices and Arabic layout. The buyer walkthrough uses English sample data and simulates WhatsApp.

## Product outcome

A home entrepreneur should be able to set up a store on their phone, share one reliable link, and receive a readable order in the WhatsApp chat they already use. A buyer arriving from an Instagram bio or WhatsApp message should be able to browse, understand the total, and send an order without creating an account.

Design for the seller who works between orders, has a few product photos, and may need to finish setup later. Use home bakeries, boutiques, and makers as examples across markets. Start with one clear default storefront design and make the next action obvious at each step.

## Changes we will make

| Area | What changes | What a customer should experience |
| --- | --- | --- |
| Home and navigation | Lead with “Built for home entrepreneurs.” Keep the exact headline “Turn Your WhatsApp & Instagram Into An Instant Ordering Store.” Remove Kerala-specific platform copy from the home page, shared chrome, metadata, onboarding, and footer. Use “Explore our demo stores” and “Create a permanent link for your website.” | On mobile, “Create your store” is the main action, “Seller login” is in the header, and “Explore our demo stores” is a simple link. Real demo names and local details can stay where they describe those stores. |
| Store management | Replace the seller-facing “Dashboard” label with “See your stores.” Open a list of the seller’s stores with clear actions to manage, view, and share each store. Move name editing to **Store settings → Store details**. | A returning seller can quickly find the right store. They can rename it without breaking links customers already have. |
| Admin access | Show Admin only for the signed-in accounts `ckmuhammedsinan@gmail.com` and `hashimck7@gmail.com`. Remove the anonymous footer entry. Use the same exact, server-verified email allowlist for navigation, the Admin page, and Admin actions. | Buyers and other sellers see ordinary navigation. Only either approved account can open Admin or use its actions. |
| Seller signup and setup | Ask for language first, then capture the business WhatsApp number during seller signup. Use it automatically for the new store. Replace the current multi-field setup screens with one question at a time. | The seller answers a few plain-language questions. Returning, refreshing, or retrying brings them back to the same draft with their answers. |
| Storefront and cart | Adding an item keeps buyers browsing and shows a bottom cart bar with the item count and subtotal. Move WhatsApp chat to a labeled icon button at the bottom right. Lift it above the cart bar when the bar is visible. | The buyer can keep shopping, open the cart with one tap, or ask the seller a question. Cart and chat remain separate, clear actions. |
| Checkout and order message | Introduce a cart review, a short guest checkout with only the relevant fields, and a WhatsApp handoff that previews a compact message. | The buyer sees delivery charges and the total before opening WhatsApp. The seller receives a message they can scan and fulfil. |
| Mobile page width | Fix the unwanted blank space to the right and the horizontal page scroll that can reveal it. Reproduce it at the document level, then fix the components that exceed their container. | The page fits the phone edge to edge. Swiping sideways on the page reveals no blank strip. Only intended rows, such as product categories, can scroll sideways within their own space. |

### Fix the extra space on mobile

The current local build reproduces the gap on the signed-out home page at 320 CSS pixels. The document grows to 351 pixels because the header’s brand and action groups need more room than the single row allows. The two storefronts checked fit the same viewport, including with the cart open. On mobile, keep the wordmark and **Seller login** in the header and move **Create your store** into the hero as the primary action. Use a compact account menu for secondary links if the signed-in header runs out of room.

Audit signup, onboarding, **See your stores**, storefront, cart, and checkout at 320, 360, 390, and 430 CSS pixels. Check long names and links, Arabic, the open cart, and the on-screen keyboard. Inspect viewport-width elements such as the current cart drawer, fixed bars, flex children that cannot shrink, and off-screen decoration. Let layouts wrap or shrink, constrain media to their parent, and clip decoration at its own container. Avoid a global overflow mask that can hide clipped controls or focus indicators.

Release check: the document width matches the viewport width within one pixel on each screen and state. There is no sideways page movement on an actual iPhone or Android phone, including in WhatsApp and Instagram browsers, and cart, chat, and checkout controls stay visible inside the safe area in both layout directions.

## Seller journey

Each question has one decision, an example where useful, and one primary action. Back retains the previous answers. Offer **Finish later** after a draft can be saved, and surface **Continue setup** under **See your stores**. Save after each successful step, show when the draft is saved, and keep the next action available on small screens with the keyboard open.

| Order | Screen | Proposed behavior |
| --- | --- | --- |
| 1 | **Which language would you like to use?** | Offer English, മലയാളം, हिन्दी, and العربية in their own scripts. Apply the choice immediately and remember it through account creation and return visits. Arabic uses right-to-left layout, with numbers, URLs, and currency amounts isolated for legibility. The language can be changed later. |
| 2 | **Create your account** | Prefer a single Google entry point. Keep email signup as an alternative with one prompt per screen. Preserve the chosen language and draft through sign-in and errors. Existing sellers can go straight to **See your stores**. |
| 3 | **What’s your business WhatsApp number?** | Use a calling-code picker and a phone keypad. Explain that customers’ messages and orders go to this number. Normalize and validate the international number. On Google signup, ask immediately after the first sign-in. On email signup, ask inside the account setup flow with the same wording. For additional stores, prefill the business number and let the seller confirm or change it. |
| 4 | **What’s your store called?** | Allow names in the seller’s script. Generate a readable, available link candidate automatically, including a safe fallback when a name cannot be converted into a usable link. Apply a clean starter design. |
| 5 | **Where is your business based?** | Suggest a country when possible and ask the seller to confirm. Use it to suggest the store currency, with a separate currency question only if the seller chooses to change it. Language, country, phone calling code, and currency are independent. |
| 6 | **How will customers get their orders?** | Offer pickup, delivery, or both. If delivery is selected, ask the fee on its own screen. Offer a flat charge, free delivery, or **Confirm in WhatsApp**. For the last option show the known items subtotal and label delivery **To be confirmed** throughout checkout. |
| 7 | **Add your first 3 product pictures and details** | Say “Start with one. You can add more later.” For each product, ask for its name, then price, then offer one optional picture from the phone’s camera or gallery. Save the item and offer **Preview store** or **Add another product**. After three items, continue to the preview. |
| 8 | **Preview and publish** | Show all saved products, the ordering number, and the proposed website link. One purchasable product is enough to publish, including a product whose photo was skipped. Publishing reserves the canonical link and makes the store public. Then offer **Copy link**, **Open store**, and a clearly marked **Try a test order** option. |

Always allow the seller to change the display name, public WhatsApp number, fulfillment, and appearance in Store settings. Start the storefront interface in the seller’s chosen language with a separate store language setting, so a seller can manage their shop in one language while their customers browse in another. Translate interface, validation, checkout, and order-message labels. Use merchant-entered product names and descriptions as written.

Ask only for the name and price to make each product orderable. Keep descriptions, categories, sizes, and stock details available in product management after setup. Save each product to the draft as it is completed, so starting a second or third item cannot delay publishing the first one. If a photo fails to upload, offer **Retry** and **Continue without photo**.

### Stable links, sellers, and demos

- Reserve the public link when the store is published. Assign it once, enforce uniqueness at write time, make retries safe, and offer another available link if two sellers claim the same candidate. Display the link in settings as copyable. Changing a store’s display name must keep the same public path. Preserve existing public links and keep a closed store’s link reserved.
- Use the number entered in seller signup for each new store’s public chat and order actions unless the owner explicitly chooses a different number for that store. Keep existing stores’ configured numbers as their source of truth. If a number is missing or invalid, ask the owner to fix it in Store settings before accepting WhatsApp orders.
- Give demo storefronts an explicit sample or test destination. Use a local sample message where a public demo has no dedicated test number. Never route a platform demo order to a random seller’s signup number. After signup, let the seller test their own storefront with the number they entered.

## Buyer journey

1. **Browse.** Prices and availability appear on product cards. **Add** becomes a quantity control. A persistent bottom bar shows “2 items · ₹1,298” and **View cart**. The lower-right WhatsApp action sits above that bar and respects the phone’s safe area. Give the icon the accessible name **Chat on WhatsApp**. Use the desktop layout to keep the same actions easy to find.
2. **Review cart.** Show editable quantities, line totals, subtotal, known delivery fees where applicable, and the total or the items subtotal when delivery is still unknown. Show price or stock changes before continuing. When a cart is empty, return the buyer to browsing. The cart and its contents survive refresh within the same store and survive the WhatsApp handoff.
3. **Check out as a guest.** Capture **Your name**. Use **Use the number I’m messaging from** by default, with **Use a different contact number** when someone else should be reached. This labels the sender number without trying to read it from the device. Show collection options only when enabled, and require address fields only for delivery. Adapt address fields to the market and keep notes optional. Offer only the payment methods the shop supports, including existing UPI where configured and appropriate. Display **Confirm in WhatsApp** when the seller has set that expectation.
4. **Send in WhatsApp.** Show who will receive the message and a compact preview. The final action is **Open WhatsApp** with “Tap Send in WhatsApp to share your order.” Opening WhatsApp records a handoff attempt. Keep the cart available on return and offer **Copy order details** if the app or browser handoff fails.

Example for a delivery with a known fee

```text
Order for Sunday Carry
2 × Canvas tote — ₹1,298
Delivery ₹80 · Total ₹1,378
Maya · Contact via this WhatsApp chat
Deliver to 24 Lake Road, Pune 411001
```

Pickup replaces the address and delivery line with the pickup location or instructions and the order total. When the buyer provides another number, use it in the contact line. Add a payment method or note only when selected or entered. Long orders keep all item lines, with optional copy removed before customer or fulfillment details. Use plain text that remains readable in mixed Arabic and Latin scripts.

## What we ship first

| Sequence | Work | Release check |
| --- | --- | --- |
| 1. Access and public foundation | Unify authorization across email and Google signup, seller routes, and Admin. Apply new landing copy and mobile navigation. Decouple display name from the published link. Add draft status, locale, and a distinct business WhatsApp field. | Both approved admins can enter. Other users cannot reach Admin or change another seller’s store. Existing public links still resolve and point to the correct shop after a rename. |
| 2. Seller setup and store management | Replace the current onboarding with the language-first wizard, durable draft saves, preview and publish. Update the list of stores and Store settings. Replace public setup shortcuts with the wizard entry and keep demo browsing separate. | On a phone, publish with one product, then try the full three-product path. Test skipping a photo, retrying a failed upload, and resuming between products. Complete signup using both account paths and verify setup in all four languages. |
| 3. Cart and WhatsApp | Ship mobile catalog/cart UI, guest checkout, market-aware formatting, and message preview. Preserve existing valid delivery, price, and payment settings and remove shared-recipient fallbacks. | Test from real phones through Instagram and WhatsApp’s in-app browsers, including Arabic, a non-Indian number, sold-out products, pickup versus delivery, copy fallback, and carts returning from WhatsApp. Verify the ordering and chat links resolve to the published store’s configured number. |

Roll out behind a flag to new signups and named pilot stores first. Keep a migration path for existing currency and payment settings, delivery fees, templates, slugs, and merchant numbers. Check the shared entry points in `src/app/page.tsx`, `src/components/Navbar.tsx`, `src/app/signup/page.tsx`, Google auth, `src/app/onboarding/page.tsx`, `src/app/setup/page.tsx`, `src/app/dashboard/page.tsx`, `src/app/store/[slug]/page.tsx`, and `src/components/CartDrawer.tsx`. Make authorization and link reservation server-side before exposing draft and management entry points.

Defer AI features, image generation, buyer accounts, order tracking, and the rest of the post-order experience. Normal checkout ends at the WhatsApp handoff.

## How we know it is easier

- **Seller activation.** Track setup started → draft saved → published with at least one live product → link copied/shared. Compare the proportion published within 24 hours and median active time to publish against the current flow. Review drop-off by question, language, and device. Track how many sellers add a second or third product without making either a condition for activation.
- **Buyer completion.** Track item added → cart opened → checkout started → valid WhatsApp handoff attempted. Count a handoff as an attempt and use seller feedback from agreed test orders to verify actual receipt and message clarity.
- **Pilot gates.** Test with 8–12 phone-first home entrepreneurs across the four supported languages, including sellers with limited technical experience and a mix of India and non-India locales. Use **five minutes** from setup start to publish as an initial usability target with product details ready. Aim for at least 80% to finish without help and every seller in the pilot to recognize the website link and the WhatsApp recipient. Establish a baseline before setting production conversion targets.
- **Trust and accessibility.** Check one-handed use at 320px and on actual phones, 44px touch targets, keyboard and screen-reader behavior, Arabic direction, clear errors, and recovery on slow networks. Keep buyer contact details, addresses, and message text out of analytics.

## Design references

- Take App shows the value of a shareable storefront link, a test order, and a single structured WhatsApp message. KadaLink applies those ideas through the publish screen and message preview. [Take App ordering overview](https://www.take.app/help/how-take-app-works) · [Take App sharing guide](https://www.take.app/help/launch-and-market-your-store-with-the-share-tools)
- Swiggy demonstrates the familiar progression from adding items to reviewing the cart, providing relevant delivery details, and completing checkout. KadaLink uses that sequence for guest checkout and hands off the final action to WhatsApp. [Swiggy ordering walkthrough](https://blog.swiggy.com/food/a-beginners-guide-to-ordering-food-online/)
