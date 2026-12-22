import type { HomepageConfig } from "@/types";

export interface HomepageRefs {
  categories: { slug: string; name: string; is_visible: boolean }[];
  products: { slug: string; name: string; status: string }[];
}

/**
 * Checks homepage selections against the catalogue.
 * unknown  = slugs that don't exist at all (refused on save);
 * warnings = items that exist but customers won't see (hidden category, draft or archived product).
 */
export function checkHomepage(config: HomepageConfig, refs: HomepageRefs): { unknown: string[]; warnings: string[] } {
  const cats = new Map(refs.categories.map((c) => [c.slug, c]));
  const prods = new Map(refs.products.map((p) => [p.slug, p]));
  const unknown = new Set<string>();
  const warnings: string[] = [];

  const catSlots: [string, string][] = [
    ...(config.essentials ?? []).map((e, i) => [e.slug, `Essentials card ${i + 1}`] as [string, string]),
    ...(config.showcase ?? []).map((s, i) => [s.slug, `Category showcase card ${i + 1}`] as [string, string]),
  ];
  for (const [slug, where] of catSlots) {
    const c = cats.get(slug);
    if (!c) unknown.add(slug);
    else if (!c.is_visible) warnings.push(`${where}: category "${c.name}" is hidden, so the card is skipped.`);
  }

  const prodSlots: [string, string][] = [
    ...(config.gps_spotlight_slug ? [[config.gps_spotlight_slug, "GPS spotlight"] as [string, string]] : []),
    ...(config.helmet_spotlight_slug ? [[config.helmet_spotlight_slug, "Helmet spotlight"] as [string, string]] : []),
    ...(config.featured_slugs ?? []).map((s) => [s, "Featured"] as [string, string]),
    ...(config.new_arrival_slugs ?? []).map((s) => [s, "New arrivals"] as [string, string]),
  ];
  for (const [slug, where] of prodSlots) {
    const p = prods.get(slug);
    if (!p) unknown.add(slug);
    else if (p.status !== "active") warnings.push(`${where}: "${p.name}" is ${p.status === "archived" ? "archived" : "a draft"}, so customers don't see it.`);
  }
  return { unknown: [...unknown], warnings };
}
