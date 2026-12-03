import type { Metadata } from "next";
import { CategoryGrid } from "@/components/home/sections";
import { Breadcrumbs, EmptyState, PageHeader } from "@/components/ui/misc";
import { groupCategories } from "@/lib/commerce/category-groups";
import { getCategories } from "@/lib/data/catalog";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "All Categories",
  description: "Browse all ScootyKit categories — helmets, gloves, covers, locks, GPS trackers, lights and more for scooty riders in Pakistan.",
  alternates: { canonical: "/categories" },
};

export default async function CategoriesPage() {
  const categories = await getCategories();
  const groups = groupCategories(categories);

  return (
    <div className="container-page py-8 sm:py-12">
      <PageHeader title="All categories" description="Everything for your electric scooty or scooter, grouped by riding need so you can find the right accessory fast.">
        <Breadcrumbs items={[{ label: "Categories" }]} />
      </PageHeader>
      {categories.length > 0 ? (
        <>
          <nav aria-label="Category groups" className="mb-10 flex flex-wrap gap-2">
            {groups.map((g) => (
              <a
                key={g.id}
                href={`#${g.id}`}
                className="rounded-full border border-line bg-card px-4 py-2 text-xs font-bold text-ink transition-colors hover:border-purple-600/40 hover:bg-purple-900 hover:text-lime-400"
              >
                {g.title} ({g.items.length})
              </a>
            ))}
          </nav>
          <div className="space-y-12">
            {groups.map((g) => (
              <section key={g.id} id={g.id} className="scroll-mt-32">
                <div className="mb-4">
                  <h2 className="text-xl font-extrabold text-ink sm:text-2xl">{g.title}</h2>
                  <p className="mt-1 text-sm text-muted">{g.blurb}</p>
                </div>
                <CategoryGrid categories={g.items} />
              </section>
            ))}
          </div>
        </>
      ) : (
        <EmptyState title="Categories unavailable" description="We couldn't load categories right now. Please try again shortly." />
      )}
    </div>
  );
}
