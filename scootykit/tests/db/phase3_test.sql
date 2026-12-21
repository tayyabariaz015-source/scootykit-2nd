-- Database tests for migration 06 (phase 3 admin). Runs after phase2_test.sql on the same throwaway database.
-- Fixtures from earlier files: admin ...0a, buyer ...d1, products SK-TST-GLV (options SK-TST-GLV-M / -L) and SK-TST-COV.
\set ON_ERROR_STOP 1

insert into public.products (id, category_id, name, slug, sku, price, stock, status) values
  ('50000000-0000-0000-0000-000000000001', (select id from categories where slug = 'riding-gloves'), 'TEST P3 One', 'test-p3-one', '  SK-P3-ONE ', 1000, 4, 'draft'),
  ('50000000-0000-0000-0000-000000000002', (select id from categories where slug = 'riding-gloves'), 'TEST P3 Two', 'test-p3-two', 'SK-P3-TWO', 1200, 6, 'draft');

-- ---------- 1. SKU uniqueness ----------
do $$ begin
  assert (select sku from products where id = '50000000-0000-0000-0000-000000000001') = 'SK-P3-ONE', 'SKU is trimmed';
end $$;
-- same SKU with other case / spaces, on a product
do $$ begin
  insert into products (category_id, name, slug, sku, price, stock, status)
  values ((select id from categories where slug = 'riding-gloves'), 'TEST dup', 'test-dup-1', 'sk-p3-one ', 1, 0, 'draft');
  raise exception 'should fail';
exception when others then assert sqlerrm like 'SKU_TAKEN:%', sqlerrm;
end $$;
-- an option may not reuse a product SKU
do $$ begin
  insert into product_variants (product_id, name, sku, stock) values ('50000000-0000-0000-0000-000000000002', 'Size S', 'sk-tst-cov', 1);
  raise exception 'should fail';
exception when others then assert sqlerrm like 'SKU_TAKEN:%', sqlerrm;
end $$;
-- a product may not reuse an option SKU
do $$ begin
  update products set sku = 'SK-TST-GLV-m' where id = '50000000-0000-0000-0000-000000000002';
  raise exception 'should fail';
exception when others then assert sqlerrm like 'SKU_TAKEN:%', sqlerrm;
end $$;
-- two new options of one product may not share a SKU
do $$ begin
  insert into product_variants (product_id, name, sku, stock) values
    ('50000000-0000-0000-0000-000000000002', 'Size S', 'SK-P3-TWO-X', 1),
    ('50000000-0000-0000-0000-000000000002', 'Size XL', 'sk-p3-two-x', 1);
  raise exception 'should fail';
exception when others then assert sqlerrm like 'SKU_TAKEN:%', sqlerrm;
end $$;
-- a product's SKU may be cleared and set again; an empty SKU is stored as NULL
update products set sku = '' where id = '50000000-0000-0000-0000-000000000002';
do $$ begin assert (select sku from products where id = '50000000-0000-0000-0000-000000000002') is null, 'empty SKU -> NULL'; end $$;
update products set sku = 'SK-P3-TWO' where id = '50000000-0000-0000-0000-000000000002';

-- duplicates that existed BEFORE the migration keep working (simulated by switching the check off)
alter table products disable trigger products_unique_sku;
insert into products (id, category_id, name, slug, sku, price, stock, status)
values ('50000000-0000-0000-0000-000000000003', (select id from categories where slug = 'riding-gloves'), 'TEST P3 Legacy', 'test-p3-legacy', 'sk-p3-one', 900, 2, 'draft');
alter table products enable trigger products_unique_sku;
update products set name = 'TEST P3 Legacy (edited)', price = 950 where id = '50000000-0000-0000-0000-000000000003';
update products set sku = 'SK-P3-one' where id = '50000000-0000-0000-0000-000000000003';  -- same SKU, other case: unchanged
do $$ begin
  update products set sku = 'SK-TST-COV' where id = '50000000-0000-0000-0000-000000000003';
  raise exception 'should fail';
exception when others then assert sqlerrm like 'SKU_TAKEN:%', sqlerrm;
end $$;

-- ---------- 2. store-wide SEO ----------
update store_settings set seo_title = 'ScootyKit – Scooty accessories in Pakistan',
  seo_description = 'Helmets, covers, gloves and more for your scooty, delivered across Pakistan.',
  seo_image_url = '/opengraph-image' where id = 1;
do $$ begin
  update store_settings set seo_image_url = 'http://insecure.example/x.png' where id = 1;
  raise exception 'should fail';
exception when check_violation then null;
end $$;
do $$ begin
  update store_settings set seo_title = repeat('x', 71) where id = 1;
  raise exception 'should fail';
exception when check_violation then null;
end $$;
set role anon;
do $$ begin
  assert (select seo_title from store_settings where id = 1) like 'ScootyKit%', 'visitors read the default SEO title';
end $$;
reset role;

-- ---------- 3. privileges: visitors and customers ----------
set role anon;
do $$ begin perform public.admin_sales_report(current_date, current_date); raise exception 'should fail';
exception when insufficient_privilege then null; end $$;
do $$ begin perform public.admin_bulk_set_stock('[]'::jsonb, null); raise exception 'should fail';
exception when insufficient_privilege then null; end $$;
do $$ begin perform public.admin_duplicate_skus(); raise exception 'should fail';
exception when insufficient_privilege then null; end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
do $$ begin perform public.admin_sales_report(current_date, current_date); raise exception 'should fail';
exception when others then assert sqlerrm = 'FORBIDDEN', sqlerrm; end $$;
do $$ begin perform public.admin_bulk_set_stock('[{"product_id":"50000000-0000-0000-0000-000000000001","stock":1}]'::jsonb, null); raise exception 'should fail';
exception when others then assert sqlerrm = 'FORBIDDEN', sqlerrm; end $$;
do $$ begin perform public.admin_duplicate_skus(); raise exception 'should fail';
exception when others then assert sqlerrm = 'FORBIDDEN', sqlerrm; end $$;
do $$ begin
  update store_settings set seo_title = 'hacked' where id = 1;
  assert not found, 'customer cannot change SEO settings';
end $$;
reset role;

-- ---------- 4. admin: duplicates, bulk stock, sales report ----------
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$
declare
  n integer;
  moves_before integer := (select count(*) from stock_movements);
begin
  -- duplicate report lists both rows that share sk-p3-one, nothing else
  assert (select count(*) from public.admin_duplicate_skus()) = 2, 'two rows share a SKU';
  assert (select count(distinct lower(sku)) from public.admin_duplicate_skus()) = 1, 'one duplicated SKU';

  -- bulk: two products in one step, both logged
  n := public.admin_bulk_set_stock('[{"product_id":"50000000-0000-0000-0000-000000000001","stock":12},
                                     {"product_id":"50000000-0000-0000-0000-000000000002","variant_id":null,"stock":0}]'::jsonb, 'Stock count');
  assert n = 2, 'two rows applied';
  assert (select stock from products where id = '50000000-0000-0000-0000-000000000001') = 12, 'bulk stock 1';
  assert (select stock from products where id = '50000000-0000-0000-0000-000000000002') = 0, 'bulk stock 2';
  assert (select count(*) from stock_movements where note = 'Stock count') = 2, 'bulk changes logged';
  moves_before := (select count(*) from stock_movements);

  -- bulk with an option of a product that has options, plus a simple product
  n := public.admin_bulk_set_stock('[{"product_id":"20000000-0000-0000-0000-000000000001","variant_id":"21000000-0000-0000-0000-000000000002","stock":9},
                                     {"product_id":"50000000-0000-0000-0000-000000000001","stock":12}]'::jsonb, null);
  assert (select stock from product_variants where id = '21000000-0000-0000-0000-000000000002') = 9, 'option stock via bulk';
  assert (select count(*) from stock_movements) = moves_before + 1, 'unchanged rows are not logged';

  -- all-or-nothing: the second row is invalid (product with options needs an option) -> nothing changes
  begin
    perform public.admin_bulk_set_stock('[{"product_id":"50000000-0000-0000-0000-000000000002","stock":7},
                                          {"product_id":"20000000-0000-0000-0000-000000000001","stock":3}]'::jsonb, null);
    raise exception 'should fail';
  exception when others then assert sqlerrm = 'VARIANT_STOCK', sqlerrm;
  end;
  assert (select stock from products where id = '50000000-0000-0000-0000-000000000002') = 0, 'nothing applied after a failing row';

  begin perform public.admin_bulk_set_stock('[{"product_id":"not-a-uuid","stock":1}]'::jsonb, null); raise exception 'should fail';
  exception when others then assert sqlerrm = 'INVALID_ITEM', sqlerrm; end;
  begin perform public.admin_bulk_set_stock('[{"product_id":"50000000-0000-0000-0000-000000000001","stock":-1}]'::jsonb, null); raise exception 'should fail';
  exception when others then assert sqlerrm = 'INVALID_ITEM', sqlerrm; end;
  begin perform public.admin_bulk_set_stock('[{"product_id":"50000000-0000-0000-0000-000000000001","stock":1},{"product_id":"50000000-0000-0000-0000-000000000001","stock":2}]'::jsonb, null); raise exception 'should fail';
  exception when others then assert sqlerrm = 'DUPLICATE_ITEM', sqlerrm; end;
  begin perform public.admin_bulk_set_stock('[]'::jsonb, null); raise exception 'should fail';
  exception when others then assert sqlerrm = 'EMPTY', sqlerrm; end;
  begin perform public.admin_bulk_set_stock((select jsonb_agg(jsonb_build_object('product_id', gen_random_uuid(), 'stock', 1)) from generate_series(1, 501)), null); raise exception 'should fail';
  exception when others then assert sqlerrm = 'TOO_MANY_ITEMS', sqlerrm; end;
  begin perform public.admin_bulk_set_stock('[{"product_id":"59999999-0000-0000-0000-000000000000","stock":1}]'::jsonb, null); raise exception 'should fail';
  exception when others then assert sqlerrm = 'NOT_FOUND', sqlerrm; end;
end $$;

do $$
declare
  r jsonb := public.admin_sales_report(current_date - 6, current_date);
  today_all integer := (select count(*) from orders where (created_at at time zone 'Asia/Karachi')::date between current_date - 6 and current_date);
  today_live integer := (select count(*) from orders where (created_at at time zone 'Asia/Karachi')::date between current_date - 6 and current_date and status not in ('cancelled', 'returned'));
  live_total numeric := (select coalesce(sum(total), 0) from orders where (created_at at time zone 'Asia/Karachi')::date between current_date - 6 and current_date and status not in ('cancelled', 'returned'));
begin
  assert (r->>'orders')::int = today_all, 'all orders in range';
  assert (r->>'placed_orders')::int = today_live, 'placed excludes cancelled and returned';
  assert (r->>'gross_revenue')::numeric = live_total, 'gross revenue';
  assert jsonb_array_length(r->'daily') = 7, 'one row per day';
  assert (select sum((d->>'revenue')::numeric) from jsonb_array_elements(r->'daily') d) = live_total, 'daily revenue adds up';
  assert (r->>'units')::int = (select coalesce(sum(oi.quantity), 0) from order_items oi join orders o on o.id = oi.order_id
                                where (o.created_at at time zone 'Asia/Karachi')::date between current_date - 6 and current_date
                                  and o.status not in ('cancelled', 'returned')), 'units sold';
  assert (r->>'collected_revenue')::numeric <= (r->>'gross_revenue')::numeric, 'collected <= gross';
  assert jsonb_typeof(r->'top_products') = 'array' and jsonb_typeof(r->'top_cities') = 'array', 'top lists';
  -- an empty range in the past
  r := public.admin_sales_report(date '2020-01-01', date '2020-01-31');
  assert (r->>'orders')::int = 0 and (r->>'gross_revenue')::numeric = 0 and jsonb_array_length(r->'daily') = 31, 'empty month';
  begin perform public.admin_sales_report(current_date, current_date - 1); raise exception 'should fail';
  exception when others then assert sqlerrm = 'INVALID_RANGE', sqlerrm; end;
  begin perform public.admin_sales_report(current_date - 400, current_date); raise exception 'should fail';
  exception when others then assert sqlerrm = 'RANGE_TOO_LONG', sqlerrm; end;
end $$;

-- admin may change the store-wide SEO texts through RLS
do $$ begin
  update store_settings set seo_description = 'Everything your scooty needs, delivered in Pakistan.' where id = 1;
  assert found, 'admin updates SEO settings';
end $$;
reset role;
reset request.jwt.claim.sub;

select 'ALL PHASE 3 DATABASE TESTS PASSED' as result;
