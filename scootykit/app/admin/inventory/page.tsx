import Link from "next/link";
import { AlertTriangle, Boxes } from "lucide-react";
import { AdminFilterBar } from "@/components/admin/admin-search";
import { BulkStockForm } from "@/components/admin/bulk-stock-form";
import { StockEditor } from "@/components/admin/stock-editor";
import { AdminHeader, Panel, Table, Td, Th } from "@/components/admin/ui";
import { Badge, EmptyState } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { skuKey } from "@/lib/commerce/bulk-stock";
import { getAdminProducts, getDuplicateSkus, getStockMovements, type DuplicateSku } from "@/lib/data/admin";
import { formatDate } from "@/lib/utils";
import { firstParam } from "@/lib/utils";

export const metadata = { title: "Inventory" };

const MOVEMENT_LABEL: Record<string, string> = { order: "Order", cancel: "Cancelled order", return: "Returned order", admin_set: "Set by admin" };

export default async function InventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  const sp = await searchParams;
  const q = firstParam(sp.q) ?? "";
  const low = firstParam(sp.low) === "1";
  const page = Number(firstParam(sp.page)) || 1;
  const [{ rows, total, pageCount }, movements, duplicates] = await Promise.all([
    getAdminProducts({ q, lowStock: low, page, pageSize: 50 }),
    getStockMovements(undefined, 25),
    getDuplicateSkus(),
  ]);
  const duplicateGroups = Object.entries(
    duplicates.reduce<Record<string, DuplicateSku[]>>((acc, d) => {
      const key = skuKey(d.sku); // same comparison as the database: case and outer spaces ignored
      acc[key] = [...(acc[key] ?? []), d];
      return acc;
    }, {}),
  ).map(([, items]) => [items[0].sku.trim(), items] as const);
  return (
    <>
      <AdminHeader title="Inventory" description={`${total} product${total === 1 ? "" : "s"}${low ? " with 5 or fewer in stock" : ""}`} />
      {duplicateGroups.length > 0 && (
        <div role="alert" data-testid="duplicate-skus" className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" /> {duplicateGroups.length} SKU{duplicateGroups.length === 1 ? " is" : "s are"} shared by more than one item
          </p>
          <p className="mt-1">Bulk updates skip shared SKUs. Give each product or option its own SKU (open the product to edit it).</p>
          <ul className="mt-2 space-y-1">
            {duplicateGroups.slice(0, 15).map(([sku, items]) => (
              <li key={sku}>
                <span className="font-mono font-semibold">{sku}</span>:{" "}
                {items.map((d, i) => (
                  <span key={d.id}>
                    {i > 0 && ", "}
                    <Link href={`/admin/products/${d.product_id}`} className="underline underline-offset-2 hover:text-purple-900">
                      {d.name}
                    </Link>
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}
      <Panel title="Bulk update stock" className="mb-6">
        <BulkStockForm />
      </Panel>
      <AdminFilterBar action="/admin/inventory" q={q} placeholder="Search name or SKU…">
        <label className="flex h-11 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm">
          <input type="checkbox" name="low" value="1" defaultChecked={low} className="h-4 w-4 accent-purple-900" /> Low stock only
        </label>
      </AdminFilterBar>
      {rows.length === 0 ? (
        <EmptyState icon={Boxes} title="Nothing to show" description={low ? "No products are low on stock." : "Add products to manage inventory."} />
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Product</Th>
                <Th>SKU</Th>
                <Th>Status</Th>
                <Th>Alert at</Th>
                <Th>Stock</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <Td>
                    <Link href={`/admin/products/${p.id}`} className="font-semibold hover:text-purple-900">
                      {p.name}
                    </Link>
                    {p.stock === 0 ? (
                      <Badge tone="danger" className="ml-2">Out of stock</Badge>
                    ) : p.stock <= p.low_stock_threshold ? (
                      <Badge tone="warning" className="ml-2">Low</Badge>
                    ) : null}
                  </Td>
                  <Td className="text-muted">{p.sku ?? "—"}</Td>
                  <Td className="capitalize text-muted">{p.status}</Td>
                  <Td className="text-muted">≤ {p.low_stock_threshold}</Td>
                  <Td>
                    {p.variants.length ? (
                      // With options, the product total is the sum of its options: each is set on its own.
                      <div className="space-y-1.5">
                        {p.variants.map((v) => (
                          <StockEditor key={v.id} productId={p.id} variantId={v.id} stock={v.stock} label={v.name} />
                        ))}
                        <p className="text-xs text-muted">Total {p.stock}</p>
                      </div>
                    ) : (
                      <StockEditor productId={p.id} stock={p.stock} />
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page} pageCount={pageCount} basePath="/admin/inventory" params={{ q: q || undefined, low: low ? "1" : undefined }} />
        </>
      )}
      <h2 className="mb-3 mt-10 text-lg font-bold">Recent stock changes</h2>
      {movements.length === 0 ? (
        <p className="text-sm text-muted">No stock changes recorded yet.</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>When</Th>
              <Th>Product</Th>
              <Th>Change</Th>
              <Th>Now</Th>
              <Th>Reason</Th>
            </tr>
          </thead>
          <tbody>
            {movements.map((m) => (
              <tr key={m.id}>
                <Td className="whitespace-nowrap text-muted">{formatDate(m.created_at, true)}</Td>
                <Td>
                  {m.product?.name ?? "Deleted product"}
                  {m.variant?.name && <span className="text-muted"> · {m.variant.name}</span>}
                </Td>
                <Td className={m.change < 0 ? "font-semibold text-red-600" : "font-semibold text-emerald-700"}>{m.change > 0 ? `+${m.change}` : m.change}</Td>
                <Td>{m.stock_after}</Td>
                <Td className="text-muted">
                  {MOVEMENT_LABEL[m.reason as string] ?? m.reason}
                  {m.order?.order_number && (
                    <Link href={`/admin/orders/${m.order_id}`} className="ml-1 font-semibold text-purple-800 hover:underline">
                      {m.order.order_number}
                    </Link>
                  )}
                  {m.note && <span className="block text-xs">{m.note}</span>}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
