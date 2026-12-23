import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { FloatingBasket } from "@/components/layout/floating-basket";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { OrderingProvider } from "@/components/products/ordering-context";
import { getCategories } from "@/lib/data/catalog";
import { getStoreSettings } from "@/lib/data/settings";
import { SITE_URL } from "@/lib/env";
import { storeMetadata } from "@/lib/seo";

/** Store-wide search title/description/share image from the admin SEO screen (pages can still set their own). */
export async function generateMetadata(): Promise<Metadata> {
  return storeMetadata(await getStoreSettings(), SITE_URL);
}

export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const [settings, categories] = await Promise.all([getStoreSettings(), getCategories()]);
  return (
    <>
      <AnnouncementBar settings={settings} />
      <Header categories={categories.map((c) => ({ name: c.name, slug: c.slug, icon: c.icon }))} />
      {/* Right after the header in the page order, so keyboard and screen-reader users reach the cart early
          (it is fixed to the middle of the right edge, so its place here does not change the layout). */}
      <FloatingBasket />
      <main id="main" className="flex-1">
        <OrderingProvider open={settings.ordering_enabled}>{children}</OrderingProvider>
      </main>
      <Footer settings={settings} categories={categories} />
    </>
  );
}
