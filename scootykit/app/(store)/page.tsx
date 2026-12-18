import { PackageOpen } from "lucide-react";
import { Newsletter } from "@/components/home/newsletter";
import { PopularAccessoriesTabs, type AccessoryTab } from "@/components/home/popular-accessories";
import { FeaturedCategories } from "@/components/home/essentials";
import { ShopByCategory } from "@/components/home/category-showcase";
import {
  DEFAULT_GPS_SPOTLIGHT,
  DEFAULT_HELMET_SPOTLIGHT,
  GpsSpotlightSection,
  HelmetSpotlightSection,
} from "@/components/home/product-spotlights";
import { Reveal } from "@/components/home/reveal";
import { HomeFaq } from "@/components/home/faq";
import { CustomerReviews, Hero, ProductRail, PromoBanners, WhyChoose } from "@/components/home/sections";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, SectionHeading } from "@/components/ui/misc";
import {
  getBestSellers,
  getCategories,
  getFeaturedProducts,
  getLatestReviews,
  getNewArrivals,
  getOnSaleProducts,
  getProductBySlug,
  getProductsBySlugs,
  getProductsInCategory,
  withPinned,
} from "@/lib/data/catalog";
import { getStoreSettings } from "@/lib/data/settings";
import { SITE_URL } from "@/lib/env";

export const revalidate = 120;

const POPULAR_SLUGS = ["scooty-helmets", "gps-trackers", "scooty-mobile-holders", "scooty-covers", "riding-gloves", "scooty-storage-boxes"];

export default async function HomePage() {
  // Homepage selections from Admin → Homepage; anything not set keeps the approved defaults.
  const settings = await getStoreSettings();
  const home = settings.homepage;
  const [categories, autoFeatured, bestSellers, onSale, autoNewArrivals, reviews, gpsSpotlightProduct, helmetSpotlightProduct, pinnedFeatured, pinnedNew] =
    await Promise.all([
      getCategories(),
      getFeaturedProducts(8),
      getBestSellers(8),
      getOnSaleProducts(8),
      getNewArrivals(8),
      getLatestReviews(6),
      getProductBySlug(home.gps_spotlight_slug ?? DEFAULT_GPS_SPOTLIGHT.slug),
      getProductBySlug(home.helmet_spotlight_slug ?? DEFAULT_HELMET_SPOTLIGHT.slug),
      getProductsBySlugs(home.featured_slugs ?? []),
      getProductsBySlugs(home.new_arrival_slugs ?? []),
    ]);
  const featured = withPinned(pinnedFeatured, autoFeatured);
  const newArrivals = withPinned(pinnedNew, autoNewArrivals);

  const popularCats = POPULAR_SLUGS.map((s) => categories.find((c) => c.slug === s)).filter(
    (c): c is NonNullable<typeof c> => Boolean(c && (c.product_count ?? 0) > 0),
  );
  const tabs: AccessoryTab[] = (
    await Promise.all(
      popularCats.map(async (c) => ({ slug: c.slug, name: c.name, icon: c.icon, products: await getProductsInCategory(c.id, 4) })),
    )
  ).filter((t) => t.products.length > 0);

  const catalogEmpty = newArrivals.length === 0;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: "ScootyKit",
    slogan: "Upgrade Your Ride. Ride Smarter.",
    url: SITE_URL,
    logo: `${SITE_URL}/brand/scootykit-icon.png`,
    areaServed: "PK",
    currenciesAccepted: "PKR",
    ...(settings.contact_email ? { email: settings.contact_email } : {}),
    ...(settings.contact_phone ? { telephone: settings.contact_phone } : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Hero settings={settings} />

      {/* Section order, top to bottom:
          1 hero -> 2 Rider Essentials (quick picks) -> 3 Featured products -> 4 Categories for Every Rider
          -> 5 Best sellers -> 6 GPS banner -> 7 New arrivals -> 8 Special offers -> 9 Everyday accessories
          -> 10 Collections -> 11 Why ScootyKit -> 12 Reviews -> 13 FAQ -> 14 Newsletter (directly above the footer).
          Product rows and big visual blocks alternate, and the beige / white backgrounds alternate too. */}
      <Reveal stagger>
        <FeaturedCategories categories={categories} config={home.essentials} />
      </Reveal>

      {catalogEmpty ? (
        <Reveal stagger>
          <section className="container-page pt-16 sm:pt-20">
            <SectionHeading eyebrow="Catalog" title="Our verified collection is being prepared" />
            <EmptyState
              icon={PackageOpen}
              title="New accessories are being added"
              description="We're preparing our verified range of scooty helmets, locks, covers, and smart accessories. Subscribe below to be notified as soon as they go live."
              action={
                <ButtonLink href="/categories" variant="secondary">
                  Browse categories
                </ButtonLink>
              }
            />
          </section>
        </Reveal>
      ) : (
        <Reveal stagger>
          <ProductRail eyebrow="Handpicked" title="Featured products" products={featured} href="/shop" />
        </Reveal>
      )}

      <Reveal stagger>
        <ShopByCategory categories={categories} config={home.showcase} />
      </Reveal>

      {!catalogEmpty && bestSellers.length > 0 && (
        <Reveal stagger>
          <ProductRail eyebrow="Customer favourites" title="Best sellers" products={bestSellers} href="/shop?sort=popular" tone="surface" />
        </Reveal>
      )}

      <Reveal>
        <GpsSpotlightSection product={gpsSpotlightProduct} />
      </Reveal>

      {!catalogEmpty && (
        <Reveal stagger>
          <ProductRail eyebrow="Just landed" title="New arrivals" products={newArrivals} href="/shop?sort=newest" />
        </Reveal>
      )}

      <Reveal>
        <HelmetSpotlightSection product={helmetSpotlightProduct} />
      </Reveal>

      {!catalogEmpty && (
        <>
          {onSale.length > 0 && (
            <Reveal stagger>
              <ProductRail eyebrow="Verified deals" title="Special offers" products={onSale} href="/shop" tone="surface" />
            </Reveal>
          )}
          {tabs.length > 0 && (
            <Reveal stagger>
              <section className="container-page pt-16 sm:pt-20">
                <SectionHeading eyebrow="Curated picks" title="Everyday accessories" description="A selection of everyday riding essentials, grouped by category." />
                <PopularAccessoriesTabs tabs={tabs} />
              </section>
            </Reveal>
          )}
        </>
      )}

      <Reveal stagger>
        <PromoBanners />
      </Reveal>
      <Reveal stagger>
        <WhyChoose settings={settings} />
      </Reveal>
      <Reveal stagger>
        <CustomerReviews reviews={reviews} />
      </Reveal>
      <Reveal stagger>
        <HomeFaq settings={settings} />
      </Reveal>
      <Reveal>
        <Newsletter />
      </Reveal>
    </>
  );
}
