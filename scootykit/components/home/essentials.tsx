import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { CategoryIcon } from "@/components/ui/category-icon";
import { SectionHeading } from "@/components/ui/misc";
import { TurnCard } from "@/components/home/turn-card";
import "./essentials.css";
import type { Category, HomepageConfig } from "@/types";

// Local-only cut-outs (see next.config.ts): illustrative renders of the active catalogue products, not in git until
// their usage rights are reviewed (see the asset register).
// A build without them shows the category photo from admin, or the category icon.
const HAS_SHOWCASE = process.env.NEXT_PUBLIC_SK_SHOWCASE === "1";

type Essential = {
  slug: string;
  need: string;
  blurb: string;
  tone: "lavender" | "beige" | "cream";
  /** Bundled turning cut-out; null for a category the admin picked that has none (shows its photo or icon). */
  file: string | null;
  alt: string;
  /** Names of the real photographed angles, in turning order */
  views: string[];
};

export const ESSENTIALS: Essential[] = [
  {
    slug: "scooty-helmets",
    need: "Protect",
    blurb: "Lightweight city protection",
    tone: "lavender",
    file: "ess3-helmet",
    alt: "Retro open-face scooty helmet with a peak visor (illustrative render)",
    views: ["Front", "Side", "Rear"],
  },
  {
    slug: "gps-trackers",
    need: "Secure",
    blurb: "Park with peace of mind",
    tone: "lavender",
    file: "ess3-gps",
    alt: "Rechargeable magnetic GPS tracker (illustrative render)",
    views: ["Top", "Side", "Base", "Cable"],
  },
  {
    slug: "scooty-mobile-holders",
    need: "Navigate",
    blurb: "Navigate hands-free",
    tone: "lavender",
    file: "ess3-holder",
    alt: "Mirror-mount scooty phone holder seen from the front (illustrative render)",
    views: ["Front", "With phone", "Side"],
  },
  {
    slug: "scooty-side-bags",
    need: "Carry",
    blurb: "Room for the daily load",
    tone: "lavender",
    file: "ess3-bags",
    alt: "Pair of black expandable saddlebags (illustrative render)",
    views: ["Pair", "Side", "Expanded", "Rain cover"],
  },
];

// Used by the category showcase only. Two rings per product, drawn twice (behind and in front) so they wrap around it.
export function Orbit({ front = false }: { front?: boolean }) {
  const rings = [
    { tone: "sk-ess-ring-purple", rx: 91, ry: 26, tilt: -9 },
    { tone: "sk-ess-ring-lime", rx: 82, ry: 21, tilt: 10 },
  ];
  return (
    <svg viewBox="0 0 200 200" className={`sk-ess-orbit ${front ? "sk-ess-orbit-front" : ""}`} aria-hidden="true">
      {rings.map(({ tone, rx, ry, tilt }) => (
        <g key={tilt} className={tone} transform={`rotate(${tilt} 100 140)`}>
          <ellipse className="sk-ess-track" cx="100" cy="140" rx={rx} ry={ry} />
          <ellipse className="sk-ess-comet" cx="100" cy="140" rx={rx} ry={ry} pathLength={100} />
          <ellipse className="sk-ess-spark" cx="100" cy="140" rx={rx} ry={ry} pathLength={100} />
        </g>
      ))}
    </svg>
  );
}

/** Admin selections (Homepage page). A slot keeps its approved cut-out only while it shows the same category. */
function resolveEssentials(config?: HomepageConfig["essentials"]): Essential[] {
  if (!config || config.length !== ESSENTIALS.length) return ESSENTIALS;
  return config.map((slot, i) => {
    const base = ESSENTIALS.find((e) => e.slug === slot.slug);
    return {
      ...(base ?? { slug: slot.slug, tone: ESSENTIALS[i].tone, file: null, alt: "", views: [], need: ESSENTIALS[i].need, blurb: "" }),
      need: slot.need || base?.need || ESSENTIALS[i].need,
      blurb: slot.blurb || base?.blurb || "",
    };
  });
}

const hasTurn = (item: Essential) => HAS_SHOWCASE && item.file !== null;

function Product({ item, category }: { item: Essential; category: Category }) {
  if (hasTurn(item)) {
    return item.views.map((view, i) => (
      <Image
        key={i}
        src={`/images/showcase/${item.file}-${i + 1}.webp`}
        alt={i === 0 ? item.alt : ""}
        width={640}
        height={640}
        sizes="(min-width: 1024px) 280px, 50vw"
        className="sk-ess-view sk-ess-angle"
      />
    ));
  }
  if (category.image_url) {
    return (
      // An admin photo is a normal rectangle, so it shows as a rounded print
      <span className="absolute inset-[8%] overflow-hidden rounded-2xl shadow-[var(--shadow-lift)]">
        <Image src={category.image_url} alt={category.name} fill sizes="(min-width: 1024px) 280px, 50vw" className="object-cover" />
      </span>
    );
  }
  return (
    <span className="absolute inset-[22%] grid place-items-center rounded-full bg-purple-900 text-lime-400 shadow-[var(--shadow-lift)]">
      <CategoryIcon name={category.icon} className="h-1/2 w-1/2" />
    </span>
  );
}

export function FeaturedCategories({ categories, config }: { categories: Category[]; config?: HomepageConfig["essentials"] }) {
  const featured = resolveEssentials(config).flatMap((item) => {
    const category = categories.find((c) => c.slug === item.slug);
    return category ? [{ item, category }] : [];
  });
  if (featured.length === 0) return null;

  return (
    <section className="container-page pt-14 sm:pt-18">
      <SectionHeading eyebrow="Rider essentials" title="Built around your daily ride" description="Protect, secure, navigate and carry: choose what your next ride needs." />
      <div className="grid auto-rows-fr grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-5 lg:grid-cols-4">
        {featured.map(({ item, category }) => (
          <TurnCard
            key={item.slug}
            href={`/category/${item.slug}`}
            views={hasTurn(item) ? item.views.length : 1}
            className="sk-si sk-ess-card group flex flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-[var(--shadow-card)]"
          >
            {/* Product visual on its own stage, apart from the text below */}
            <div className={`sk-ess-stage sk-ess-${item.tone}`} data-turn-stage>
              <span className="sk-ess-shadow sk-ess-still" aria-hidden="true" />
              <div className="sk-ess-product">
                <Product item={item} category={category} />
              </div>
              {hasTurn(item) && (
                <span className="sk-ess-hint" aria-hidden="true">
                  Tap to turn
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col border-t border-line p-3 sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-purple-900">{item.need}</p>
              <h3 className="mt-1 text-base font-extrabold leading-snug text-ink sm:text-xl">{category.name}</h3>
              <p className="mt-1 text-xs text-muted sm:text-sm">{item.blurb}</p>

              {hasTurn(item) && (
                <ul className="mt-3 flex flex-wrap gap-1" aria-hidden="true">
                  {item.views.map((view) => (
                    <li key={view} className="sk-ess-chip rounded-full bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-900">
                      {view}
                    </li>
                  ))}
                </ul>
              )}

              <span className="mt-auto block pt-4">
                <span className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#D0FF00] px-3 text-sm font-bold text-[#24242A] transition-colors group-hover:bg-[#B7E600]">
                  Shop Now
                  <span className="sr-only">: {category.name}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </span>
            </div>
          </TurnCard>
        ))}
      </div>
    </section>
  );
}
