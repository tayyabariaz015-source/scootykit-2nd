import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { CategoryIcon } from "@/components/ui/category-icon";
import { SectionHeading } from "@/components/ui/misc";
import { TurnCard } from "@/components/home/turn-card";
import "./essentials.css";
import type { Category } from "@/types";

// Local-only cut-outs (see next.config.ts): supplier photographs, not in git until usage rights are confirmed.
// A build without them shows the category photo from admin, or the category icon.
const HAS_SHOWCASE = process.env.NEXT_PUBLIC_SK_SHOWCASE === "1";

type Essential = {
  slug: string;
  need: string;
  blurb: string;
  tone: "lavender" | "beige" | "cream";
  file: string;
  alt: string;
  /** Names of the real photographed angles, in turning order */
  views: string[];
};

const ESSENTIALS: Essential[] = [
  {
    slug: "scooty-helmets",
    need: "Protect",
    blurb: "Lightweight city protection",
    tone: "lavender",
    file: "helmet",
    alt: "Modular flip-up scooty helmet",
    views: ["Front", "Side", "Back", "Flip-up"],
  },
  {
    slug: "anti-theft-disc-locks",
    need: "Secure",
    blurb: "Park with peace of mind",
    tone: "beige",
    file: "lock",
    alt: "Anti-theft disc lock with its key in the lock cylinder and the disc slot visible",
    views: ["With keys", "Lock body"],
  },
  {
    slug: "scooty-mobile-holders",
    need: "Navigate",
    blurb: "Navigate hands-free",
    tone: "cream",
    file: "cradle",
    alt: "Scooty mobile holder seen from the front",
    views: ["Front", "Mirror", "Side", "Bar"],
  },
  {
    slug: "riding-raincoats",
    need: "Stay dry",
    blurb: "Ready for monsoon rides",
    tone: "lavender",
    file: "raincoat",
    alt: "Hooded two-piece riding rain suit",
    views: ["Front", "Back"],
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

function Product({ item, category }: { item: Essential; category: Category }) {
  if (HAS_SHOWCASE) {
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

export function FeaturedCategories({ categories }: { categories: Category[] }) {
  const featured = ESSENTIALS.flatMap((item) => {
    const category = categories.find((c) => c.slug === item.slug);
    return category ? [{ item, category }] : [];
  });
  if (featured.length === 0) return null;

  return (
    <section className="container-page pt-14 sm:pt-18">
      <SectionHeading eyebrow="Rider essentials" title="Built around your daily ride" description="Protect, secure, navigate and stay dry: choose what your next ride needs." />
      <div className="grid auto-rows-fr grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-5 lg:grid-cols-4">
        {featured.map(({ item, category }) => (
          <TurnCard
            key={item.slug}
            href={`/category/${item.slug}`}
            views={HAS_SHOWCASE ? item.views.length : 1}
            className="sk-ess-card group flex flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-[var(--shadow-card)]"
          >
            {/* Product visual on its own stage, apart from the text below */}
            <div className={`sk-ess-stage sk-ess-${item.tone}`} data-turn-stage>
              <span className="sk-ess-shadow sk-ess-still" aria-hidden="true" />
              <div className="sk-ess-product">
                <Product item={item} category={category} />
              </div>
              {HAS_SHOWCASE && (
                <span className="sk-ess-hint" aria-hidden="true">
                  Tap to turn
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col border-t border-line p-3 sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-purple-900">{item.need}</p>
              <h3 className="mt-1 text-base font-extrabold leading-snug text-ink sm:text-xl">{category.name}</h3>
              <p className="mt-1 text-xs text-muted sm:text-sm">{item.blurb}</p>

              {HAS_SHOWCASE && (
                <ul className="mt-3 flex flex-wrap gap-1" aria-hidden="true">
                  {item.views.map((view) => (
                    <li key={view} className="sk-ess-chip rounded-full bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-900">
                      {view}
                    </li>
                  ))}
                </ul>
              )}

              <span className="mt-auto block pt-4">
                <span className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-purple-900 px-3 text-sm font-semibold text-white transition-colors group-hover:bg-purple-950">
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
