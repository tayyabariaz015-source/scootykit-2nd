import type { Metadata } from "next";
import type { StoreSettings } from "@/types";

/** Built-in search defaults. The admin SEO screen can override them store-wide (migration 06). */
export const SEO_DEFAULTS = {
  title: "ScootyKit — Electric Scooty & Scooter Accessories in Pakistan",
  description:
    "Shop premium electric scooty and scooter accessories in Pakistan — helmets, gloves, covers, anti-theft locks, mobile holders, LED lights and more. Cash on Delivery available.",
  titleTemplate: "%s | ScootyKit",
} as const;

export const SEO_LIMITS = { title: 70, description: 170, imageUrl: 500 } as const;

/**
 * Store-wide metadata for the storefront. Pages that set their own title/description/image still win
 * (Next.js merges child metadata over this). The store's own share image is used only when one is set.
 */
export function storeMetadata(settings: Pick<StoreSettings, "seo_title" | "seo_description" | "seo_image_url">, siteUrl: string): Metadata {
  const title = settings.seo_title?.trim() || SEO_DEFAULTS.title;
  const description = settings.seo_description?.trim() || SEO_DEFAULTS.description;
  const image = settings.seo_image_url?.trim() || null;
  return {
    // absolute: the root layout's "%s | ScootyKit" template must not wrap the store title itself;
    // template: pages below still get "Page | ScootyKit".
    title: { absolute: title, template: SEO_DEFAULTS.titleTemplate },
    description,
    openGraph: {
      type: "website",
      siteName: "ScootyKit",
      locale: "en_PK",
      url: siteUrl,
      title,
      description,
      ...(image ? { images: [{ url: image, alt: title }] } : {}),
    },
    twitter: { card: "summary_large_image", title, description, ...(image ? { images: [image] } : {}) },
  };
}
