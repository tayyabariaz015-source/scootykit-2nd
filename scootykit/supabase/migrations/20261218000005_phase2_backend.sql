-- =====================================================================
-- ScootyKit — Phase 2 backend (2026-12-18)
--
-- FOR REVIEW. Tested on the local test stack only; NOT applied to production.
-- Additive: no table is dropped and no existing row is deleted. Apply it once,
-- after migrations 01–04 (or SETUP_DATABASE.sql), in a single transaction.
--
--   1. Store settings: ordering switch (OFF by default), policies, newsletter
--      switch, homepage selections
--   2. Private sourcing: proposed price and MOQ (admin only)
--   3. Product images: storage bucket + rights status; restricted review bucket
--   4. Product variants (size/colour), with product stock kept as their sum
--   5. Cart lines and order lines carry the chosen variant
--   6. Orders: courier, tracking number, cancellation reason, "returned" status
--   7. Stock movement log
--   8. Newsletter unsubscribe tokens, case-insensitive duplicates
--   9. Functions: create_order (ordering switch + variants), admin_update_order
--      (tracking, returns), admin_set_stock, track_order, dashboard stats
--  10. Guard: a product cannot be published without a rights-cleared public image
-- =====================================================================

set search_path = public, extensions, pg_catalog;

-- ---------------------------------------------------------------------
-- 1. Store settings
-- ---------------------------------------------------------------------
alter table public.store_settings
  -- Real customer ordering stays OFF until prices, stock and delivery charges are approved.
  add column if not exists ordering_enabled   boolean not null default false,
  add column if not exists newsletter_enabled boolean not null default true,
  add column if not exists return_policy      text check (char_length(return_policy) <= 20000),
  add column if not exists shipping_policy    text check (char_length(shipping_policy) <= 20000),
  add column if not exists privacy_policy     text check (char_length(privacy_policy) <= 20000),
  add column if not exists terms_conditions   text check (char_length(terms_conditions) <= 20000),
  -- Homepage selections (Rider Essentials, category showcase, spotlights, pinned rails).
  -- Empty object = the built-in defaults, i.e. the current approved homepage.
  add column if not exists homepage           jsonb not null default '{}'::jsonb
    check (jsonb_typeof(homepage) = 'object');

-- ---------------------------------------------------------------------
-- 2. Private sourcing extras (admin-only table, see migration 02)
-- ---------------------------------------------------------------------
alter table public.product_sourcing
  add column if not exists proposed_price numeric(12,2) check (proposed_price is null or proposed_price >= 0),
  add column if not exists moq            integer check (moq is null or moq > 0);

-- ---------------------------------------------------------------------
-- 3. Product images: where the file lives and whether it may be published
-- ---------------------------------------------------------------------
alter table public.product_images
  add column if not exists bucket        text not null default 'product-images'
    check (bucket in ('product-images', 'review-images')),
  -- unreviewed = rights not confirmed (AI renders, supplier photos);
  -- owned = own photography; licensed = written licence on file.
  add column if not exists rights_status text not null default 'unreviewed'
    check (rights_status in ('unreviewed', 'owned', 'licensed'));

-- Visitors only ever see rights-cleared images in the public bucket.
drop policy if exists "product_images: public read" on public.product_images;
create policy "product_images: public read" on public.product_images
  for select using (
    public.is_admin() or (
      bucket = 'product-images' and rights_status in ('owned', 'licensed') and exists (
        select 1 from public.products p where p.id = product_id and p.status = 'active'
      )
    )
  );

-- Restricted review storage: a PRIVATE bucket, admins only. Files here have no public URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-images', 'review-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "review-images: admin read" on storage.objects;
drop policy if exists "review-images: admin insert" on storage.objects;
drop policy if exists "review-images: admin update" on storage.objects;
drop policy if exists "review-images: admin delete" on storage.objects;
create policy "review-images: admin read" on storage.objects
  for select using (bucket_id = 'review-images' and public.is_admin());
create policy "review-images: admin insert" on storage.objects
  for insert with check (bucket_id = 'review-images' and public.is_admin());
create policy "review-images: admin update" on storage.objects
  for update using (bucket_id = 'review-images' and public.is_admin());
create policy "review-images: admin delete" on storage.objects
  for delete using (bucket_id = 'review-images' and public.is_admin());

-- ---------------------------------------------------------------------
-- 4. Product variants
-- ---------------------------------------------------------------------
create table if not exists public.product_variants (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  sku         text unique check (sku is null or char_length(sku) between 1 and 64),
  -- NULL = the product's own (sale) price.
  price       numeric(12,2) check (price is null or price > 0),
  stock       integer not null default 0 check (stock >= 0),
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (product_id, name)
);
create index if not exists product_variants_product_idx on public.product_variants (product_id, sort_order);
drop trigger if exists product_variants_updated_at on public.product_variants;
create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function public.set_updated_at();

-- A product with variants keeps products.stock = sum of its active variants, so
-- listings, filters and stock badges keep working unchanged.
create or replace function public.sync_product_stock_from_variants()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pid uuid;
begin
  for v_pid in
    select distinct x from unnest(array[
      case when tg_op <> 'INSERT' then old.product_id end,
      case when tg_op <> 'DELETE' then new.product_id end
    ]) x where x is not null
  loop
    update public.products p
       set stock = coalesce((select sum(v.stock) from public.product_variants v
                             where v.product_id = v_pid and v.is_active), 0)
     where p.id = v_pid;
  end loop;
  return null;
end;
$$;
drop trigger if exists product_variants_sync_stock on public.product_variants;
create trigger product_variants_sync_stock
  after insert or update of stock, is_active, product_id or delete on public.product_variants
  for each row execute function public.sync_product_stock_from_variants();

alter table public.product_variants enable row level security;
drop policy if exists "product_variants: public read" on public.product_variants;
drop policy if exists "product_variants: admin write" on public.product_variants;
create policy "product_variants: public read" on public.product_variants
  for select using (
    public.is_admin() or (
      is_active and exists (select 1 from public.products p where p.id = product_id and p.status = 'active')
    )
  );
create policy "product_variants: admin write" on public.product_variants
  for all using (public.is_admin()) with check (public.is_admin());

revoke all on table public.product_variants from public, anon, authenticated;
grant select on public.product_variants to anon, authenticated;
grant insert, update, delete on public.product_variants to authenticated;
grant select, insert, update, delete on public.product_variants to service_role;

-- ---------------------------------------------------------------------
-- 5. Cart lines and order lines carry the variant
-- ---------------------------------------------------------------------
alter table public.cart_items
  add column if not exists variant_id uuid references public.product_variants(id) on delete cascade;
alter table public.cart_items drop constraint if exists cart_items_cart_id_product_id_key;
create unique index if not exists cart_items_line_idx
  on public.cart_items (cart_id, product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid));

alter table public.order_items
  add column if not exists variant_id   uuid references public.product_variants(id) on delete set null,
  add column if not exists variant_name text;

-- ---------------------------------------------------------------------
-- 6. Orders: delivery tracking, cancellations and returns
-- ---------------------------------------------------------------------
alter table public.orders
  add column if not exists courier         text check (char_length(courier) <= 80),
  add column if not exists tracking_number text check (char_length(tracking_number) <= 80),
  add column if not exists cancel_reason   text check (char_length(cancel_reason) <= 500);
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'));

-- Customers may read the tracking details of their own orders (RLS still applies).
grant select (courier, tracking_number) on public.orders to authenticated;

-- ---------------------------------------------------------------------
-- 7. Stock movement log (written by the functions below; admins read it)
-- ---------------------------------------------------------------------
create table if not exists public.stock_movements (
  id           bigint generated always as identity primary key,
  product_id   uuid not null references public.products(id) on delete cascade,
  variant_id   uuid references public.product_variants(id) on delete set null,
  change       integer not null,
  stock_after  integer not null,
  reason       text not null check (reason in ('order', 'cancel', 'return', 'admin_set')),
  order_id     uuid references public.orders(id) on delete set null,
  note         text check (char_length(note) <= 300),
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index if not exists stock_movements_product_idx on public.stock_movements (product_id, created_at desc);
alter table public.stock_movements enable row level security;
drop policy if exists "stock_movements: admin read" on public.stock_movements;
create policy "stock_movements: admin read" on public.stock_movements
  for select using (public.is_admin());
revoke all on table public.stock_movements from public, anon, authenticated;
grant select on public.stock_movements to authenticated;
grant select, insert on public.stock_movements to service_role;

-- ---------------------------------------------------------------------
-- 8. Newsletter
-- ---------------------------------------------------------------------
alter table public.newsletter_subscribers
  add column if not exists unsubscribe_token uuid not null default gen_random_uuid(),
  add column if not exists unsubscribed_at   timestamptz,
  add column if not exists updated_at        timestamptz not null default now();
create unique index if not exists newsletter_unsubscribe_token_idx on public.newsletter_subscribers (unsubscribe_token);
create unique index if not exists newsletter_email_lower_idx on public.newsletter_subscribers (lower(email));
drop trigger if exists newsletter_subscribers_updated_at on public.newsletter_subscribers;
create trigger newsletter_subscribers_updated_at before update on public.newsletter_subscribers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 10. Publishing guard: an active product needs a rights-cleared public image
-- (only checked when a product BECOMES active; products already live are untouched)
-- ---------------------------------------------------------------------
create or replace function public.products_publish_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    if not exists (
      select 1 from public.product_images i
      where i.product_id = new.id and i.bucket = 'product-images' and i.rights_status in ('owned', 'licensed')
    ) then
      raise exception 'NEEDS_CLEARED_IMAGE';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists products_publish_guard on public.products;
create trigger products_publish_guard before insert or update of status on public.products
  for each row execute function public.products_publish_guard();

-- ---------------------------------------------------------------------
-- 9a. create_order: ordering switch + variants (same signature as before)
-- items: [{ "product_id": uuid, "variant_id": uuid|null, "quantity": 1..50 }]
-- ---------------------------------------------------------------------
create or replace function public.create_order(
  p_idempotency_key text,
  p_user_id uuid,
  p_customer jsonb,
  p_items jsonb,
  p_payment_method text,
  p_coupon_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing      record;
  v_request_hash  text;
  v_normal_items  jsonb;
  s               public.store_settings%rowtype;
  v_item          record;
  v_product       record;
  v_variant       record;
  v_variant_id    uuid;
  v_variant_name  text;
  v_variant_sku   text;
  v_has_variants  boolean;
  v_lines         jsonb := '[]'::jsonb;
  v_line          jsonb;
  v_unit          numeric(12,2);
  v_subtotal      numeric(12,2) := 0;
  v_delivery      numeric(12,2);
  v_discount      numeric(12,2) := 0;
  v_coupon        record;
  v_coupon_id     uuid;
  v_coupon_code   text;
  v_payment_status text;
  v_order_id      uuid;
  v_order_number  text;
  v_token         uuid;
  v_after         integer;
  v_phone         text := p_customer ->> 'phone';
  v_province      text := trim(p_customer ->> 'province');
  v_city          text := trim(p_customer ->> 'city');
  c_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if p_idempotency_key is null or char_length(p_idempotency_key) not between 16 and 100 then
    raise exception 'INVALID_REQUEST';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then raise exception 'EMPTY_CART'; end if;
  if jsonb_array_length(p_items) = 0 then raise exception 'EMPTY_CART'; end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'TOO_MANY_ITEMS'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) is distinct from 'object'
      or coalesce(e->>'quantity','') !~ '^(?:[1-9]|[1-4][0-9]|50)$'
      or coalesce(e->>'product_id','') !~* c_uuid
      or (nullif(e->>'variant_id','') is not null and (e->>'variant_id') !~* c_uuid)) then
    raise exception 'INVALID_QUANTITY';
  end if;
  if p_customer is null or jsonb_typeof(p_customer) is distinct from 'object' then
    raise exception 'INVALID_REQUEST';
  end if;

  select jsonb_agg(to_jsonb(x) order by x.product_id, x.variant_id) into v_normal_items
  from (select (e->>'product_id')::uuid as product_id, nullif(e->>'variant_id','')::uuid as variant_id,
               sum((e->>'quantity')::int) as quantity
        from jsonb_array_elements(p_items) e group by 1, 2) x;
  v_request_hash := encode(sha256(convert_to(jsonb_build_object(
    'user', p_user_id, 'customer', p_customer, 'items', v_normal_items,
    'payment', p_payment_method, 'coupon', nullif(upper(trim(p_coupon_code)), '')
  )::text, 'UTF8')), 'hex');

  -- Serialise concurrent submissions of the same checkout attempt.
  perform pg_advisory_xact_lock(hashtext('order:' || p_idempotency_key));

  select order_number, access_token, request_hash into v_existing
  from public.orders where idempotency_key = p_idempotency_key;
  if found then
    if v_existing.request_hash is distinct from v_request_hash then
      raise exception 'INVALID_IDEMPOTENCY_REUSE';
    end if;
    return jsonb_build_object('order_number', v_existing.order_number, 'access_token', v_existing.access_token, 'duplicate', true);
  end if;

  select * into s from public.store_settings where id = 1;
  -- Master switch: no customer orders until the owner opens ordering.
  if not coalesce(s.ordering_enabled, false) then
    raise exception 'ORDERING_DISABLED';
  end if;

  if p_payment_method = 'cod' then
    if not coalesce(s.cod_enabled, false) then raise exception 'PAYMENT_METHOD_DISABLED'; end if;
    v_payment_status := 'unpaid';
  elsif p_payment_method = 'bank_transfer' then
    if not coalesce(s.bank_transfer_enabled, false) then raise exception 'PAYMENT_METHOD_DISABLED'; end if;
    v_payment_status := 'awaiting_verification';
  else
    raise exception 'PAYMENT_METHOD_DISABLED';
  end if;

  if v_phone is null or v_phone !~ '^03[0-9]{9}$' then
    raise exception 'INVALID_PHONE';
  end if;

  -- Lock rows in a stable order (product, then variant) to avoid deadlocks.
  for v_item in
    select (e ->> 'product_id')::uuid as product_id,
           nullif(e ->> 'variant_id', '')::uuid as variant_id,
           sum((e ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e
    group by 1, 2
    order by 1, 2 nulls first
  loop
    if v_item.quantity is null or v_item.quantity < 1 or v_item.quantity > 50 then
      raise exception 'INVALID_QUANTITY';
    end if;

    select p.id, p.name, p.slug, p.sku, p.price, p.sale_price, p.stock, p.status,
           (select pi.url from public.product_images pi
             where pi.product_id = p.id and pi.bucket = 'product-images' and pi.rights_status in ('owned', 'licensed')
             order by pi.sort_order, pi.created_at limit 1) as image_url
      into v_product
    from public.products p
    where p.id = v_item.product_id
    for update of p;

    if not found then
      raise exception 'PRODUCT_UNAVAILABLE:%', v_item.product_id::text;
    end if;
    if v_product.status <> 'active' or v_product.price <= 0 then
      raise exception 'PRODUCT_UNAVAILABLE:%', v_product.name;
    end if;

    v_has_variants := exists (select 1 from public.product_variants where product_id = v_product.id and is_active);
    v_variant_id := null; v_variant_name := null; v_variant_sku := null;
    v_unit := coalesce(v_product.sale_price, v_product.price);

    if v_has_variants then
      if v_item.variant_id is null then
        raise exception 'VARIANT_REQUIRED:%', v_product.name;
      end if;
      select v.id, v.name, v.sku, v.price, v.stock into v_variant
      from public.product_variants v
      where v.id = v_item.variant_id and v.product_id = v_product.id and v.is_active
      for update of v;
      if not found then
        raise exception 'PRODUCT_UNAVAILABLE:%', v_product.name;
      end if;
      if v_variant.stock < v_item.quantity then
        raise exception 'OUT_OF_STOCK:%', v_product.name || ' (' || v_variant.name || ')';
      end if;
      v_unit := coalesce(v_variant.price, v_unit);
      v_variant_id := v_variant.id; v_variant_name := v_variant.name; v_variant_sku := v_variant.sku;
    else
      if v_item.variant_id is not null then
        raise exception 'PRODUCT_UNAVAILABLE:%', v_product.name;
      end if;
      if v_product.stock < v_item.quantity then
        raise exception 'OUT_OF_STOCK:%', v_product.name;
      end if;
    end if;

    v_subtotal := v_subtotal + v_unit * v_item.quantity;
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id,
      'variant_id', v_variant_id,
      'variant_name', v_variant_name,
      'product_name', v_product.name,
      'product_slug', v_product.slug,
      'sku', coalesce(v_variant_sku, v_product.sku),
      'image_url', v_product.image_url,
      'unit_price', v_unit,
      'quantity', v_item.quantity,
      'line_total', v_unit * v_item.quantity
    );
  end loop;

  v_delivery := public.resolve_delivery_charge(v_province, v_city, v_subtotal);
  if v_delivery is null then
    raise exception 'DELIVERY_NOT_CONFIGURED';
  end if;

  if p_coupon_code is not null and trim(p_coupon_code) <> '' then
    perform 1 from public.coupons where code = upper(trim(p_coupon_code)) for update;
    select * into v_coupon from public.evaluate_coupon(p_coupon_code, v_subtotal, v_phone);
    if v_coupon.error is not null then
      raise exception 'COUPON_%', v_coupon.error;
    end if;
    v_coupon_id := v_coupon.coupon_id;
    v_coupon_code := v_coupon.code;
    v_discount := v_coupon.discount;
  end if;

  perform pg_advisory_xact_lock(hashtext('scootykit:order-number'));
  v_order_number := public.generate_order_number();

  insert into public.orders (
    order_number, idempotency_key, request_hash, user_id,
    customer_name, phone, email, province, city, address, notes,
    payment_method, payment_status, status,
    subtotal, delivery_charge, discount, total,
    coupon_id, coupon_code
  ) values (
    v_order_number, p_idempotency_key, v_request_hash, p_user_id,
    trim(p_customer ->> 'full_name'), v_phone, nullif(trim(p_customer ->> 'email'), ''),
    v_province, v_city, trim(p_customer ->> 'address'), nullif(trim(p_customer ->> 'notes'), ''),
    p_payment_method, v_payment_status, 'pending',
    v_subtotal, v_delivery, v_discount, greatest(v_subtotal - v_discount + v_delivery, 0),
    v_coupon_id, v_coupon_code
  )
  returning id, access_token into v_order_id, v_token;

  for v_line in select * from jsonb_array_elements(v_lines)
  loop
    insert into public.order_items (
      order_id, product_id, variant_id, variant_name, product_name, product_slug, sku, image_url, unit_price, quantity, line_total
    ) values (
      v_order_id,
      (v_line ->> 'product_id')::uuid,
      nullif(v_line ->> 'variant_id', '')::uuid,
      v_line ->> 'variant_name',
      v_line ->> 'product_name',
      v_line ->> 'product_slug',
      v_line ->> 'sku',
      v_line ->> 'image_url',
      (v_line ->> 'unit_price')::numeric,
      (v_line ->> 'quantity')::integer,
      (v_line ->> 'line_total')::numeric
    );

    if nullif(v_line ->> 'variant_id', '') is not null then
      update public.product_variants
         set stock = stock - (v_line ->> 'quantity')::integer
       where id = (v_line ->> 'variant_id')::uuid
      returning stock into v_after;
    else
      update public.products
         set stock = stock - (v_line ->> 'quantity')::integer
       where id = (v_line ->> 'product_id')::uuid
      returning stock into v_after;
    end if;
    update public.products
       set units_sold = units_sold + (v_line ->> 'quantity')::integer
     where id = (v_line ->> 'product_id')::uuid;

    insert into public.stock_movements (product_id, variant_id, change, stock_after, reason, order_id)
    values ((v_line ->> 'product_id')::uuid, nullif(v_line ->> 'variant_id', '')::uuid,
            -(v_line ->> 'quantity')::integer, v_after, 'order', v_order_id);
  end loop;

  if v_coupon_id is not null then
    insert into public.coupon_redemptions (coupon_id, order_id, phone, user_id, amount)
    values (v_coupon_id, v_order_id, v_phone, p_user_id, v_discount);
    update public.coupons set times_used = times_used + 1 where id = v_coupon_id;
  end if;

  insert into public.order_status_history (order_id, status, payment_status, note)
  values (v_order_id, 'pending', v_payment_status, 'Order placed');

  if p_user_id is not null then
    delete from public.cart_items ci using public.carts c
     where ci.cart_id = c.id and c.user_id = p_user_id;
  end if;

  return jsonb_build_object('order_number', v_order_number, 'access_token', v_token, 'duplicate', false);
end;
$$;

-- ---------------------------------------------------------------------
-- 9b. admin_update_order: tracking numbers, cancellations and returns
-- Old 4-argument calls keep working (the new arguments have defaults).
-- ---------------------------------------------------------------------
drop function if exists public.admin_update_order(uuid, text, text, text);
create or replace function public.admin_update_order(
  p_order_id uuid,
  p_status text,
  p_payment_status text,
  p_note text default null,
  p_courier text default null,
  p_tracking_number text default null,
  p_restock boolean default true,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders%rowtype;
  v_line record;
  v_after integer;
  v_closing boolean;
  v_tracking_changed boolean := false;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if p_status not in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned') then
    raise exception 'INVALID_STATUS';
  end if;
  if p_payment_status not in ('unpaid', 'awaiting_verification', 'paid', 'refunded', 'failed') then
    raise exception 'INVALID_PAYMENT_STATUS';
  end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;

  if o.status = 'cancelled' and p_status <> 'cancelled' then raise exception 'ORDER_CANCELLED'; end if;
  if o.status = 'returned' and p_status <> 'returned' then raise exception 'ORDER_RETURNED'; end if;
  if p_status = 'cancelled' and o.status = 'delivered' then raise exception 'USE_RETURN'; end if;
  if p_status = 'returned' and o.status not in ('shipped', 'delivered', 'returned') then raise exception 'INVALID_TRANSITION'; end if;

  v_closing := p_status in ('cancelled', 'returned') and o.status is distinct from p_status;

  if v_closing and not o.stock_restored then
    for v_line in
      select oi.product_id, oi.variant_id, oi.quantity from public.order_items oi
      where oi.order_id = o.id and oi.product_id is not null
      order by oi.product_id, oi.variant_id nulls first
    loop
      -- Units sold always go back; stock goes back for cancellations, and for
      -- returns only when the item can be resold (p_restock).
      update public.products set units_sold = greatest(units_sold - v_line.quantity, 0) where id = v_line.product_id;
      if p_status = 'cancelled' or coalesce(p_restock, true) then
        if v_line.variant_id is not null and exists (select 1 from public.product_variants where id = v_line.variant_id) then
          update public.product_variants set stock = stock + v_line.quantity where id = v_line.variant_id returning stock into v_after;
        else
          update public.products set stock = stock + v_line.quantity where id = v_line.product_id returning stock into v_after;
        end if;
        insert into public.stock_movements (product_id, variant_id, change, stock_after, reason, order_id, created_by, note)
        values (v_line.product_id, v_line.variant_id, v_line.quantity, v_after,
                case when p_status = 'cancelled' then 'cancel' else 'return' end, o.id, auth.uid(), nullif(trim(p_reason), ''));
      end if;
    end loop;
    if p_status = 'cancelled' then
      update public.coupons c set times_used = greatest(c.times_used - 1, 0) where c.id = o.coupon_id;
    end if;
    update public.orders
       set stock_restored = true, cancel_reason = coalesce(nullif(trim(p_reason), ''), cancel_reason)
     where id = o.id;
  end if;

  if p_courier is not null and nullif(trim(p_courier), '') is distinct from o.courier then
    update public.orders set courier = nullif(trim(p_courier), '') where id = o.id;
    v_tracking_changed := true;
  end if;
  if p_tracking_number is not null and nullif(trim(p_tracking_number), '') is distinct from o.tracking_number then
    update public.orders set tracking_number = nullif(trim(p_tracking_number), '') where id = o.id;
    v_tracking_changed := true;
  end if;

  if o.status is distinct from p_status or o.payment_status is distinct from p_payment_status
     or nullif(trim(p_note), '') is not null or v_tracking_changed then
    update public.orders set status = p_status, payment_status = p_payment_status where id = o.id;
    insert into public.order_status_history (order_id, status, payment_status, note, changed_by)
    values (o.id, p_status, p_payment_status,
            coalesce(nullif(trim(p_note), ''), case when v_tracking_changed then 'Delivery tracking updated' end),
            auth.uid());
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 9c. admin_set_stock: the one way admins change stock (logged)
-- ---------------------------------------------------------------------
create or replace function public.admin_set_stock(
  p_product_id uuid,
  p_variant_id uuid,
  p_stock integer,
  p_note text default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old integer;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_stock is null or p_stock < 0 or p_stock > 1000000 then raise exception 'INVALID_STOCK'; end if;

  perform 1 from public.products where id = p_product_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;

  if p_variant_id is null then
    if exists (select 1 from public.product_variants where product_id = p_product_id and is_active) then
      raise exception 'VARIANT_STOCK';
    end if;
    select stock into v_old from public.products where id = p_product_id;
    update public.products set stock = p_stock where id = p_product_id;
  else
    select stock into v_old from public.product_variants
     where id = p_variant_id and product_id = p_product_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    update public.product_variants set stock = p_stock where id = p_variant_id;
  end if;

  if v_old is distinct from p_stock then
    insert into public.stock_movements (product_id, variant_id, change, stock_after, reason, note, created_by)
    values (p_product_id, p_variant_id, p_stock - v_old, p_stock, 'admin_set', nullif(trim(p_note), ''), auth.uid());
  end if;
  return p_stock;
end;
$$;

-- ---------------------------------------------------------------------
-- 9d. track_order: adds courier, tracking number and variant names
-- ---------------------------------------------------------------------
create or replace function public.track_order(p_order_number text, p_phone text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  o public.orders%rowtype;
begin
  select * into o from public.orders
  where order_number = upper(trim(p_order_number)) and phone = p_phone;
  if not found then return null; end if;

  return jsonb_build_object(
    'order_number', o.order_number,
    'created_at', o.created_at,
    'status', o.status,
    'payment_status', o.payment_status,
    'payment_method', o.payment_method,
    'city', o.city,
    'total', o.total,
    'courier', o.courier,
    'tracking_number', o.tracking_number,
    'first_name', split_part(o.customer_name, ' ', 1),
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', product_name || coalesce(' (' || variant_name || ')', ''), 'quantity', quantity) order by product_name), '[]'::jsonb)
      from public.order_items where order_id = o.id
    ),
    'history', (
      select coalesce(jsonb_agg(jsonb_build_object('status', status, 'created_at', created_at) order by created_at), '[]'::jsonb)
      from public.order_status_history where order_id = o.id
    )
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 9e. Dashboard: returned orders never count as revenue
-- ---------------------------------------------------------------------
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'total_orders',     (select count(*) from public.orders),
    'total_products',   (select count(*) from public.products where status <> 'archived'),
    'active_products',  (select count(*) from public.products where status = 'active'),
    'draft_products',   (select count(*) from public.products where status = 'draft'),
    'total_customers',  (select count(*) from public.profiles),
    'total_sales',      (select coalesce(sum(total), 0) from public.orders
                          where status not in ('cancelled', 'returned') and (payment_status = 'paid' or status = 'delivered')),
    'pending_orders',   (select count(*) from public.orders where status = 'pending'),
    'completed_orders', (select count(*) from public.orders where status = 'delivered'),
    'cancelled_orders', (select count(*) from public.orders where status = 'cancelled'),
    'returned_orders',  (select count(*) from public.orders where status = 'returned'),
    'awaiting_payment', (select count(*) from public.orders where payment_status = 'awaiting_verification' and status not in ('cancelled', 'returned')),
    'low_stock',        (select count(*) from public.products where status = 'active' and stock <= low_stock_threshold),
    'out_of_stock',     (select count(*) from public.products where status = 'active' and stock = 0)
  );
end;
$$;

create or replace function public.admin_sales_series(p_days integer default 30)
returns table (day date, orders bigint, revenue numeric)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return query
  select d::date as day,
         count(o.id) as orders,
         coalesce(sum(o.total) filter (where o.status not in ('cancelled', 'returned')), 0) as revenue
  from generate_series(
         (now() at time zone 'Asia/Karachi')::date - (greatest(p_days, 1) - 1),
         (now() at time zone 'Asia/Karachi')::date,
         interval '1 day'
       ) d
  left join public.orders o
    on (o.created_at at time zone 'Asia/Karachi')::date = d::date
  group by d
  order by d;
end;
$$;

-- ---------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------
revoke all on function public.sync_product_stock_from_variants() from public, anon, authenticated;
revoke all on function public.products_publish_guard() from public, anon, authenticated;
revoke all on function public.create_order(text, uuid, jsonb, jsonb, text, text) from public, anon, authenticated;
revoke all on function public.track_order(text, text) from public, anon, authenticated;
revoke all on function public.admin_update_order(uuid, text, text, text, text, text, boolean, text) from public, anon;
revoke all on function public.admin_set_stock(uuid, uuid, integer, text) from public, anon;
revoke all on function public.admin_dashboard_stats() from public, anon;
revoke all on function public.admin_sales_series(integer) from public, anon;

grant execute on function public.create_order(text, uuid, jsonb, jsonb, text, text) to service_role;
grant execute on function public.track_order(text, text) to service_role;
grant execute on function public.admin_update_order(uuid, text, text, text, text, text, boolean, text) to authenticated;
grant execute on function public.admin_set_stock(uuid, uuid, integer, text) to authenticated;
grant execute on function public.admin_dashboard_stats() to authenticated;
grant execute on function public.admin_sales_series(integer) to authenticated;

reset search_path;
