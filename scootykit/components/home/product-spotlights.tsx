import Link from "next/link";
import { ArrowRight, Cable, Eye, KeyRound, Layers, Satellite, ShieldCheck } from "lucide-react";
import "./product-spotlights.css";
import { GpsTelemetryDemo, HelmetOrbitStage, type HelmetAngle } from "./product-spotlights-client";
import type { Product } from "@/types";

const HAS_SHOWCASE = process.env.NEXT_PUBLIC_SK_SHOWCASE === "1";

export type SpotlightIconKey = "satellite" | "ignition" | "cable" | "shield" | "visor" | "layers";

export interface SpotlightFeature {
  icon: SpotlightIconKey;
  title: string;
  description: string;
}

export interface SpotlightConfig {
  slug: string;
  eyebrow: string;
  heading: string;
  description: string;
  ctaLabel: string;
  features: [SpotlightFeature, SpotlightFeature, SpotlightFeature];
}

export const DEFAULT_GPS_SPOTLIGHT: SpotlightConfig = {
  slug: "seeworld-r12l-4g-wired-gps-tracker",
  eyebrow: "Featured Security · SEEWORLD R12L",
  heading: "Your Scooty. Always Within Reach.",
  description:
    "A compact wired 4G tracker hidden inside your scooty—check where it is, see ignition status and get alerts on your phone, as listed by the maker.",
  ctaLabel: "Explore Product",
  features: [
    {
      icon: "satellite",
      title: "4G App Tracking",
      description: "Check your scooty's position from the SEEWORLD app on your phone (SIM with data required).",
    },
    {
      icon: "ignition",
      title: "Ignition, Vibration & Geo-Fence Alerts",
      description: "The maker lists phone alerts for ignition (ACC), vibration, power cuts and leaving a chosen area.",
    },
    {
      icon: "cable",
      title: "Compact Concealed Fitting",
      description: "A small housing fitted out of sight under the body panels, wired to power by a trained installer.",
    },
  ],
};

export const DEFAULT_HELMET_SPOTLIGHT: SpotlightConfig = {
  slug: "flip-up-modular-helmet-with-dual-visor",
  eyebrow: "Featured Safety · Modular Flip-Up",
  heading: "Ride Confidently. Ride Comfortably.",
  description:
    "A gloss white flip-up helmet with a clear outer visor, a drop-down tinted sun visor and a one-hand chin bar release.",
  ctaLabel: "Explore Product",
  features: [
    {
      icon: "shield",
      title: "Flip-Up Modular Chin Design",
      description: "Full-face coverage on the move; lift the chin bar when you stop to talk or take a sip of water.",
    },
    {
      icon: "visor",
      title: "Outer Shield + Drop-Down Sun Visor",
      description: "A full-width clear visor plus a built-in tinted sun visor for bright afternoons.",
    },
    {
      icon: "layers",
      title: "Vents & Rear Spoiler",
      description: "Top vents and a small rear spoiler on a smooth gloss white shell.",
    },
  ],
};

const DEFAULT_HELMET_ANGLES: HelmetAngle[] = [
  {
    id: "front",
    label: "Front",
    featureTitle: "Clear Outer Visor",
    featureDetail: "A wide clear visor closes over the front of the chin bar.",
    src: "/images/showcase/spot3-helmet-1.webp",
    alt: "Gloss white flip-up helmet, front three-quarter view with the visor closed (illustrative render)",
  },
  {
    id: "side",
    label: "Side",
    featureTitle: "Chin Bar Release",
    featureDetail: "Side view of the flip-up chin seam and the red release tab.",
    src: "/images/showcase/spot3-helmet-2.webp",
    alt: "Gloss white flip-up helmet, side three-quarter view (illustrative render)",
  },
  {
    id: "rear",
    label: "Rear",
    featureTitle: "Rear Shell & Spoiler",
    featureDetail: "The back of the shell with its small rear spoiler and vents.",
    src: "/images/showcase/spot3-helmet-3.webp",
    alt: "Gloss white flip-up helmet, rear view (illustrative render)",
  },
  {
    id: "flip-up",
    label: "Flip-Up",
    featureTitle: "Drop-Down Sun Visor",
    featureDetail: "Chin bar lifted with the tinted inner sun visor lowered.",
    src: "/images/showcase/spot3-helmet-4.webp",
    alt: "Gloss white flip-up helmet with the chin bar raised and the sun visor lowered (illustrative render)",
  },
];

function SpotlightFeatureIcon({ icon }: { icon: SpotlightIconKey }) {
  switch (icon) {
    case "satellite":
      return <Satellite className="h-4 w-4" aria-hidden="true" />;
    case "ignition":
      return <KeyRound className="h-4 w-4" aria-hidden="true" />;
    case "cable":
      return <Cable className="h-4 w-4" aria-hidden="true" />;
    case "shield":
      return <ShieldCheck className="h-4 w-4" aria-hidden="true" />;
    case "visor":
      return <Eye className="h-4 w-4" aria-hidden="true" />;
    case "layers":
      return <Layers className="h-4 w-4" aria-hidden="true" />;
  }
}

/**
 * When the admin features a different product (Homepage page), the section keeps its layout and animation but
 * describes and pictures that product from its own catalogue data instead of the approved default copy.
 */
function configFor(product: Product | null | undefined, base: SpotlightConfig): SpotlightConfig {
  if (!product || product.slug === base.slug) return base;
  const lines = [
    ...product.features,
    ...product.specifications.map((s) => `${s.label}: ${s.value}`),
  ];
  const features = base.features.map((f, i) => {
    const line = lines[i];
    if (!line) return f;
    const [title, ...rest] = line.split(/:\s+/);
    return { icon: f.icon, title: rest.length ? title : line, description: rest.join(": ") };
  }) as SpotlightConfig["features"];
  return {
    ...base,
    slug: product.slug,
    eyebrow: `${base.eyebrow.split(" · ")[0]} · ${product.name}`.slice(0, 60),
    description: product.short_description || base.description,
    features,
  };
}

export function GpsSpotlightSection({
  product,
  config: baseConfig = DEFAULT_GPS_SPOTLIGHT,
}: {
  product?: Product | null;
  config?: SpotlightConfig;
}) {
  const config = configFor(product, baseConfig);
  const productSlug = product?.slug || config.slug;
  const href = `/product/${productSlug}`;
  // The bundled studio render shows the default tracker only.
  const studioImg = HAS_SHOWCASE && productSlug === DEFAULT_GPS_SPOTLIGHT.slug
    ? "/images/showcase/spot3-gps.webp"
    : product?.image?.url || product?.images?.[0]?.url || "/images/catalogue/seeworld-r12l-4g-wired-gps-tracker/seeworld-r12l-4g-wired-gps-tracker-1.webp";
  const productTitle = product?.name || "SEEWORLD R12L 4G Wired GPS Tracker";

  return (
    <section className="sk-spot-gps-band mt-16 py-12 sm:mt-20 sm:py-16" aria-labelledby="spotlight-gps-heading">
      <div className="container-page">
        <div className="grid items-center gap-10 md:grid-cols-12 md:gap-8 lg:gap-14">
          {/* Left: Large realistic GPS tracker + smartphone demonstration */}
          <div className="md:col-span-6 lg:col-span-7">
            <GpsTelemetryDemo
              imageSrc={studioImg}
              imageAlt={`${productTitle} with its wiring harness and relay (illustrative render)`}
              modelLabel={productTitle}
            />
          </div>

          {/* Right: Bold heading, short description, 3 verified features, lime CTA */}
          <div className="md:col-span-6 lg:col-span-5">
            <span className="inline-flex items-center rounded-full bg-[#55428B] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#FAF7F0]">
              {config.eyebrow}
            </span>

            <h2
              id="spotlight-gps-heading"
              className="mt-4 text-3xl font-extrabold tracking-tight text-[#24242A] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.08]"
            >
              {config.heading}
            </h2>

            <p className="mt-4 text-base leading-relaxed text-[#24242A]/85 sm:text-[1.05rem]">
              {config.description}
            </p>

            <ul className="mt-7 space-y-4">
              {config.features.map((feat) => (
                <li
                  key={feat.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-[#D5CAEF] bg-[#FAF7F0] p-3.5"
                >
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#7B66BA] text-[#FAF7F0]">
                    <SpotlightFeatureIcon icon={feat.icon} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#24242A]">{feat.title}</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#686571] sm:text-[13px]">{feat.description}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href={href}
                className="sk-spot-lime-cta inline-flex h-12 items-center justify-center gap-2.5 rounded-xl px-7 text-sm font-extrabold tracking-wide transition-colors"
              >
                {config.ctaLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <span className="text-xs font-semibold text-[#55428B]">
                Product: {productTitle}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function HelmetSpotlightSection({
  product,
  config: baseConfig = DEFAULT_HELMET_SPOTLIGHT,
  angles,
}: {
  product?: Product | null;
  config?: SpotlightConfig;
  angles?: HelmetAngle[];
}) {
  const config = configFor(product, baseConfig);
  const productSlug = product?.slug || config.slug;
  const href = `/product/${productSlug}`;
  const productTitle = product?.name || "Flip-Up Modular Helmet with Dual Visor";

  // Build verified multi-angle stack cleanly whether using showcase cutouts or fallback catalog images
  const fallbackAngles: HelmetAngle[] =
    product && product.images.length > 0
      ? product.images.slice(0, 4).map((img, i) => ({
          id: img.id || `angle-${i}`,
          label: ["Front", "Side", "Rear", "Flip-Up"][i] ?? `Angle ${i + 1}`,
          featureTitle: DEFAULT_HELMET_ANGLES[i]?.featureTitle ?? "Verified Angle",
          featureDetail: DEFAULT_HELMET_ANGLES[i]?.featureDetail ?? img.alt ?? productTitle,
          src: img.url,
          alt: img.alt || `${productTitle} photo ${i + 1}`,
        }))
      : DEFAULT_HELMET_ANGLES;

  // The bundled four-angle renders show the default helmet only.
  const stageAngles = angles ?? (HAS_SHOWCASE && productSlug === DEFAULT_HELMET_SPOTLIGHT.slug ? DEFAULT_HELMET_ANGLES : fallbackAngles);

  return (
    <section className="sk-spot-helmet-band mt-16 py-12 sm:mt-20 sm:py-16" aria-labelledby="spotlight-helmet-heading">
      <div className="container-page">
        <div className="grid items-center gap-10 md:grid-cols-12 md:gap-8 lg:gap-14">
          {/* Left on tablet/desktop: Heading, short description, 3 verified features, lime CTA */}
          <div className="md:col-span-6 lg:col-span-5">
            <span className="inline-flex items-center rounded-full bg-[#EAE4F8] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#55428B]">
              {config.eyebrow}
            </span>

            <h2
              id="spotlight-helmet-heading"
              className="mt-4 text-3xl font-extrabold tracking-tight text-[#24242A] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.08]"
            >
              {config.heading}
            </h2>

            <p className="mt-4 text-base leading-relaxed text-[#686571] sm:text-[1.05rem]">
              {config.description}
            </p>

            <ul className="mt-7 space-y-4">
              {config.features.map((feat) => (
                <li
                  key={feat.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-[#E4DFD5] bg-[#FFFCF6] p-3.5"
                >
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#55428B] text-[#FAF7F0]">
                    <SpotlightFeatureIcon icon={feat.icon} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#24242A]">{feat.title}</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#686571] sm:text-[13px]">{feat.description}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href={href}
                className="sk-spot-lime-cta inline-flex h-12 items-center justify-center gap-2.5 rounded-xl px-7 text-sm font-extrabold tracking-wide transition-colors"
              >
                {config.ctaLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <span className="text-xs font-semibold text-[#55428B]">
                Product: {productTitle}
              </span>
            </div>
          </div>

          {/* Right on tablet/desktop (first visually on mobile): Multi-angle 3D cursor-hover helmet */}
          <div className="order-first md:order-last md:col-span-6 lg:col-span-7">
            <HelmetOrbitStage angles={stageAngles} productTitle={productTitle} />
          </div>
        </div>
      </div>
    </section>
  );
}
