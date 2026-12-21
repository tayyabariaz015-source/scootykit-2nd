import "server-only";
import { requireAdmin } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { escapeLike, toNullableNumber, toNumber } from "@/lib/utils";
import { signedUrls } from "@/lib/actions/admin/storage";
import { isIsoDay, nextIsoDay, phoneSearchTerm, pkDayStart } from "@/lib/validation/admin-filters";
import { parseSalesReport, type SalesReport } from "@/lib/commerce/sales-report";
import { mapOrder } from "./account";
import type { Category, Coupon, DeliveryZone, ImageBucket, ImageRights, Order, ProductImage, ProductSpec, ProductStatus, ProductVariant } from "@/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
// All functions run with the admin's session; RLS (is_admin) authorises every query.

export interface AdminStats {
  total_orders: number;
  total_products: number;
  active_products: number;
  total_customers: number;
  total_sales: number;
  pending_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  awaiting_payment: number;
  low_stock: number;
  draft_products: number;
  returned_orders: number;
  out_of_stock: number;
}

export async function getAdminStats(): Promise<AdminStats> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_dashboard_stats");
  const d = (data ?? {}) as Record<string, unknown>;
  if (error) console.error("[admin:stats]", error);
  const n = (k: string) => toNumber(d[k]);
  return {
    total_orders: n("total_orders"),
    total_products: n("total_products"),
    active_products: n("active_products"),
    total_customers: n("total_customers"),
    total_sales: n("total_sales"),
    pending_orders: n("pending_orders"),
    completed_orders: n("completed_orders"),
    cancelled_orders: n("cancelled_orders"),
    awaiting_payment: n("awaiting_payment"),
    low_stock: n("low_stock"),
    draft_products: n("draft_products"),
    returned_orders: n("returned_orders"),
    out_of_stock: n("out_of_stock"),
  };
}

export async function getSalesSeries(days = 30): Promise<{ day: string; orders: number; revenue: number }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_sales_series", { p_days: days });
  if (error) console.error("[admin:series]", error);
  return (data ?? []).map((r: any) => ({ day: r.day, orders: toNumber(r.orders), revenue: toNumber(r.revenue) }));
}

/** Sales report for a date range in Pakistan time (migration 06). Errors are returned, never thrown. */
export async function getSalesReport(from: string, to: string): Promise<{ report: SalesReport } | { error: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_sales_report", { p_from: from, p_to: to });
  if (error) {
    const m = error.message ?? "";
    if (m.includes("RANGE_TOO_LONG")) return { error: "Choose a range of one year or less." };
    if (m.includes("INVALID_RANGE")) return { error: "Choose a valid date range." };
    if (m.includes("FORBIDDEN")) return { error: "You don't have permission to see reports." };
    if (error.code === "PGRST202" || error.code === "42883") return { error: "Reports need database update 06." };
    console.error("[admin:report]", error);
    return { error: "Couldn't load the report. Please try again." };
  }
  return { report: parseSalesReport(data) };
}

export async function getTopProducts(limit = 5) {
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("id,name,units_sold,stock").gt("units_sold", 0).order("units_sold", { ascending: false }).limit(limit);
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------
export interface AdminProductRow {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  price: number;
  sale_price: number | null;
  stock: number;
  low_stock_threshold: number;
  status: ProductStatus;
  is_featured: boolean;
  units_sold: number;
  updated_at: string;
  category: { name: string } | null;
  image: string | null;
  variants: { id: string; name: string; stock: number }[];
}

/** Latest stock changes (orders, cancellations, returns, admin counts) for one product or the whole store. */
export async function getStockMovements(productId?: string, limit = 30) {
  const supabase = await createClient();
  let q = supabase
    .from("stock_movements")
    .select("id,change,stock_after,reason,note,created_at,order_id,product:products(name),variant:product_variants(name),order:orders(order_number)")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (productId) q = q.eq("product_id", productId);
  const { data, error } = await q;
  if (error) console.error("[admin:movements]", error);
  return (data ?? []) as any[];
}

export async function getAdminProducts(opts: { q?: string; status?: string; category?: string; lowStock?: boolean; page?: number; pageSize?: number }) {
  const supabase = await createClient();
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(opts.page ?? 1, 1);
  let query = supabase
    .from("products")
    .select("id,name,slug,sku,price,sale_price,stock,low_stock_threshold,status,is_featured,units_sold,updated_at,category:categories(name),images:product_images(url,sort_order,bucket),variants:product_variants(id,name,stock,is_active,sort_order)", { count: "exact" });
  if (opts.q) {
    const q = escapeLike(opts.q.slice(0, 80)).replace(/[,()]/g, " ");
    query = query.or(`name.ilike.%${q}%,sku.ilike.%${q}%`);
  }
  if (opts.status && ["draft", "active", "archived"].includes(opts.status)) query = query.eq("status", opts.status);
  else query = query.neq("status", "archived");
  if (opts.category) query = query.eq("category_id", opts.category);
  if (opts.lowStock) query = query.lte("stock", 5);
  const from = (page - 1) * pageSize;
  const { data, count, error } = await query.order("updated_at", { ascending: false }).range(from, from + pageSize - 1);
  if (error && (error as any).code !== "PGRST103") console.error("[admin:products]", error);
  const rows: AdminProductRow[] = (data ?? []).map((r: any) => ({
    ...r,
    price: toNumber(r.price),
    sale_price: toNullableNumber(r.sale_price),
    // Thumbnails only from public storage; restricted review files need signed URLs (product page).
    image: [...(r.images ?? [])].filter((i: any) => i.bucket !== "review-images").sort((a: any, b: any) => a.sort_order - b.sort_order)[0]?.url ?? null,
    variants: [...(r.variants ?? [])].filter((v: any) => v.is_active).sort((a: any, b: any) => a.sort_order - b.sort_order),
  }));
  return { rows, total: count ?? 0, page, pageCount: Math.ceil((count ?? 0) / pageSize) };
}

export interface AdminProductDetail {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  category_id: string | null;
  short_description: string;
  description: string;
  features: string[];
  price: number;
  sale_price: number | null;
  stock: number;
  low_stock_threshold: number;
  status: ProductStatus;
  is_featured: boolean;
  seo_title: string | null;
  seo_description: string | null;
  units_sold: number;
  images: AdminImage[];
  specifications: ProductSpec[];
  variants: (ProductVariant & { is_active: boolean })[];
  sourcing: {
    supplier_name: string | null;
    supplier_url: string | null;
    cost_price: number | null;
    proposed_price: number | null;
    moq: number | null;
    supplier_image_urls: string[];
    notes: string | null;
  } | null;
}

/** An image as the admin sees it: `preview` is a public URL, or a short-lived signed URL for restricted files. */
export interface AdminImage extends ProductImage {
  storage_path: string | null;
  bucket: ImageBucket;
  rights_status: ImageRights;
  preview: string | null;
}

export async function getAdminProduct(id: string): Promise<AdminProductDetail | null> {
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("products")
    .select(
      "*, images:product_images(id,url,alt,sort_order,storage_path,bucket,rights_status), specifications:product_specifications(id,label,value,sort_order), " +
        "variants:product_variants(id,name,sku,price,stock,is_active,sort_order), " +
        "sourcing:product_sourcing(supplier_name,supplier_url,cost_price,proposed_price,moq,supplier_image_urls,notes)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!row) return null;
  // The select string is built in parts, which the typed client can't parse.
  const data = row as any;
  const sourcing = Array.isArray(data.sourcing) ? data.sourcing[0] : data.sourcing;
  const images = [...(data.images ?? [])].sort((a: any, b: any) => a.sort_order - b.sort_order);
  const signed = await signedUrls(supabase, images.filter((i: any) => i.bucket === "review-images" && i.storage_path).map((i: any) => i.storage_path));
  return {
    ...data,
    price: toNumber(data.price),
    sale_price: toNullableNumber(data.sale_price),
    images: images.map((i: any) => ({ ...i, preview: i.bucket === "review-images" ? (signed.get(i.storage_path) ?? null) : i.url })),
    specifications: [...(data.specifications ?? [])].sort((a: any, b: any) => a.sort_order - b.sort_order),
    variants: [...(data.variants ?? [])]
      .sort((a: any, b: any) => a.sort_order - b.sort_order)
      .map((v: any) => ({ ...v, price: toNullableNumber(v.price) })),
    sourcing: sourcing
      ? { ...sourcing, cost_price: toNullableNumber(sourcing.cost_price), proposed_price: toNullableNumber(sourcing.proposed_price) }
      : null,
  } as AdminProductDetail;
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
export async function getAdminCategories(): Promise<(Category & { total_products: number })[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("*, products(count)").order("sort_order").order("name");
  return (data ?? []).map((c: any) => ({ ...c, total_products: toNumber(c.products?.[0]?.count), product_count: toNumber(c.products?.[0]?.count) }));
}

export async function getAdminCategory(id: string): Promise<Category | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("*").eq("id", id).maybeSingle();
  return (data as Category) ?? null;
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------
export async function getAdminOrders(opts: {
  q?: string;
  status?: string;
  payment?: string;
  /** payment method: cod | bank_transfer */
  method?: string;
  /** YYYY-MM-DD, Pakistan time, inclusive */
  from?: string;
  to?: string;
  /** only orders of this account */
  userId?: string;
  page?: number;
  pageSize?: number;
}) {
  const supabase = await createClient();
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(opts.page ?? 1, 1);
  let query = supabase
    .from("orders")
    .select("id,order_number,customer_name,phone,city,status,payment_status,payment_method,total,created_at,tracking_number", { count: "exact" });
  if (opts.q) {
    const q = escapeLike(opts.q.trim().slice(0, 60)).replace(/[,()]/g, " ");
    // a phone number typed as +92 / 92 / 03… finds the stored 03… form
    const phone = phoneSearchTerm(q);
    query = query.or(
      `order_number.ilike.%${q}%,customer_name.ilike.%${q}%,phone.ilike.%${phone}%,city.ilike.%${q}%,tracking_number.ilike.%${q}%`,
    );
  }
  if (opts.status) query = query.eq("status", opts.status);
  if (opts.payment) query = query.eq("payment_status", opts.payment);
  if (opts.method) query = query.eq("payment_method", opts.method);
  if (opts.from && isIsoDay(opts.from)) query = query.gte("created_at", pkDayStart(opts.from));
  if (opts.to && isIsoDay(opts.to)) query = query.lt("created_at", pkDayStart(nextIsoDay(opts.to)));
  if (opts.userId) query = query.eq("user_id", opts.userId);
  const from = (page - 1) * pageSize;
  const { data, count, error } = await query.order("created_at", { ascending: false }).range(from, from + pageSize - 1);
  if (error && (error as any).code !== "PGRST103") console.error("[admin:orders]", error);
  return {
    rows: (data ?? []).map((o: any) => ({ ...o, total: toNumber(o.total) })) as Pick<
      Order,
      "id" | "order_number" | "customer_name" | "phone" | "city" | "status" | "payment_status" | "payment_method" | "total" | "created_at" | "tracking_number"
    >[],
    total: count ?? 0,
    page,
    pageCount: Math.ceil((count ?? 0) / pageSize),
  };
}

export async function getRecentOrders(limit = 6) {
  return (await getAdminOrders({ pageSize: limit })).rows;
}

export async function getAdminOrder(id: string): Promise<Order | null> {
  await requireAdmin();
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("orders")
    .select("*, items:order_items(*), history:order_status_history(id,status,payment_status,note,created_at)")
    .eq("id", id)
    .maybeSingle();
  return data ? mapOrder(data) : null;
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------
export async function getAdminCustomers(opts: { q?: string; page?: number }) {
  const supabase = await createClient();
  const pageSize = 25;
  const page = Math.max(opts.page ?? 1, 1);
  let query = supabase.from("profiles").select("id,full_name,email,phone,created_at", { count: "exact" });
  if (opts.q) {
    const q = escapeLike(opts.q.slice(0, 60)).replace(/[,()]/g, " ");
    query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
  }
  const from = (page - 1) * pageSize;
  const { data: profiles, count } = await query.order("created_at", { ascending: false }).range(from, from + pageSize - 1);
  const ids = (profiles ?? []).map((p) => p.id);
  const stats = new Map<string, { orders: number; spent: number; last: string | null }>();
  if (ids.length) {
    const { data: orders } = await supabase.from("orders").select("user_id,total,status,created_at").in("user_id", ids);
    for (const o of orders ?? []) {
      const s = stats.get(o.user_id) ?? { orders: 0, spent: 0, last: null };
      s.orders += 1;
      if (o.status !== "cancelled" && o.status !== "returned") s.spent += toNumber(o.total);
      if (!s.last || o.created_at > s.last) s.last = o.created_at;
      stats.set(o.user_id, s);
    }
  }
  return {
    rows: (profiles ?? []).map((p) => ({ ...p, ...(stats.get(p.id) ?? { orders: 0, spent: 0, last: null }) })),
    total: count ?? 0,
    page,
    pageCount: Math.ceil((count ?? 0) / pageSize),
  };
}

// ---------------------------------------------------------------------------
// Coupons, delivery, newsletter, reviews, messages
// ---------------------------------------------------------------------------
export interface AdminCustomerDetail {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  created_at: string;
  addresses: { id: string; label: string; full_name: string; phone: string; province: string; city: string; address_line: string; is_default: boolean }[];
  orders: number;
  spent: number;
  first: string | null;
  last: string | null;
  byStatus: Record<string, number>;
  /** orders placed without signing in using this account's phone: shown as a hint only, never merged */
  guestOrdersSamePhone: number;
}

/** One registered customer for the admin: profile, saved addresses and order totals. Read-only. */
export async function getAdminCustomer(id: string): Promise<AdminCustomerDetail | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("id,full_name,email,phone,created_at").eq("id", id).maybeSingle();
  if (!profile) return null;
  const [addresses, orders, guest] = await Promise.all([
    supabase.from("addresses").select("id,label,full_name,phone,province,city,address_line,is_default").eq("user_id", id).order("is_default", { ascending: false }),
    supabase.from("orders").select("total,status,created_at").eq("user_id", id).limit(10000),
    profile.phone
      ? supabase.from("orders").select("id", { count: "exact", head: true }).is("user_id", null).eq("phone", profile.phone)
      : Promise.resolve({ count: 0 }),
  ]);
  const byStatus: Record<string, number> = {};
  let spent = 0;
  let first: string | null = null;
  let last: string | null = null;
  for (const o of orders.data ?? []) {
    byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    if (o.status !== "cancelled" && o.status !== "returned") spent += toNumber(o.total);
    if (!first || o.created_at < first) first = o.created_at;
    if (!last || o.created_at > last) last = o.created_at;
  }
  return {
    ...(profile as any),
    addresses: (addresses.data ?? []) as AdminCustomerDetail["addresses"],
    orders: (orders.data ?? []).length,
    spent,
    first,
    last,
    byStatus,
    guestOrdersSamePhone: (guest as { count: number | null }).count ?? 0,
  };
}

export async function getCoupons(): Promise<Coupon[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
  return (data ?? []).map((c: any) => ({
    ...c,
    discount_value: toNumber(c.discount_value),
    min_order_amount: toNumber(c.min_order_amount),
    max_discount: toNullableNumber(c.max_discount),
  }));
}

export async function getCoupon(id: string): Promise<Coupon | null> {
  return (await getCoupons()).find((c) => c.id === id) ?? null;
}

export async function getDeliveryZones(): Promise<DeliveryZone[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("delivery_zones").select("*").order("province", { nullsFirst: true }).order("city", { nullsFirst: true });
  return (data ?? []).map((z: any) => ({ ...z, charge: toNumber(z.charge) }));
}

export async function getSubscribers(page = 1) {
  const supabase = await createClient();
  const pageSize = 50;
  const from = (page - 1) * pageSize;
  const { data, count } = await supabase
    .from("newsletter_subscribers")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);
  return { rows: data ?? [], total: count ?? 0, page, pageCount: Math.ceil((count ?? 0) / pageSize) };
}

export async function getAdminReviews(filter: "pending" | "approved" | "all") {
  const supabase = await createClient();
  let query = supabase.from("reviews").select("id,author_name,rating,title,body,is_approved,created_at,product:products(name,slug)").order("created_at", { ascending: false }).limit(200);
  if (filter === "pending") query = query.eq("is_approved", false);
  if (filter === "approved") query = query.eq("is_approved", true);
  const { data } = await query;
  return (data ?? []) as any[];
}

export async function getMessages() {
  const supabase = await createClient();
  const { data } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(200);
  return data ?? [];
}

/** Every SKU in use, products and options alike (migration 06 keeps them unique across both). */
export async function getAllSkus(): Promise<string[]> {
  const supabase = await createClient();
  const [products, variants] = await Promise.all([
    supabase.from("products").select("sku").not("sku", "is", null).limit(10000),
    supabase.from("product_variants").select("sku").not("sku", "is", null).limit(20000),
  ]);
  return [...(products.data ?? []), ...(variants.data ?? [])].map((r) => (r.sku as string).trim());
}

export interface SeoItem {
  id: string;
  name: string;
  slug: string;
  status: string;
  seo_title: string | null;
  seo_description: string | null;
  /** text the page falls back to when seo_description is empty */
  fallback: string | null;
}

/** Search-listing overview for the admin SEO screen: what each product/category page shows in search results. */
export async function getSeoOverview(): Promise<{ products: SeoItem[]; categories: SeoItem[]; storeColumnsReady: boolean }> {
  const supabase = await createClient();
  const [products, categories, store] = await Promise.all([
    supabase.from("products").select("id,name,slug,status,seo_title,seo_description,short_description").neq("status", "archived").order("name").limit(5000),
    supabase.from("categories").select("id,name,slug,is_visible,seo_title,seo_description,description").order("sort_order"),
    supabase.from("store_settings").select("seo_title").eq("id", 1).maybeSingle(),
  ]);
  return {
    products: (products.data ?? []).map((p: any) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      status: p.status,
      seo_title: p.seo_title,
      seo_description: p.seo_description,
      fallback: p.short_description || null,
    })),
    categories: (categories.data ?? []).map((c: any) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      status: c.is_visible ? "visible" : "hidden",
      seo_title: c.seo_title,
      seo_description: c.seo_description,
      fallback: c.description || null,
    })),
    storeColumnsReady: !store.error,
  };
}

export interface DuplicateSku {
  sku: string;
  kind: "product" | "option";
  id: string;
  product_id: string;
  name: string;
}

/** SKUs shared by more than one product/option (only older data can have them). Empty before migration 06. */
export async function getDuplicateSkus(): Promise<DuplicateSku[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_duplicate_skus");
  if (error) return [];
  return (data ?? []) as DuplicateSku[];
}
