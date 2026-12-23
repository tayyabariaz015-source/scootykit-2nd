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
      <main id="main" className="flex-1">
        <OrderingProvider open={settings.ordering_enabled}>{children}</OrderingProvider>
      </main>
      <Footer settings={settings} categories={categories} />
      <FloatingBasket />
    </>
  );
}
