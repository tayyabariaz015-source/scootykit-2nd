/**
 * Stand-in catalogue for design previews. Everything here is made up and labelled
 * "Demo": it is never written to, or mixed with, a real database.
 */
import { DEMO_CATEGORIES } from "@/lib/demo/categories";
import { loadCuratedCatalog, loadLocalCatalog, type LocalProduct } from "@/lib/demo/local";
import { effectivePrice } from "@/lib/commerce/pricing";
import type { ProductFilters, ProductPage } from "@/lib/data/catalog";
import type { Category, Product, ProductImage, ProductSummary } from "@/types";

const uuid = (group: string, n: number) => `00000000-0000-4000-${group}-${String(n).padStart(12, "0")}`;

// [name, category slug, drawing, price, sale price, stock, featured, popularity]
const ROWS: [string, string, string, number, number | null, number, boolean, number][] = [
  ["Demo Half-Face Helmet", "scooty-helmets", "helmet", 3500, 3000, 12, true, 9],
  ["Demo Open-Face Helmet with a Longer Product Name for Layout Checks", "scooty-helmets", "helmet", 4000, null, 8, false, 4],
  ["Demo City Helmet", "scooty-helmets", "helmet", 2500, null, 3, true, 6],
  ["Demo Disc Lock", "anti-theft-disc-locks", "lock", 1500, 1200, 20, true, 8],
  ["Demo Disc Lock with Reminder Cable", "anti-theft-disc-locks", "lock", 2000, null, 0, false, 2],
  ["Demo Handlebar Phone Holder", "scooty-mobile-holders", "holder", 1000, null, 25, true, 10],
  ["Demo Mirror-Mount Phone Holder", "scooty-mobile-holders", "holder", 1200, null, 14, false, 3],
  ["Demo Scooty Body Cover", "scooty-covers", "cover", 2000, 1800, 18, true, 7],
  ["Demo Rain-Ready Scooty Cover", "scooty-covers", "cover", 2500, null, 9, false, 1],
  ["Demo Riding Gloves", "riding-gloves", "glove", 1000, null, 30, true, 5],
  ["Demo GPS Tracker", "gps-trackers", "pin", 5000, 4500, 6, true, 0],
  ["Demo Rear Storage Box", "scooty-storage-boxes", "box", 4500, null, 7, false, 0],
  ["Demo Riding Raincoat", "riding-raincoats", "coat", 2000, null, 11, false, 0],
  ["Demo LED Light", "scooty-led-lights", "light", 800, null, 40, false, 0],
  ["Demo Side Mirror Pair", "scooty-mirrors", "mirror", 1500, null, 16, true, 0],
  ["Demo Portable Tyre Inflator", "portable-tyre-inflators", "pump", 5500, null, 5, false, 0],
  ["Demo Seat Cover", "scooty-seat-covers", "seat", 900, null, 22, false, 0],
];

const categoryId = (slug: string) => uuid("9000", DEMO_CATEGORIES.findIndex((c) => c.slug === slug) + 1);

const DEMO_PRODUCTS: (Product & { popularity: number })[] = ROWS.map(([name, category, drawing, price, sale, stock, featured, popularity], i) => {
  const cat = DEMO_CATEGORIES.find((c) => c.slug === category)!;
  const images: ProductImage[] = ["a", "b", "c"].map((variant, n) => ({
    id: uuid("a000", i * 3 + n + 1),
    url: `/demo/${drawing}-${variant}.svg`,
    alt: `${name} (illustration)`,
    sort_order: n,
  }));
  const date = new Date(Date.UTC(2026, 0, 28 - i)).toISOString();
  return {
    id: uuid("8000", i + 1),
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    sku: `DEMO-${String(i + 1).padStart(3, "0")}`,
    price,
    sale_price: sale,
    stock,
    is_featured: featured,
    status: "active",
    low_stock_threshold: 5,
    short_description: "Demo item shown for design review. It is not for sale and the price is not real.",
    description:
      "This is placeholder text for reviewing the page design. The real description, specifications, photos and price will be added after they are verified.\n\nA second paragraph shows how longer descriptions wrap on desktop and mobile.",
    features: ["Sample feature line one", "Sample feature line two", "Sample feature line three"],
    specifications: [
      { label: "Material", value: "Sample value" },
      { label: "Size", value: "Sample value" },
      { label: "Colour", value: "Sample value" },
    ],
    image: images[0],
    images,
    category: { id: categoryId(cat.slug), name: cat.name, slug: cat.slug },
    seo_title: null,
    seo_description: null,
    created_at: date,
    updated_at: date,
    popularity,
  };
});

// Real photos for local review. No price, stock or sales are known, so none are shown.
function fromLocal(list: LocalProduct[]): (Product & { popularity: number })[] {
  return list.map((p, i) => {
    const cat = DEMO_CATEGORIES.find((c) => c.slug === p.category)!;
    const images: ProductImage[] = p.images.map((url, n) => ({
      id: uuid("b000", i * 10 + n + 1),
      url,
      alt: p.image_alts?.[n] ?? `${p.name}, photo ${n + 1}`,
      sort_order: n,
    }));
    const date = new Date(Date.UTC(2026, 0, 1) - i * 60_000).toISOString();
    return {
      id: uuid("7000", i + 1),
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      price: 0,
      sale_price: null,
      stock: 0,
      is_featured: p.featured,
      status: "active",
      low_stock_threshold: 5,
      short_description: p.short_description,
      description: p.description,
      features: p.features ?? [],
      specifications: p.specifications,
      image: images[0],
      images,
      category: { id: categoryId(cat.slug), name: cat.name, slug: cat.slug },
      seo_title: null,
      seo_description: null,
      created_at: date,
      updated_at: date,
      popularity: 0,
    };
  });
}

const local = loadLocalCatalog();
const PRODUCTS = local ? fromLocal(local) : DEMO_PRODUCTS;
// With the curated catalogue, only its categories are live; the rest are hidden like draft products.
const ACTIVE_CATEGORIES = loadCuratedCatalog()?.active_categories ?? null;

function summary(p: Product): ProductSummary {
  const { id, name, slug, price, sale_price, stock, is_featured, short_description, image, category } = p;
  return { id, name, slug, price, sale_price, stock, is_featured, short_description, image, category };
}

export function categories(): Category[] {
  const list = ACTIVE_CATEGORIES ? DEMO_CATEGORIES.filter((c) => ACTIVE_CATEGORIES.includes(c.slug)) : DEMO_CATEGORIES;
  return list.map((c) => {
    const leadImage = PRODUCTS.find((p) => p.category?.slug === c.slug)?.image?.url ?? null;
    return {
      ...c,
      id: categoryId(c.slug),
      image_url: leadImage,
      is_visible: true,
      seo_title: null,
      seo_description: null,
      product_count: PRODUCTS.filter((p) => p.category?.slug === c.slug).length,
    };
  });
}

export const categoryBySlug = (slug: string) => categories().find((c) => c.slug === slug) ?? null;

export function products(filters: ProductFilters = {}): ProductPage {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 24, 1), 60);
  const page = Math.max(filters.page ?? 1, 1);
  const q = filters.q?.trim().toLowerCase();
  const list = PRODUCTS.filter((p) => {
    const price = effectivePrice(p);
    if (q && !p.name.toLowerCase().includes(q)) return false;
    if (filters.categoryIds?.length && !filters.categoryIds.includes(p.category!.id)) return false;
    if (filters.minPrice !== undefined && Number.isFinite(filters.minPrice) && price < filters.minPrice) return false;
    if (filters.maxPrice !== undefined && Number.isFinite(filters.maxPrice) && price > filters.maxPrice) return false;
    if (filters.availability === "in_stock" && p.stock <= 0) return false;
    if (filters.availability === "out_of_stock" && p.stock > 0) return false;
    return true;
  });
  if (filters.sort === "price_asc") list.sort((a, b) => effectivePrice(a) - effectivePrice(b));
  else if (filters.sort === "price_desc") list.sort((a, b) => effectivePrice(b) - effectivePrice(a));
  else if (filters.sort === "popular") list.sort((a, b) => b.popularity - a.popularity);
  return {
    products: list.slice((page - 1) * pageSize, page * pageSize).map(summary),
    total: list.length,
    page,
    pageCount: Math.ceil(list.length / pageSize),
    pageSize,
  };
}

const take = (list: Product[], limit: number) => list.slice(0, limit).map(summary);

export const featured = (limit: number) => take(PRODUCTS.filter((p) => p.is_featured), limit);
export const bestSellers = (limit: number) => take([...PRODUCTS].filter((p) => p.popularity > 0).sort((a, b) => b.popularity - a.popularity), limit);
export const newest = (limit: number) => take(PRODUCTS, limit);
export const onSale = (limit: number) => take(PRODUCTS.filter((p) => p.sale_price !== null), limit);
export const inCategory = (id: string, limit: number) => take(PRODUCTS.filter((p) => p.category?.id === id), limit);

export const productBySlug = (slug: string): Product | null => PRODUCTS.find((p) => p.slug === slug) ?? null;

export function related(product: Product, limit: number): ProductSummary[] {
  const others = PRODUCTS.filter((p) => p.id !== product.id);
  const same = others.filter((p) => p.category?.id === product.category?.id);
  return take([...same, ...others.filter((p) => !same.includes(p))], limit);
}

export const byIds = (ids: string[]) => PRODUCTS.filter((p) => ids.includes(p.id)).map(summary);
export const slugs = () => PRODUCTS.map((p) => ({ slug: p.slug, updated_at: p.updated_at }));
