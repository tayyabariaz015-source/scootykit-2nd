import { describe, expect, it } from "vitest";
import { isDemoBuild } from "@/lib/demo/flag";
import * as demo from "@/lib/demo/catalog";

describe("design preview switch", () => {
  it("is on for Vercel previews, even with database settings or hidden system variables", () => {
    expect(isDemoBuild({ VERCEL: "1", VERCEL_ENV: "preview", NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co" }, "/vercel/path0")).toBe(true);
    expect(isDemoBuild({}, "/vercel/path0/scootykit")).toBe(true);
  });

  it("is off for production and for local work", () => {
    expect(isDemoBuild({ VERCEL: "1", VERCEL_ENV: "production" }, "/vercel/path0")).toBe(false);
    expect(isDemoBuild({}, "C:/projects/scootykit")).toBe(false);
  });

  it("can be forced on, or opted out of for a preview that has its own test database", () => {
    expect(isDemoBuild({ SK_DEMO_PREVIEW: "1" }, "/home/me")).toBe(true);
    expect(isDemoBuild({ VERCEL: "1", VERCEL_ENV: "preview", SK_PREVIEW_DATABASE: "1" }, "/vercel/path0")).toBe(false);
  });
});

describe("demo catalogue", () => {
  const all = demo.products({ pageSize: 60 }).products;

  it("labels every product and illustration as demo", () => {
    expect(all.length).toBeGreaterThan(12);
    for (const p of all) {
      expect(p.name.startsWith("Demo ")).toBe(true);
      expect(p.image?.url.startsWith("/demo/")).toBe(true);
    }
    expect(new Set(all.map((p) => p.slug)).size).toBe(all.length);
  });

  it("filters and sorts like the real shop", () => {
    expect(demo.categories()).toHaveLength(27);
    const helmets = demo.categoryBySlug("scooty-helmets")!;
    expect(demo.products({ categoryIds: [helmets.id] }).total).toBe(helmets.product_count);
    expect(demo.products({ availability: "out_of_stock" }).total).toBe(1);
    const cheap = demo.products({ sort: "price_asc" }).products.map((p) => p.sale_price ?? p.price);
    expect(cheap).toEqual([...cheap].sort((a, b) => a - b));
    expect(demo.byIds([all[0].id])).toHaveLength(1);
  });
});
