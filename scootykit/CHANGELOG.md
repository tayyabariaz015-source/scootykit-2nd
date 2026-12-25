# Changelog

Newest first. Nothing here is live until it is merged to `main` and deployed with the owner's approval.

## 2026-12-25: new hero badge text (owner request)

### Changed
- The small badge above the homepage hero heading now reads "Make every daily ride feel better" (was "Built for electric scooty & scooter riders in Pakistan"). Same pill, lime dot, font and size; one line down to 320px.

## 2026-12-23: bigger floating basket on phones (owner request)

### Changed
- **Floating basket on phones (below 640px):** back from the 16px slim tab to about 87% of the original phone tab: 33 x 40 (was 38 x 46), bag icon 17px, count badge 16px with the original 10px bold text, inside the tab's top-left corner. An invisible 44 x 48 tap area at the right edge makes it easy to hit. It stays at the middle of the right edge; at the top of the page the hero text is free, and while scrolling it covers at most the last letters of a line (less than the original). Tablet and desktop unchanged (56 x 62, never shrunk).

## 2026-12-23: footer tweaks on phones (owner request)

### Changed (phones only, below 640px; tablet and desktop unchanged)
- **Contact Us:** Phone and WhatsApp side by side in two equal columns (same icon and label style); Email, and the address and hours when saved, below on their own line. A number wraps inside its column. "Send us a message" unchanged.
- **Purple bar:** the line "Prices in Pakistani Rupees (PKR)" is hidden; the copyright and payment lines stay.
- **Links row:** "About ScootyKit" is hidden; Shop, Privacy Policy and Terms & Conditions sit on one line, centred, at 13px with 16px spacing. The About page stays at `/about`, in the sitemap and in the tablet/desktop footer.
- New tests: `tests/unit/footer-mobile.test.ts` and `tests/e2e/footer-mobile.mjs` (320, 375, 414, 640, 768, 1024, 1440px; with and without saved contact details on the local stack).

## 2026-12-23: header Track Order button, mobile hero buttons, slim basket tab (owner request)

### Changed
- **Header:** the Cart button is gone on all screen sizes; the floating basket opens the cart. In its place, in the same style, is a **Track Order** button (`/track-order`; icon only on phones). "Track Order" is no longer in the navigation menu (desktop and mobile). The header's side columns are 14.25rem from 768px up, so the button fits beside Account and Wishlist.
- **Mobile hero buttons:** on phones (below 640px) "Shop Accessories" and "Explore Categories" sit side by side on one line, half width each, with slightly smaller text and padding; below 410px they read "Shop Now" and "Categories". Tablet and desktop are unchanged.
- **Floating basket on phones:** a slim 16px tab on the right edge, inside the page margin, so it no longer covers text; the count sits above the bag. Desktop and tablet are unchanged. The basket now comes right after the header in the page order, so keyboard and screen-reader users reach it early ("Cart (n items)").

## 2026-12-23: storefront basket and quick view; public launch with search engines allowed

### Added
- **Floating basket** at the middle of the right edge on every store page except cart and checkout. It shows the item count and opens the cart.
- **Fly to basket:** on Add to cart the product image flies into the basket, then the count goes up. The success toast is gone; the "Maximum quantity reached" error stays.
- **Product card quick actions** (on hover, always visible on touch screens): add to cart, quick view and copy link. For a product with options the cart icon opens the quick view, so a size can be chosen.
- **Quick view** dialog with the gallery, price, stock, options and Add to cart, plus "View full details".

### Changed
- The owner approved the public launch: the site is public on https://scootykit.com, and search engines may index it (`SK_ALLOW_INDEXING=1`). Admin, account, cart and checkout pages stay out of search.
- Store-wide search title and description set by the owner (Admin → SEO).
- `tests/e2e/ui-flow.mjs` now also works with a database: it checks out with a real product and places the order only on a local app.

## 2026-12-22: migration 06 in production; phase 2 and phase 3 merged into `main`

- The owner applied migration 06 to the production database with `owner-db-v2.mjs`: a new verified backup, then preflight, approve, apply and verify, all ALL CHECKS PASSED. Ordering stays off.
- `phase3-admin-backend` (phase 2 + phase 3) merged into `main`. `vercel.json` switches git deploys off for `main`, so a push does not deploy by itself.

## 2026-12-22: migration 05 in production

- The owner applied migration 05 to the production database: backup, preflight, approve, apply and verify all reported ALL CHECKS PASSED. The database password was changed afterwards.
- Production now has the phase-2 schema. `main` (41a63da) is not compatible with it, and must not be merged, pushed or deployed without a separate approval.

## Phase 3, admin tools (merged into `main` 2026-12-22; migration 06 in production)

Needs migration 06, applied after 05. See `supabase/MIGRATIONS.md`.

### Added
- **Orders**
  - Filter by payment method and by date range (Pakistan time).
  - Search by tracking number.
  - A phone typed as `+92…` or `92…` finds orders stored as `03…`.
  - "Clear filters" link.
- **Invoice and packing slip** (`/admin/orders/[id]/print`, `?doc=slip`). Both are print-ready: the admin menu is hidden on paper. The packing slip has no prices and shows "Collect on delivery" for unpaid COD orders.
- **Bulk stock update** (Admin → Inventory). Paste "SKU, stock" lines, check them, then apply.
  - Every line is matched on the server and every problem is listed.
  - Nothing changes unless all lines are valid.
  - Each change is logged with an optional note.
- **SKU uniqueness.** A SKU can't be used twice across products and options, ignoring case and spaces. SKUs already shared before migration 06 keep working and are listed on the Inventory page.
- **Admin → SEO**
  - Store-wide search title, description and share image.
  - Lists the products and categories that have no search text of their own.
  - The storefront uses these as defaults; pages keep their own title.
- **Sales report** (Admin → Sales report).
  - Shows: date range with presets, order value, collected money, orders placed, cancelled and returned orders, a daily chart, a money breakdown, status and payment method, top products and top cities.
  - CSV download, for admins only.
- **Customer page** (`/admin/customers/[id]`).
  - Shows contact details, saved addresses, totals and the full order history.
  - Shows guest orders with the same phone as a hint only; they are never merged.
  - Linked from the customer list and from each order.
- **Homepage manager.** Save refuses selections that no longer exist, and the page lists picks that customers can't see (hidden category, draft or archived product).

### Changed
- **Order confirmation page** redesigned:
  - thank-you heading with the first name and a success mark (no animation with reduced motion);
  - order number with a copy button;
  - order summary;
  - next steps for the payment method (COD: pay the rider; bank transfer: amount, reference and account details with copy buttons);
  - delivery text from settings;
  - Track, WhatsApp help (only when a number is set) and Continue shopping.
  - Who can see the page is unchanged.
- **Stricter input checks:**
  - product import rows (zod: rows, columns and cell sizes capped);
  - product status;
  - review moderation action;
  - message and category toggles;
  - checkout quote (bad input no longer crashes it).
- **Import:** checks option SKUs too, and refuses stock above 1,000,000.
- **Store settings:** read once per request.
- **Line endings:** `.gitattributes` keeps `*.sql` LF on every checkout.

### Fixed
- **Homepage manager:** "Reset" was named `reset`, which hid `form.reset()` and threw a browser error after every save. The form also kept stale values after saving.

## Phase 2 (merged into `main` 2026-12-22; migration 05 in production)

- Product options (size/colour) with stock per option.
- Ordering switch, off by default and enforced by the database.
- Image rights: private review storage, and only own/licensed photos are public.
- Courier and tracking numbers; returns.
- Stock log.
- Newsletter unsubscribe.
- Saved addresses and wishlist synced to the account.
- Password reset.
- Rollback script and rehearsal on a copy of production.
