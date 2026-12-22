/**
 * Admin dashboard (phase 4): pure helpers. Every number on the dashboard comes from the database;
 * these functions only reshape it. `null` means "could not be loaded" and is shown as a dash, never as 0.
 * Days are Pakistan time (UTC+5, no daylight saving), the same rule as the sales report.
 */
import { addDays, isIsoDay, MAX_REPORT_DAYS, pkDayStart, pkToday } from "@/lib/validation/admin-filters";
import type { OrderStatus, PaymentStatus } from "@/types";

export const TREND_DAYS = 14;
export const TOP_PRODUCT_DAYS = 30;

// ---------------------------------------------------------------------------
// Date range (hero charts)
// ---------------------------------------------------------------------------
export interface DashboardRange {
  /** YYYY-MM-DD, Pakistan time, inclusive */
  from: string;
  to: string;
  today: string;
  /** false: the defaults (sales vs orders = last 14 days, top products = last 30 days) */
  custom: boolean;
}

/**
 * From/to search params of the hero date picker. Invalid values are dropped, a reversed range is swapped,
 * days after today become today and a range longer than a year is shortened (the database refuses those too).
 */
export function parseDashboardRange(sp: Record<string, string | string[] | undefined>, now = new Date()): DashboardRange {
  const first = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  };
  const today = pkToday(now);
  const rawFrom = isIsoDay(first("from")) ? first("from") : "";
  const rawTo = isIsoDay(first("to")) ? first("to") : "";
  const defaultFrom = addDays(today, -(TREND_DAYS - 1));
  if (!rawFrom && !rawTo) return { from: defaultFrom, to: today, today, custom: false };

  let to = rawTo || today;
  let from = rawFrom || addDays(to, -(TREND_DAYS - 1));
  if (from > to) [from, to] = [to, from];
  if (to > today) to = today;
  if (from > today) from = today;
  if (dayCount(from, to) - 1 > MAX_REPORT_DAYS) from = addDays(to, -MAX_REPORT_DAYS);
  return { from, to, today, custom: !(from === defaultFrom && to === today) };
}

/** Number of days from `from` to `to`, both included. */
export function dayCount(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

/** First day of the Pakistan-time month that contains `today` (YYYY-MM-DD). */
export function monthStart(today: string): string {
  return `${today.slice(0, 7)}-01`;
}

/** ISO timestamp of the start of a Pakistan-time day. */
export const dayStartIso = pkDayStart;

const PK = "Asia/Karachi";

/** "22 Dec" */
export function shortDay(isoDay: string): string {
  return new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${isoDay}T00:00:00Z`));
}

/** "22 Dec 2026 – 4 Jan 2027", or "9 – 22 Dec 2026" within one month. */
export function rangeLabel(from: string, to: string): string {
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-PK", { ...o, timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  if (from === to) return fmt(from, { day: "numeric", month: "short", year: "numeric" });
  if (from.slice(0, 7) === to.slice(0, 7)) return `${Number(from.slice(8))} – ${fmt(to, { day: "numeric", month: "short", year: "numeric" })}`;
  if (from.slice(0, 4) === to.slice(0, 4)) return `${fmt(from, { day: "numeric", month: "short" })} – ${fmt(to, { day: "numeric", month: "short", year: "numeric" })}`;
  return `${fmt(from, { day: "numeric", month: "short", year: "numeric" })} – ${fmt(to, { day: "numeric", month: "short", year: "numeric" })}`;
}

/** "Tuesday, 22 December 2026" in Pakistan time. */
export function longToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-PK", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: PK }).format(now);
}

/** "Just now", "5 min ago", "3 h ago", "Yesterday, 4:05 pm", "18 Dec, 4:05 pm". */
export function relativeTime(iso: string, now = new Date()): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const diff = Math.max(0, now.getTime() - t);
  if (diff < 60_000) return "Just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  const day = (d: Date) => pkToday(d);
  const time = new Intl.DateTimeFormat("en-PK", { hour: "numeric", minute: "2-digit", timeZone: PK }).format(new Date(t)).toLowerCase();
  if (day(new Date(t)) === day(now)) return `${Math.floor(diff / 3_600_000)} h ago`;
  if (day(new Date(t)) === addDays(day(now), -1)) return `Yesterday, ${time}`;
  return `${new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", timeZone: PK }).format(new Date(t))}, ${time}`;
}

/** First word of a name, for compact lists. */
export function firstName(name: string | null | undefined): string {
  const word = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return word ? word.slice(0, 24) : "Customer";
}

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Sum of order totals (e.g. cash on delivery still to collect). */
export function sumTotals(rows: { total: unknown }[]): number {
  return Math.round(rows.reduce((s, r) => s + num(r.total), 0) * 100) / 100;
}

/**
 * Orders cancelled or returned TODAY: the order's current status is cancelled/returned and the first history
 * entry with that status is from today. (Later entries, such as a refund noted today on an order cancelled
 * last week, do not count.)
 */
export function countClosedToday(
  orders: { status: string; history?: { status: string; created_at: string }[] | null }[],
  todayStartIso: string,
): number {
  const start = Date.parse(todayStartIso);
  return orders.filter((o) => {
    if (o.status !== "cancelled" && o.status !== "returned") return false;
    const times = (o.history ?? []).filter((h) => h.status === o.status).map((h) => Date.parse(h.created_at)).filter(Number.isFinite);
    return times.length > 0 && Math.min(...times) >= start;
  }).length;
}

export interface LowStockInput {
  id: string;
  name: string;
  stock: number;
  low_stock_threshold: number;
  images?: { url: string; sort_order: number; bucket?: string | null }[] | null;
}

/** Published products at or below their own reorder level, lowest stock first, with a public thumbnail if any. */
export function lowStockRows(rows: LowStockInput[], limit = 6) {
  return rows
    .filter((p) => num(p.stock) <= num(p.low_stock_threshold))
    .sort((a, b) => num(a.stock) - num(b.stock) || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((p) => ({
      id: p.id,
      name: p.name,
      stock: num(p.stock),
      // restricted review files need signed URLs; the list shows an icon for those instead
      image: [...(p.images ?? [])].filter((i) => i.bucket !== "review-images").sort((a, b) => a.sort_order - b.sort_order)[0]?.url ?? null,
    }));
}

// ---------------------------------------------------------------------------
// Charts
// ---------------------------------------------------------------------------
export interface Slice {
  key: string;
  label: string;
  value: number;
}

/** Sales by category: line totals grouped by category, biggest first; past `top` they are merged into "Other". */
export function categorySales(items: { line_total: unknown; category: string | null }[], top = 5): Slice[] {
  const by = new Map<string, number>();
  for (const it of items) {
    const name = it.category?.trim() || "No category";
    by.set(name, (by.get(name) ?? 0) + num(it.line_total));
  }
  const sorted = [...by.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const head = sorted.slice(0, top).map(([label, value]) => ({ key: label, label, value: Math.round(value * 100) / 100 }));
  const rest = sorted.slice(top).reduce((s, [, v]) => s + v, 0);
  return rest > 0 ? [...head, { key: "__other", label: "Other", value: Math.round(rest * 100) / 100 }] : head;
}

export const STATUS_ORDER: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"];

/** Order counts per status, in pipeline order. Any unknown count makes the whole breakdown unknown (null). */
export function statusBreakdown(counts: Record<OrderStatus, number | null>, labels: Record<OrderStatus, string>): Slice[] | null {
  if (STATUS_ORDER.some((s) => counts[s] === null || counts[s] === undefined)) return null;
  return STATUS_ORDER.map((s) => ({ key: s, label: labels[s], value: counts[s] as number }));
}

export interface DonutArc extends Slice {
  share: number;
  /** stroke-dasharray / stroke-dashoffset for a circle with the given circumference */
  dash: string;
  offset: number;
}

/** Arcs for an SVG donut drawn with stroke-dasharray. Zero values get no arc; an all-zero chart gets none. */
export function donutArcs(slices: Slice[], circumference: number): DonutArc[] {
  const total = slices.reduce((s, x) => s + Math.max(0, x.value), 0);
  if (total <= 0) return [];
  let start = 0;
  return slices
    .filter((x) => x.value > 0)
    .map((x) => {
      const len = (x.value / total) * circumference;
      const arc = { ...x, share: x.value / total, dash: `${len} ${circumference - len}`, offset: -start };
      start += len;
      return arc;
    });
}

/** Points of a line chart in a width x height box (0,0 = top left). Each series is scaled to its own maximum. */
export function linePoints(values: number[], width = 100, height = 100): { x: number; y: number }[] {
  const max = Math.max(0, ...values);
  const n = values.length;
  return values.map((v, i) => ({
    x: n <= 1 ? width / 2 : (i / (n - 1)) * width,
    y: max > 0 ? height - (Math.max(0, v) / max) * height : height,
  }));
}

export function pathOf(points: { x: number; y: number }[]): string {
  return points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
}

/** Percent width of a horizontal bar (a non-zero value always shows a sliver). */
export function barPercent(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  return Math.max(2, Math.min(100, (value / max) * 100));
}

// ---------------------------------------------------------------------------
// Recent activity
// ---------------------------------------------------------------------------
export interface HistoryRow {
  id: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  created_at: string;
  order: { id?: string; order_number: string; customer_name: string | null; created_at: string } | null;
}
export interface MovementRow {
  id: string;
  change: number;
  stock_after: number;
  reason: "order" | "cancel" | "return" | "admin_set";
  created_at: string;
  product: { name: string } | null;
  variant: { name: string } | null;
  order: { order_number: string } | null;
}
export interface CustomerRow {
  id: string;
  full_name: string | null;
  created_at: string;
}

export type ActivityKind = "order" | "status" | "stock" | "customer";
export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  title: string;
  detail: string;
  at: string;
  href: string | null;
}

/**
 * One feed of order events, stock changes and new customers, newest first. Stock taken by an order is left out
 * (the order itself is in the feed); counts, cancellations and returns are shown, at most `maxStock` of them so a
 * bulk stock count cannot push every order and customer out of the feed.
 */
export function buildActivity(
  input: { history: HistoryRow[]; movements: MovementRow[]; customers: CustomerRow[] },
  labels: { status: Record<OrderStatus, string>; payment: Record<PaymentStatus, string> },
  limit = 8,
  maxStock = 3,
): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const h of input.history) {
    if (!h.order) continue;
    const placed = h.status === "pending" && Date.parse(h.created_at) === Date.parse(h.order.created_at);
    items.push({
      id: `h-${h.id}`,
      kind: placed ? "order" : "status",
      title: placed ? `New order from ${firstName(h.order.customer_name)}` : `Order ${(labels.status[h.status] ?? h.status).toLowerCase()}`,
      detail: placed ? h.order.order_number : `${h.order.order_number} · Payment: ${(labels.payment[h.payment_status] ?? h.payment_status).toLowerCase()}`,
      at: h.created_at,
      href: h.order.id ? `/admin/orders/${h.order.id}` : null,
    });
  }
  const stock = input.movements
    .filter((m) => m.reason !== "order")
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, maxStock);
  for (const m of stock) {
    const name = `${m.product?.name ?? "Product"}${m.variant?.name ? ` (${m.variant.name})` : ""}`;
    const change = `${m.change > 0 ? "+" : ""}${m.change}`;
    const why = m.reason === "admin_set" ? "Stock count" : m.reason === "cancel" ? `Back from cancelled ${m.order?.order_number ?? "order"}` : `Back from returned ${m.order?.order_number ?? "order"}`;
    items.push({ id: `s-${m.id}`, kind: "stock", title: `Stock ${change} · now ${m.stock_after}`, detail: `${name} — ${why}`, at: m.created_at, href: "/admin/inventory" });
  }
  for (const c of input.customers) {
    items.push({ id: `c-${c.id}`, kind: "customer", title: "New customer", detail: firstName(c.full_name), at: c.created_at, href: `/admin/customers/${c.id}` });
  }
  return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id)).slice(0, limit);
}

/** A dash for numbers that could not be loaded. */
export function orDash<T>(value: T | null | undefined, format: (v: T) => string): string {
  return value === null || value === undefined ? "—" : format(value);
}
