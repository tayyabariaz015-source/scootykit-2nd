/**
 * Sales report (public.admin_sales_report, migration 06): typed shape, defensive parsing and CSV export.
 * Money is PKR. "Placed" excludes cancelled and returned orders; "collected" = paid or delivered.
 */
import { toCsv } from "./csv";

export interface SalesReport {
  from: string;
  to: string;
  orders: number;
  placed_orders: number;
  cancelled_orders: number;
  returned_orders: number;
  gross_revenue: number;
  collected_revenue: number;
  items_subtotal: number;
  delivery_charges: number;
  discounts: number;
  units: number;
  average_order: number;
  by_status: Record<string, number>;
  by_payment_method: Record<string, { orders: number; revenue: number }>;
  daily: { day: string; orders: number; revenue: number }[];
  top_products: { name: string; units: number; revenue: number }[];
  top_cities: { city: string; orders: number; revenue: number }[];
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export function parseSalesReport(raw: unknown): SalesReport {
  const r = obj(raw);
  return {
    from: str(r.from),
    to: str(r.to),
    orders: num(r.orders),
    placed_orders: num(r.placed_orders),
    cancelled_orders: num(r.cancelled_orders),
    returned_orders: num(r.returned_orders),
    gross_revenue: num(r.gross_revenue),
    collected_revenue: num(r.collected_revenue),
    items_subtotal: num(r.items_subtotal),
    delivery_charges: num(r.delivery_charges),
    discounts: num(r.discounts),
    units: num(r.units),
    average_order: num(r.average_order),
    by_status: Object.fromEntries(Object.entries(obj(r.by_status)).map(([k, v]) => [k, num(v)])),
    by_payment_method: Object.fromEntries(Object.entries(obj(r.by_payment_method)).map(([k, v]) => [k, { orders: num(obj(v).orders), revenue: num(obj(v).revenue) }])),
    daily: arr(r.daily).map((d) => ({ day: str(d.day).slice(0, 10), orders: num(d.orders), revenue: num(d.revenue) })),
    top_products: arr(r.top_products).map((p) => ({ name: str(p.name), units: num(p.units), revenue: num(p.revenue) })),
    top_cities: arr(r.top_cities).map((c) => ({ city: str(c.city), orders: num(c.orders), revenue: num(c.revenue) })),
  };
}

/** One CSV file with a summary block, then the daily rows, top products and top cities. */
export function salesReportCsv(r: SalesReport): string {
  const rows: unknown[][] = [
    ["ScootyKit sales report", `${r.from} to ${r.to}`, "Pakistan time"],
    [],
    ["Summary", "Value"],
    ["Orders (all)", r.orders],
    ["Orders placed (excl. cancelled/returned)", r.placed_orders],
    ["Cancelled orders", r.cancelled_orders],
    ["Returned orders", r.returned_orders],
    ["Order value, PKR", r.gross_revenue],
    ["Collected (paid or delivered), PKR", r.collected_revenue],
    ["Items subtotal, PKR", r.items_subtotal],
    ["Delivery charges, PKR", r.delivery_charges],
    ["Discounts, PKR", r.discounts],
    ["Units sold", r.units],
    ["Average order, PKR", r.average_order],
    [],
    ["Day", "Orders", "Order value PKR"],
    ...r.daily.map((d) => [d.day, d.orders, d.revenue]),
    [],
    ["Top products", "Units", "Value PKR"],
    ...r.top_products.map((p) => [p.name, p.units, p.revenue]),
    [],
    ["Top cities", "Orders", "Value PKR"],
    ...r.top_cities.map((c) => [c.city, c.orders, c.revenue]),
  ];
  return toCsv(rows);
}
