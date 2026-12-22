"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateStock } from "@/lib/actions/admin/products";
import { toast } from "@/lib/client/toast-store";
import { Button } from "@/components/ui/button";

/** Sets the stock of a product, or of one option when variantId is given. Every change is logged. */
export function StockEditor({ productId, variantId = null, stock, label }: { productId: string; variantId?: string | null; stock: number; label?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(String(stock));
  const [pending, start] = useTransition();
  const changed = value !== String(stock);
  const id = `stock-${variantId ?? productId}`;
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const n = Number(value);
        if (!Number.isInteger(n) || n < 0) return toast({ title: "Stock must be a whole number ≥ 0", tone: "error" });
        start(async () => {
          const res = await updateStock(productId, n, variantId);
          toast(res.ok ? { title: res.message ?? "Saved" } : { title: res.error, tone: "error" });
          router.refresh();
        });
      }}
    >
      <label className={label ? "min-w-20 text-sm font-medium" : "sr-only"} htmlFor={id}>
        {label ?? "Stock"}
      </label>
      <input
        id={id}
        inputMode="numeric"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ""))}
        className="h-9 w-20 rounded-lg border border-line px-2.5 text-sm focus:border-purple-800 focus:outline-none"
      />
      <Button type="submit" size="sm" variant={changed ? "primary" : "outline"} disabled={!changed} loading={pending}>
        Save
      </Button>
    </form>
  );
}
