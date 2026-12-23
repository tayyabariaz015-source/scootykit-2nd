import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, CreditCard, Lock, PackageSearch, ShieldCheck, Smartphone, Sparkles, Star, Wallet, Zap } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/misc";
import { ProductGrid } from "@/components/products/product-card";
import { formatDate } from "@/lib/utils";
import type { ProductSummary, Review, StoreSettings } from "@/types";

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------
// Approved animation files (see next.config.ts).
// The sprite is a 4 x 3 grid of transparent frames; globals.css (.sk-rider) cross-fades through them.
const HERO_RIDER_SPRITE = "/images/hero/rider-sprite.webp";
const HERO_RIDER_STILL = "/images/hero/rider-still.webp";
const HERO_RIDER_FRAMES = 12;
const HAS_HERO_RIDER = process.env.NEXT_PUBLIC_SK_HERO_RIDER === "1";

export function Hero({ settings }: { settings: StoreSettings }) {
  const perks = [
    settings.cod_enabled && { icon: Wallet, label: "Cash on Delivery" },
    { icon: ShieldCheck, label: "Secure checkout" },
    { icon: PackageSearch, label: "Easy order tracking" },
  ].filter(Boolean) as { icon: typeof Wallet; label: string }[];

  return (
    // overflow-x-clip: the rider rides out past the edge without adding a horizontal scrollbar
    <section className="overflow-x-clip">
      <div className="container-page grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1.15fr_1fr] lg:gap-14 lg:py-16">
        <div>
          <p style={{ "--sk-d": "0ms" } as React.CSSProperties} className="sk-hero-in mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-card px-3.5 py-1.5 text-xs font-semibold text-purple-900">
            <span className="h-2 w-2 shrink-0 rounded-full bg-lime-400 ring-1 ring-purple-900/30" aria-hidden="true" />
            Built for electric scooty &amp; scooter riders in Pakistan
          </p>
          <h1 style={{ "--sk-d": "100ms" } as React.CSSProperties} className="sk-hero-in font-display text-[2.5rem] font-extrabold leading-[1.04] tracking-[-0.03em] text-ink sm:text-6xl lg:text-[4rem]">
            Upgrade Your Ride. <span className="text-purple-900">Ride Smarter.</span>
          </h1>
          <span className="sk-hero-bar mt-5 block h-1.5 w-20 rounded-full bg-lime-400" aria-hidden="true" />
          <p style={{ "--sk-d": "220ms" } as React.CSSProperties} className="sk-hero-in mt-5 max-w-lg text-lg leading-relaxed text-ink-soft">
            Discover premium accessories designed to make every scooty ride safer, smarter, and more comfortable.
          </p>
          {/* Phones: both buttons on one line, half width each, with slightly smaller text and padding;
              below 410px the shorter labels. From 640px (tablet, desktop) exactly as before. */}
          <div style={{ "--sk-d": "340ms" } as React.CSSProperties} className="sk-hero-in mt-8 grid grid-cols-2 gap-2.5 sm:flex sm:flex-row sm:gap-3">
            <ButtonLink href="/shop" size="lg" className="max-sm:px-3 max-sm:text-[15px]">
              <span className="min-[410px]:hidden">Shop Now</span>
              <span className="hidden min-[410px]:inline">Shop Accessories</span>
              <ArrowRight className="h-4.5 w-4.5" />
            </ButtonLink>
            <ButtonLink href="/categories" size="lg" variant="outline" className="max-sm:px-3 max-sm:text-[15px]">
              <span className="min-[410px]:hidden">Categories</span>
              <span className="hidden min-[410px]:inline">Explore Categories</span>
            </ButtonLink>
          </div>
          <ul style={{ "--sk-d": "460ms" } as React.CSSProperties} className="sk-hero-in mt-10 flex flex-wrap gap-x-6 gap-y-3">
            {perks.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2 text-sm font-medium text-ink-soft">
                <Icon className="h-4.5 w-4.5 text-purple-900" aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </div>

        {settings.hero_image_url ? (
          // A photo uploaded in admin is a normal rectangle, so it keeps a frame.
          <div className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-[2rem] shadow-[var(--shadow-lift)] lg:mr-0">
            <Image src={settings.hero_image_url} alt="ScootyKit rider" fill preload sizes="(min-width: 480px) 448px, 100vw" className="object-cover" />
          </div>
        ) : (
          <div className="sk-hero-visual relative isolate mx-auto w-full max-w-xl lg:mr-0">
            {/* Lavender accent behind the transparent cut-out */}
            <span className="absolute left-[9%] top-[3%] -z-10 aspect-square w-[84%] rounded-full bg-gradient-to-b from-purple-200/80 via-purple-100/70 to-purple-100/0" aria-hidden="true" />
            <span className="absolute left-[4%] top-0 -z-10 aspect-square w-[92%] rounded-full border border-purple-500/20" aria-hidden="true" />
            {HAS_HERO_RIDER ? (
              <div
                role="img"
                aria-label="Woman in a purple riding jacket and helmet on a cream electric scooter, placing her phone in the holder, putting on her gloves, taking the handlebars and riding off to the right"
                className="relative aspect-[573/587] w-full"
                style={{ "--sk-sprite": `url(${HERO_RIDER_SPRITE})`, "--sk-still": `url(${HERO_RIDER_STILL})` } as React.CSSProperties}
              >
                {/* Fetch early so the first loop does not start blank */}
                <link rel="preload" as="image" href={HERO_RIDER_SPRITE} media="(prefers-reduced-motion: no-preference)" fetchPriority="high" />
                <div className="sk-rider absolute inset-0">
                  {/* Soft ground shadow; it moves and fades with the scooter */}
                  <span className="absolute bottom-[-3%] left-[1%] right-[5%] h-[7%] rounded-[50%] bg-[radial-gradient(closest-side,rgb(36_36_42/0.32),rgb(36_36_42/0.12)_60%,transparent)]" aria-hidden="true" />
                  <div className="sk-rider-stack absolute inset-0" aria-hidden="true">
                    {Array.from({ length: HERO_RIDER_FRAMES }, (_, i) => (
                      <span key={i} className="sk-rider-frame" />
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex aspect-[6/5] items-center justify-center px-[14%]">
                <Image src="/brand/scootykit-logo.png" alt="ScootyKit" width={840} height={265} preload sizes="(min-width: 640px) 416px, 72vw" className="h-auto w-full" />
              </div>
            )}
          </div>
        )}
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
    title: "Covers & GPS trackers",
    text: "Shield your parked scooty from dust, sun, and theft.",
    href: "/category/scooty-covers",
    cta: "Protect your scooty",
    icon: Lock,
    dark: false,
  },
  {
    eyebrow: "Smart Accessories",
    title: "Phone holders, grips & LED lights",
    text: "Keep navigation in view, hands comfortable, and the road ahead lit.",
    href: "/category/scooty-mobile-holders",
    cta: "Explore smart gear",
    icon: Smartphone,
    dark: false,
  },
  {
    eyebrow: "Everyday Riding Essentials",
    title: "Storage boxes, side bags & footrests",
    text: "Carry groceries safely and give your pillion a steady place to rest.",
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
              className={`sk-si group relative flex flex-col justify-between overflow-hidden rounded-3xl p-6 transition-transform hover:-translate-y-0.5 sm:p-8 ${
                p.dark
                  ? "bg-purple-900 text-surface shadow-[var(--shadow-card)]"
                  : "border border-line bg-card text-ink shadow-[var(--shadow-card)] hover:border-purple-600/40"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${
                      p.dark ? "bg-white/10 text-lime-400" : "bg-purple-100 text-purple-900"
                    }`}
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    {p.eyebrow}
                  </span>
                  <h3 className={`mt-3 text-2xl font-extrabold leading-tight sm:text-[1.75rem] ${p.dark ? "text-surface" : "text-ink"}`}>{p.title}</h3>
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
      <div className="rounded-3xl border border-line bg-card p-6 shadow-[var(--shadow-card)] sm:p-10">
        <SectionHeading eyebrow="Why ScootyKit" title="Why riders choose ScootyKit" className="mb-8" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map(({ icon: Icon, title, text }) => (
            <div key={title} className="sk-si sk-why-card rounded-2xl border border-line bg-surface p-5">
              <span className="sk-why-icon grid h-12 w-12 place-items-center rounded-2xl bg-purple-900 text-lime-400 shadow-xs">
                <Icon className="h-5.5 w-5.5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-extrabold text-ink">{title}</h3>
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
          <figure key={r.id} className="sk-si flex flex-col rounded-2xl border border-line bg-card p-6 shadow-[var(--shadow-card)]">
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
