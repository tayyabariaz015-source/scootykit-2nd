# Phase 2 migration: review, apply and roll back

File: `supabase/migrations/20261218000005_phase2_backend.sql`

Rollback: `supabase/rollback/20261218000005_phase2_backend.down.sql`

Status: **for review, not applied to production.** It has been tested only on throwaway local databases:

- `tests/db/commerce_test.sql`, `tests/db/phase2_test.sql`, concurrency races and the browser flows;
- a full rehearsal on a local copy of production (see "Rehearsal" below).

## What it changes

The migration is additive. It drops no table and deletes no row.

| Area | Change |
| --- | --- |
| Store settings | `ordering_enabled` (default **off**), `newsletter_enabled`, four policy texts, `homepage` selections (JSON) |
| Sourcing (admin only) | `proposed_price`, `moq` |
| Product images | `bucket` (`product-images` / `review-images`), `rights_status` (`unreviewed` / `owned` / `licensed`); new **private** bucket `review-images` (admin-only policies) |
| Variants | new table `product_variants`; product stock = sum of active variant stock (trigger) |
| Cart / order lines | `variant_id`, `variant_name`; cart uniqueness is now per product + variant |
| Orders | `courier`, `tracking_number`, `cancel_reason`, status `returned` |
| Stock log | new table `stock_movements` (orders, cancellations, returns, admin changes) |
| Newsletter | `unsubscribe_token`, `unsubscribed_at`, case-insensitive unique email |
| Functions | `create_order` refuses while ordering is off and handles variants; `admin_update_order` gains courier/tracking/returns (old 4-argument calls still work); new `admin_set_stock`; `track_order` returns tracking; dashboard stats exclude returns |
| Guard | a product can only become **active** if it has an image in public storage marked `owned` or `licensed` |

### Behaviour to be aware of

- **Images that already exist get `rights_status = unreviewed`.** Visitors only see `owned` / `licensed` images, so these stop showing on the storefront. Nobody is marked as cleared automatically.
  - In production today this affects one image, on the test product `testing-prosuct`.
  - To show a real photo again, mark it as owned or licensed in Admin → Products after checking its rights.
- **Ordering is off after the migration.** It is on only when Admin → Settings → "Accept customer orders" is ticked. The database itself refuses orders while it is off.
- The `product-images` bucket stays public. Unreviewed renders and supplier photos belong in `review-images`, which has no public URLs.

## Rehearsal on a local copy of production

Before production is touched, the whole sequence was rehearsed on a throwaway local Postgres. The copy was built from migrations 01–04 plus a read-only export of the production data.

1. **Restore check.** Every exported table came back row for row and value for value. Auth users came back by id and email.
2. **Migration.** Migration 05 applied in one transaction, and every query under "Verify after applying" gave the expected answer. Also confirmed:
   - existing rows are unchanged in their original columns;
   - the active test product stays active;
   - its unreviewed image is hidden from visitors;
   - `create_order` refuses with `ORDERING_DISABLED`;
   - the previous app's 4-argument `admin_update_order` call still works.
3. **Rollback.** The down script returned the database to a fingerprint identical to the one before the migration. The fingerprint covers columns, constraints, indexes, RLS policies, function bodies and grants, table and column grants, triggers, storage buckets, and a checksum of every table's data.
4. **Rollback guards.**
   - The down script refuses, and changes nothing, while any order has status `returned` or any image is still in `review-images`.
   - With phase-2 data present (options, tracking numbers, policy texts), it discards that data and the schema is again identical to before.
5. **Failure halfway.** An error inside the migration transaction aborts it, and the database stays exactly as it was.

Result: 44 of 44 checks passed. The scripts and the report are kept outside this repository because they work on a copy of production data.

## Order of operations for production (each step needs the owner's approval)

1. **Back up. Both copies are needed.**
   - **Supabase backup.** Supabase dashboard → Database → Backups: confirm that a backup from today exists, or take a manual one if the plan allows. This is the only copy that includes password hashes.
   - **Owner-side dump (recommended).** Run this on the owner's own computer. Paste the database password when asked; never save it in a file or in this repository.
     ```
     pg_dump "postgresql://postgres.<project-ref>@<pooler-host>:5432/postgres" \
       --schema=public --schema=auth --schema=storage --no-owner --no-privileges \
       --format=custom --file=scootykit-before-phase2.dump
     ```
   - **Read-only API export (already made, kept outside the repo).** It holds every table, the auth users (id and email only) and the storage files. A generated `restore.sql` reloads it into a database at the pre-phase-2 schema.
     - This restore was rehearsed and verified.
     - It cannot bring back password hashes. After a restore into a **new** project, customers must use "Forgot password". Restoring into the same project keeps the existing logins.
2. **Pre-flight.** In the SQL Editor, confirm that production is at the expected schema:
   - `select count(*) from public.product_variants` must fail with "does not exist";
   - `store_settings` must not yet have `ordering_enabled`.

   If either is already there, stop.
3. **Apply the migration before deploying the new code.** The new code reads the new columns.
   - Supabase → SQL Editor → paste the whole file between `begin;` and `commit;` → Run.
   - If anything fails, the transaction rolls back and nothing changes.
4. **Verify.** Run the queries below. All answers must match.
5. **Deploy the new code** to the protected production deployment. Keep Vercel Authentication on.
6. **Leave ordering off** until selling prices, stock and delivery charges are approved.
7. **Public launch** (separate approval): set `SK_ALLOW_INDEXING=1`. Optionally also set `NEXT_PUBLIC_GA_ID` and `SK_GSC_VERIFICATION`. Then redeploy.

### Verify after applying

```sql
select ordering_enabled, newsletter_enabled from public.store_settings;            -- false, true
select id, public from storage.buckets where id in ('product-images','review-images'); -- true, false
select count(*) from public.product_variants;                                       -- 0
select rights_status, count(*) from public.product_images group by 1;               -- all 'unreviewed'
select proname, pronargs from pg_proc
 where proname in ('create_order','admin_update_order','admin_set_stock','track_order') order by 1;
-- admin_update_order 8, admin_set_stock 4, create_order 6, track_order 2
```

## Rolling back

**1. Code first (fastest, no data loss).** The previous deployment still works on the migrated database:

- `admin_update_order` keeps its old 4-argument form through default parameters;
- the new columns all have defaults.

Promote the previous Vercel deployment again and leave the schema in place.

**2. Schema rollback with the down script.** Use it only if the schema itself must go.

- Run `supabase/rollback/20261218000005_phase2_backend.down.sql` in the SQL Editor between `begin;` and `commit;`.
- It recreates the previous versions of `create_order`, `track_order`, `admin_update_order`, `admin_dashboard_stats` and `admin_sales_series`, together with their grants.
- It removes everything else that migration 05 added.
- It **refuses** while any order has status `returned` or any image is still in `review-images`, because the old schema cannot hold either. Change those orders' status, and move or delete those images, first.
- It **discards** phase-2-only data: product options, the stock log, courier, tracking numbers, cancel reasons, policy texts, homepage selections, sourcing price and MOQ, image rights, and unsubscribe links and dates (who unsubscribed is kept in `status`). Cart lines that point to an option are removed. Product stock keeps its current value.
- Deploy the previous code **before** running it.

**3. Full restore.** If data written after the migration also has to go, restore the backup from step 1.

## Environment variables introduced in phase 2

| Variable | Default | Purpose |
| --- | --- | --- |
| `SK_ALLOW_INDEXING` | unset → noindex everywhere | Set to `1` only for the public launch. Until then, robots.txt disallows everything and every response carries `X-Robots-Tag: noindex`. |
| `NEXT_PUBLIC_GA_ID` | unset → no analytics | GA4 measurement ID (`G-…`) from the owner's own property. Loads only together with `SK_ALLOW_INDEXING=1`. |
| `SK_GSC_VERIFICATION` | unset | Google Search Console HTML-tag token. |
| `SK_DIST_DIR` | `.next` | Local only: build folder for a second local build (e.g. against the test stack). |
