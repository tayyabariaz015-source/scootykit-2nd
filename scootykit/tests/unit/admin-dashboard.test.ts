import { describe, expect, it } from "vitest";
import {
  barPercent,
  buildActivity,
  categorySales,
  countClosedToday,
  dayCount,
  donutArcs,
  firstName,
  linePoints,
  lowStockRows,
  monthStart,
  orDash,
  parseDashboardRange,
  pathOf,
  rangeLabel,
  relativeTime,
  statusBreakdown,
  sumTotals,
  type HistoryRow,
  type MovementRow,
} from "@/lib/commerce/dashboard";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/commerce/status";

// 22 Dec 2026, 10:00 in Pakistan (05:00 UTC)
const NOW = new Date("2026-12-22T05:00:00Z");

describe("parseDashboardRange", () => {
  it("defaults to the last 14 days, today included, and is not custom", () => {
    expect(parseDashboardRange({}, NOW)).toEqual({ from: "2026-12-09", to: "2026-12-22", today: "2026-12-22", custom: false });
  });
  it("uses Pakistan time for today (UTC is still the previous day)", () => {
    expect(parseDashboardRange({}, new Date("2026-12-21T20:30:00Z")).today).toBe("2026-12-22");
  });
  it("accepts a valid range", () => {
    expect(parseDashboardRange({ from: "2026-12-01", to: "2026-12-10" }, NOW)).toMatchObject({ from: "2026-12-01", to: "2026-12-10", custom: true });
  });
  it("swaps a reversed range and takes the first value of repeated params", () => {
    expect(parseDashboardRange({ from: ["2026-12-10", "x"], to: "2026-12-01" }, NOW)).toMatchObject({ from: "2026-12-01", to: "2026-12-10" });
  });
  it("drops invalid days (an empty or broken value means the default)", () => {
    expect(parseDashboardRange({ from: "2026-02-30", to: "nope" }, NOW)).toMatchObject({ custom: false, from: "2026-12-09" });
  });
  it("fills a missing end with today and a missing start with 14 days before the end", () => {
    expect(parseDashboardRange({ from: "2026-12-15" }, NOW)).toMatchObject({ from: "2026-12-15", to: "2026-12-22", custom: true });
    expect(parseDashboardRange({ to: "2026-12-14" }, NOW)).toMatchObject({ from: "2026-12-01", to: "2026-12-14", custom: true });
  });
  it("never goes past today", () => {
    expect(parseDashboardRange({ from: "2027-01-05", to: "2027-01-09" }, NOW)).toMatchObject({ from: "2026-12-22", to: "2026-12-22" });
  });
  it("shortens a range longer than a year (the database refuses those)", () => {
    const r = parseDashboardRange({ from: "2024-01-01", to: "2026-12-22" }, NOW);
    expect(r.to).toBe("2026-12-22");
    expect(dayCount(r.from, r.to)).toBe(367);
  });
  it("treats an explicit default range as the default", () => {
    expect(parseDashboardRange({ from: "2026-12-09", to: "2026-12-22" }, NOW).custom).toBe(false);
  });
});

describe("date helpers", () => {
  it("counts days inclusively and finds the month start", () => {
    expect(dayCount("2026-12-09", "2026-12-22")).toBe(14);
    expect(dayCount("2026-12-22", "2026-12-22")).toBe(1);
    expect(monthStart("2026-12-22")).toBe("2026-12-01");
  });
  it("labels ranges compactly", () => {
    expect(rangeLabel("2026-12-09", "2026-12-22")).toBe("9 – 22 Dec 2026");
    expect(rangeLabel("2026-11-20", "2026-12-22")).toBe("20 Nov – 22 Dec 2026");
    expect(rangeLabel("2025-12-20", "2026-01-02")).toBe("20 Dec 2025 – 2 Jan 2026");
    expect(rangeLabel("2026-12-22", "2026-12-22")).toBe("22 Dec 2026");
  });
  it("gives relative times in Pakistan time", () => {
    expect(relativeTime("2026-12-22T04:59:40Z", NOW)).toBe("Just now");
    expect(relativeTime("2026-12-22T04:35:00Z", NOW)).toBe("25 min ago");
    expect(relativeTime("2026-12-22T01:00:00Z", NOW)).toBe("4 h ago");
    // 21 Dec 23:30 in Pakistan = yesterday
    expect(relativeTime("2026-12-21T18:30:00Z", NOW)).toMatch(/^Yesterday, 11:30\s?pm$/);
    expect(relativeTime("2026-12-18T09:05:00Z", NOW)).toMatch(/^18 Dec, 2:05\s?pm$/);
    expect(relativeTime("not a date", NOW)).toBe("");
  });
  it("uses only the first name", () => {
    expect(firstName("  Ayesha   Khan ")).toBe("Ayesha");
    expect(firstName("")).toBe("Customer");
    expect(firstName(null)).toBe("Customer");
  });
});

describe("numbers", () => {
  it("sums order totals given as strings or numbers", () => {
    expect(sumTotals([{ total: "1500.50" }, { total: 999.5 }, { total: null }])).toBe(2500);
    expect(sumTotals([])).toBe(0);
  });
  it("shows a dash only when a value could not be loaded (zero stays zero)", () => {
    expect(orDash(null, String)).toBe("—");
    expect(orDash(0, String)).toBe("0");
  });
  it("counts orders cancelled or returned today, not older ones touched today", () => {
    const start = "2026-12-22T00:00:00+05:00";
    const orders = [
      { status: "cancelled", history: [{ status: "pending", created_at: "2026-12-20T10:00:00Z" }, { status: "cancelled", created_at: "2026-12-22T03:00:00Z" }] },
      // cancelled last week, refund noted today: not today's cancellation
      { status: "cancelled", history: [{ status: "cancelled", created_at: "2026-12-15T10:00:00Z" }, { status: "cancelled", created_at: "2026-12-22T04:00:00Z" }] },
      { status: "returned", history: [{ status: "returned", created_at: "2026-12-21T19:30:00Z" }] }, // 00:30 PK today
      { status: "returned", history: [{ status: "returned", created_at: "2026-12-21T18:59:00Z" }] }, // 23:59 PK yesterday
      { status: "delivered", history: [{ status: "delivered", created_at: "2026-12-22T04:00:00Z" }] },
      { status: "cancelled", history: null },
    ];
    expect(countClosedToday(orders, start)).toBe(2);
  });
  it("lists products at or below their own reorder level, lowest first, with a public thumbnail only", () => {
    const rows = lowStockRows([
      { id: "a", name: "A", stock: 4, low_stock_threshold: 5, images: [{ url: "/r.webp", sort_order: 0, bucket: "review-images" }, { url: "/p.webp", sort_order: 1, bucket: "product-images" }] },
      { id: "b", name: "B", stock: 0, low_stock_threshold: 5, images: [{ url: "/r.webp", sort_order: 0, bucket: "review-images" }] },
      { id: "c", name: "C", stock: 6, low_stock_threshold: 5 },
      { id: "d", name: "D", stock: 9, low_stock_threshold: 10, images: null },
    ]);
    expect(rows.map((r) => r.id)).toEqual(["b", "a", "d"]);
    expect(rows[0].image).toBeNull();
    expect(rows[1].image).toBe("/p.webp");
  });
});

describe("charts", () => {
  it("groups sales by category, biggest first, with the rest as Other", () => {
    const items = [
      { line_total: "1000", category: "Helmets" },
      { line_total: 500, category: "Gloves" },
      { line_total: 700, category: "Helmets" },
      { line_total: 50, category: null },
      { line_total: 0, category: "Covers" },
      { line_total: 300, category: "Locks" },
    ];
    expect(categorySales(items, 2)).toEqual([
      { key: "Helmets", label: "Helmets", value: 1700 },
      { key: "Gloves", label: "Gloves", value: 500 },
      { key: "__other", label: "Other", value: 350 },
    ]);
    expect(categorySales([])).toEqual([]);
  });
  it("orders the status breakdown by pipeline and refuses partial data", () => {
    const counts = { pending: 2, confirmed: 1, processing: 0, shipped: 3, delivered: 5, cancelled: 1, returned: 0 };
    const s = statusBreakdown(counts, ORDER_STATUS_LABEL)!;
    expect(s.map((x) => x.key)).toEqual(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"]);
    expect(s.reduce((n, x) => n + x.value, 0)).toBe(12);
    expect(statusBreakdown({ ...counts, shipped: null }, ORDER_STATUS_LABEL)).toBeNull();
  });
  it("builds donut arcs that cover the circle exactly and skips zeros", () => {
    const arcs = donutArcs(
      [
        { key: "a", label: "A", value: 3 },
        { key: "b", label: "B", value: 0 },
        { key: "c", label: "C", value: 1 },
      ],
      100,
    );
    expect(arcs.map((a) => a.key)).toEqual(["a", "c"]);
    expect(arcs[0].dash).toBe("75 25");
    expect(arcs[1].offset).toBe(-75);
    expect(arcs.reduce((s, a) => s + a.share, 0)).toBeCloseTo(1);
    expect(donutArcs([{ key: "a", label: "A", value: 0 }], 100)).toEqual([]);
  });
  it("scales line points to the series maximum and keeps an all-zero series on the baseline", () => {
    expect(linePoints([0, 5, 10], 100, 50)).toEqual([
      { x: 0, y: 50 },
      { x: 50, y: 25 },
      { x: 100, y: 0 },
    ]);
    expect(linePoints([0, 0]).every((p) => p.y === 100)).toBe(true);
    expect(linePoints([7], 300, 120)).toEqual([{ x: 150, y: 0 }]);
    expect(pathOf([{ x: 0, y: 1 }, { x: 2.5, y: 3 }])).toBe("M0.00,1.00 L2.50,3.00");
  });
  it("gives bars a visible sliver for small non-zero values and none for zero", () => {
    expect(barPercent(1, 1000)).toBe(2);
    expect(barPercent(0, 1000)).toBe(0);
    expect(barPercent(500, 1000)).toBe(50);
    expect(barPercent(5, 0)).toBe(0);
  });
});

describe("buildActivity", () => {
  const labels = { status: ORDER_STATUS_LABEL, payment: PAYMENT_STATUS_LABEL };
  const order = { id: "o1", order_number: "SK-1001", customer_name: "Ayesha Khan", created_at: "2026-12-22T03:00:00Z" };
  const history: HistoryRow[] = [
    { id: "h1", status: "pending", payment_status: "unpaid", created_at: "2026-12-22T03:00:00Z", order },
    { id: "h2", status: "shipped", payment_status: "unpaid", created_at: "2026-12-22T04:00:00Z", order },
    { id: "h3", status: "pending", payment_status: "unpaid", created_at: "2026-12-22T04:10:00Z", order: null },
  ];
  const movements: MovementRow[] = [
    { id: "m1", change: -1, stock_after: 9, reason: "order", created_at: "2026-12-22T03:00:00Z", product: { name: "Helmet" }, variant: null, order: { order_number: "SK-1001" } },
    { id: "m2", change: 5, stock_after: 14, reason: "admin_set", created_at: "2026-12-22T04:30:00Z", product: { name: "Gloves" }, variant: { name: "L" }, order: null },
    { id: "m3", change: 1, stock_after: 3, reason: "cancel", created_at: "2026-12-21T10:00:00Z", product: { name: "Cover" }, variant: null, order: { order_number: "SK-0999" } },
  ];
  const customers = [{ id: "u1", full_name: "Bilal Ahmed", created_at: "2026-12-22T04:45:00Z" }];

  it("merges orders, stock changes and customers, newest first, without stock taken by orders", () => {
    const feed = buildActivity({ history, movements, customers }, labels, 10);
    expect(feed.map((a) => a.id)).toEqual(["c-u1", "s-m2", "h-h2", "h-h1", "s-m3"]);
    expect(feed.find((a) => a.id === "h-h1")).toMatchObject({ kind: "order", title: "New order from Ayesha", detail: "SK-1001", href: "/admin/orders/o1" });
    expect(feed.find((a) => a.id === "h-h2")).toMatchObject({ kind: "status", title: "Order shipped", detail: "SK-1001 · Payment: unpaid" });
    expect(feed.find((a) => a.id === "s-m2")).toMatchObject({ title: "Stock +5 · now 14", detail: "Gloves (L) — Stock count" });
    expect(feed.find((a) => a.id === "s-m3")?.detail).toBe("Cover — Back from cancelled SK-0999");
    expect(feed.find((a) => a.id === "c-u1")).toMatchObject({ kind: "customer", detail: "Bilal", href: "/admin/customers/u1" });
  });
  it("respects the limit", () => {
    expect(buildActivity({ history, movements, customers }, labels, 2)).toHaveLength(2);
  });
  it("shows only the newest few stock changes, so a bulk count cannot fill the feed", () => {
    const bulk: MovementRow[] = Array.from({ length: 10 }, (_, i) => ({ ...movements[1], id: `b${i}`, created_at: `2026-12-22T04:5${i}:00Z` }));
    const feed = buildActivity({ history, movements: bulk, customers }, labels, 8, 3);
    expect(feed.filter((a) => a.kind === "stock").map((a) => a.id)).toEqual(["s-b9", "s-b8", "s-b7"]);
    expect(feed.some((a) => a.kind === "order")).toBe(true);
  });
  it("is empty without data", () => {
    expect(buildActivity({ history: [], movements: [], customers: [] }, labels)).toEqual([]);
  });
});
