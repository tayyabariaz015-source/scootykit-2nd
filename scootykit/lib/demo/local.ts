/**
 * Optional catalogue for internal review of temporary product photos.
 * The data file and the photos are git-ignored, so a build from GitHub never has them; they reach Vercel only
 * through a direct upload to a deployment that is behind Vercel Authentication.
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
}

export function loadLocalCatalog(): LocalProduct[] | null {
  if (process.env.SK_LOCAL_CATALOG !== "1") return null;
  const file = path.join(process.cwd(), "local-catalog", "products.json");
  if (!fs.existsSync(file)) throw new Error("SK_LOCAL_CATALOG is on but local-catalog/products.json is missing.");
  return JSON.parse(fs.readFileSync(file, "utf8")) as LocalProduct[];
}
