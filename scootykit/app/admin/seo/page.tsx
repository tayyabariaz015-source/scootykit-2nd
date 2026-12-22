import Link from "next/link";
import { SeoForm } from "@/components/admin/seo-form";
import { AdminHeader, Panel, Table, Td, Th } from "@/components/admin/ui";
import { Alert, Badge } from "@/components/ui/misc";
import { getSeoOverview, type SeoItem } from "@/lib/data/admin";
import { getStoreSettings } from "@/lib/data/settings";
import { ALLOW_INDEXING, SITE_URL } from "@/lib/env";

export const metadata = { title: "SEO" };

/** What a page shows in search results when nothing more specific is set. */
function missing(i: SeoItem) {
  return { title: !i.seo_title?.trim(), description: !i.seo_description?.trim() };
}

function SeoTable({ items, kind }: { items: SeoItem[]; kind: "product" | "category" }) {
  const todo = items.filter((i) => missing(i).title || missing(i).description);
  if (todo.length === 0) return <p className="text-sm text-muted">Every {kind} has its own search title and description.</p>;
  return (
    <Table>
      <thead>
        <tr>
          <Th>{kind === "product" ? "Product" : "Category"}</Th>
          <Th>Status</Th>
          <Th>Search title</Th>
          <Th>Search description</Th>
        </tr>
      </thead>
      <tbody>
        {todo.map((i) => {
          const m = missing(i);
          return (
            <tr key={i.id}>
              <Td>
                <Link href={kind === "product" ? `/admin/products/${i.id}` : `/admin/categories/${i.id}`} className="font-semibold hover:text-purple-900">
                  {i.name}
                </Link>
              </Td>
              <Td className="capitalize text-muted">{i.status}</Td>
              <Td>{m.title ? <Badge tone="warning">Uses the name</Badge> : <span className="text-muted">Set</span>}</Td>
              <Td>
                {m.description ? <Badge tone={i.fallback ? "neutral" : "warning"}>{i.fallback ? "Uses the short text" : "Missing"}</Badge> : <span className="text-muted">Set</span>}
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

export default async function SeoPage() {
  const [settings, overview] = await Promise.all([getStoreSettings(), getSeoOverview()]);
  const count = (items: SeoItem[]) => items.filter((i) => missing(i).title || missing(i).description).length;
  const productTodo = count(overview.products);
  const categoryTodo = count(overview.categories);
  return (
    <>
      <AdminHeader title="SEO" description="How the store appears in Google and when links are shared." />
      <div className="max-w-5xl space-y-6">
        {!ALLOW_INDEXING && (
          <Alert tone="warning" title="Search engines are blocked on this site">
            The site asks Google not to index it until the public launch. These settings are saved and used as soon as indexing is switched on.
          </Alert>
        )}
        <Panel title="Store-wide defaults">
          {!overview.storeColumnsReady && (
            <Alert tone="warning" className="mb-4" title="Needs database update 06">
              Apply migration 06 to save store-wide search settings. Product and category search text below works already.
            </Alert>
          )}
          <SeoForm
            initial={{ seo_title: settings.seo_title, seo_description: settings.seo_description, seo_image_url: settings.seo_image_url }}
            siteUrl={SITE_URL}
            disabled={!overview.storeColumnsReady}
          />
        </Panel>
        <Panel title={`Products without their own search text (${productTodo} of ${overview.products.length})`}>
          <p className="mb-3 text-sm text-muted">Archived products are left out. Open a product and fill &quot;SEO title&quot; and &quot;SEO description&quot;.</p>
          <SeoTable items={overview.products} kind="product" />
        </Panel>
        <Panel title={`Categories without their own search text (${categoryTodo} of ${overview.categories.length})`}>
          <SeoTable items={overview.categories} kind="category" />
        </Panel>
      </div>
    </>
  );
}
