import "server-only";
import { cache } from "react";
import { DEMO_PREVIEW, isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { toNullableNumber } from "@/lib/utils";
import { homepageSchema } from "@/lib/validation/schemas";
import type { DeliveryZone, HomepageConfig, StoreSettings } from "@/types";

export const DEFAULT_SETTINGS: StoreSettings = {
  store_name: "ScootyKit",
  tagline: "Everything Your Scooty Needs.",
  announcement_text: null,
  announcement_link: null,
  announcement_active: false,
  contact_email: null,
  contact_phone: null,
  whatsapp_number: null,
  business_address: null,
  business_hours: null,
  bank_transfer_enabled: false,
  bank_name: null,
  bank_account_title: null,
  bank_account_number: null,
  bank_iban: null,
  bank_instructions: null,
  cod_enabled: true,
  free_delivery_threshold: null,
  delivery_estimate_text: null,
  hero_image_url: null,
  social_facebook: null,
  social_instagram: null,
  social_tiktok: null,
  // Phase 2. Until migration 05 is applied these columns don't exist, so the safe values apply.
  ordering_enabled: false,
  newsletter_enabled: true,
  return_policy: null,
  shipping_policy: null,
  privacy_policy: null,
  terms_conditions: null,
  homepage: {},
  // Migration 06. Until it is applied these stay empty and the built-in title/description apply.
  seo_title: null,
  seo_description: null,
  seo_image_url: null,
};

/** A preview says what it is in the announcement bar. */
const DEMO_SETTINGS: StoreSettings = {
  ...DEFAULT_SETTINGS,
  announcement_active: true,
  announcement_text:
    process.env.SK_LOCAL_CATALOG === "1"
      ? "Local review only: product photos are not approved for publishing. Prices and stock are not set."
      : "Design preview: demo products and prices. Ordering and sign-in are switched off.",
};

/** Cached per request: the store layout, its metadata and the page can all ask without extra queries. */
export const getStoreSettings = cache(async function getStoreSettings(): Promise<StoreSettings> {
  if (DEMO_PREVIEW) return DEMO_SETTINGS;
  if (!isSupabaseConfigured()) return DEFAULT_SETTINGS;
  const { data, error } = await createPublicClient().from("store_settings").select("*").eq("id", 1).maybeSingle();
  if (error || !data) {
    if (error) console.error("[settings]", error);
    return DEFAULT_SETTINGS;
  }
  return {
    ...DEFAULT_SETTINGS,
    ...data,
    free_delivery_threshold: toNullableNumber(data.free_delivery_threshold),
    ordering_enabled: data.ordering_enabled === true,
    homepage: parseHomepage(data.homepage),
  } as StoreSettings;
});

/** Homepage selections are re-validated on read, so a bad value can only fall back to the defaults. */
export function parseHomepage(raw: unknown): HomepageConfig {
  const parsed = homepageSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : {};
}

export async function getActiveDeliveryZones(): Promise<DeliveryZone[]> {
  if (!isSupabaseConfigured()) return [];
  const { data } = await createPublicClient()
    .from("delivery_zones")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");
  return (data ?? []).map((z) => ({ ...z, charge: Number(z.charge) })) as DeliveryZone[];
}

/** Mirrors public.resolve_delivery_charge for display. The DB decides the charged amount. */
export function resolveDeliveryCharge(
  zones: DeliveryZone[],
  province: string,
  city: string,
  subtotal: number,
  freeThreshold: number | null,
): number | null {
  if (freeThreshold !== null && subtotal >= freeThreshold) return 0;
  const p = province.trim().toLowerCase();
  const c = city.trim().toLowerCase();
  const active = zones.filter((z) => z.is_active);
  const cityZone = active.find((z) => z.city && z.province && z.city.toLowerCase() === c && z.province.toLowerCase() === p);
  if (cityZone) return cityZone.charge;
  const provZone = active.find((z) => !z.city && z.province && z.province.toLowerCase() === p);
  if (provZone) return provZone.charge;
  const def = active.find((z) => !z.city && !z.province);
  return def ? def.charge : null;
}
