"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { applyBulkStock, previewBulkStock } from "@/lib/actions/admin/products";
import type { BulkStockMatch } from "@/lib/commerce/bulk-stock";
import { toast } from "@/lib/client/toast-store";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";

/**
 * Paste "SKU, stock" lines (from a spreadsheet or typed), check them, then apply all at once.
 * The server matches the list again on Apply and changes nothing if any line has a problem.
 */
export function BulkStockForm() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<{ checked: string; matches: BulkStockMatch[]; errors: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, startCheck] = useTransition();
  const [applying, startApply] = useTransition();
  const current = preview?.checked === text ? preview : null;
  const changes = current?.matches.filter((m) => m.current !== m.next) ?? [];

  return (
    <form
      className="space-y-3"
      data-testid="bulk-stock"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startCheck(async () => {
          const res = await previewBulkStock({ text });
          if (!res.ok) return setError(res.error);
          setPreview({ checked: text, ...res.data! });
        });
      }}
    >
      <label htmlFor="bulk-stock-text" className="block text-sm font-semibold">
        One line per SKU: <span className="font-mono">SKU, stock</span>
      </label>
      <Textarea
        id="bulk-stock-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        maxLength={50_000}
        spellCheck={false}
        placeholder={"SK-HELMET-01, 12\nSK-GLOVES-M, 30"}
        className="font-mono"
      />
      <p className="text-xs text-muted">Copy two columns from a spreadsheet or type them. Up to 500 lines. For products with options, use each option&apos;s SKU.</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="outline" loading={checking} disabled={!text.trim()}>
          Check list
        </Button>
        {current && current.errors.length === 0 && changes.length > 0 && (
          <>
            <label htmlFor="bulk-stock-note" className="sr-only">
              Note
            </label>
            <Input id="bulk-stock-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Note (optional), e.g. Stock count 21 Dec" className="h-11 max-w-xs" />
            <Button
              loading={applying}
              onClick={() =>
                startApply(async () => {
                  const res = await applyBulkStock({ text, note });
                  if (!res.ok) {
                    setError(res.error);
                    toast({ title: res.error, tone: "error" });
                    return;
                  }
                  toast({ title: res.message ?? "Stock updated" });
                  setText("");
                  setNote("");
                  setPreview(null);
                  router.refresh();
                })
              }
            >
              Apply {changes.length} change{changes.length === 1 ? "" : "s"}
            </Button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {current && current.errors.length > 0 && (
        <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          <p className="font-semibold">Fix these lines first. Nothing has been changed.</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {current.errors.slice(0, 20).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          {current.errors.length > 20 && <p className="mt-1">…and {current.errors.length - 20} more.</p>}
        </div>
      )}
      {current && current.errors.length === 0 && (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead className="bg-surface text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2">Product</th>
                <th className="px-3 py-2 text-right">Now</th>
                <th className="px-3 py-2 text-right">New</th>
              </tr>
            </thead>
            <tbody>
              {current.matches.map((m) => (
                <tr key={m.line} className="border-t border-line">
                  <td className="px-3 py-2 font-mono">{m.sku}</td>
                  <td className="px-3 py-2">{m.name}</td>
                  <td className="px-3 py-2 text-right text-muted">{m.current}</td>
                  <td className={m.next === m.current ? "px-3 py-2 text-right text-muted" : "px-3 py-2 text-right font-semibold text-purple-900"}>{m.next}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {changes.length === 0 && <p className="border-t border-line px-3 py-2 text-sm text-muted">Every stock number is already as listed. Nothing to change.</p>}
        </div>
      )}
    </form>
  );
}
