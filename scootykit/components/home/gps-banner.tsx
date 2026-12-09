import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import "./gps-banner.css";
import type { Category } from "@/types";

// The product picture is the tracker maker's own studio image: local only until its usage rights are confirmed
// (see next.config.ts). A build without it shows the text and button alone.
const HAS_SHOWCASE = process.env.NEXT_PUBLIC_SK_SHOWCASE === "1";

export function GpsBanner({ categories }: { categories: Category[] }) {
  const category = categories.find((c) => c.slug === "gps-trackers");
  if (!category) return null;

  return (
    <section className="container-page pt-16 sm:pt-20" aria-labelledby="gps-banner-title">
      <div className={`sk-gps grid items-center overflow-hidden rounded-3xl ${HAS_SHOWCASE ? "md:grid-cols-[1.05fr_1fr]" : ""}`}>
        {HAS_SHOWCASE && (
          <div className="sk-gps-visual">
            <Image
              src="/images/showcase/gps-studio.webp"
              alt="Wired GPS tracker shown in front of two smartphones running its maker's tracking app"
              width={635}
              height={842}
              sizes="(min-width: 1024px) 285px, 250px"
              className="sk-gps-photo"
            />
          </div>
        )}

        <div className={`flex flex-col items-center px-6 pb-10 pt-4 text-center md:py-10 ${HAS_SHOWCASE ? "md:items-start md:pl-2 md:pr-10 md:text-left" : "py-12"}`}>
          <h2 id="gps-banner-title" className="text-balance text-3xl font-extrabold leading-[1.12] text-white sm:text-4xl lg:text-5xl">
            Smart Tracking. Safer Rides.
          </h2>
          <p className="mt-3 text-lg text-purple-50 lg:text-xl">Stay connected to your scooty.</p>
          <Link
            href={`/category/${category.slug}`}
            className="mt-7 inline-flex min-h-12 items-center gap-2.5 whitespace-nowrap rounded-xl bg-surface px-6 text-base font-bold text-purple-900 transition-colors hover:bg-white"
          >
            Explore GPS Trackers
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
