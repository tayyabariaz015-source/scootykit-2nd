import "server-only";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getStoreSettings } from "@/lib/data/settings";
import { parseSalesReport, type SalesReport } from "@/lib/commerce/sales-report";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/commerce/status";
import {
  buildActivity,
  categorySales,
  countClosedToday,
  dayStartIso,
  lowStockRows,
  monthStart,
  statusBreakdown,
  sumTotals,
  TOP_PRODUCT_DAYS,
  TREND_DAYS,
  type ActivityItem,
  type CustomerRow,
  type DashboardRange,
  type HistoryRow,
  type MovementRow,
  type Slice,
} from "@/lib/commerce/dashboard";
import { addDays } from "@/lib/validation/admin-filters";
import { toNumber } from "@/lib/utils";
import type { OrderStatus } from "@/types";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Everything the admin dashboard shows, loaded in ONE parallel round with the admin's own session
 * (RLS: is_admin). Only existing database functions (admin_dashboard_stats, admin_sales_report) and plain
 * admin-readable tables are used: no new SQL. A value that fails to load is null and shown as a dash.
 */
export interface DashboardData {
  range: DashboardRange;
  orderingEnabled: boolean;
  kpi: {
    todayOrders: number | null;
    todaySales: number | null;
    pending: number | null;
    confirmed: number | null;
    processing: number | null;
    closedToday: number | null;
    averageOrder: number | null;
    codToCollect: number | null;
    codOrders: number | null;
    customers: number | null;
    newCustomersToday: number | null;
    lowStock: number | null;
    outOfStock: number | null;
    drafts: number | null;
    unread: number | null;
  };
  /** hero line chart: the chosen range, or the last 14 days */
  trend: { day: string; orders: number; revenue: number }[] | null;
  /** hero bars: the chosen range, or the last 30 days */
  topProducts: { name: string; units: number; revenue: number }[] | null;
  ordersPerDay: { day: string; orders: number }[] | null;
  categorySales: Slice[] | null;
  statusBreakdown: Slice[] | null;
  lowStock: ReturnType<typeof lowStockRows> | null;
  recentOrders: { id: string; order_number: string; customer_name: string; status: OrderStatus; total: number; created_at: string }[] | null;
  activity: ActivityItem[] | null;
}

const PAGE = 1000;

function logged<T>(label: string, res: { data: T | null; error: any }): T | null {
  if (res.error) {
    console.error(`[admin:dashboard:${label}]`, res.error);
    return null;
  }
  return res.data;
}

function counted(label: string, res: { count: number | null; error: any }): number | null {
  if (res.error) {
    console.error(`[admin:dashboard:${label}]`, res.error);
    return null;
  }
  return res.count ?? 0;
}

/** Every row of a filtered list: one page normally; the rest only when the count says there are more. */
async function allRows(label: string, make: () => any): Promise<any[] | null> {
  const first = await make().range(0, PAGE - 1);
  if (first.error) return logged(label, first);
  const rows: any[] = first.data ?? [];
  const total: number = first.count ?? rows.length;
  if (total <= rows.length) return rows;
  const pages = await Promise.all(
    Array.from({ length: Math.ceil(total / PAGE) - 1 }, (_, i) => make().range((i + 1) * PAGE, (i + 2) * PAGE - 1)),
  );
  for (const p of pages) {
    if (p.error) return logged(label, p);
    rows.push(...(p.data ?? []));
  }
  return rows;
}

async function report(supabase: any, from: string, to: string): Promise<SalesReport | null> {
  const res = await supabase.rpc("admin_sales_report", { p_from: from, p_to: to });
  const data = logged("report", res);
  return data === null ? null : parseSalesReport(data);
}

export async function getDashboardData(range: DashboardRange): Promise<DashboardData> {
  await requireAdmin();
  const supabase = await createClient();
  const today = range.today;
  const todayStart = dayStartIso(today);
  const window30 = addDays(today, -(TOP_PRODUCT_DAYS - 1));

  const head = (table: string) => supabase.from(table).select("id", { count: "exact", head: true });

  const [
    statsRes,
    last30,
    customRange,
    confirmedRes,
    processingRes,
    shippedRes,
    closedRes,
    codRows,
    newCustomersRes,
    unreadRes,
    lowRes,
    recentRes,
    historyRes,
    movementRes,
    customerRes,
    monthItems,
    settings,
  ] = await Promise.all([
    supabase.rpc("admin_dashboard_stats"),
    report(supabase, window30, today),
    range.custom ? report(supabase, range.from, range.to) : Promise.resolve(null),
    head("orders").eq("status", "confirmed"),
    head("orders").eq("status", "processing"),
    head("orders").eq("status", "shipped"),
    // cancelled/returned orders touched today, with their history to see WHEN they got that status
    supabase.from("orders").select("status,history:order_status_history(status,created_at)").in("status", ["cancelled", "returned"]).gte("updated_at", todayStart).limit(PAGE),
    allRows("cod", () =>
      supabase.from("orders").select("total", { count: "exact" }).eq("payment_method", "cod").in("status", ["shipped", "delivered"]).eq("payment_status", "unpaid"),
    ),
    head("profiles").gte("created_at", todayStart),
    head("contact_messages").eq("is_read", false),
    supabase
      .from("products")
      .select("id,name,stock,low_stock_threshold,images:product_images(url,sort_order,bucket)")
      .eq("status", "active")
      .order("stock", { ascending: true })
      .limit(60),
    supabase.from("orders").select("id,order_number,customer_name,status,total,created_at").order("created_at", { ascending: false }).limit(6),
    supabase
      .from("order_status_history")
      .select("id,status,payment_status,created_at,order:orders(id,order_number,customer_name,created_at)")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("stock_movements")
      .select("id,change,stock_after,reason,created_at,product:products(name),variant:product_variants(name),order:orders(order_number)")
      .neq("reason", "order")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase.from("profiles").select("id,full_name,created_at").order("created_at", { ascending: false }).limit(6),
    // this month's sold lines of placed orders, with each product's category
    allRows("category", () =>
      supabase
        .from("order_items")
        .select("line_total,product:products(category:categories(name)),order:orders!inner(status,created_at)", { count: "exact" })
        .gte("order.created_at", dayStartIso(monthStart(today)))
        .not("order.status", "in", "(cancelled,returned)"),
    ),
    getStoreSettings(),
  ]);

  const stats = logged<Record<string, unknown>>("stats", statsRes);
  const stat = (k: string) => (stats ? toNumber(stats[k]) : null);
  const confirmed = counted("confirmed", confirmedRes);
  const processing = counted("processing", processingRes);
  const shipped = counted("shipped", shippedRes);
  const closed = logged<any[]>("closed", closedRes);
  const low = logged<any[]>("low", lowRes);
  const recent = logged<any[]>("recent", recentRes);
  const history = logged<any[]>("history", historyRes);
  const movements = logged<any[]>("movements", movementRes);
  const customers = logged<any[]>("customers", customerRes);

  const todayRow = last30?.daily.find((d) => d.day === today);
  const lowStockCount = stat("low_stock");
  const outOfStock = stat("out_of_stock");
  const trendSource = range.custom ? customRange : last30;

  return {
    range,
    orderingEnabled: settings.ordering_enabled,
    kpi: {
      todayOrders: last30 ? (todayRow?.orders ?? 0) : null,
      todaySales: last30 ? (todayRow?.revenue ?? 0) : null,
      pending: stat("pending_orders"),
      confirmed,
      processing,
      closedToday: closed ? countClosedToday(closed, todayStart) : null,
      averageOrder: last30 ? last30.average_order : null,
      codToCollect: codRows ? sumTotals(codRows) : null,
      codOrders: codRows ? codRows.length : null,
      customers: stat("total_customers"),
      newCustomersToday: counted("new-customers", newCustomersRes),
      // stats.low_stock counts published products at or below their reorder level, out of stock included
      lowStock: lowStockCount !== null && outOfStock !== null ? Math.max(0, lowStockCount - outOfStock) : null,
      outOfStock,
      drafts: stat("draft_products"),
      unread: counted("unread", unreadRes),
    },
    trend: trendSource ? (range.custom ? trendSource.daily : trendSource.daily.slice(-TREND_DAYS)) : null,
    topProducts: trendSource ? trendSource.top_products.slice(0, 5) : null,
    ordersPerDay: last30 ? last30.daily.slice(-TREND_DAYS).map((d) => ({ day: d.day, orders: d.orders })) : null,
    categorySales: monthItems ? categorySales(monthItems.map((i: any) => ({ line_total: i.line_total, category: i.product?.category?.name ?? null }))) : null,
    statusBreakdown: statusBreakdown(
      {
        pending: stat("pending_orders"),
        confirmed,
        processing,
        shipped,
        delivered: stat("completed_orders"),
        cancelled: stat("cancelled_orders"),
        returned: stat("returned_orders"),
      },
      ORDER_STATUS_LABEL,
    ),
    lowStock: low ? lowStockRows(low) : null,
    recentOrders: recent ? recent.map((o) => ({ ...o, total: toNumber(o.total) })) : null,
    activity:
      history && movements && customers
        ? buildActivity(
            { history: history as HistoryRow[], movements: movements as MovementRow[], customers: customers as CustomerRow[] },
            { status: ORDER_STATUS_LABEL, payment: PAYMENT_STATUS_LABEL },
          )
        : null,
  };
}
