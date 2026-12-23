"use server";
import { z } from "zod";
import { getProductBySlug } from "@/lib/data/catalog";
import type { ProductImage, ProductSummary } from "@/types";

const slugSchema = z.string().min(1).max(120).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export type QuickViewProduct = ProductSummary & { images: ProductImage[] };

/** Quick view on a product card: fresh price, stock and options plus all images of one active product. */
export async function getQuickViewProduct(slug: string): Promise<QuickViewProduct | null> {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) return null;
  const p = await getProductBySlug(parsed.data);
  if (!p) return null;
  // Only what the quick view shows: no description, specifications, SEO or admin fields.
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    price: p.price,
    sale_price: p.sale_price,
    stock: p.stock,
    is_featured: p.is_featured,
    short_description: p.short_description,
    image: p.image,
    category: p.category,
    variants: p.variants,
    images: p.images,
  };
}
