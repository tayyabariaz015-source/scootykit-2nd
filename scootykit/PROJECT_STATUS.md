# Project status

Updated 2026-12-23. `main` contains phases 2–4 (backend, admin, dashboard) and the storefront basket / quick view. Pushing `main` does not deploy: `vercel.json` switches git deploys off for it, and production is deployed separately by the owner's approved method.

## Where things are

| | State |
| --- | --- |
| Production database | **Migrations 05 and 06 applied by the owner on 2026-12-22** (backup, preflight, approve, apply, verify: ALL CHECKS PASSED for both). **Ordering is on since 2026-12-23** (Cash on Delivery; bank transfer off). |
| Production app | `main` (phase 4) on **https://scootykit.com** (www redirects to it), using the database. The phase-1 app (41a63da) is not compatible with the database and must not be deployed again. |
| Migration 06 (phase 3) | Applied in production on 2026-12-22. See `supabase/MIGRATIONS.md`. |
| Public launch | **Public since 2026-12-23** (owner approval). Vercel Authentication is off for the production domains only; preview deployments stay protected. **Search engines are allowed since the 2026-12-23 release** (`SK_ALLOW_INDEXING=1` in Production, owner approval): `robots.txt` allows the shop and blocks admin, account, cart and checkout pages. |
| Store search texts | Set on 2026-12-23 (owner's wording): title "ScootyKit — Scooty & Electric Scooter Accessories in Pakistan", description "Helmets, riding gloves, covers, mobile holders, GPS trackers, top boxes, LED lights and more for your scooty. Cash on Delivery all over Pakistan." Editable in Admin → SEO. |
| Still to finish while live | Contact details, policy texts, Supabase Site URL (email links), real product photos. |

## Catalogue (owner decisions, 2026-12-23)

- The 20 curated products (10 categories × 2) are ScootyKit's real products. All 20 are active and sellable.
- **Images:** the AI renders are used as the product images by the owner's decision. They are in the public product-images storage with their rights recorded, and every product text says the images are illustrative. The rights basis is kept in the private asset register (outside this repo).
- **Prices:** the proposed selling prices from the private pricing report are the real selling prices.
- **Stock:** 5 per product as the owner's starting number, to be corrected in Inventory.
- **Options:** only the Full-Finger Riding Gloves have options (sizes S / M / L, same price, stock S 1 · M 2 · L 2), because that is the only listing that clearly offers them. The reasons for the other 19 are in the private pricing report.
- A rollback snapshot of these 20 products (and their options, images and categories) from before the change is kept privately, outside the repo.
- One internal Cash on Delivery test order was placed on 2026-12-23 to check checkout; it is to be cancelled in admin so its stock returns.

## Admin features

"Verified" means covered by automated tests on the local stack. Nothing here was tested against production.

| # | Feature | Status | Tests |
| --- | --- | --- | --- |
| 1 | Order search and filters (status, payment, method, dates, tracking no., +92 phone) | Verified | unit `admin-filters`, E2E P1a–g |
| 2 | Invoice and packing slip (print) | Verified | E2E P2a–e |
| 3 | Bulk stock update | Verified | unit `bulk-stock`, DB `phase3_test`, E2E P3e–j |
| 4 | SKU uniqueness (products + options, case/space-insensitive) | Verified | DB `phase3_test`, unit, E2E P3a–d |
| 5 | Archive product | Verified | E2E P8h–j |
| 6 | Publish a reviewed image (private review storage → public, rights recorded) | Verified | E2E P11a–d |
| 7 | Categories (create, own SEO title, hide, delete) | Verified | E2E P8a–d |
| 8 | Product import with validation | Verified | unit `import`, `bulk-stock` (schema) |
| 9 | Product/category SEO text | Verified | E2E P4f, P8b |
| 10 | Store-wide default title/description/share image | Verified | unit `phase3-admin`, E2E P4b–h |
| 11 | Admin SEO screen | Verified | E2E P4a–c |
| 12 | Settings | Verified | E2E P8g, phase 2 "opens ordering" |
| 13 | Delivery zones | Verified | E2E P8e–f, P9e |
| 14 | Policy texts | Verified | E2E P12a |
| 15 | Homepage manager | Verified | unit `checkHomepage`, E2E P7a–d |
| 16 | Dashboard | Verified | E2E P9g–h |
| 17 | Sales report + CSV | Verified | DB `phase3_test`, unit, E2E P5a–j |
| 18 | Customer list | Verified | E2E P6a–b |
| 19 | Customer page with order history | Verified | E2E P6c–g |
| 20 | Coupons (admin + real checkout) | Verified | E2E P9a–c |
| 21 | Input validation (zod) on every server action | Done | unit `validation`, `bulk-stock`, `phase3-admin`; audit of all 50 actions |
| 22 | Guest checkout and tracking | Verified | E2E P9d–f |
| 23 | Email verification on sign-up | **Not tested.** The local auth stand-in signs new users in at once, so it can't show a confirmation email. Needs a check on a real Supabase test project, with approval. | — |
| 24 | Review moderation (verified buyer → pending → approve) | Verified | E2E P10a–e |
| 25 | Staff roles | **Waiting for the owner's decision** (`docs/ADMIN_ROLES_PROPOSAL.md`) | — |

## Test results (local stack only, 2026-12-22)

| Suite | Result |
| --- | --- |
| `npm run typecheck` | pass |
| `npm run lint` | pass, 0 problems |
| `npm test` (vitest) | 98 / 98 |
| DB tests: `tests/db/*.sql` through `scootykit-local-test/scripts/db-tests.mjs` (**replaces `npm run test:db`**, which needs `psql`) | all pass: commerce, phase 2, phase 3; concurrency (product 5/20, option 3/15); no negative stock; rollback 06 down and up twice, data kept |
| `next build` (local env, `SK_DIST_DIR=.next-stack`) | pass |
| E2E phase 2 (`phase2-e2e.mjs`) | 79 / 79 |
| E2E phase 3 (`phase3-e2e.mjs`) | 77 / 77 on a fresh stack after phase 2; then P11–P12 added and run on the same stack: 8 / 8 |
| Security audit (`security-audit.mjs`) | 99 / 99 |

Everything ran against embedded PostgreSQL and a local gateway on 127.0.0.1, with migrations 01–04 + 05 + 06 applied. No remote database was used.

## Known limitations

- **Admin pages and the layout's admin check run at the same time.** When a non-admin opens an admin URL, a page can start its queries before the redirect happens. The database refuses them (`FORBIDDEN`), so no data is shown, but the server log gets an error line. This was there before phase 3.
- **Store settings are cached on the static policy pages.** These pages (privacy, returns, shipping, terms) are cached. A save in the admin refreshes them, but a change made directly in the database shows only after the cache expires.
- **Shared SKUs from before 06.** SKUs that are shared before migration 06 must be fixed by hand. Inventory lists them.
- **`/shop` and the noindex setting.** `/shop` sets its own `robots` value (noindex only for search results), which replaces the site-wide value. With indexing on this is the intended behaviour; on a build without `SK_ALLOW_INDEXING` the `X-Robots-Tag` header and `robots.txt` still keep it out of search.
- **Admin form labels in public JavaScript.** `lib/validation/schemas.ts` holds both the checkout and the admin product schemas, so the checkout, login and product pages load the admin field labels (for example "Cost price", "MOQ"). No values are included. Split the admin schemas into their own file in the next code release.
- **"Illustrative image" note is text only.** It is a sentence at the end of each product's short description. A proper caption under the gallery is planned for the next code release.
