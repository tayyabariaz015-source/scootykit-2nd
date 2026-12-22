-- =====================================================================
-- ScootyKit — Phase 3 admin backend (2026-12-22)
--
-- FOR REVIEW. Tested on the local test stack only; NOT applied to production.
-- Requires migration 05. Additive: no table is dropped, no existing row is changed or deleted,
-- and nothing here can fail on existing production data (existing duplicate SKUs are left as they are
-- and listed by admin_duplicate_skus(); only NEW or CHANGED SKUs must be unique).
-- Apply once, after 05, in a single transaction. Rollback: supabase/rollback/20261222000006_phase3_admin.down.sql
--
--   1. SKU uniqueness across products AND options, ignoring case and outer spaces
--   2. Store-wide default SEO (title, description, share image)
--   3. admin_bulk_set_stock(): many stock changes in one all-or-nothing step, each one logged
--   4. admin_sales_report(): totals, daily figures, top products, cities and payment methods
-- =====================================================================

set search_path = public, extensions, pg_catalog;

-- ---------------------------------------------------------------------
-- 1. SKU uniqueness
-- The existing per-table unique constraints stay. This adds: one SKU can't be used by a product and an
-- option at the same time, and "ABC-1" / "abc-1 " count as the same SKU. Checked only when a SKU is set or
-- changed, so rows that already share a SKU keep working (no data is modified by this migration).
-- ---------------------------------------------------------------------
-- First look at the existing data: report (never fail on) SKUs that are already shared.
do $check$
declare
  n integer;
begin
  select count(*) into n from (
    select k from (
      select lower(btrim(sku)) k from public.products where sku is not null
      union all
      select lower(btrim(sku)) from public.product_variants where sku is not null
    ) s group by k having count(*) > 1
  ) d;
  if n > 0 then
    raise notice 'SKU check: % SKU(s) are already used more than once. They are left unchanged; see public.admin_duplicate_skus().', n;
  else
    raise notice 'SKU check: no shared SKUs in the existing data.';
  end if;
end
$check$;

create index if not exists products_sku_lower_idx on public.products (lower(btrim(sku))) where sku is not null;
create index if not exists product_variants_sku_lower_idx on public.product_variants (lower(btrim(sku))) where sku is not null;

create or replace function public.enforce_unique_sku()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text;
begin
  new.sku := nullif(btrim(new.sku), '');
  if new.sku is null then return new; end if;
  v_key := lower(new.sku);
  -- unchanged SKU on an update: leave it alone (keeps pre-existing duplicates editable)
  if tg_op = 'UPDATE' and lower(btrim(coalesce(old.sku, ''))) = v_key then return new; end if;
  -- serialise concurrent saves of the same SKU; the checks below then see each other's commits
  perform pg_advisory_xact_lock(hashtext('scootykit:sku:' || v_key));
  if exists (select 1 from public.products p
             where p.sku is not null and lower(btrim(p.sku)) = v_key
               and (tg_table_name <> 'products' or p.id <> new.id))
     or exists (select 1 from public.product_variants v
                where v.sku is not null and lower(btrim(v.sku)) = v_key
                  and (tg_table_name <> 'product_variants' or v.id <> new.id)) then
    raise exception 'SKU_TAKEN:%', new.sku;
  end if;
  return new;
end;
$$;

drop trigger if exists products_unique_sku on public.products;
create trigger products_unique_sku before insert or update of sku on public.products
  for each row execute function public.enforce_unique_sku();
drop trigger if exists product_variants_unique_sku on public.product_variants;
create trigger product_variants_unique_sku before insert or update of sku on public.product_variants
  for each row execute function public.enforce_unique_sku();

-- Admin report: SKUs used more than once (existing data from before this migration).
create or replace function public.admin_duplicate_skus()
returns table (sku text, kind text, id uuid, product_id uuid, name text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return query
  with s as (
    select lower(btrim(p.sku)) k, p.sku, 'product'::text kind, p.id, p.id product_id, p.name
      from public.products p where p.sku is not null
    union all
    select lower(btrim(v.sku)), v.sku, 'option'::text, v.id, v.product_id, p.name || ' – ' || v.name
      from public.product_variants v join public.products p on p.id = v.product_id where v.sku is not null
  )
  select s.sku, s.kind, s.id, s.product_id, s.name
    from s where s.k in (select k from s group by k having count(*) > 1)
   order by s.k, s.kind, s.name;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Store-wide default SEO (used when a page has no title/description of its own)
-- store_settings is already publicly readable (table grant), so the storefront can use these.
-- ---------------------------------------------------------------------
alter table public.store_settings
  add column if not exists seo_title       text check (seo_title is null or char_length(seo_title) <= 70),
  add column if not exists seo_description text check (seo_description is null or char_length(seo_description) <= 170),
  add column if not exists seo_image_url   text check (seo_image_url is null or (char_length(seo_image_url) <= 500 and seo_image_url ~ '^(https://|/)'));

-- ---------------------------------------------------------------------
-- 3. Bulk stock update: [{"product_id": uuid, "variant_id": uuid|null, "stock": int}, ...]
-- One call = one transaction: every row is applied through admin_set_stock() (logged) or none is.
-- ---------------------------------------------------------------------
create or replace function public.admin_bulk_set_stock(p_items jsonb, p_note text default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_item jsonb;
  v_count integer := 0;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY';
  end if;
  if jsonb_array_length(p_items) > 500 then raise exception 'TOO_MANY_ITEMS'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
             where jsonb_typeof(e) is distinct from 'object'
                or coalesce(e->>'product_id', '') !~* c_uuid
                or (nullif(e->>'variant_id', '') is not null and (e->>'variant_id') !~* c_uuid)
                or coalesce(e->>'stock', '') !~ '^[0-9]{1,7}$') then
    raise exception 'INVALID_ITEM';
  end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
             group by e->>'product_id', coalesce(nullif(e->>'variant_id', ''), '') having count(*) > 1) then
    raise exception 'DUPLICATE_ITEM';
  end if;

  -- stable order avoids deadlocks with checkouts locking the same rows
  for v_item in
    select e from jsonb_array_elements(p_items) e
    order by e->>'product_id', coalesce(nullif(e->>'variant_id', ''), '')
  loop
    perform public.admin_set_stock((v_item->>'product_id')::uuid, nullif(v_item->>'variant_id', '')::uuid,
                                   (v_item->>'stock')::integer, p_note);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Sales report for a date range (Pakistan time). "Placed" excludes cancelled and returned orders;
-- "collected" = placed and (paid or delivered), the same rule as the dashboard's total sales.
-- ---------------------------------------------------------------------
create or replace function public.admin_sales_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_from is null or p_to is null or p_from > p_to then raise exception 'INVALID_RANGE'; end if;
  if p_to - p_from > 366 then raise exception 'RANGE_TOO_LONG'; end if;

  return (
    with o as (
      select * from public.orders
      where (created_at at time zone 'Asia/Karachi')::date between p_from and p_to
    ),
    live as (select * from o where status not in ('cancelled', 'returned'))
    select jsonb_build_object(
      'from', p_from,
      'to', p_to,
      'orders', (select count(*) from o),
      'placed_orders', (select count(*) from live),
      'cancelled_orders', (select count(*) from o where status = 'cancelled'),
      'returned_orders', (select count(*) from o where status = 'returned'),
      'gross_revenue', (select coalesce(sum(total), 0) from live),
      'collected_revenue', (select coalesce(sum(total), 0) from live where payment_status = 'paid' or status = 'delivered'),
      'items_subtotal', (select coalesce(sum(subtotal), 0) from live),
      'delivery_charges', (select coalesce(sum(delivery_charge), 0) from live),
      'discounts', (select coalesce(sum(discount), 0) from live),
      'units', (select coalesce(sum(oi.quantity), 0) from public.order_items oi join live l on l.id = oi.order_id),
      'average_order', (select coalesce(round(avg(total), 2), 0) from live),
      'by_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
                      from (select status, count(*) n from o group by status) s),
      'by_payment_method', (select coalesce(jsonb_object_agg(payment_method, jsonb_build_object('orders', n, 'revenue', r)), '{}'::jsonb)
                              from (select payment_method, count(*) n, sum(total) r from live group by payment_method) s),
      'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'orders', d.orders, 'revenue', d.revenue) order by d.day), '[]'::jsonb)
                  from (select g::date as day,
                               count(l.id) as orders,
                               coalesce(sum(l.total), 0) as revenue
                          from generate_series(p_from, p_to, interval '1 day') g
                          left join live l on (l.created_at at time zone 'Asia/Karachi')::date = g::date
                         group by g) d),
      'top_products', (select coalesce(jsonb_agg(x order by x.revenue desc, x.name), '[]'::jsonb) from (
                         select oi.product_name || coalesce(' (' || oi.variant_name || ')', '') as name,
                                sum(oi.quantity) as units, sum(oi.line_total) as revenue
                           from public.order_items oi join live l on l.id = oi.order_id
                          group by 1 order by revenue desc, name limit 10) x),
      'top_cities', (select coalesce(jsonb_agg(x order by x.orders desc, x.city), '[]'::jsonb) from (
                       select city, count(*) as orders, sum(total) as revenue
                         from live group by city order by orders desc, city limit 10) x)
    )
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Function privileges (Supabase grants new functions to anon by default: revoke explicitly)
-- ---------------------------------------------------------------------
revoke all on function public.enforce_unique_sku() from public, anon, authenticated;
revoke all on function public.admin_duplicate_skus() from public, anon;
revoke all on function public.admin_bulk_set_stock(jsonb, text) from public, anon;
revoke all on function public.admin_sales_report(date, date) from public, anon;

grant execute on function public.admin_duplicate_skus() to authenticated;
grant execute on function public.admin_bulk_set_stock(jsonb, text) to authenticated;
grant execute on function public.admin_sales_report(date, date) to authenticated;

reset search_path;
