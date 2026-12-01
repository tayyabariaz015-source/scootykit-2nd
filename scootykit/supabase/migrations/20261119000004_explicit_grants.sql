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
