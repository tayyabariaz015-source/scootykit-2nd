import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CategoryIcon } from "@/components/ui/category-icon";
import { SectionHeading } from "@/components/ui/misc";
import { Orbit } from "@/components/home/essentials";
import { ParallaxGrid } from "@/components/home/parallax-grid";
import { Reveal } from "@/components/home/reveal";
import "./category-showcase.css";
import type { Category } from "@/types";

// Local-only cut-outs, like the "Rider essentials" ones (see next.config.ts and .gitignore).
const HAS_SHOWCASE = process.env.NEXT_PUBLIC_SK_SHOWCASE === "1";

// Four categories that the "Rider essentials" row above does not already show.
const SHOWCASE = [
  { slug: "riding-gloves", benefit: "Better grip and hand protection on every ride.", tone: "lavender", file: "gloves", alt: "Pair of long-cuff riding gloves with knuckle guards" },
  { slug: "scooty-storage-boxes", benefit: "Extra space on the back for your daily essentials.", tone: "beige", file: "boxes", alt: "Rear top box for a scooty" },
  { slug: "scooty-covers", benefit: "Keep dust, sun and rain off your parked scooty.", tone: "beige", file: "covers", alt: "Full-size cover fitted over a parked scooter" },
  { slug: "scooty-led-lights", benefit: "Stay easier to see on evening rides.", tone: "lavender", file: "lights", alt: "Pair of LED indicator lights" },
] as const;

function Product({ file, alt, category }: { file: string; alt: string; category: Category }) {
  if (HAS_SHOWCASE) {
    return <Image src={`/images/showcase/cat-${file}.webp`} alt={alt} width={900} height={900} sizes="(min-width: 768px) 560px, 92vw" className="h-full w-full object-contain" />;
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

export function ShopByCategory({ categories }: { categories: Category[] }) {
  const cards = SHOWCASE.flatMap((item) => {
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

      <ParallaxGrid className="grid auto-rows-fr grid-cols-1 gap-5 md:grid-cols-2 lg:gap-7">
        {cards.map(({ slug, benefit, tone, file, alt, category }, i) => (
          <Reveal key={slug} delay={(i % 2) * 120}>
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

              <div className="flex flex-1 flex-col gap-4 border-t border-line p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7 md:flex-col md:items-start xl:flex-row xl:items-center">
                <div>
                  <span className="mb-3 block h-1.5 w-12 rounded-full bg-lime-400" aria-hidden="true" />
                  <h3 className="text-2xl font-extrabold leading-tight text-ink lg:text-[1.75rem]">{category.name}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{benefit}</p>
                </div>
                <span className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-purple-900 px-6 text-sm font-bold text-white transition-colors group-hover:bg-purple-950">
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
