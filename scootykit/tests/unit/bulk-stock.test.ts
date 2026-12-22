import { describe, expect, it } from "vitest";
import { MAX_BULK_LINES, matchBulkStock, parseBulkStock, skuKey, type SkuTarget } from "@/lib/commerce/bulk-stock";
import { importRecordsSchema, variantsSchema } from "@/lib/validation/schemas";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const V1 = "33333333-3333-4333-8333-333333333333";

const targets: SkuTarget[] = [
  { productId: P1, variantId: null, name: "Helmet", sku: "SK-HEL-01", stock: 4, hasOptions: false },
  { productId: P2, variantId: null, name: "Gloves", sku: "SK-GLV", stock: 0, hasOptions: true },
  { productId: P2, variantId: V1, name: "Gloves – M", sku: "SK-GLV-M", stock: 2, hasOptions: false },
];

describe("parseBulkStock", () => {
  it("reads comma, semicolon, tab and space separated lines", () => {
    const r = parseBulkStock("A-1, 5\nB-2;6\nC-3\t7\nD-4   8\r\n");
    expect(r.errors).toEqual([]);
    expect(r.lines.map((l) => [l.sku, l.stock])).toEqual([
      ["A-1", 5],
      ["B-2", 6],
      ["C-3", 7],
      ["D-4", 8],
    ]);
  });

  it("reports a thousands separator instead of guessing what it meant", () => {
    // "E-5,1,200" could be 1200 or two values: it is reported, never guessed
    const r = parseBulkStock("E-5,1,200");
    expect(r.errors[0].message).toMatch(/3 values/);
    expect(parseBulkStock("E-5\t1,200").errors[0].message).toMatch(/3 values/);
  });

  it("skips blank lines, # comments and a header on the first line only", () => {
    const r = parseBulkStock("SKU,Stock\n\n# counted 21 Dec\nA-1,3\nsku,qty");
    expect(r.lines).toEqual([{ line: 4, sku: "A-1", stock: 3 }]);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0].line).toBe(5);
  });

  it("rejects negative, decimal, text and too-large stock", () => {
    const r = parseBulkStock("A,-1\nB,2.5\nC,ten\nD,1000001\nE,1000000\nF,0");
    expect(r.errors.map((e) => e.line)).toEqual([1, 2, 3, 4]);
    expect(r.lines.map((l) => l.stock)).toEqual([1_000_000, 0]);
  });

  it("rejects wrong value counts and overlong SKUs", () => {
    const r = parseBulkStock(`A\nB 1 2\n${"X".repeat(65)},1`);
    expect(r.errors.map((e) => e.line)).toEqual([1, 2, 3]);
    expect(r.errors[2].message).toMatch(/64/);
  });

  it("treats SKUs that differ only in case as the same and reports the repeat", () => {
    const r = parseBulkStock("abc-1,1\nABC-1,2");
    expect(r.lines).toHaveLength(1);
    expect(r.errors[0].message).toMatch(/already on line 1/);
  });

  it(`refuses more than ${MAX_BULK_LINES} lines`, () => {
    const text = Array.from({ length: MAX_BULK_LINES + 1 }, (_, i) => `S-${i},1`).join("\n");
    const r = parseBulkStock(text);
    expect(r.errors.some((e) => e.message.includes(String(MAX_BULK_LINES)))).toBe(true);
    expect(parseBulkStock(text.split("\n").slice(0, MAX_BULK_LINES).join("\n")).errors).toEqual([]);
  });

  it("skuKey ignores case and outer spaces", () => {
    expect(skuKey("  Sk-1 ")).toBe("sk-1");
  });
});

describe("matchBulkStock", () => {
  it("matches products and options case-insensitively", () => {
    const r = matchBulkStock(parseBulkStock("sk-hel-01, 9\nSK-GLV-M,3"), targets);
    expect(r.errors).toEqual([]);
    expect(r.matches).toEqual([
      { line: 1, sku: "SK-HEL-01", name: "Helmet", productId: P1, variantId: null, current: 4, next: 9 },
      { line: 2, sku: "SK-GLV-M", name: "Gloves – M", productId: P2, variantId: V1, current: 2, next: 3 },
    ]);
  });

  it("reports unknown SKUs, products with options and shared SKUs without guessing", () => {
    const shared: SkuTarget[] = [...targets, { productId: P1, variantId: V1, name: "Other", sku: "sk-hel-01 ", stock: 1, hasOptions: false }];
    const r = matchBulkStock(parseBulkStock("NOPE,1\nSK-GLV,5\nSK-HEL-01,2"), shared);
    expect(r.matches).toEqual([]);
    expect(r.errors[0]).toMatch(/no product or option has SKU NOPE/);
    expect(r.errors[1]).toMatch(/has options/);
    expect(r.errors[2]).toMatch(/shared by 2 items/);
  });

  it("carries parse errors through", () => {
    const r = matchBulkStock(parseBulkStock("SK-HEL-01,x"), targets);
    expect(r.matches).toEqual([]);
    expect(r.errors).toHaveLength(1);
  });
});

describe("variantsSchema SKUs", () => {
  const opt = (name: string, sku: string) => ({ name, sku, price: null, is_active: true });
  it("uppercases, trims and empties SKUs", () => {
    const r = variantsSchema.parse([opt("S", " sk-1 "), opt("M", "")]);
    expect(r.map((v) => v.sku)).toEqual(["SK-1", null]);
  });
  it("refuses two options with the same SKU in any case", () => {
    expect(variantsSchema.safeParse([opt("S", "sk-1"), opt("M", "SK-1")]).success).toBe(false);
    expect(variantsSchema.safeParse([opt("S", ""), opt("M", "")]).success).toBe(true);
  });
});

describe("importRecordsSchema", () => {
  it("accepts spreadsheet rows and drops Papa's extra-cells key", () => {
    const r = importRecordsSchema.parse([{ name: "Helmet", stock: 3, __parsed_extra: ["x"] }]);
    expect(r).toEqual([{ name: "Helmet", stock: 3 }]);
  });
  it("refuses empty, non-array, oversized and nested input", () => {
    expect(importRecordsSchema.safeParse([]).success).toBe(false);
    expect(importRecordsSchema.safeParse("rows").success).toBe(false);
    expect(importRecordsSchema.safeParse(Array.from({ length: 1001 }, () => ({ name: "x" }))).success).toBe(false);
    expect(importRecordsSchema.safeParse([{ name: { $gt: "" } }]).success).toBe(false);
    expect(importRecordsSchema.safeParse([{ name: "x".repeat(20_001) }]).success).toBe(false);
    expect(importRecordsSchema.safeParse([Object.fromEntries(Array.from({ length: 61 }, (_, i) => [`c${i}`, "v"]))]).success).toBe(false);
    expect(importRecordsSchema.safeParse([{ ["h".repeat(201)]: "v" }]).success).toBe(false);
  });
  it("gives friendly messages", () => {
    const r = importRecordsSchema.safeParse([]);
    expect(!r.success && r.error.issues[0].message).toBe("The file has no rows.");
    const big = importRecordsSchema.safeParse(Array.from({ length: 1001 }, () => ({ name: "x" })));
    expect(!big.success && big.error.issues[0].message).toBe("Import up to 1,000 rows at a time.");
  });
});
