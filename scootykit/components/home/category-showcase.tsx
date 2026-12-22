import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CategoryIcon } from "@/components/ui/category-icon";
import { SectionHeading } from "@/components/ui/misc";
import { Orbit } from "@/components/home/essentials";
import { ParallaxGrid } from "@/components/home/parallax-grid";
import { Reveal } from "@/components/home/reveal";
import "./category-showcase.css";
import type { Category, HomepageConfig } from "@/types";

// Local-only cut-outs of active catalogue products, like the "Rider essentials" ones (see next.config.ts and .gitignore).
const HAS_SHOWCASE = process.env.NEXT_PUBLIC_SK_SHOWCASE === "1";

// Six of the ten approved categories, shown as 3 + 3. To change one, edit this list and add its cut-out as
// public/images/showcase/cat3-<file>.webp. All six use the same lavender stage.
export const SHOWCASE = [
  { slug: "riding-gloves", benefit: "Better grip and hand protection on every ride.", tone: "lavender", file: "gloves", alt: "Pair of black full-finger riding gloves with knuckle guards (illustrative render)" },
  { slug: "scooty-storage-boxes", benefit: "Extra space on the back for your daily essentials.", tone: "lavender", file: "boxes", alt: "Compact black top box with a red reflector (illustrative render)" },
  { slug: "scooty-covers", benefit: "Keep dust, sun and rain off your parked scooty.", tone: "lavender", file: "covers", alt: "Black heavy-duty cover fitted over a parked scooty (illustrative render)" },
  { slug: "scooty-led-lights", benefit: "Stay easier to see on evening rides.", tone: "lavender", file: "lights", alt: "Three-lens LED auxiliary light with a bar clamp (illustrative render)" },
  { slug: "scooty-handlebar-grips", benefit: "A comfortable, secure hold on the handlebar.", tone: "lavender", file: "grips", alt: "Pair of red and black rubber handlebar grips (illustrative render)" },
  { slug: "scooty-footrests", benefit: "Fold-away rests for a more comfortable pillion ride.", tone: "lavender", file: "footrests", alt: "Pair of black folding anti-slip passenger footrests (illustrative render)" },
] as const;

function Product({ file, alt, category }: { file: string | null; alt: string; category: Category }) {
  if (HAS_SHOWCASE && file) {
    return <Image src={`/images/showcase/cat3-${file}.webp`} alt={alt} width={900} height={900} sizes="(min-width: 1024px) 400px, (min-width: 768px) 46vw, 92vw" className="h-full w-full object-contain" />;
  }
  if (category.image_url) {
    return (
      <span className="absolute inset-y-0 inset-x-[14%] overflow-hidden rounded-2xl shadow-[var(--shadow-lift)]">
        <Image src={category.image_url} alt={category.name} fill sizes="(min-width: 768px) 420px, 70vw" className="object-cover" />
      </span>
    );
  }
  return (
    <span className="absolute left-1/2 top-1/2 grid aspect-square h-[70%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-purple-900 text-lime-400 shadow-[var(--shadow-lift)]">
      <CategoryIcon name={category.icon} className="h-1/2 w-1/2" />
    </span>
  );
}

/** Admin selections (Homepage page). A card keeps its approved cut-out only while it shows the same category. */
function resolveShowcase(config?: HomepageConfig["showcase"]) {
  if (!config || config.length !== SHOWCASE.length) return SHOWCASE.map((s) => ({ ...s, file: s.file as string | null, alt: s.alt as string }));
  return config.map((slot) => {
    const base = SHOWCASE.find((s) => s.slug === slot.slug);
    return {
      slug: slot.slug,
      benefit: slot.benefit || base?.benefit || "",
      tone: "lavender" as const,
      file: (base?.file ?? null) as string | null,
      alt: (base?.alt ?? "") as string,
    };
  });
}

export function ShopByCategory({ categories, config }: { categories: Category[]; config?: HomepageConfig["showcase"] }) {
  const cards = resolveShowcase(config).flatMap((item) => {
    const category = categories.find((c) => c.slug === item.slug);
    return category ? [{ ...item, category }] : [];
  });
  if (cards.length === 0) return null;

  return (
    <section className="container-page pt-16 sm:pt-24">
      <SectionHeading
        eyebrow="Shop by category"
        title="Categories for Every Rider"
        description="Gear for your hands, your storage, your parking spot and your night rides."
        action={
          <Link href="/categories" className="inline-flex items-center gap-1 text-sm font-semibold text-purple-900 hover:underline">
            View all categories <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <ParallaxGrid className="grid auto-rows-fr grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {cards.map(({ slug, benefit, tone, file, alt, category }, i) => (
          <Reveal key={slug} delay={(i % 3) * 110}>
            <Link
              href={`/category/${slug}`}
              data-parallax
              className="sk-cat-card group flex h-full flex-col overflow-hidden rounded-[2rem] border border-line bg-card shadow-[var(--shadow-card)]"
            >
              <div className={`sk-ess-stage sk-cat-stage sk-ess-${tone}`}>
                <Orbit />
                <span className="sk-ess-shadow" aria-hidden="true" />
                <div className="sk-ess-depth">
                  <div className="sk-cat-zoom">
                    <div className="sk-ess-float">
                      <Product file={file} alt={alt} category={category} />
                    </div>
                  </div>
                </div>
                <Orbit front />
              </div>

              <div className="flex flex-1 flex-col gap-4 border-t border-line p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 md:flex-col md:items-start lg:p-6">
                <div>
                  <span className="mb-3 block h-1.5 w-12 rounded-full bg-lime-400" aria-hidden="true" />
                  <h3 className="text-2xl font-extrabold leading-tight text-ink">{category.name}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{benefit}</p>
                </div>
                <span className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D0FF00] px-6 text-sm font-bold text-[#24242A] transition-colors group-hover:bg-[#B7E600]">
                  Shop Now
                  <span className="sr-only">: {category.name}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </ParallaxGrid>

      <div className="mt-10 flex justify-center sm:mt-12">
        <Link href="/shop" className="sk-cat-explore group inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-purple-950 px-9 text-base font-bold text-white sm:text-lg">
          Explore More Products
          <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
