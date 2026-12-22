import { z } from "zod";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/commerce/status";

/**
 * Admin list and report filters arrive as URL search params. Anything invalid is dropped
 * (never an error page), so a hand-edited URL simply shows the unfiltered list.
 */

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day as YYYY-MM-DD (rejects 2026-02-30). */
export function isIsoDay(value: string): boolean {
  if (!ISO_DAY.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Valid day or "" (empty and invalid both become ""). */
const day = z.string().trim().refine(isIsoDay).catch("");
/** One of the allowed values or "". */
const pick = <T extends string>(values: readonly T[]) =>
  z.string().refine((v) => (values as readonly string[]).includes(v)).catch("") as unknown as z.ZodType<T | "">;

export const PAYMENT_METHODS = ["cod", "bank_transfer"] as const;

export const orderFiltersSchema = z.object({
  q: z.string().trim().max(60).catch(""),
  status: pick(ORDER_STATUSES),
  payment: pick(PAYMENT_STATUSES),
  method: pick(PAYMENT_METHODS),
  from: day,
  to: day,
  page: z.coerce.number().int().min(1).max(10000).catch(1),
});
export type OrderFilters = z.infer<typeof orderFiltersSchema>;

/** First value of each search param, then validated. */
export function parseOrderFilters(sp: Record<string, string | string[] | undefined>): OrderFilters {
  const first = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const f = orderFiltersSchema.parse({
    q: first("q") ?? "",
    status: first("status") ?? "",
    payment: first("payment") ?? "",
    method: first("method") ?? "",
    from: first("from") ?? "",
    to: first("to") ?? "",
    page: first("page") ?? 1,
  });
  // a reversed range is swapped rather than refused
  if (f.from && f.to && f.from > f.to) return { ...f, from: f.to, to: f.from };
  return f;
}

/**
 * Phones are stored as 03XXXXXXXXX. A search typed in international form (+92 300 …, 92300…)
 * is rewritten to that form; anything else (part of a number, a name) is searched as typed.
 */
export function phoneSearchTerm(q: string): string {
  const compact = q.replace(/[\s-]/g, "");
  const m = /^\+?92(3\d{2,9})$/.exec(compact);
  if (m) return `0${m[1]}`;
  if (/^03\d{2,9}$/.test(compact)) return compact;
  return q;
}

/** Start of a Pakistan-time day (UTC+5, no daylight saving) as an ISO timestamp. */
export function pkDayStart(isoDay: string): string {
  return `${isoDay}T00:00:00+05:00`;
}

/** The day after, as YYYY-MM-DD. */
export function nextIsoDay(isoDay: string): string {
  const d = new Date(`${isoDay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Today in Pakistan, as YYYY-MM-DD. */
export function pkToday(now = new Date()): string {
  return new Date(now.getTime() + 5 * 3600_000).toISOString().slice(0, 10);
}

export function addDays(isoDay: string, days: number): string {
  const d = new Date(`${isoDay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const MAX_REPORT_DAYS = 366;

/**
 * Report range from search params: defaults to the last 30 days, swaps a reversed range and
 * clamps anything longer than a year (the database refuses longer ranges too).
 */
export function parseReportRange(sp: Record<string, string | string[] | undefined>, now = new Date()): { from: string; to: string } {
  const first = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  };
  const today = pkToday(now);
  let to = isIsoDay(first("to")) ? first("to") : today;
  let from = isIsoDay(first("from")) ? first("from") : addDays(to, -29);
  if (from > to) [from, to] = [to, from];
  if (Date.parse(to) - Date.parse(from) > MAX_REPORT_DAYS * 86_400_000) from = addDays(to, -MAX_REPORT_DAYS);
  return { from, to };
}
