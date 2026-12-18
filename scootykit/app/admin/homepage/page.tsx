import { HomepageForm } from "@/components/admin/homepage-form";
import { AdminHeader } from "@/components/admin/ui";
import { ESSENTIALS } from "@/components/home/essentials";
import { SHOWCASE } from "@/components/home/category-showcase";
import { DEFAULT_GPS_SPOTLIGHT, DEFAULT_HELMET_SPOTLIGHT } from "@/components/home/product-spotlights";
import { getStoreSettings } from "@/lib/data/settings";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Homepage" };

export default async function AdminHomepagePage() {
  const supabase = await createClient();
  const [settings, { data: categories }, { data: products }] = await Promise.all([
    getStoreSettings(),
    supabase.from("categories").select("slug,name,is_visible").order("sort_order").order("name"),
    supabase.from("products").select("slug,name,status").neq("status", "archived").order("name").limit(500),
  ]);
  return (
    <>
      <AdminHeader title="Homepage" description="Choose what the homepage sections show." />
      <HomepageForm
        config={settings.homepage}
        categories={(categories ?? []).map((c) => ({ slug: c.slug, name: c.is_visible ? c.name : `${c.name} (hidden)` }))}
        products={(products ?? []).map((p) => ({ slug: p.slug, name: p.name, status: p.status }))}
        defaults={{
          essentials: ESSENTIALS.map((e) => ({ slug: e.slug, need: e.need, blurb: e.blurb })),
          showcase: SHOWCASE.map((s) => ({ slug: s.slug, benefit: s.benefit })),
          gps: DEFAULT_GPS_SPOTLIGHT.slug,
          helmet: DEFAULT_HELMET_SPOTLIGHT.slug,
        }}
      />
    </>
  );
}
