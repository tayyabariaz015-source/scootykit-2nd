import { describe, expect, it } from "vitest";
import {
  addDays,
  isIsoDay,
  nextIsoDay,
  parseOrderFilters,
  parseReportRange,
  phoneSearchTerm,
  pkDayStart,
  pkToday,
} from "@/lib/validation/admin-filters";

describe("isIsoDay", () => {
  it("accepts real days only", () => {
    expect(isIsoDay("2026-12-22")).toBe(true);
    expect(isIsoDay("2028-02-29")).toBe(true);
    expect(isIsoDay("2026-02-30")).toBe(false);
    expect(isIsoDay("2026-13-01")).toBe(false);
    expect(isIsoDay("22-12-2026")).toBe(false);
    expect(isIsoDay("2026-12-22T00:00")).toBe(false);
    expect(isIsoDay("")).toBe(false);
  });
});

describe("parseOrderFilters", () => {
  it("keeps valid values", () => {
    expect(
      parseOrderFilters({ q: " SK-261222 ", status: "shipped", payment: "paid", method: "cod", from: "2026-12-01", to: "2026-12-22", page: "3" }),
    ).toEqual({ q: "SK-261222", status: "shipped", payment: "paid", method: "cod", from: "2026-12-01", to: "2026-12-22", page: 3 });
  });
  it("drops invalid values instead of failing", () => {
    expect(parseOrderFilters({ status: "hacked", payment: "free", method: "card", from: "2026-02-30", to: "yesterday", page: "-4" })).toEqual({
      q: "",
      status: "",
      payment: "",
      method: "",
      from: "",
      to: "",
      page: 1,
    });
  });
  it("uses the first of repeated params and swaps a reversed range", () => {
    const f = parseOrderFilters({ status: ["pending", "shipped"], from: "2026-12-20", to: "2026-12-01" });
    expect(f.status).toBe("pending");
    expect([f.from, f.to]).toEqual(["2026-12-01", "2026-12-20"]);
  });
  it("caps the search text", () => {
    expect(parseOrderFilters({ q: "x".repeat(200) }).q).toBe("");
  });
});

describe("Pakistan-time day boundaries", () => {
  it("builds +05:00 timestamps and next days across month/year ends", () => {
    expect(pkDayStart("2026-12-22")).toBe("2026-12-22T00:00:00+05:00");
    expect(nextIsoDay("2026-12-31")).toBe("2027-01-01");
    expect(nextIsoDay("2028-02-28")).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("knows today in Pakistan (UTC+5)", () => {
    expect(pkToday(new Date("2026-12-21T19:30:00Z"))).toBe("2026-12-22"); // 00:30 in Karachi
    expect(pkToday(new Date("2026-12-21T18:59:00Z"))).toBe("2026-12-21");
  });
});

describe("parseReportRange", () => {
  const now = new Date("2026-12-22T07:00:00Z");
  it("defaults to the last 30 days", () => {
    expect(parseReportRange({}, now)).toEqual({ from: "2026-11-23", to: "2026-12-22" });
  });
  it("swaps reversed and clamps over-long ranges", () => {
    expect(parseReportRange({ from: "2026-12-10", to: "2026-12-01" }, now)).toEqual({ from: "2026-12-01", to: "2026-12-10" });
    expect(parseReportRange({ from: "2020-01-01", to: "2026-12-22" }, now)).toEqual({ from: "2025-12-21", to: "2026-12-22" });
  });
  it("ignores invalid days", () => {
    expect(parseReportRange({ from: "nope", to: "2026-12-05" }, now)).toEqual({ from: "2026-11-06", to: "2026-12-05" });
  });
});

describe("phoneSearchTerm", () => {
  it("turns international numbers into the stored 03… form", () => {
    expect(phoneSearchTerm("+92 300 1234567")).toBe("03001234567");
    expect(phoneSearchTerm("923001234567")).toBe("03001234567");
    expect(phoneSearchTerm("0300-1234567")).toBe("03001234567");
  });
  it("leaves partial numbers and names alone", () => {
    expect(phoneSearchTerm("4567")).toBe("4567");
    expect(phoneSearchTerm("Ali Khan")).toBe("Ali Khan");
    expect(phoneSearchTerm("3001234")).toBe("3001234");
  });
});
