/**
 * Optional catalogue for internal review of temporary product photos.
 * The data files and the photos are git-ignored, so a build from GitHub never has them; they reach Vercel only
 * through a direct upload to a deployment that is behind Vercel Authentication.
 *
 * local-catalog/products.json is the master list (every researched product, kept unchanged).
 * local-catalog/curated-catalogue.json, when present, is the active storefront: only its products are served and
 * every other master product stays a draft (kept on disk, never shown).
 */
import fs from "node:fs";
import path from "node:path";

export interface LocalProduct {
  slug: string;
  name: string;
  category: string;
  sku: string | null;
  short_description: string;
  description: string;
  specifications: { label: string; value: string }[];
  images: string[];
  review: string | null;
  featured: boolean;
  /** Curated catalogue only */
  features?: string[];
  image_alts?: string[];
}

interface CuratedCatalogue {
  version: string;
  active_categories: string[];
  products: (LocalProduct & { sheetId: number; sourceSlug: string })[];
}

const dir = () => path.join(process.cwd(), "local-catalog");

export function loadCuratedCatalog(): CuratedCatalogue | null {
  if (process.env.SK_LOCAL_CATALOG !== "1") return null;
  const file = path.join(dir(), "curated-catalogue.json");
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8")) as CuratedCatalogue;
}

export function loadLocalCatalog(): LocalProduct[] | null {
  if (process.env.SK_LOCAL_CATALOG !== "1") return null;
  const curated = loadCuratedCatalog();
  if (curated) return curated.products;
  const file = path.join(dir(), "products.json");
  if (!fs.existsSync(file)) throw new Error("SK_LOCAL_CATALOG is on but local-catalog/products.json is missing.");
  return JSON.parse(fs.readFileSync(file, "utf8")) as LocalProduct[];
}
