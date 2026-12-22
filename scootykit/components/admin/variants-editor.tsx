"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { saveVariants } from "@/lib/actions/admin/products";
import { toast } from "@/lib/client/toast-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import type { ProductVariant } from "@/types";
import { StockEditor } from "./stock-editor";
import { Panel } from "./ui";

type Row = { id?: string; name: string; sku: string; price: string; is_active: boolean };
type AdminVariant = ProductVariant & { is_active: boolean };

const toRow = (v: AdminVariant): Row => ({ id: v.id, name: v.name, sku: v.sku ?? "", price: v.price === null ? "" : String(v.price), is_active: v.is_active });

/**
 * Options such as sizes or colours. Only add options the supplier has confirmed; with options, the product's
 * stock is the total of its active options and each option's stock is set below.
 */
export function VariantsEditor({ productId, variants }: { productId: string; variants: AdminVariant[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(variants.map(toRow));
  const [syncedFrom, setSyncedFrom] = useState(variants);
  const [pending, start] = useTransition();
  if (variants !== syncedFrom) {
    setSyncedFrom(variants);
    setRows(variants.map(toRow));
  }
  const dirty = JSON.stringify(rows) !== JSON.stringify(variants.map(toRow));
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  function save() {
    const payload = rows.map((r) => ({ id: r.id, name: r.name, sku: r.sku, price: r.price.trim() === "" ? null : Number(r.price), is_active: r.is_active }));
    if (payload.some((p) => p.price !== null && !(p.price > 0))) return toast({ title: "Option prices must be positive numbers, or empty", tone: "error" });
    start(async () => {
      const res = await saveVariants(productId, payload);
      toast(res.ok ? { title: res.message ?? "Saved" } : { title: res.error, tone: "error" });
      router.refresh();
    });
  }

  return (
    <div id="options">
      <Panel title={`Options (${rows.length})`}>
        <p className="mb-4 text-xs text-muted">
          Sizes, colours or other choices the customer must pick. Leave the price empty to use the product price. Only add options the supplier has confirmed.
        </p>
        {rows.length > 0 && (
          <div className="space-y-2">
            {rows.map((r, i) => (
              <div key={r.id ?? `new-${i}`} className="grid gap-2 sm:grid-cols-[1.3fr_1fr_0.8fr_auto_auto]">
                <Input aria-label="Option name" placeholder="e.g. Size L" value={r.name} onChange={(e) => set(i, { name: e.target.value })} />
                <Input aria-label="Option SKU" placeholder="SKU (optional)" value={r.sku} onChange={(e) => set(i, { sku: e.target.value })} />
                <Input aria-label="Option price" placeholder="Price" inputMode="decimal" value={r.price} onChange={(e) => set(i, { price: e.target.value })} />
                <label className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" checked={r.is_active} onChange={(e) => set(i, { is_active: e.target.checked })} className="h-4 w-4 accent-purple-900" /> Active
                </label>
                <Button size="icon" variant="ghost" className="text-red-600 hover:bg-red-50" aria-label="Remove option" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setRows((rs) => [...rs, { name: "", sku: "", price: "", is_active: true }])} disabled={rows.length >= 30}>
            <Plus className="h-4 w-4" /> Add option
          </Button>
          {dirty && (
            <Button size="sm" loading={pending} onClick={save}>
              Save options
            </Button>
          )}
        </div>
        {variants.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-2 text-sm font-semibold">Stock per option</p>
            <div className="space-y-2">
              {variants.map((v) => (
                <StockEditor key={v.id} productId={productId} variantId={v.id} stock={v.stock} label={v.is_active ? v.name : `${v.name} (inactive)`} />
              ))}
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
