import type { Category } from "@/types";

export interface CategoryGroupDef {
  id: string;
  title: string;
  blurb: string;
  slugs: string[];
}

// Blurbs describe the 10 active categories (catalogue curation 2026-12-17). The slug lists still include the
// hidden categories so they regroup on their own if reactivated; update the blurbs then.
export const CATEGORY_GROUPS: CategoryGroupDef[] = [
  {
    id: "safety",
    title: "Helmets & Riding Safety",
    blurb: "Helmets and riding gloves for daily rides.",
    slugs: ["scooty-helmets", "riding-gloves", "riding-glasses", "knee-elbow-guards", "scooty-dupatta-guards"],
  },
  {
    id: "security",
    title: "Anti-Theft & Tracking",
    blurb: "GPS tracking to help keep your scooty protected.",
    slugs: ["anti-theft-disc-locks", "gps-trackers"],
  },
  {
    id: "smart",
    title: "Mobile & Smart Tech",
    blurb: "Mirror and handlebar phone holders.",
    slugs: ["scooty-mobile-holders", "helmet-bluetooth-intercoms"],
  },
  {
    id: "storage",
    title: "Storage & Luggage",
    blurb: "Top boxes and side saddle bags.",
    slugs: ["scooty-storage-boxes", "scooty-baskets", "scooty-side-bags"],
  },
  {
    id: "protection",
    title: "Covers & Protection",
    blurb: "Full-body covers for your parked scooty.",
    slugs: ["scooty-covers", "scooty-seat-covers", "riding-raincoats", "scooty-windshields", "scooty-parking-side-stand-pads"],
  },
  {
    id: "electrical",
    title: "Lighting & Electrical",
    blurb: "LED auxiliary lights and indicators.",
    slugs: ["scooty-led-lights", "scooty-horns", "scooty-battery-voltage-meters"],
  },
  {
    id: "comfort",
    title: "Grips & Comfort",
    blurb: "Handlebar grips and passenger footrests.",
    slugs: [
      "scooty-mirrors",
      "scooty-handlebar-grips",
      "scooty-backrests",
      "scooty-footrests",
      "portable-tyre-inflators",
      "tyre-puncture-repair-kits",
      "scooty-stickers-decals",
    ],
  },
];

export function groupCategories<T extends Pick<Category, "slug">>(categories: T[]) {
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const used = new Set<string>();
  const groups = CATEGORY_GROUPS.map((g) => {
    const items = g.slugs.map((s) => bySlug.get(s)).filter((c): c is T => Boolean(c));
    for (const item of items) used.add(item.slug);
    return { ...g, items };
  }).filter((g) => g.items.length > 0);

  const rest = categories.filter((c) => !used.has(c.slug));
  if (rest.length > 0) {
    groups.push({ id: "other", title: "More Accessories", blurb: "Additional scooty parts & essentials.", slugs: [], items: rest });
  }
  return groups;
}
