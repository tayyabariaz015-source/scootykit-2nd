import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, CreditCard, Lock, PackageSearch, ShieldCheck, Smartphone, Sparkles, Star, Wallet, Zap } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { CategoryIcon } from "@/components/ui/category-icon";
import { SectionHeading } from "@/components/ui/misc";
import { ProductGrid } from "@/components/products/product-card";
import { formatDate } from "@/lib/utils";
import type { Category, ProductSummary, Review, StoreSettings } from "@/types";
import { HeroIllustration } from "./hero-illustration";

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------
const HERO_CHIPS = [
  { slug: "scooty-helmets", label: "Helmets", icon: "hard-hat", pos: "left-[0%] top-[2%]" },
  { slug: "anti-theft-disc-locks", label: "Disc Locks", icon: "lock", pos: "right-[0%] top-[-4%]" },
  { slug: "scooty-mobile-holders", label: "Mobile Holders", icon: "smartphone", pos: "left-[0%] bottom-[-4%]" },
  { slug: "gps-trackers", label: "GPS Trackers", icon: "map-pin", pos: "right-[0%] bottom-[-4%]" },
];

export function Hero({ settings }: { settings: StoreSettings }) {
  const perks = [
    settings.cod_enabled && { icon: Wallet, label: "Cash on Delivery" },
    { icon: ShieldCheck, label: "Secure checkout" },
    { icon: PackageSearch, label: "Easy order tracking" },
  ].filter(Boolean) as { icon: typeof Wallet; label: string }[];

  return (
    <section className="relative overflow-hidden bg-purple-900 text-surface">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.09]"
        style={{
          backgroundImage: "linear-gradient(#FAF7F0 1px, transparent 1px), linear-gradient(90deg, #FAF7F0 1px, transparent 1px)",
          backgroundSize: "52px 52px",
          maskImage: "radial-gradient(ellipse at 72% 42%, black, transparent 74%)",
        }}
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-purple-600/40 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-24 right-10 h-80 w-80 rounded-full bg-lime-400/15 blur-3xl" aria-hidden="true" />

      <div className="container-page relative grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.08fr_1fr] lg:gap-8 lg:py-24">
        <div className="animate-fade-up">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-purple-800/75 px-3.5 py-1.5 text-xs font-semibold text-surface">
            <span className="h-2 w-2 rounded-full bg-lime-400" aria-hidden="true" />
            Built for electric scooty &amp; scooter riders in Pakistan
          </p>
          <h1 className="font-display text-[2.5rem] font-extrabold leading-[1.04] tracking-[-0.03em] text-surface sm:text-6xl lg:text-[4rem]">
            Upgrade Your Ride. <span className="text-lime-400">Ride Smarter.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-purple-100/90">
            Discover premium accessories designed to make every scooty ride safer, smarter, and more comfortable.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/shop" size="lg">
              Shop Accessories <ArrowRight className="h-4.5 w-4.5" />
            </ButtonLink>
            <ButtonLink
              href="/categories"
              size="lg"
              variant="outline"
              className="border-white/25 bg-purple-800/55 text-surface hover:border-lime-400/70 hover:bg-purple-800"
            >
              Explore Categories
            </ButtonLink>
          </div>
          <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3">
            {perks.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2 text-sm font-medium text-purple-100">
                <Icon className="h-4.5 w-4.5 text-lime-400" aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-xl">
          {settings.hero_image_url ? (
            <div className="relative aspect-[10/7] overflow-hidden rounded-3xl border border-white/15 shadow-[var(--shadow-lift)]">
              <Image src={settings.hero_image_url} alt="Electric scooty with ScootyKit accessories" fill priority sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            </div>
          ) : (
            <HeroIllustration className="h-auto w-full" />
          )}
          {HERO_CHIPS.map((c) => (
            <Link
              key={c.slug}
              href={`/category/${c.slug}`}
              className={`absolute ${c.pos} hidden items-center gap-2 rounded-2xl border border-line bg-card/95 px-3 py-2 text-[13px] font-semibold text-ink shadow-lg backdrop-blur transition-transform hover:-translate-y-0.5 sm:flex`}
            >
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-lime-400 text-ink">
                <CategoryIcon name={c.icon} className="h-4 w-4" />
              </span>
              {c.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Featured categories (4 hero collection tiles)
// ---------------------------------------------------------------------------
const FEATURED_SLUGS = [
  { slug: "scooty-helmets", blurb: "Lightweight city protection" },
  { slug: "anti-theft-disc-locks", blurb: "Park with peace of mind" },
  { slug: "scooty-mobile-holders", blurb: "Navigate hands-free" },
  { slug: "riding-raincoats", blurb: "Ready for monsoon rides" },
];

export function FeaturedCategories({ categories }: { categories: Category[] }) {
  const featured = FEATURED_SLUGS.map((f) => {
    const c = categories.find((x) => x.slug === f.slug);
    return c ? { ...c, blurb: f.blurb } : null;
  }).filter((c): c is Category & { blurb: string } => c !== null);
  if (featured.length === 0) return null;

  return (
    <section className="container-page pt-14 sm:pt-18">
      <SectionHeading eyebrow="Rider essentials" title="Built around your daily ride" />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {featured.map((c, i) => (
          <Link
            key={c.slug}
            href={`/category/${c.slug}`}
            className={`group relative flex min-h-44 flex-col justify-between overflow-hidden rounded-3xl p-5 transition-transform hover:-translate-y-1 sm:min-h-56 sm:p-6 ${
              i === 0
                ? "bg-purple-900 text-surface shadow-[var(--shadow-card)]"
                : i === 1
                  ? "bg-purple-800 text-surface shadow-[var(--shadow-card)]"
                  : "border border-line bg-card text-ink shadow-[var(--shadow-card)] hover:border-purple-600/40"
            }`}
          >
            {c.image_url ? (
              <Image src={c.image_url} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover opacity-25 transition-opacity group-hover:opacity-35" />
            ) : null}
            <span
              className={`relative grid h-12 w-12 place-items-center rounded-2xl ${
                i < 2 ? "bg-lime-400 text-ink" : "bg-purple-900 text-lime-400"
              }`}
            >
              <CategoryIcon name={c.icon} className="h-6 w-6" />
            </span>
            <div className="relative">
              <h3 className={`text-lg font-bold sm:text-xl ${i < 2 ? "text-surface" : "text-ink"}`}>{c.name}</h3>
              <p className={`mt-1 text-sm ${i < 2 ? "text-purple-100/85" : "text-muted"}`}>{c.blurb}</p>
              <span className={`mt-3 inline-flex items-center gap-1 text-sm font-semibold ${i < 2 ? "text-lime-400" : "text-purple-900"}`}>
                Shop now <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Promotional banners (4 riding pillars — zero fake discounts)
// ---------------------------------------------------------------------------
const PROMO_PILLARS = [
  {
    eyebrow: "Riding Safety",
    title: "Helmets, gloves & visibility gear",
    text: "Daily protection built for traffic, sun glare, and night rides.",
    href: "/category/scooty-helmets",
    cta: "Shop safety gear",
    icon: ShieldCheck,
    dark: true,
  },
  {
    eyebrow: "Scooter Protection",
    title: "Covers, disc locks & GPS trackers",
    text: "Shield your parked scooty from dust, sun, and theft.",
    href: "/category/scooty-covers",
    cta: "Protect your scooty",
    icon: Lock,
    dark: false,
  },
  {
    eyebrow: "Smart Accessories",
    title: "Phone mounts, intercoms & EV meters",
    text: "Keep navigation, battery voltage, and calls within easy reach.",
    href: "/category/scooty-mobile-holders",
    cta: "Explore smart gear",
    icon: Smartphone,
    dark: false,
  },
  {
    eyebrow: "Everyday Riding Essentials",
    title: "Storage boxes, raincoats & tyre care",
    text: "Carry groceries safely and stay prepared for sudden rain or low tyres.",
    href: "/category/scooty-storage-boxes",
    cta: "Browse essentials",
    icon: Zap,
    dark: true,
  },
];

export function PromoBanners() {
  return (
    <section className="container-page pt-16 sm:pt-20" aria-label="Accessory collections">
      <SectionHeading eyebrow="Collections" title="Gear up for every commute" description="Focused accessory ranges tailored for electric scooty and urban scooter riders." />
      <div className="grid gap-4 md:grid-cols-2">
        {PROMO_PILLARS.map((p) => {
          const Icon = p.icon;
          return (
            <Link
              key={p.eyebrow}
              href={p.href}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl p-6 transition-transform hover:-translate-y-0.5 sm:p-8 ${
                p.dark
                  ? "bg-purple-900 text-surface shadow-[var(--shadow-card)]"
                  : "border border-line bg-card text-ink shadow-[var(--shadow-card)] hover:border-purple-600/40"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${
                      p.dark ? "bg-lime-400 text-ink" : "bg-purple-100 text-purple-900"
                    }`}
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    {p.eyebrow}
                  </span>
                  <h3 className={`mt-3 text-xl font-extrabold sm:text-2xl ${p.dark ? "text-surface" : "text-ink"}`}>{p.title}</h3>
                  <p className={`mt-2 max-w-md text-sm leading-6 ${p.dark ? "text-purple-100/90" : "text-muted"}`}>{p.text}</p>
                </div>
                <span
                  className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${
                    p.dark ? "bg-purple-800 text-lime-400" : "bg-surface text-purple-900 ring-1 ring-line"
                  }`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
              </div>
              <span className={`mt-6 inline-flex items-center gap-1.5 text-sm font-bold ${p.dark ? "text-lime-400" : "text-purple-900"}`}>
                {p.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// All categories grid
// ---------------------------------------------------------------------------
export function CategoryGrid({ categories, compact }: { categories: Category[]; compact?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {categories.map((c) => (
        <Link
          key={c.slug}
          href={`/category/${c.slug}`}
          className="group flex items-center gap-3 rounded-2xl border border-line bg-card p-3 transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-purple-600/40 hover:shadow-[var(--shadow-card)] sm:p-3.5"
        >
          <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface text-purple-900 ring-1 ring-line transition-colors group-hover:bg-lime-400 group-hover:text-ink group-hover:ring-lime-500/40">
            {c.image_url ? <Image src={c.image_url} alt="" fill sizes="44px" className="object-cover" /> : <CategoryIcon name={c.icon} className="h-5 w-5" />}
          </span>
          <span className="min-w-0">
            <span className="line-clamp-2 text-[13.5px] font-semibold leading-tight text-ink">{c.name}</span>
            {!compact && (
              <span className="mt-0.5 block text-xs text-muted">
                {c.product_count ?? 0} {(c.product_count ?? 0) === 1 ? "product" : "products"}
              </span>
            )}
          </span>
        </Link>
      ))}
    </div>
  );
}

export function ShopByCategory({ categories }: { categories: Category[] }) {
  if (categories.length === 0) return null;
  return (
    <section className="container-page pt-16 sm:pt-20">
      <SectionHeading
        eyebrow="Shop by category"
        title={`${categories.length} categories for every rider`}
        action={
          <Link href="/categories" className="inline-flex items-center gap-1 text-sm font-semibold text-purple-900 hover:underline">
            Explore hierarchy <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />
      <CategoryGrid categories={categories} />
    </section>
  );
}

// ---------------------------------------------------------------------------
// Product rails
// ---------------------------------------------------------------------------
export function ProductRail({
  eyebrow,
  title,
  products,
  href,
  tone = "beige",
}: {
  eyebrow: string;
  title: string;
  products: ProductSummary[];
  href: string;
  tone?: "beige" | "surface";
}) {
  if (products.length === 0) return null;
  return (
    <section className={tone === "surface" ? "mt-16 border-y border-line bg-surface py-16 sm:mt-20" : "container-page pt-16 sm:pt-20"}>
      <div className={tone === "surface" ? "container-page" : undefined}>
        <SectionHeading
          eyebrow={eyebrow}
          title={title}
          action={
            <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-purple-900 hover:underline">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
        <ProductGrid products={products.slice(0, 8)} />
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Why choose ScootyKit
// ---------------------------------------------------------------------------
export function WhyChoose({ settings }: { settings: StoreSettings }) {
  const payment =
    settings.cod_enabled && settings.bank_transfer_enabled
      ? "Pay with Cash on Delivery or bank transfer — whichever suits you best."
      : settings.cod_enabled
        ? "Pay conveniently with Cash on Delivery when your parcel arrives."
        : "Transparent PKR pricing and verified checkout options.";
  const items = [
    { icon: BadgeCheck, title: "Scooter-focused catalog", text: "Every category is chosen around the daily needs of electric scooty and scooter riders." },
    { icon: CreditCard, title: "Convenient payment", text: payment },
    { icon: PackageSearch, title: "Easy order tracking", text: "Check your order status anytime using your order number and phone." },
    { icon: ShieldCheck, title: "Live PKR prices & stock", text: "All published prices are in PKR and stock updates automatically when you order." },
  ];
  return (
    <section className="container-page pt-16 sm:pt-20">
      <div className="rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-10">
        <SectionHeading eyebrow="Why ScootyKit" title="Why riders choose ScootyKit" className="mb-8" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-line bg-card p-5">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-purple-900 text-lime-400 shadow-xs">
                <Icon className="h-5.5 w-5.5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-bold text-ink">{title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-muted">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Reviews (approved, real only — section hidden when none)
// ---------------------------------------------------------------------------
export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className ?? ""}`} aria-label={`${rating} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`h-4 w-4 ${i <= Math.round(rating) ? "fill-amber-400 text-amber-400" : "fill-line text-line"}`} aria-hidden="true" />
      ))}
    </span>
  );
}

export function CustomerReviews({ reviews }: { reviews: (Review & { product: { name: string; slug: string } | null })[] }) {
  if (reviews.length === 0) return null;
  return (
    <section className="container-page pt-16 sm:pt-20">
      <SectionHeading eyebrow="Verified buyers" title="What customers are saying" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {reviews.map((r) => (
          <figure key={r.id} className="flex flex-col rounded-2xl border border-line bg-card p-6 shadow-[var(--shadow-card)]">
            <Stars rating={r.rating} />
            {r.title && <p className="mt-3 font-semibold text-ink">{r.title}</p>}
            <blockquote className="mt-2 line-clamp-5 flex-1 text-[15px] leading-7 text-ink-soft">“{r.body}”</blockquote>
            <figcaption className="mt-4 border-t border-line pt-4 text-sm">
              <span className="font-semibold text-ink">{r.author_name}</span>
              <span className="text-muted"> · {formatDate(r.created_at)}</span>
              {r.product && (
                <Link href={`/product/${r.product.slug}`} className="mt-0.5 block truncate font-medium text-purple-900 hover:underline">
                  {r.product.name}
                </Link>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
