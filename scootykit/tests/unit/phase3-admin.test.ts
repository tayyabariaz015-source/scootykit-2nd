import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/commerce/csv";
import { checkHomepage } from "@/lib/commerce/homepage-check";
import { parseSalesReport, salesReportCsv } from "@/lib/commerce/sales-report";
import { SEO_DEFAULTS, storeMetadata } from "@/lib/seo";
import { seoSettingsSchema } from "@/lib/validation/schemas";

describe("storeMetadata", () => {
  const empty = { seo_title: null, seo_description: null, seo_image_url: null };
  it("falls back to the built-in title and description and adds no image", () => {
    const m = storeMetadata(empty, "https://example.test");
    expect(m.title).toEqual({ absolute: SEO_DEFAULTS.title, template: SEO_DEFAULTS.titleTemplate });
    expect(m.description).toBe(SEO_DEFAULTS.description);
    expect(m.openGraph).not.toHaveProperty("images");
    expect(m.twitter).not.toHaveProperty("images");
  });
  it("uses the store's own text and share image", () => {
    const m = storeMetadata({ seo_title: " Scooty parts ", seo_description: "Desc", seo_image_url: "/brand/share.png" }, "https://example.test");
    expect(m.title).toEqual({ absolute: "Scooty parts", template: SEO_DEFAULTS.titleTemplate });
    expect(m.description).toBe("Desc");
    expect(m.openGraph).toMatchObject({ title: "Scooty parts", siteName: "ScootyKit", images: [{ url: "/brand/share.png", alt: "Scooty parts" }] });
    expect(m.twitter).toMatchObject({ images: ["/brand/share.png"] });
  });
  it("treats whitespace-only values as empty", () => {
    const m = storeMetadata({ seo_title: "  ", seo_description: " ", seo_image_url: " " }, "https://example.test");
    expect(m.description).toBe(SEO_DEFAULTS.description);
    expect(m.openGraph).not.toHaveProperty("images");
  });
});

describe("seoSettingsSchema", () => {
  it("turns empty fields into null", () => {
    expect(seoSettingsSchema.parse({ seo_title: " ", seo_description: "", seo_image_url: "" })).toEqual({ seo_title: null, seo_description: null, seo_image_url: null });
  });
  it("enforces the database limits", () => {
    expect(seoSettingsSchema.safeParse({ seo_title: "x".repeat(71), seo_description: "", seo_image_url: "" }).success).toBe(false);
    expect(seoSettingsSchema.safeParse({ seo_title: "", seo_description: "x".repeat(171), seo_image_url: "" }).success).toBe(false);
    expect(seoSettingsSchema.safeParse({ seo_title: "x".repeat(70), seo_description: "x".repeat(170), seo_image_url: "" }).success).toBe(true);
  });
  it("accepts https and site paths only", () => {
    const img = (u: string) => seoSettingsSchema.safeParse({ seo_title: "", seo_description: "", seo_image_url: u }).success;
    expect(img("https://cdn.example/x.png")).toBe(true);
    expect(img("/brand/share.png")).toBe(true);
    expect(img("http://cdn.example/x.png")).toBe(false);
    expect(img("//evil.example/x.png")).toBe(false);
    expect(img("javascript:alert(1)")).toBe(false);
    expect(img(`https://x/${"a".repeat(500)}`)).toBe(false);
  });
});

describe("csv", () => {
  it("quotes text, escapes quotes and neutralises formulas", () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("=SUM(A1)")).toBe(`"'=SUM(A1)"`);
    expect(csvCell("+92300")).toBe(`"'+92300"`);
    expect(csvCell("@x")).toBe(`"'@x"`);
    expect(csvCell(null)).toBe('""');
  });
  it("keeps numbers plain", () => {
    expect(toCsv([["a", 1, 2.5], [-3]])).toBe('"a",1,2.5\n-3');
  });
});

describe("sales report", () => {
  const raw = {
    from: "2026-12-01",
    to: "2026-12-02",
    orders: 3,
    placed_orders: 2,
    cancelled_orders: 1,
    returned_orders: 0,
    gross_revenue: "5000.00",
    collected_revenue: 2000,
    items_subtotal: 4700,
    delivery_charges: 300,
    discounts: 0,
    units: 4,
    average_order: 2500,
    by_status: { pending: 1, delivered: 1, cancelled: 1 },
    by_payment_method: { cod: { orders: 2, revenue: 5000 } },
    daily: [
      { day: "2026-12-01", orders: 1, revenue: 2000 },
      { day: "2026-12-02T00:00:00", orders: 1, revenue: 3000 },
    ],
    top_products: [{ name: "=Helmet", units: 3, revenue: 4000 }],
    top_cities: [{ city: "Lahore", orders: 2, revenue: 5000 }],
  };
  it("parses numbers given as text and trims day values", () => {
    const r = parseSalesReport(raw);
    expect(r.gross_revenue).toBe(5000);
    expect(r.daily[1].day).toBe("2026-12-02");
    expect(r.by_payment_method.cod).toEqual({ orders: 2, revenue: 5000 });
  });
  it("never throws on missing or broken data", () => {
    const r = parseSalesReport(null);
    expect(r.orders).toBe(0);
    expect(r.daily).toEqual([]);
    expect(parseSalesReport({ daily: "x", by_status: [1], gross_revenue: "abc" }).gross_revenue).toBe(0);
  });
  it("exports a safe CSV with summary, daily rows, products and cities", () => {
    const csv = salesReportCsv(parseSalesReport(raw));
    const lines = csv.split("\n");
    expect(lines[0]).toBe('"ScootyKit sales report","2026-12-01 to 2026-12-02","Pakistan time"');
    expect(csv).toContain('"Order value, PKR",5000');
    expect(csv).toContain('"2026-12-01",1,2000');
    expect(csv).toContain(`"'=Helmet",3,4000`);
    expect(csv).toContain('"Lahore",2,5000');
  });
});

describe("checkHomepage", () => {
  const refs = {
    categories: [
      { slug: "helmets", name: "Helmets", is_visible: true },
      { slug: "covers", name: "Covers", is_visible: false },
    ],
    products: [
      { slug: "gps-1", name: "GPS One", status: "active" },
      { slug: "draft-1", name: "Draft One", status: "draft" },
      { slug: "old-1", name: "Old One", status: "archived" },
    ],
  };
  it("accepts an empty (default) homepage", () => {
    expect(checkHomepage({}, refs)).toEqual({ unknown: [], warnings: [] });
  });
  it("reports missing slugs once and warns about hidden/draft/archived items", () => {
    const r = checkHomepage(
      {
        essentials: [{ slug: "helmets" }, { slug: "covers" }, { slug: "gone" }, { slug: "helmets" }],
        gps_spotlight_slug: "draft-1",
        featured_slugs: ["gps-1", "old-1", "gone"],
      },
      refs,
    );
    expect(r.unknown).toEqual(["gone"]);
    expect(r.warnings).toEqual([
      'Essentials card 2: category "Covers" is hidden, so the card is skipped.',
      'GPS spotlight: "Draft One" is a draft, so customers don\'t see it.',
      'Featured: "Old One" is archived, so customers don\'t see it.',
    ]);
  });
});
