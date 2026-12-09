import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CategoryIcon } from "@/components/ui/category-icon";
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
                className="rounded-full border border-line bg-card px-4 py-2 text-xs font-bold text-ink transition-colors hover:border-purple-600/40 hover:bg-purple-900 hover:text-white"
              >
                {g.title} ({g.items.length})
              </a>
            ))}
          </nav>
          <div className="space-y-12">
            {groups.map((g) => (
              <section key={g.id} id={g.id} className="scroll-mt-32">
                <div className="mb-4">
                  <h2 className="text-2xl font-extrabold text-ink sm:text-3xl">{g.title}</h2>
                  <p className="mt-1 text-sm text-muted">{g.blurb}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                  {g.items.map((c) => (
                    <Link
                      key={c.slug}
                      href={`/category/${c.slug}`}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-purple-600/50 hover:shadow-[var(--shadow-card)]"
                    >
                      <span className={`relative grid aspect-square place-items-center ${c.image_url ? "bg-white" : "bg-surface"}`}>
                        {c.image_url ? (
                          <Image src={c.image_url} alt="" fill sizes="(min-width: 1024px) 290px, (min-width: 640px) 33vw, 50vw" className="object-contain p-2" />
                        ) : (
                          <CategoryIcon name={c.icon} className="h-12 w-12 text-purple-600" />
                        )}
                      </span>
                      <span className="flex-1 border-t border-line px-3.5 py-3">
                        <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink group-hover:text-purple-900">{c.name}</span>
                        <span className="mt-0.5 block text-xs text-muted">
                          {c.product_count ?? 0} {c.product_count === 1 ? "product" : "products"}
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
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
