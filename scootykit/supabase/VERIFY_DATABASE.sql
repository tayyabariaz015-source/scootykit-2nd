-- Read-only verification for ScootyKit. Safe to run after setup.
-- Existence/privilege checks are not a substitute for real order flow testing.
SELECT count(*) AS app_tables, 22 AS expected
FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('categories', 'products', 'product_images', 'product_specifications', 'product_sourcing', 'profiles', 'addresses', 'admin_users', 'store_settings', 'delivery_zones', 'coupons', 'orders', 'order_items', 'order_status_history', 'coupon_redemptions', 'carts', 'cart_items', 'wishlists', 'reviews', 'newsletter_subscribers', 'contact_messages', 'rate_limits');
SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relname IN ('categories', 'products', 'product_images', 'product_specifications', 'product_sourcing', 'profiles', 'addresses', 'admin_users', 'store_settings', 'delivery_zones', 'coupons', 'orders', 'order_items', 'order_status_history', 'coupon_redemptions', 'carts', 'cart_items', 'wishlists', 'reviews', 'newsletter_subscribers', 'contact_messages', 'rate_limits') ORDER BY c.relname;
SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname IN ('is_admin','create_order','track_order','admin_update_order','admin_dashboard_stats','admin_sales_series','check_rate_limit','resolve_delivery_charge','evaluate_coupon','submit_review') ORDER BY p.proname;
SELECT count(*) AS categories, 27 AS expected FROM public.categories;
SELECT count(*) AS store_settings_rows, 1 AS expected FROM public.store_settings;
SELECT count(*) AS delivery_zones FROM public.delivery_zones;
SELECT id, public, file_size_limit FROM storage.buckets WHERE id='product-images';
SELECT
  has_table_privilege('anon','public.products','SELECT') AS anon_catalog_read_expected_true,
  has_table_privilege('anon','public.orders','SELECT') AS anon_orders_read_expected_false,
  has_table_privilege('anon','public.product_sourcing','SELECT') AS anon_supplier_read_expected_false,
  has_table_privilege('authenticated','public.admin_users','INSERT') AS self_admin_insert_expected_false,
  has_table_privilege('authenticated','public.products','DELETE') AS hard_delete_expected_false,
  has_column_privilege('authenticated','public.orders','admin_notes','SELECT') AS internal_notes_read_expected_false,
  has_column_privilege('authenticated','public.orders','total','UPDATE') AS direct_total_update_expected_false,
  has_function_privilege('anon','public.create_order(text,uuid,jsonb,jsonb,text,text)','EXECUTE') AS anon_checkout_rpc_expected_false,
  has_function_privilege('authenticated','public.create_order(text,uuid,jsonb,jsonb,text,text)','EXECUTE') AS authenticated_checkout_rpc_expected_false,
  has_function_privilege('service_role','public.create_order(text,uuid,jsonb,jsonb,text,text)','EXECUTE') AS server_checkout_rpc_expected_true;
-- Empty products and orders are normal until real products/test orders are entered.
SELECT count(*) AS products FROM public.products;
SELECT count(*) AS orders FROM public.orders;
