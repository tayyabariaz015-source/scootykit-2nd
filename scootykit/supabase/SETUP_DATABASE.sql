-- SCOOTYKIT: FRESH Supabase project only. Do not run on an existing application schema.
-- Generated from the corrected canonical migrations and seed. Run all at once.
-- No credentials, no destructive reset, no database-level revokes.
BEGIN;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('categories', 'products', 'product_images', 'product_specifications', 'product_sourcing', 'profiles', 'addresses', 'admin_users', 'store_settings', 'delivery_zones', 'coupons', 'orders', 'order_items', 'order_status_history', 'coupon_redemptions', 'carts', 'cart_items', 'wishlists', 'reviews', 'newsletter_subscribers', 'contact_messages', 'rate_limits')) THEN
    RAISE EXCEPTION 'STOP: existing ScootyKit tables found. Review the database before applying changes.';
  END IF;
END $$;

-- SOURCE: 20261119000001_schema.sql
-- =====================================================================
-- ScootyKit — core schema
-- Money is stored as numeric(12,2) in PKR. Never use float for money.
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;
-- Supabase often installs pg_trgm in the extensions schema.
set search_path = public, extensions, pg_catalog;

-- ---------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. Categories
-- ---------------------------------------------------------------------
create table public.categories (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(name) between 2 and 80),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description      text not null default '' check (char_length(description) <= 1000),
  image_url        text,
  icon             text not null default 'package',
  sort_order       integer not null default 0,
  is_visible       boolean not null default true,
  seo_title        text check (char_length(seo_title) <= 70),
  seo_description  text check (char_length(seo_description) <= 170),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index categories_visible_sort_idx on public.categories (is_visible, sort_order);
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 2. Products
-- ---------------------------------------------------------------------
create table public.products (
  id                   uuid primary key default gen_random_uuid(),
  category_id          uuid references public.categories(id) on delete set null,
  name                 text not null check (char_length(name) between 2 and 160),
  slug                 text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sku                  text unique check (sku is null or char_length(sku) between 1 and 64),
  short_description    text not null default '' check (char_length(short_description) <= 300),
  description          text not null default '' check (char_length(description) <= 10000),
  features             text[] not null default '{}',
  price                numeric(12,2) not null default 0 check (price >= 0),
  sale_price           numeric(12,2) check (sale_price is null or sale_price >= 0),
  -- What the customer actually pays; used for price filters/sorting.
  effective_price      numeric(12,2) generated always as (coalesce(sale_price, price)) stored,
  stock                integer not null default 0 check (stock >= 0),
  low_stock_threshold  integer not null default 5 check (low_stock_threshold >= 0),
  status               text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  is_featured          boolean not null default false,
  -- Real units sold in non-cancelled orders. Maintained only by order functions.
  units_sold           integer not null default 0 check (units_sold >= 0),
  seo_title            text check (char_length(seo_title) <= 70),
  seo_description      text check (char_length(seo_description) <= 170),
  published_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint products_sale_below_price check (sale_price is null or sale_price < price),
  -- An active product must have a real selling price.
  constraint products_active_has_price check (status <> 'active' or price > 0)
);
create index products_category_idx on public.products (category_id);
create index products_status_created_idx on public.products (status, created_at desc);
create index products_featured_idx on public.products (is_featured) where is_featured;
create index products_units_sold_idx on public.products (units_sold desc);
create index products_effective_price_idx on public.products (effective_price);
create index products_name_trgm_idx on public.products using gin (name gin_trgm_ops);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

create or replace function public.products_set_published_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'active' and new.published_at is null then
    new.published_at = now();
  end if;
  return new;
end;
$$;
create trigger products_published_at before insert or update on public.products
  for each row execute function public.products_set_published_at();

-- ---------------------------------------------------------------------
-- 3. Product images
-- ---------------------------------------------------------------------
create table public.product_images (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products(id) on delete cascade,
  url           text not null,
  storage_path  text,
  alt           text not null default '',
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- ---------------------------------------------------------------------
-- 4. Product specifications
-- ---------------------------------------------------------------------
create table public.product_specifications (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  label       text not null check (char_length(label) between 1 and 80),
  value       text not null check (char_length(value) between 1 and 300),
  sort_order  integer not null default 0
);
create index product_specs_product_idx on public.product_specifications (product_id, sort_order);

-- Private sourcing data (cost price, supplier links). Admin-only via RLS.
create table public.product_sourcing (
  product_id           uuid primary key references public.products(id) on delete cascade,
  supplier_name        text,
  supplier_url         text,
  supplier_image_urls  text[] not null default '{}',
  cost_price           numeric(12,2) check (cost_price is null or cost_price >= 0),
  notes                text,
  imported_at          timestamptz,
  updated_at           timestamptz not null default now()
);
create trigger product_sourcing_updated_at before update on public.product_sourcing
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 5. Customer profiles
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '' check (char_length(full_name) <= 120),
  phone       text check (phone is null or phone ~ '^03[0-9]{9}$'),
  email       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text := nullif(new.raw_user_meta_data ->> 'phone', '');
begin
  if v_phone is not null and v_phone !~ '^03[0-9]{9}$' then
    v_phone := null;
  end if;
  insert into public.profiles (id, full_name, phone, email)
  values (
    new.id,
    coalesce(left(new.raw_user_meta_data ->> 'full_name', 120), ''),
    v_phone,
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 6. Addresses
-- ---------------------------------------------------------------------
create table public.addresses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  label         text not null default 'Home' check (char_length(label) <= 40),
  full_name     text not null check (char_length(full_name) between 2 and 120),
  phone         text not null check (phone ~ '^03[0-9]{9}$'),
  province      text not null,
  city          text not null check (char_length(city) between 2 and 80),
  address_line  text not null check (char_length(address_line) between 8 and 400),
  is_default    boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);
create unique index addresses_one_default_idx on public.addresses (user_id) where is_default;
create trigger addresses_updated_at before update on public.addresses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 15. Admin users / roles
-- Rows are inserted manually (SQL editor) — never from the app.
-- ---------------------------------------------------------------------
create table public.admin_users (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  role        text not null default 'admin' check (role in ('owner', 'admin', 'staff')),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 16. Store settings (single row)
-- ---------------------------------------------------------------------
create table public.store_settings (
  id                        integer primary key default 1 check (id = 1),
  store_name                text not null default 'ScootyKit',
  tagline                   text not null default 'Everything Your Scooty Needs.',
  announcement_text         text check (char_length(announcement_text) <= 160),
  announcement_link         text,
  announcement_active       boolean not null default false,
  contact_email             text,
  contact_phone             text,
  whatsapp_number           text,
  business_address          text,
  business_hours            text,
  -- Bank transfer details shown at checkout once configured.
  bank_transfer_enabled     boolean not null default false,
  bank_name                 text,
  bank_account_title        text,
  bank_account_number       text,
  bank_iban                 text,
  bank_instructions         text,
  cod_enabled               boolean not null default true,
  -- Delivery: null threshold = no free-delivery offer.
  free_delivery_threshold   numeric(12,2) check (free_delivery_threshold is null or free_delivery_threshold > 0),
  delivery_estimate_text    text,
  hero_image_url            text,
  social_facebook           text,
  social_instagram          text,
  social_tiktok             text,
  updated_at                timestamptz not null default now()
);
create trigger store_settings_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 17. Delivery zones / charges
-- Resolution order: city match → province match → nationwide default.
-- ---------------------------------------------------------------------
create table public.delivery_zones (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 80),
  province    text,
  city        text,
  charge      numeric(12,2) not null check (charge >= 0),
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint delivery_zone_city_needs_province check (city is null or province is not null)
);
create unique index delivery_zones_scope_idx
  on public.delivery_zones (coalesce(lower(province), ''), coalesce(lower(city), ''));
create trigger delivery_zones_updated_at before update on public.delivery_zones
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 13. Coupons
-- ---------------------------------------------------------------------
create table public.coupons (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique check (code ~ '^[A-Z0-9_-]{3,32}$'),
  description         text,
  discount_type       text not null check (discount_type in ('percent', 'fixed')),
  discount_value      numeric(12,2) not null check (discount_value > 0),
  min_order_amount    numeric(12,2) not null default 0 check (min_order_amount >= 0),
  max_discount        numeric(12,2) check (max_discount is null or max_discount > 0),
  starts_at           timestamptz,
  expires_at          timestamptz,
  usage_limit         integer check (usage_limit is null or usage_limit > 0),
  per_customer_limit  integer check (per_customer_limit is null or per_customer_limit > 0),
  times_used          integer not null default 0 check (times_used >= 0),
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint coupons_percent_range check (discount_type <> 'percent' or discount_value <= 100),
  constraint coupons_dates check (starts_at is null or expires_at is null or starts_at < expires_at)
);
create trigger coupons_updated_at before update on public.coupons
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 7. Orders
-- ---------------------------------------------------------------------
create table public.orders (
  id                 uuid primary key default gen_random_uuid(),
  order_number       text not null unique,
  -- Secret used in the confirmation URL. Knowing the order number alone is not enough.
  access_token       uuid not null default gen_random_uuid(),
  idempotency_key    text not null unique check (char_length(idempotency_key) between 16 and 100),
  request_hash       text not null,
  user_id            uuid references auth.users(id) on delete set null,
  customer_name      text not null check (char_length(customer_name) between 2 and 120),
  phone              text not null check (phone ~ '^03[0-9]{9}$'),
  email              text,
  province           text not null,
  city               text not null,
  address            text not null check (char_length(address) between 8 and 400),
  notes              text check (char_length(notes) <= 500),
  payment_method     text not null check (payment_method in ('cod', 'bank_transfer')),
  payment_status     text not null check (payment_status in ('unpaid', 'awaiting_verification', 'paid', 'refunded', 'failed')),
  payment_reference  text check (char_length(payment_reference) <= 120),
  status             text not null default 'pending' check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  subtotal           numeric(12,2) not null check (subtotal >= 0),
  delivery_charge    numeric(12,2) not null check (delivery_charge >= 0),
  discount           numeric(12,2) not null default 0 check (discount >= 0),
  total              numeric(12,2) not null check (total >= 0),
  coupon_id          uuid references public.coupons(id) on delete set null,
  coupon_code        text,
  stock_restored     boolean not null default false,
  admin_notes        text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_phone_idx on public.orders (phone);
create index orders_created_idx on public.orders (created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 8. Order items — price snapshots survive product edits/deletes
-- ---------------------------------------------------------------------
create table public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders(id) on delete cascade,
  product_id    uuid references public.products(id) on delete set null,
  product_name  text not null,
  product_slug  text,
  sku           text,
  image_url     text,
  unit_price    numeric(12,2) not null check (unit_price >= 0),
  quantity      integer not null check (quantity > 0),
  line_total    numeric(12,2) not null check (line_total >= 0)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

-- ---------------------------------------------------------------------
-- 19. Order status history
-- ---------------------------------------------------------------------
create table public.order_status_history (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders(id) on delete cascade,
  status          text not null,
  payment_status  text not null,
  note            text,
  changed_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at);

-- ---------------------------------------------------------------------
-- 14. Coupon redemptions
-- ---------------------------------------------------------------------
create table public.coupon_redemptions (
  id          uuid primary key default gen_random_uuid(),
  coupon_id   uuid not null references public.coupons(id) on delete cascade,
  order_id    uuid not null unique references public.orders(id) on delete cascade,
  phone       text not null,
  user_id     uuid references auth.users(id) on delete set null,
  amount      numeric(12,2) not null check (amount >= 0),
  created_at  timestamptz not null default now()
);
create index coupon_redemptions_coupon_phone_idx on public.coupon_redemptions (coupon_id, phone);

-- ---------------------------------------------------------------------
-- 9–10. Carts (authenticated users; guests use localStorage)
-- ---------------------------------------------------------------------
create table public.carts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger carts_updated_at before update on public.carts
  for each row execute function public.set_updated_at();

create table public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  cart_id     uuid not null references public.carts(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete cascade,
  quantity    integer not null check (quantity between 1 and 50),
  created_at  timestamptz not null default now(),
  unique (cart_id, product_id)
);

-- ---------------------------------------------------------------------
-- 11. Wishlists
-- ---------------------------------------------------------------------
create table public.wishlists (
  user_id     uuid not null references auth.users(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- ---------------------------------------------------------------------
-- 12. Reviews — verified buyers only, published after admin approval
-- ---------------------------------------------------------------------
create table public.reviews (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products(id) on delete cascade,
  user_id      uuid references auth.users(id) on delete set null,
  order_id     uuid references public.orders(id) on delete set null,
  author_name  text not null check (char_length(author_name) between 2 and 80),
  rating       smallint not null check (rating between 1 and 5),
  title        text check (char_length(title) <= 120),
  body         text not null check (char_length(body) between 10 and 2000),
  is_approved  boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (product_id, user_id)
);
create index reviews_product_approved_idx on public.reviews (product_id, is_approved, created_at desc);

-- ---------------------------------------------------------------------
-- 18. Newsletter subscribers
-- ---------------------------------------------------------------------
create table public.newsletter_subscribers (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status      text not null default 'subscribed' check (status in ('subscribed', 'unsubscribed')),
  source      text,
  created_at  timestamptz not null default now()
);

-- Contact form messages
create table public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 120),
  email       text,
  phone       text,
  subject     text check (char_length(subject) <= 160),
  message     text not null check (char_length(message) between 10 and 3000),
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Fixed-window rate limiting (used by server actions via service role)
create table public.rate_limits (
  key           text primary key,
  window_start  timestamptz not null default now(),
  count         integer not null default 0
);

reset search_path;


-- SOURCE: 20261119000002_security.sql
-- =====================================================================
-- ScootyKit — Row Level Security, roles and storage
-- =====================================================================

-- Admin check used by every policy. SECURITY DEFINER so it can read admin_users
-- even though normal users have no access to that table.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- Enable RLS everywhere
alter table public.categories             enable row level security;
alter table public.products               enable row level security;
alter table public.product_images         enable row level security;
alter table public.product_specifications enable row level security;
alter table public.product_sourcing       enable row level security;
alter table public.profiles               enable row level security;
alter table public.addresses              enable row level security;
alter table public.admin_users            enable row level security;
alter table public.store_settings         enable row level security;
alter table public.delivery_zones         enable row level security;
alter table public.coupons                enable row level security;
alter table public.orders                 enable row level security;
alter table public.order_items            enable row level security;
alter table public.order_status_history   enable row level security;
alter table public.coupon_redemptions     enable row level security;
alter table public.carts                  enable row level security;
alter table public.cart_items             enable row level security;
alter table public.wishlists              enable row level security;
alter table public.reviews                enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.contact_messages       enable row level security;
alter table public.rate_limits            enable row level security;

-- ---------------- Catalog (public read of published data) ----------------
create policy "categories: public read visible" on public.categories
  for select using (is_visible or public.is_admin());
create policy "categories: admin write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

create policy "products: public read active" on public.products
  for select using (status = 'active' or public.is_admin());
create policy "products: admin write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

create policy "product_images: public read" on public.product_images
  for select using (
    public.is_admin() or exists (
      select 1 from public.products p where p.id = product_id and p.status = 'active'
    )
  );
create policy "product_images: admin write" on public.product_images
  for all using (public.is_admin()) with check (public.is_admin());

create policy "product_specs: public read" on public.product_specifications
  for select using (
    public.is_admin() or exists (
      select 1 from public.products p where p.id = product_id and p.status = 'active'
    )
  );
create policy "product_specs: admin write" on public.product_specifications
  for all using (public.is_admin()) with check (public.is_admin());

create policy "product_sourcing: admin only" on public.product_sourcing
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------- Customers ----------------
create policy "profiles: read own or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles: update own" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

create policy "addresses: own" on public.addresses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "addresses: admin read" on public.addresses
  for select using (public.is_admin());

create policy "admin_users: read own" on public.admin_users
  for select using (user_id = auth.uid());
-- No insert/update/delete policies: admin roles are managed in SQL only.

-- ---------------- Settings ----------------
create policy "store_settings: public read" on public.store_settings
  for select using (true);
create policy "store_settings: admin update" on public.store_settings
  for update using (public.is_admin()) with check (public.is_admin());

create policy "delivery_zones: public read active" on public.delivery_zones
  for select using (is_active or public.is_admin());
create policy "delivery_zones: admin write" on public.delivery_zones
  for all using (public.is_admin()) with check (public.is_admin());

create policy "coupons: admin only" on public.coupons
  for all using (public.is_admin()) with check (public.is_admin());
create policy "coupon_redemptions: admin read" on public.coupon_redemptions
  for select using (public.is_admin());

-- ---------------- Orders ----------------
-- Orders are created ONLY through public.create_order() (service role).
-- Customers can read their own; admins read everything and change status via functions.
create policy "orders: read own or admin" on public.orders
  for select using (user_id = auth.uid() or public.is_admin());
create policy "orders: admin update" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

create policy "order_items: read via order" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())
    )
  );

create policy "order_status_history: read via order" on public.order_status_history
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())
    )
  );

-- ---------------- Carts & wishlists ----------------
create policy "carts: own" on public.carts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "cart_items: own" on public.cart_items
  for all using (
    exists (select 1 from public.carts c where c.id = cart_id and c.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.carts c where c.id = cart_id and c.user_id = auth.uid())
  );

create policy "wishlists: own" on public.wishlists
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------- Reviews ----------------
create policy "reviews: read approved, own, or admin" on public.reviews
  for select using (is_approved or user_id = auth.uid() or public.is_admin());
create policy "reviews: admin update" on public.reviews
  for update using (public.is_admin()) with check (public.is_admin());
create policy "reviews: admin delete" on public.reviews
  for delete using (public.is_admin());
-- Inserts go through public.submit_review() which verifies a delivered purchase.

-- ---------------- Newsletter / contact ----------------
create policy "newsletter: admin manage" on public.newsletter_subscribers
  for all using (public.is_admin()) with check (public.is_admin());
create policy "contact_messages: admin manage" on public.contact_messages
  for all using (public.is_admin()) with check (public.is_admin());

-- rate_limits: no policies → only service_role can touch it.

-- =====================================================================
-- Storage: public product/category images, admin-only writes,
-- 5 MB limit and image MIME types enforced by the bucket itself.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "product-images: public read" on storage.objects
  for select using (bucket_id = 'product-images');
create policy "product-images: admin insert" on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_admin());
create policy "product-images: admin update" on storage.objects
  for update using (bucket_id = 'product-images' and public.is_admin());
create policy "product-images: admin delete" on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_admin());


-- SOURCE: 20261119000003_functions.sql
-- =====================================================================
-- ScootyKit — business functions
-- All money maths happens here, server-side, from database prices.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Rate limiting (fixed window). Called by server actions via service role.
-- ---------------------------------------------------------------------
create or replace function public.check_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  insert into public.rate_limits as rl (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update
    set count = case
                  when rl.window_start < now() - make_interval(secs => p_window_seconds) then 1
                  else rl.count + 1
                end,
        window_start = case
                  when rl.window_start < now() - make_interval(secs => p_window_seconds) then now()
                  else rl.window_start
                end
  returning count into v_count;

  -- Opportunistic cleanup of stale keys
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return v_count <= p_max;
end;
$$;

-- ---------------------------------------------------------------------
-- Delivery charge resolution: city → province → nationwide default.
-- Returns NULL when nothing is configured (checkout must refuse).
-- ---------------------------------------------------------------------
create or replace function public.resolve_delivery_charge(p_province text, p_city text, p_subtotal numeric)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_charge numeric(12,2);
  v_threshold numeric(12,2);
begin
  select free_delivery_threshold into v_threshold from public.store_settings where id = 1;
  if v_threshold is not null and p_subtotal >= v_threshold then
    return 0;
  end if;

  select charge into v_charge
  from public.delivery_zones
  where is_active
    and (
      (city is not null and lower(city) = lower(trim(p_city)) and lower(province) = lower(trim(p_province)))
      or (city is null and province is not null and lower(province) = lower(trim(p_province)))
      or (city is null and province is null)
    )
  order by (city is not null) desc, (province is not null) desc
  limit 1;

  return v_charge;
end;
$$;

-- ---------------------------------------------------------------------
-- Coupon evaluation (no side effects).
-- ---------------------------------------------------------------------
create or replace function public.evaluate_coupon(p_code text, p_subtotal numeric, p_phone text)
returns table (coupon_id uuid, code text, discount numeric, error text)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  c public.coupons%rowtype;
  v_discount numeric(12,2);
  v_customer_uses integer;
begin
  select * into c from public.coupons where public.coupons.code = upper(trim(p_code));
  if not found or not c.is_active then
    return query select null::uuid, null::text, 0::numeric, 'INVALID'::text; return;
  end if;
  if c.starts_at is not null and now() < c.starts_at then
    return query select null::uuid, null::text, 0::numeric, 'NOT_STARTED'::text; return;
  end if;
  if c.expires_at is not null and now() > c.expires_at then
    return query select null::uuid, null::text, 0::numeric, 'EXPIRED'::text; return;
  end if;
  if c.usage_limit is not null and c.times_used >= c.usage_limit then
    return query select null::uuid, null::text, 0::numeric, 'USAGE_LIMIT'::text; return;
  end if;
  if p_subtotal < c.min_order_amount then
    return query select null::uuid, null::text, c.min_order_amount, 'MIN_ORDER'::text; return;
  end if;
  if c.per_customer_limit is not null and p_phone is not null then
    select count(*) into v_customer_uses
    from public.coupon_redemptions r
    join public.orders o on o.id = r.order_id
    where r.coupon_id = c.id and r.phone = p_phone and o.status <> 'cancelled';
    if v_customer_uses >= c.per_customer_limit then
      return query select null::uuid, null::text, 0::numeric, 'CUSTOMER_LIMIT'::text; return;
    end if;
  end if;

  if c.discount_type = 'percent' then
    v_discount := round(p_subtotal * c.discount_value / 100, 0);
  else
    v_discount := c.discount_value;
  end if;
  if c.max_discount is not null then
    v_discount := least(v_discount, c.max_discount);
  end if;
  v_discount := least(v_discount, p_subtotal);

  return query select c.id, c.code, v_discount, null::text;
end;
$$;

-- ---------------------------------------------------------------------
-- Order number: SK-YYMMDD-XXXXX (unambiguous alphabet, Pakistan date)
-- ---------------------------------------------------------------------
create or replace function public.generate_order_number()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_suffix text;
  v_number text;
  i integer;
begin
  loop
    v_suffix := '';
    for i in 1..5 loop
      v_suffix := v_suffix || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    v_number := 'SK-' || to_char(now() at time zone 'Asia/Karachi', 'YYMMDD') || '-' || v_suffix;
    exit when not exists (select 1 from public.orders where order_number = v_number);
  end loop;
  return v_number;
end;
$$;

-- ---------------------------------------------------------------------
-- Atomic order creation. Everything (stock check, price lookup, delivery,
-- coupon, stock decrement) happens in ONE transaction. Frontend prices are ignored.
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
  v_phone         text := p_customer ->> 'phone';
  v_province      text := trim(p_customer ->> 'province');
  v_city          text := trim(p_customer ->> 'city');
begin
  if p_idempotency_key is null or char_length(p_idempotency_key) not between 16 and 100 then
    raise exception 'INVALID_REQUEST';
  end if;

  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'EMPTY_CART';
  end if;
  if jsonb_array_length(p_items) = 0 then raise exception 'EMPTY_CART'; end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'TOO_MANY_ITEMS'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) is distinct from 'object'
      or coalesce(e->>'quantity','') !~ '^(?:[1-9]|[1-4][0-9]|50)$'
      or coalesce(e->>'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
    raise exception 'INVALID_QUANTITY';
  end if;
  if p_customer is null or jsonb_typeof(p_customer) is distinct from 'object' then
    raise exception 'INVALID_REQUEST';
  end if;
  select jsonb_agg(to_jsonb(x) order by x.product_id) into v_normal_items
  from (select (e->>'product_id')::uuid as product_id, sum((e->>'quantity')::int) as quantity
        from jsonb_array_elements(p_items) e group by 1) x;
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
    return jsonb_build_object(
      'order_number', v_existing.order_number,
      'access_token', v_existing.access_token,
      'duplicate', true
    );
  end if;

  select * into s from public.store_settings where id = 1;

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

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'TOO_MANY_ITEMS';
  end if;

  -- Lock products in a stable order to avoid deadlocks.
  for v_item in
    select (e ->> 'product_id')::uuid as product_id,
           sum((e ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e
    group by 1
    order by 1
  loop
    if v_item.quantity is null or v_item.quantity < 1 or v_item.quantity > 50 then
      raise exception 'INVALID_QUANTITY';
    end if;

    select p.id, p.name, p.slug, p.sku, p.price, p.sale_price, p.stock, p.status,
           (select pi.url from public.product_images pi
             where pi.product_id = p.id order by pi.sort_order, pi.created_at limit 1) as image_url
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
    if v_product.stock < v_item.quantity then
      raise exception 'OUT_OF_STOCK:%', v_product.name;
    end if;

    v_unit := coalesce(v_product.sale_price, v_product.price);
    v_subtotal := v_subtotal + v_unit * v_item.quantity;
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id,
      'product_name', v_product.name,
      'product_slug', v_product.slug,
      'sku', v_product.sku,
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
    -- Lock coupon row so usage limits hold under concurrency.
    perform 1 from public.coupons where code = upper(trim(p_coupon_code)) for update;
    select * into v_coupon from public.evaluate_coupon(p_coupon_code, v_subtotal, v_phone);
    if v_coupon.error is not null then
      raise exception 'COUPON_%', v_coupon.error;
    end if;
    v_coupon_id := v_coupon.coupon_id;
    v_coupon_code := v_coupon.code;
    v_discount := v_coupon.discount;
  end if;

  -- Serialize order number allocation (random suffix retained for tracking format).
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
      order_id, product_id, product_name, product_slug, sku, image_url, unit_price, quantity, line_total
    ) values (
      v_order_id,
      (v_line ->> 'product_id')::uuid,
      v_line ->> 'product_name',
      v_line ->> 'product_slug',
      v_line ->> 'sku',
      v_line ->> 'image_url',
      (v_line ->> 'unit_price')::numeric,
      (v_line ->> 'quantity')::integer,
      (v_line ->> 'line_total')::numeric
    );

    update public.products
       set stock = stock - (v_line ->> 'quantity')::integer,
           units_sold = units_sold + (v_line ->> 'quantity')::integer
     where id = (v_line ->> 'product_id')::uuid;
  end loop;

  if v_coupon_id is not null then
    insert into public.coupon_redemptions (coupon_id, order_id, phone, user_id, amount)
    values (v_coupon_id, v_order_id, v_phone, p_user_id, v_discount);
    update public.coupons set times_used = times_used + 1 where id = v_coupon_id;
  end if;

  insert into public.order_status_history (order_id, status, payment_status, note)
  values (v_order_id, 'pending', v_payment_status, 'Order placed');

  -- Signed-in customers: clear their server cart.
  if p_user_id is not null then
    delete from public.cart_items ci using public.carts c
     where ci.cart_id = c.id and c.user_id = p_user_id;
  end if;

  return jsonb_build_object(
    'order_number', v_order_number,
    'access_token', v_token,
    'duplicate', false
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Secure order tracking: requires order number AND the phone used at checkout.
-- Returns no street address.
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

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'order_number', o.order_number,
    'created_at', o.created_at,
    'status', o.status,
    'payment_status', o.payment_status,
    'payment_method', o.payment_method,
    'city', o.city,
    'total', o.total,
    'first_name', split_part(o.customer_name, ' ', 1),
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object('name', product_name, 'quantity', quantity) order by product_name), '[]'::jsonb)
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
-- Admin: change order / payment status (restores stock on cancellation)
-- ---------------------------------------------------------------------
create or replace function public.admin_update_order(
  p_order_id uuid,
  p_status text,
  p_payment_status text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders%rowtype;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if p_status not in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') then
    raise exception 'INVALID_STATUS';
  end if;
  if p_payment_status not in ('unpaid', 'awaiting_verification', 'paid', 'refunded', 'failed') then
    raise exception 'INVALID_PAYMENT_STATUS';
  end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if o.status = 'cancelled' and p_status <> 'cancelled' then
    raise exception 'ORDER_CANCELLED';
  end if;

  if p_status = 'cancelled' and not o.stock_restored then
    update public.products p
       set stock = p.stock + oi.quantity,
           units_sold = greatest(p.units_sold - oi.quantity, 0)
      from public.order_items oi
     where oi.order_id = o.id and oi.product_id = p.id;
    update public.coupons c set times_used = greatest(c.times_used - 1, 0)
     where c.id = o.coupon_id;
    update public.orders set stock_restored = true where id = o.id;
  end if;

  if o.status is distinct from p_status or o.payment_status is distinct from p_payment_status or p_note is not null then
    update public.orders
       set status = p_status, payment_status = p_payment_status
     where id = o.id;
    insert into public.order_status_history (order_id, status, payment_status, note, changed_by)
    values (o.id, p_status, p_payment_status, nullif(trim(p_note), ''), auth.uid());
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Admin: dashboard metrics (always real numbers, zero when empty)
-- "Sales" = non-cancelled orders that are paid or delivered.
-- ---------------------------------------------------------------------
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  return jsonb_build_object(
    'total_orders',     (select count(*) from public.orders),
    'total_products',   (select count(*) from public.products where status <> 'archived'),
    'active_products',  (select count(*) from public.products where status = 'active'),
    'total_customers',  (select count(*) from public.profiles),
    'total_sales',      (select coalesce(sum(total), 0) from public.orders
                          where status <> 'cancelled' and (payment_status = 'paid' or status = 'delivered')),
    'pending_orders',   (select count(*) from public.orders where status = 'pending'),
    'completed_orders', (select count(*) from public.orders where status = 'delivered'),
    'cancelled_orders', (select count(*) from public.orders where status = 'cancelled'),
    'awaiting_payment', (select count(*) from public.orders where payment_status = 'awaiting_verification' and status <> 'cancelled'),
    'low_stock',        (select count(*) from public.products where status = 'active' and stock <= low_stock_threshold)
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
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  return query
  select d::date as day,
         count(o.id) as orders,
         coalesce(sum(o.total) filter (where o.status <> 'cancelled'), 0) as revenue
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
-- Reviews: only customers with a delivered order containing the product.
-- ---------------------------------------------------------------------
create or replace function public.submit_review(
  p_product_id uuid,
  p_rating integer,
  p_title text,
  p_body text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_order_id uuid;
  v_name text;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select o.id into v_order_id
  from public.orders o
  join public.order_items oi on oi.order_id = o.id
  where o.user_id = v_uid and o.status = 'delivered' and oi.product_id = p_product_id
  order by o.created_at desc
  limit 1;

  if v_order_id is null then
    raise exception 'NOT_VERIFIED_BUYER';
  end if;

  select coalesce(nullif(split_part(full_name, ' ', 1), ''), 'Customer') into v_name
  from public.profiles where id = v_uid;

  insert into public.reviews (product_id, user_id, order_id, author_name, rating, title, body)
  values (p_product_id, v_uid, v_order_id, coalesce(v_name, 'Customer'), p_rating, nullif(trim(p_title), ''), trim(p_body))
  on conflict (product_id, user_id) do update
    set rating = excluded.rating, title = excluded.title, body = excluded.body,
        is_approved = false, created_at = now();
end;
$$;

-- Approved review aggregates per product (real data only)
create or replace view public.product_rating_stats
with (security_invoker = true) as
select product_id, count(*)::integer as review_count, round(avg(rating)::numeric, 1) as average_rating
from public.reviews
where is_approved
group by product_id;

-- ---------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------
revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.evaluate_coupon(text, numeric, text) from public, anon, authenticated;
revoke all on function public.generate_order_number() from public, anon, authenticated;
revoke all on function public.create_order(text, uuid, jsonb, jsonb, text, text) from public, anon, authenticated;
revoke all on function public.track_order(text, text) from public, anon, authenticated;
revoke all on function public.admin_update_order(uuid, text, text, text) from public, anon;
revoke all on function public.admin_dashboard_stats() from public, anon;
revoke all on function public.admin_sales_series(integer) from public, anon;
revoke all on function public.submit_review(uuid, integer, text, text) from public, anon;
revoke all on function public.handle_new_user() from public, anon, authenticated;

grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
grant execute on function public.evaluate_coupon(text, numeric, text) to service_role;
grant execute on function public.generate_order_number() to service_role;
grant execute on function public.create_order(text, uuid, jsonb, jsonb, text, text) to service_role;
grant execute on function public.track_order(text, text) to service_role;
grant execute on function public.resolve_delivery_charge(text, text, numeric) to anon, authenticated, service_role;
grant execute on function public.admin_update_order(uuid, text, text, text) to authenticated;
grant execute on function public.admin_dashboard_stats() to authenticated;
grant execute on function public.admin_sales_series(integer) to authenticated;
grant execute on function public.submit_review(uuid, integer, text, text) to authenticated;
grant select on public.product_rating_stats to anon, authenticated;


-- SOURCE: 20261119000004_explicit_grants.sql
-- Explicit Data API grants for projects without automatic grants.
-- RLS remains active. This migration is scoped to ScootyKit objects only.
grant usage on schema public to anon, authenticated, service_role;
revoke all on table public.categories, public.products, public.product_images,
  public.product_specifications, public.product_sourcing, public.profiles,
  public.addresses, public.admin_users, public.store_settings, public.delivery_zones,
  public.coupons, public.orders, public.order_items, public.order_status_history,
  public.coupon_redemptions, public.carts, public.cart_items, public.wishlists,
  public.reviews, public.newsletter_subscribers, public.contact_messages,
  public.rate_limits, public.product_rating_stats from public, anon, authenticated;

grant select on public.categories, public.products, public.product_images,
  public.product_specifications, public.store_settings, public.delivery_zones,
  public.product_rating_stats to anon, authenticated;
grant select (id, product_id, author_name, rating, title, body, created_at, is_approved)
  on public.reviews to anon;

-- These operations are further constrained by the original RLS policies.
grant select, insert, update on public.products to authenticated;
grant select, insert, update, delete on public.categories, public.product_images,
  public.product_specifications, public.product_sourcing, public.addresses,
  public.delivery_zones, public.coupons, public.carts, public.cart_items,
  public.wishlists to authenticated;
grant select on public.profiles, public.admin_users, public.coupon_redemptions,
  public.order_items to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant update on public.store_settings to authenticated;
grant select, update, delete on public.reviews, public.newsletter_subscribers,
  public.contact_messages to authenticated;

-- Customer sessions and admin lists do not need private order tokens, hashes,
-- or internal notes. Admin detail is fetched via the authorized server helper.
grant select (id, order_number, user_id, customer_name, phone, email, province,
  city, address, notes, payment_method, payment_status, payment_reference, status,
  subtotal, delivery_charge, discount, total, coupon_code, created_at, updated_at)
  on public.orders to authenticated;
grant update (admin_notes) on public.orders to authenticated;
grant select (id, order_id, status, payment_status, created_at)
  on public.order_status_history to authenticated;

grant select, insert, update, delete on table public.categories, public.products,
  public.product_images, public.product_specifications, public.product_sourcing,
  public.profiles, public.addresses, public.admin_users, public.store_settings,
  public.delivery_zones, public.coupons, public.orders, public.order_items,
  public.order_status_history, public.coupon_redemptions, public.carts,
  public.cart_items, public.wishlists, public.reviews, public.newsletter_subscribers,
  public.contact_messages, public.rate_limits to service_role;
grant select on public.product_rating_stats to service_role;

-- No direct role assignments or hard product deletion through authenticated clients.
-- Privileged functions are restricted individually in migration 03.
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.products_set_published_at() from public, anon, authenticated;
revoke all on function public.resolve_delivery_charge(text,text,numeric) from public;
grant execute on function public.resolve_delivery_charge(text,text,numeric) to anon, authenticated, service_role;


-- SOURCE: seed.sql
-- =====================================================================
-- ScootyKit seed — the 27 default categories + initial store settings.
-- No products are seeded: add real, verified products from /admin.
-- Safe to re-run (upserts on slug).
-- =====================================================================

insert into public.categories (name, slug, description, icon, sort_order, seo_title, seo_description) values
  ('Scooty Helmets', 'scooty-helmets', 'Lightweight, comfortable helmets for daily scooty rides — half-face, open-face and full-face options for city commuting.', 'hard-hat', 1, 'Scooty Helmets in Pakistan', 'Shop helmets for electric scooty and scooter riders in Pakistan. Comfortable, lightweight options for daily commuting.'),
  ('Riding Gloves', 'riding-gloves', 'Breathable riding gloves for better grip, sun protection and comfort on long commutes.', 'hand', 2, 'Riding Gloves for Scooty Riders', 'Breathable, grippy riding gloves for scooty and scooter riders across Pakistan.'),
  ('Riding Glasses', 'riding-glasses', 'Riding glasses that shield your eyes from dust, wind and glare during the ride.', 'glasses', 3, 'Riding Glasses & Goggles', 'Protect your eyes from dust, wind and sun glare with riding glasses for scooty riders.'),
  ('Scooty Covers', 'scooty-covers', 'Full-body covers to protect your scooty from sun, rain and dust when parked.', 'umbrella', 4, 'Scooty Body Covers', 'Weather-resistant scooty covers to protect your ride from sun, rain and dust.'),
  ('Scooty Seat Covers', 'scooty-seat-covers', 'Seat covers that keep your seat cooler, cleaner and more comfortable.', 'armchair', 5, 'Scooty Seat Covers', 'Comfortable, easy-fit seat covers for electric scooty and scooter seats.'),
  ('Scooty Mirrors', 'scooty-mirrors', 'Replacement and upgrade side mirrors for clear rear visibility.', 'scan-eye', 6, 'Scooty Side Mirrors', 'Replacement and upgrade mirrors for clearer, safer rear visibility on your scooty.'),
  ('Scooty Stickers & Decals', 'scooty-stickers-decals', 'Stickers and decals to personalise your scooty''s look.', 'sticker', 7, 'Scooty Stickers & Decals', 'Personalise your scooty with stickers and decals.'),
  ('Scooty Mobile Holders', 'scooty-mobile-holders', 'Secure handlebar phone mounts for navigation on the go.', 'smartphone', 8, 'Scooty Mobile Holders', 'Secure handlebar mobile holders for navigation while riding.'),
  ('GPS Trackers', 'gps-trackers', 'GPS trackers to keep an eye on your scooty''s location for extra peace of mind.', 'map-pin', 9, 'GPS Trackers for Scooty', 'GPS trackers to monitor your scooty location and improve security.'),
  ('Anti-Theft Disc Locks', 'anti-theft-disc-locks', 'Sturdy disc locks that make your parked scooty harder to steal.', 'lock', 10, 'Anti-Theft Disc Locks', 'Sturdy anti-theft disc locks to secure your parked scooty.'),
  ('Scooty Baskets', 'scooty-baskets', 'Front and rear baskets for groceries, bags and everyday carry.', 'shopping-basket', 11, 'Scooty Baskets', 'Front and rear baskets for carrying bags and groceries on your scooty.'),
  ('Scooty Storage Boxes', 'scooty-storage-boxes', 'Lockable top boxes and storage cases for helmets and essentials.', 'package', 12, 'Scooty Storage Boxes', 'Lockable storage boxes for helmets and daily essentials.'),
  ('Riding Raincoats', 'riding-raincoats', 'Rain suits and raincoats designed for riding through monsoon showers.', 'cloud-rain', 13, 'Riding Raincoats', 'Riding raincoats and rain suits for monsoon commutes in Pakistan.'),
  ('Knee & Elbow Guards', 'knee-elbow-guards', 'Protective knee and elbow guards for safer riding.', 'shield', 14, 'Knee & Elbow Guards', 'Protective knee and elbow guards for scooty and scooter riders.'),
  ('Scooty LED Lights', 'scooty-led-lights', 'LED lights for better visibility and a modern look.', 'lightbulb', 15, 'Scooty LED Lights', 'LED lights for brighter, safer night riding on your scooty.'),
  ('Scooty Horns', 'scooty-horns', 'Clear, loud replacement horns for safer city riding.', 'megaphone', 16, 'Scooty Horns', 'Replacement horns for safer city riding.'),
  ('Portable Tyre Inflators', 'portable-tyre-inflators', 'Compact inflators to top up tyre pressure anywhere.', 'gauge', 17, 'Portable Tyre Inflators', 'Compact portable tyre inflators for scooty and motorcycle tyres.'),
  ('Tyre Puncture Repair Kits', 'tyre-puncture-repair-kits', 'Puncture repair kits so a flat tyre doesn''t end your day.', 'wrench', 18, 'Tyre Puncture Repair Kits', 'Tyre puncture repair kits for quick roadside fixes.'),
  ('Scooty Handlebar Grips', 'scooty-handlebar-grips', 'Comfortable, non-slip handlebar grips.', 'grip-horizontal', 19, 'Scooty Handlebar Grips', 'Comfortable non-slip handlebar grips for scooty riders.'),
  ('Scooty Backrests', 'scooty-backrests', 'Backrests for added pillion comfort and support.', 'armchair', 20, 'Scooty Backrests', 'Backrests for pillion comfort on your scooty.'),
  ('Scooty Footrests', 'scooty-footrests', 'Footrests and foot pegs for comfortable riding posture.', 'footprints', 21, 'Scooty Footrests', 'Footrests for a comfortable riding posture.'),
  ('Scooty Side Bags', 'scooty-side-bags', 'Side and saddle bags for extra carrying space.', 'briefcase', 22, 'Scooty Side Bags', 'Side bags and saddle bags for extra storage on your scooty.'),
  ('Helmet Bluetooth Intercoms', 'helmet-bluetooth-intercoms', 'Bluetooth intercoms for calls, music and navigation inside your helmet.', 'headphones', 23, 'Helmet Bluetooth Intercoms', 'Bluetooth helmet intercoms for calls, music and navigation.'),
  ('Scooty Dupatta Guards', 'scooty-dupatta-guards', 'Dupatta and saree guards that help keep loose clothing away from the rear wheel.', 'shield-check', 24, 'Scooty Dupatta Guards', 'Dupatta guards to help keep loose clothing away from the rear wheel.'),
  ('Scooty Windshields', 'scooty-windshields', 'Windshields that cut wind and dust on the ride.', 'wind', 25, 'Scooty Windshields', 'Windshields to reduce wind and dust while riding.'),
  ('Scooty Battery Voltage Meters', 'scooty-battery-voltage-meters', 'Voltage meters to monitor your electric scooty''s battery health.', 'battery-charging', 26, 'Scooty Battery Voltage Meters', 'Battery voltage meters to monitor your electric scooty battery.'),
  ('Scooty Parking Side Stand Pads', 'scooty-parking-side-stand-pads', 'Side stand pads that stop your scooty sinking into soft ground.', 'square-parking', 27, 'Scooty Side Stand Pads', 'Side stand pads to keep your parked scooty stable on soft ground.')
on conflict (slug) do update set
  name = excluded.name,
  sort_order = excluded.sort_order,
  icon = excluded.icon;

-- Store settings: contact/bank details intentionally empty — fill them in /admin/settings.
insert into public.store_settings (id, store_name, tagline, cod_enabled, bank_transfer_enabled)
values (1, 'ScootyKit', 'Everything Your Scooty Needs.', true, false)
on conflict (id) do nothing;

-- Nationwide default delivery charge.
-- ⚠️ PLACEHOLDER — confirm your real courier rate in /admin/delivery before launch.
insert into public.delivery_zones (name, province, city, charge, sort_order)
values ('All Pakistan (default)', null, null, 250, 0)
on conflict do nothing;

COMMIT;
