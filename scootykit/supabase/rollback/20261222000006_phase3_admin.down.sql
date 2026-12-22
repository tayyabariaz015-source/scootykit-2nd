-- =====================================================================
-- ROLLBACK of 20261222000006_phase3_admin.sql
--
-- Returns the schema to exactly what migration 05 left. Run it in one transaction:
--   begin;  <this file>  commit;
-- No product, option, order or stock row is changed. DISCARDED: the three store-wide SEO texts
-- (seo_title, seo_description, seo_image_url). Copy them first if they were filled in.
-- SKU checks go back to the per-table, case-sensitive rules of migrations 01 and 05.
-- =====================================================================
set search_path = public, extensions, pg_catalog;

-- 4. sales report
drop function if exists public.admin_sales_report(date, date);

-- 3. bulk stock update
drop function if exists public.admin_bulk_set_stock(jsonb, text);

-- 2. store-wide SEO
alter table public.store_settings
  drop column if exists seo_title,
  drop column if exists seo_description,
  drop column if exists seo_image_url;

-- 1. SKU uniqueness
drop function if exists public.admin_duplicate_skus();
drop trigger if exists products_unique_sku on public.products;
drop trigger if exists product_variants_unique_sku on public.product_variants;
drop function if exists public.enforce_unique_sku();
drop index if exists public.products_sku_lower_idx;
drop index if exists public.product_variants_sku_lower_idx;

reset search_path;
