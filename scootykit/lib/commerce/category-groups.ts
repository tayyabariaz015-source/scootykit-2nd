import type { Category } from "@/types";

export interface CategoryGroupDef {
  id: string;
  title: string;
  blurb: string;
  slugs: string[];
}

export const CATEGORY_GROUPS: CategoryGroupDef[] = [
  {
    id: "safety",
    title: "Helmets & Riding Safety",
    blurb: "Helmets, gloves, glasses & protective guards for daily rides.",
    slugs: ["scooty-helmets", "riding-gloves", "riding-glasses", "knee-elbow-guards", "scooty-dupatta-guards"],
  },
  {
    id: "security",
    title: "Locks & Anti-Theft",
    blurb: "Disc locks & GPS tracking to keep your scooty protected.",
    slugs: ["anti-theft-disc-locks", "gps-trackers"],
  },
  {
    id: "smart",
    title: "Mobile & Smart Tech",
    blurb: "Handlebar phone mounts & helmet Bluetooth intercoms.",
    slugs: ["scooty-mobile-holders", "helmet-bluetooth-intercoms"],
  },
  {
    id: "storage",
    title: "Storage & Luggage",
    blurb: "Top boxes, front baskets & side saddle bags.",
    slugs: ["scooty-storage-boxes", "scooty-baskets", "scooty-side-bags"],
  },
  {
    id: "protection",
    title: "Covers, Rain & Shielding",
    blurb: "All-weather body covers, raincoats, windshields & stand pads.",
    slugs: ["scooty-covers", "scooty-seat-covers", "riding-raincoats", "scooty-windshields", "scooty-parking-side-stand-pads"],
  },
  {
    id: "electrical",
    title: "Lighting & Electrical",
    blurb: "LED headlights, loud horns & EV battery voltage meters.",
    slugs: ["scooty-led-lights", "scooty-horns", "scooty-battery-voltage-meters"],
  },
  {
    id: "comfort",
    title: "Comfort, Mirrors & Tyres",
    blurb: "Mirrors, grips, backrests, footrests, decals & tyre care.",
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
