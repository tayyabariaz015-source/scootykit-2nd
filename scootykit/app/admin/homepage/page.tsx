import { HomepageForm } from "@/components/admin/homepage-form";
import { AdminHeader } from "@/components/admin/ui";
import { ESSENTIALS } from "@/components/home/essentials";
import { SHOWCASE } from "@/components/home/category-showcase";
import { DEFAULT_GPS_SPOTLIGHT, DEFAULT_HELMET_SPOTLIGHT } from "@/components/home/product-spotlights";
import { Alert } from "@/components/ui/misc";
import { checkHomepage } from "@/lib/commerce/homepage-check";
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
  // Archived products are not offered in the pickers, but a saved selection may still point at one.
  const { data: allProducts } = await supabase.from("products").select("slug,name,status").limit(10000);
  const check = checkHomepage(settings.homepage, { categories: categories ?? [], products: allProducts ?? [] });
  const problems = [...check.unknown.map((s) => `"${s}" no longer exists and is skipped (choose again and save).`), ...check.warnings];
  return (
    <>
      <AdminHeader title="Homepage" description="Choose what the homepage sections show." />
      {problems.length > 0 && (
        <Alert tone="warning" title="Some selections are not visible to customers" className="mb-6 max-w-4xl">
          <ul className="list-disc space-y-0.5 pl-5" data-testid="homepage-issues">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Alert>
      )}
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
