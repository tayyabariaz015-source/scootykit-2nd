-- Database tests for migration 05 (phase 2). Runs after commerce_test.sql on the same throwaway database.
\set ON_ERROR_STOP 1

-- ---------- fixtures (own ids, TEST names) ----------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'test-buyer-2@example.com', '{"full_name":"TEST Buyer","phone":"03221234567"}');

insert into public.products (id, category_id, name, slug, sku, price, stock, status) values
  ('20000000-0000-0000-0000-000000000001', (select id from categories where slug = 'riding-gloves'), 'TEST Gloves', 'test-gloves', 'SK-TST-GLV', 1500, 0, 'draft'),
  ('20000000-0000-0000-0000-000000000002', (select id from categories where slug = 'scooty-covers'), 'TEST Cover', 'test-cover', 'SK-TST-COV', 2000, 3, 'draft');

-- ---------- 1. publishing guard ----------
insert into public.product_images (product_id, url, storage_path, bucket, rights_status) values
  ('20000000-0000-0000-0000-000000000001', 'review-images/products/x/a.webp', 'products/x/a.webp', 'review-images', 'unreviewed');
do $$ begin
  update products set status = 'active' where id = '20000000-0000-0000-0000-000000000001';
  raise exception 'should fail';
exception when others then assert sqlerrm = 'NEEDS_CLEARED_IMAGE', sqlerrm;
end $$;
-- an unreviewed file in the PUBLIC bucket does not count either
insert into public.product_images (product_id, url, bucket, rights_status) values
  ('20000000-0000-0000-0000-000000000001', 'https://example.test/unreviewed.webp', 'product-images', 'unreviewed');
do $$ begin
  update products set status = 'active' where id = '20000000-0000-0000-0000-000000000001';
  raise exception 'should fail';
exception when others then assert sqlerrm = 'NEEDS_CLEARED_IMAGE', sqlerrm;
end $$;
insert into public.product_images (product_id, url, bucket, rights_status, sort_order) values
  ('20000000-0000-0000-0000-000000000001', 'https://example.test/gloves-own.webp', 'product-images', 'owned', 1),
  ('20000000-0000-0000-0000-000000000002', 'https://example.test/cover-own.webp', 'product-images', 'owned', 0);
update products set status = 'active' where id in ('20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002');

-- ---------- 2. variants keep product stock in sync ----------
insert into public.product_variants (id, product_id, name, sku, price, stock, sort_order) values
  ('21000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Size M', 'SK-TST-GLV-M', null, 2, 0),
  ('21000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Size L', 'SK-TST-GLV-L', 1700, 4, 1),
  ('21000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', 'Size XS (retired)', null, null, 9, 2);
update public.product_variants set is_active = false where id = '21000000-0000-0000-0000-000000000003';
do $$ begin
  assert (select stock from products where id = '20000000-0000-0000-0000-000000000001') = 6, 'product stock = sum of active variants';
end $$;

-- ---------- 3. ordering switch ----------
update store_settings set ordering_enabled = false where id = 1;
do $$ begin
  perform public.create_order('p2-idem-000000000001', null,
    '{"full_name":"TEST Buyer","phone":"03221234567","province":"Punjab","city":"Lahore","address":"House 1, Street 2, Johar Town"}',
    '[{"product_id":"20000000-0000-0000-0000-000000000002","quantity":1}]', 'cod', null);
  raise exception 'should fail';
exception when others then assert sqlerrm = 'ORDERING_DISABLED', sqlerrm;
end $$;
do $$ begin assert (select stock from products where id = '20000000-0000-0000-0000-000000000002') = 3, 'no stock taken while ordering is off'; end $$;
update store_settings set ordering_enabled = true where id = 1;

-- ---------- 4. variant ordering ----------
do $$ begin
  perform public.create_order('p2-idem-000000000002', null,
    '{"full_name":"TEST Buyer","phone":"03221234567","province":"Punjab","city":"Lahore","address":"House 1, Street 2, Johar Town"}',
    '[{"product_id":"20000000-0000-0000-0000-000000000001","quantity":1}]', 'cod', null);
  raise exception 'should fail';
exception when others then assert sqlerrm = 'VARIANT_REQUIRED:TEST Gloves', sqlerrm;
end $$;
do $$ begin
  perform public.create_order('p2-idem-000000000003', null,
    '{"full_name":"TEST Buyer","phone":"03221234567","province":"Punjab","city":"Lahore","address":"House 1, Street 2, Johar Town"}',
    '[{"product_id":"20000000-0000-0000-0000-000000000001","variant_id":"21000000-0000-0000-0000-000000000001","quantity":3}]', 'cod', null);
  raise exception 'should fail';
exception when others then assert sqlerrm = 'OUT_OF_STOCK:TEST Gloves (Size M)', sqlerrm;
end $$;
do $$ begin
  perform public.create_order('p2-idem-000000000004', null,
    '{"full_name":"TEST Buyer","phone":"03221234567","province":"Punjab","city":"Lahore","address":"House 1, Street 2, Johar Town"}',
    '[{"product_id":"20000000-0000-0000-0000-000000000001","variant_id":"21000000-0000-0000-0000-000000000003","quantity":1}]', 'cod', null);
  raise exception 'should fail';
exception when others then assert sqlerrm = 'PRODUCT_UNAVAILABLE:TEST Gloves', sqlerrm;
end $$;
do $$ begin
  perform public.create_order('p2-idem-000000000005', null,
    '{"full_name":"TEST Buyer","phone":"03221234567","province":"Punjab","city":"Lahore","address":"House 1, Street 2, Johar Town"}',
    '[{"product_id":"20000000-0000-0000-0000-000000000002","variant_id":"21000000-0000-0000-0000-000000000001","quantity":1}]', 'cod', null);
  raise exception 'should fail';
exception when others then assert sqlerrm = 'PRODUCT_UNAVAILABLE:TEST Cover', sqlerrm;
end $$;

create temp table p2 (k text primary key, v jsonb);
grant select on p2 to authenticated;
insert into p2 values ('o1', public.create_order('p2-idem-000000000006', '00000000-0000-0000-0000-0000000000d1',
  '{"full_name":"TEST Buyer","phone":"03221234567","province":"Punjab","city":"Lahore","address":"House 1, Street 2, Johar Town"}',
  '[{"product_id":"20000000-0000-0000-0000-000000000001","variant_id":"21000000-0000-0000-0000-000000000002","quantity":2},
    {"product_id":"20000000-0000-0000-0000-000000000001","variant_id":"21000000-0000-0000-0000-000000000001","quantity":1},
    {"product_id":"20000000-0000-0000-0000-000000000002","quantity":1}]', 'cod', null));
do $$
declare o record;
begin
  select * into o from orders where order_number = (select v->>'order_number' from p2 where k = 'o1');
  assert o.subtotal = 2 * 1700 + 1500 + 2000, format('variant price override used, got %s', o.subtotal);
  assert (select count(*) from order_items where order_id = o.id) = 3, 'one line per variant';
  assert (select variant_name from order_items where order_id = o.id and variant_id = '21000000-0000-0000-0000-000000000002') = 'Size L', 'variant name snapshot';
  assert (select sku from order_items where order_id = o.id and variant_id = '21000000-0000-0000-0000-000000000002') = 'SK-TST-GLV-L', 'variant sku snapshot';
  assert (select image_url from order_items where order_id = o.id and variant_id = '21000000-0000-0000-0000-000000000002') = 'https://example.test/gloves-own.webp', 'snapshot uses the public cleared image';
  assert (select stock from product_variants where id = '21000000-0000-0000-0000-000000000002') = 2, 'variant L decremented';
  assert (select stock from product_variants where id = '21000000-0000-0000-0000-000000000001') = 1, 'variant M decremented';
  assert (select stock from products where id = '20000000-0000-0000-0000-000000000001') = 3, 'product stock follows variants';
  assert (select units_sold from products where id = '20000000-0000-0000-0000-000000000001') = 3, 'units sold';
  assert (select stock from products where id = '20000000-0000-0000-0000-000000000002') = 2, 'simple product decremented';
  assert (select count(*) from stock_movements where order_id = o.id and reason = 'order') = 3, 'stock movements logged';
  assert (select sum(change) from stock_movements where order_id = o.id) = -4, 'movement total';
end $$;

-- ---------- 5. RLS: images, variants, movements, sourcing ----------
insert into public.product_sourcing (product_id, cost_price, proposed_price, moq) values ('20000000-0000-0000-0000-000000000001', 800, 1500, 100);
set role anon;
do $$ begin
  assert (select count(*) from product_images where product_id = '20000000-0000-0000-0000-000000000001') = 1, 'visitors see only the rights-cleared public image';
  assert (select count(*) from product_images where bucket = 'review-images') = 0, 'no review images for visitors';
  assert (select count(*) from product_variants where product_id = '20000000-0000-0000-0000-000000000001') = 2, 'inactive variant hidden';
  assert not has_table_privilege('public.stock_movements', 'SELECT'), 'visitors cannot read stock log';
  assert not has_table_privilege('public.product_sourcing', 'SELECT'), 'visitors cannot read cost/proposed price';
  assert (select count(*) from storage.objects where bucket_id = 'review-images') = 0, 'no review files for visitors';
end $$;
do $$ begin
  insert into storage.objects (bucket_id, name) values ('review-images', 'probe.webp');
  raise exception 'should fail';
exception when insufficient_privilege then null;
end $$;
do $$ begin
  insert into product_variants (product_id, name, stock) values ('20000000-0000-0000-0000-000000000002', 'Hack', 99);
  raise exception 'should fail';
exception when insufficient_privilege then null;
end $$;
reset role;
do $$ begin assert (select public from storage.buckets where id = 'review-images') = false, 'review bucket is private'; end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
do $$ begin
  assert (select count(*) from orders) = 1, 'buyer sees own order';
  assert has_column_privilege('public.orders', 'tracking_number', 'SELECT'), 'buyer may read tracking number';
  assert not has_column_privilege('public.orders', 'cancel_reason', 'SELECT'), 'buyer cannot read internal cancel reason';
  assert (select count(*) from stock_movements) = 0, 'buyer sees no stock log';
  assert (select count(*) from product_sourcing) = 0, 'buyer sees no sourcing';
end $$;
do $$ begin
  perform public.admin_set_stock('20000000-0000-0000-0000-000000000002', null, 50, null);
  raise exception 'should fail';
exception when others then assert sqlerrm = 'FORBIDDEN', sqlerrm;
end $$;
do $$ begin
  update store_settings set ordering_enabled = true where id = 1;
  assert not found, 'buyer cannot change settings';
end $$;
reset role;

-- ---------- 6. admin: stock, tracking, returns ----------
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$
declare oid uuid := (select id from orders where order_number = (select v->>'order_number' from p2 where k = 'o1'));
begin
  assert (select count(*) from product_images where bucket = 'review-images') = 1, 'admin sees review images';
  assert (select count(*) from product_sourcing where proposed_price = 1500) = 1, 'admin sees proposed price';

  -- product-level stock is refused for a product with variants
  begin
    perform public.admin_set_stock('20000000-0000-0000-0000-000000000001', null, 10, null);
    raise exception 'should fail';
  exception when others then assert sqlerrm = 'VARIANT_STOCK', sqlerrm;
  end;
  perform public.admin_set_stock('20000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', 5, 'Restocked');
  assert (select stock from products where id = '20000000-0000-0000-0000-000000000001') = 7, 'sum after variant restock (5 + 2)';
  perform public.admin_set_stock('20000000-0000-0000-0000-000000000002', null, 10, 'Counted');
  assert (select stock from products where id = '20000000-0000-0000-0000-000000000002') = 10, 'simple stock set';
  assert (select count(*) from stock_movements where reason = 'admin_set') = 2, 'admin changes logged';
  begin
    perform public.admin_set_stock('20000000-0000-0000-0000-000000000002', null, -1, null);
    raise exception 'should fail';
  exception when others then assert sqlerrm = 'INVALID_STOCK', sqlerrm;
  end;

  -- returns are only for shipped/delivered orders
  begin
    perform public.admin_update_order(oid, 'returned', 'unpaid');
    raise exception 'should fail';
  exception when others then assert sqlerrm = 'INVALID_TRANSITION', sqlerrm;
  end;

  -- courier + tracking number
  perform public.admin_update_order(oid, 'shipped', 'unpaid', null, 'TEST Courier', 'TRK-0001');
  assert (select tracking_number from orders where id = oid) = 'TRK-0001', 'tracking saved';
  assert (select count(*) from order_status_history where order_id = oid) = 2, 'history row for the tracking update';
  assert not has_column_privilege('public.order_status_history', 'note', 'SELECT'), 'notes stay server-side';
  perform public.admin_update_order(oid, 'delivered', 'paid');
  assert (select tracking_number from orders where id = oid) = 'TRK-0001', 'old 3-arg call keeps tracking';
  begin
    perform public.admin_update_order(oid, 'cancelled', 'paid');
    raise exception 'should fail';
  exception when others then assert sqlerrm = 'USE_RETURN', sqlerrm;
  end;

  -- return without restock (damaged): units sold back, stock unchanged, revenue removed
  perform public.admin_update_order(oid, 'returned', 'refunded', 'Returned damaged', null, null, false, 'Damaged in transit');
  perform public.admin_update_order(oid, 'returned', 'refunded');
  assert (select stock from products where id = '20000000-0000-0000-0000-000000000002') = 10, 'no restock for damaged return';
  assert (select units_sold from products where id = '20000000-0000-0000-0000-000000000001') = 0, 'units sold reverted on return';
  assert (public.admin_dashboard_stats()->>'returned_orders')::int = 1, 'returned counted';
  assert (select count(*) from stock_movements where order_id = oid and reason = 'return') = 0, 'no return movement without restock';
  begin
    perform public.admin_update_order(oid, 'delivered', 'paid');
    raise exception 'should fail';
  exception when others then assert sqlerrm = 'ORDER_RETURNED', sqlerrm;
  end;
end $$;
reset role;

-- internal columns, read here as the database owner (the admin UI reads them through the server helper)
do $$
declare oid uuid := (select id from orders where order_number = (select v->>'order_number' from p2 where k = 'o1'));
begin
  assert (select cancel_reason from orders where id = oid) = 'Damaged in transit', 'reason saved';
  assert (select stock_restored from orders where id = oid), 'reversal recorded once';
end $$;

-- cancellation restores VARIANT stock exactly once
insert into p2 values ('o2', public.create_order('p2-idem-000000000007', null,
  '{"full_name":"TEST Buyer","phone":"03221234567","province":"Punjab","city":"Lahore","address":"House 1, Street 2, Johar Town"}',
  '[{"product_id":"20000000-0000-0000-0000-000000000001","variant_id":"21000000-0000-0000-0000-000000000002","quantity":2}]', 'cod', null));
do $$ begin assert (select stock from product_variants where id = '21000000-0000-0000-0000-000000000002') = 0, 'L sold out'; end $$;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$
declare oid uuid := (select id from orders where order_number = (select v->>'order_number' from p2 where k = 'o2'));
begin
  perform public.admin_update_order(oid, 'cancelled', 'unpaid', null, null, null, true, 'TEST cancellation');
  perform public.admin_update_order(oid, 'cancelled', 'unpaid');
  assert (select stock from product_variants where id = '21000000-0000-0000-0000-000000000002') = 2, 'variant stock restored once';
  assert (select stock from products where id = '20000000-0000-0000-0000-000000000001') = 7, 'product sum restored';
  assert (select count(*) from stock_movements where order_id = oid and reason = 'cancel') = 1, 'cancel movement';
end $$;
reset role;
reset request.jwt.claim.sub;

-- tracking for the customer
do $$
declare t jsonb := public.track_order((select v->>'order_number' from p2 where k = 'o1'), '03221234567');
begin
  assert t->>'tracking_number' = 'TRK-0001', 'tracking number shown';
  assert t->>'courier' = 'TEST Courier', 'courier shown';
  assert t->>'status' = 'returned', 'returned status';
  assert (t->'items')::text like '%Size L%', 'variant names in tracking';
  assert not (t ? 'address'), 'still no address';
end $$;

-- ---------- 7. newsletter duplicates and tokens ----------
insert into newsletter_subscribers (email) values ('Test.Reader@example.com');
do $$ begin
  insert into newsletter_subscribers (email) values ('test.reader@EXAMPLE.com');
  raise exception 'should fail';
exception when unique_violation then null;
end $$;
do $$ begin
  assert (select unsubscribe_token is not null from newsletter_subscribers where lower(email) = 'test.reader@example.com'), 'unsubscribe token';
end $$;

-- ---------- 8. cart lines per variant ----------
insert into carts (id, user_id) values ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1');
insert into cart_items (cart_id, product_id, variant_id, quantity) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', 1),
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000002', 1);
do $$ begin
  insert into cart_items (cart_id, product_id, variant_id, quantity) values
    ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000002', 1);
  raise exception 'should fail';
exception when unique_violation then null;
end $$;

select 'ALL PHASE 2 DATABASE TESTS PASSED' as result;
