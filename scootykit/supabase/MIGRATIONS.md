# Database migrations

Each migration is applied once, in file-name order, in a single transaction. Every migration from 05 on has a matching
rollback in `supabase/rollback/`. Migration files are never edited after review: a change is always a new file.

| # | File | Status | Rollback |
| --- | --- | --- | --- |
| 01 | `20261119000001_schema.sql` | Production | — |
| 02 | `20261119000002_security.sql` | Production | — |
| 03 | `20261119000003_functions.sql` | Production | — |
| 04 | `20261119000004_explicit_grants.sql` | Production | — |
| 05 | `20261218000005_phase2_backend.sql` | **Production, applied by the owner on 2026-12-22.** Backup, preflight, approve, apply and verify all reported ALL CHECKS PASSED (reports kept outside the repo). | `rollback/20261218000005_phase2_backend.down.sql` |
| 06 | `20261222000006_phase3_admin.sql` | **Production, applied by the owner on 2026-12-22** with `owner-db-v2.mjs`. Backup, preflight, approve, apply and verify all reported ALL CHECKS PASSED (reports kept outside the repo). | `rollback/20261222000006_phase3_admin.down.sql` |

> **Production runs 01–06** (05 and 06 applied by the owner on 2026-12-22). Since the merge of `phase3-admin-backend`, `main` contains the app for this schema. The older phase-1 app (41a63da and earlier) is **not compatible** with it: never deploy it again.

`SETUP_DATABASE.sql` (a fresh test project) contains 01–04 only. Test databases get 05 and 06 applied on top, in order.

## Migration 06: admin tools

Additive. It drops nothing, and it changes no existing row.

| Area | Change |
| --- | --- |
| SKUs | A product and an option can't share a SKU; `ABC-1` and ` abc-1` count as the same SKU. Enforced by the trigger `enforce_unique_sku` on `products` and `product_variants` (advisory lock against two saves at once), plus the indexes `products_sku_lower_idx` and `product_variants_sku_lower_idx`. |
| SKUs that are already shared | Not touched. Only a SKU that is set or changed is checked, so existing duplicates never make the migration or later saves fail. The migration prints a `NOTICE` with their count; `admin_duplicate_skus()` lists them, and Admin → Inventory shows them. |
| Store settings | `seo_title` (≤ 70), `seo_description` (≤ 170), `seo_image_url` (≤ 500, `https://` or `/path`). These are store-wide search defaults, edited in Admin → SEO. They are readable by visitors, like the rest of `store_settings`. |
| Functions | `admin_bulk_set_stock(items, note)`: up to 500 stock changes, all or nothing, each one logged through `admin_set_stock`. `admin_sales_report(from, to)`: totals, daily figures, top products, cities and payment methods, in Pakistan time, for at most 366 days. |
| Security | The three admin functions check `is_admin()` and are not executable by `anon`. `enforce_unique_sku` is executable by nobody (trigger only). No new table, so no new RLS policy. |

### Before applying 06

Done in production on 2026-12-22. Kept here for test databases.

1. Migration 05 must be applied and verified first (done in production on 2026-12-22). 06 depends on `product_variants`, `stock_movements` and `admin_set_stock`.
2. Take a fresh backup (the same two copies as for 05).
3. Optional read-only check for shared SKUs. This query reads only SKUs, no customer data:

   ```sql
   select lower(btrim(sku)) as sku, count(*) from (
     select sku from public.products where sku is not null
     union all select sku from public.product_variants where sku is not null
   ) s group by 1 having count(*) > 1;
   ```

   Any rows are fine: 06 leaves them alone. Fix them later in Admin → Inventory.

### Apply

Run the whole file in the Supabase SQL editor (one run = one transaction), or `psql -1 -f`. Use the file **as committed (LF line endings)**.
`.gitattributes` now keeps `*.sql` LF on new checkouts. A copy checked out earlier on Windows may still have CRLF, so either open the file from GitHub ("Raw") or check out again.

### Verify after applying

```sql
select count(*) = 3 from information_schema.columns
 where table_schema = 'public' and table_name = 'store_settings' and column_name in ('seo_title', 'seo_description', 'seo_image_url');
select count(*) = 2 from pg_trigger where tgname in ('products_unique_sku', 'product_variants_unique_sku');
select count(*) = 4 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('enforce_unique_sku', 'admin_duplicate_skus', 'admin_bulk_set_stock', 'admin_sales_report');
select has_function_privilege('anon', 'public.admin_sales_report(date, date)', 'execute') = false;
```

Then in the app (as the owner): Admin → SEO saves, Admin → Sales report opens, Admin → Inventory → "Check list" works.

### Roll back 06

Run `rollback/20261222000006_phase3_admin.down.sql` in one transaction. It removes the three functions, the trigger function, the two triggers, the two indexes and the three SEO columns. **Text saved in Admin → SEO is lost.** Stock changes that were already made stay, with their log entries.

The app keeps working after a rollback:
- the SEO screen says it needs database update 06;
- the sales report says the same;
- bulk stock shows an error and changes nothing;
- the storefront falls back to the built-in title and description.

### Rollback order

Roll back the newest first. **06 must be rolled back before 05**, because 06 uses the tables and functions that 05 creates.

## How 06 was tested (local only)

- The SQL tests in `tests/db/` (`commerce_test.sql`, `phase2_test.sql`, `phase3_test.sql`) run against embedded PostgreSQL 17 on 127.0.0.1, with 01–04 + 05 + 06 applied. The runner is `scootykit-local-test/scripts/db-tests.mjs` (Node), which **replaces `npm run test:db`**, because `psql` is not installed on this machine.
- The rollback cycle runs 06 down, checks that the object counts drop, applies 06 again twice, and checks that the counts match and no data rows were lost.
- The browser flows (phase 2 and phase 3 E2E) ran on the local stack against a production build.
- No remote or production database was used.
