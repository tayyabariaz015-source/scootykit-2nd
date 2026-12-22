import { GpsSpotlightSection } from "./product-spotlights";
import type { Category, Product } from "@/types";

export function GpsBanner({ categories, product }: { categories?: Category[]; product?: Product | null }) {
  const category = categories?.find((c) => c.slug === "gps-trackers");
  if (categories && !category && !product) return null;
  return <GpsSpotlightSection product={product} />;
}
