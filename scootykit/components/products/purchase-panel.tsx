"use client";
import { useState } from "react";
import { lineKey, useCart, MAX_PER_LINE } from "@/lib/client/cart-store";
import { formatPKR } from "@/lib/commerce/format";
import { isPriced } from "@/lib/commerce/pricing";
import { cn } from "@/lib/utils";
import type { ProductSummary } from "@/types";
import { AddToCartButton } from "./add-to-cart-button";
import { useOrderingOpen } from "./ordering-context";
import { QuantitySelector } from "./quantity-selector";
import { WishlistButton } from "./wishlist-button";

/** `quick`: the compact version inside a product card quick view (no Buy Now, no wishlist button). */
export function PurchasePanel({ product, quick }: { product: ProductSummary; quick?: boolean }) {
  const lines = useCart();
  const orderingOpen = useOrderingOpen();
  const options = product.variants ?? [];
  // Pre-select the first option in stock so the price and stock shown match what will be ordered.
  const [variantId, setVariantId] = useState<string | null>(() => options.find((o) => o.stock > 0)?.id ?? null);
  const variant = options.find((o) => o.id === variantId) ?? null;
  const stock = options.length ? (variant?.stock ?? 0) : product.stock;
  const inCart = lines.find((l) => lineKey(l) === lineKey({ productId: product.id, variantId }))?.quantity ?? 0;
  const available = Math.max(Math.min(stock, MAX_PER_LINE) - inCart, 0);
  const [qty, setQty] = useState(1);
  const quantity = Math.min(qty, Math.max(available, 1));
  // Without a price, or while ordering is closed, there is nothing to buy yet: hide quantity and Buy Now too.
  const soldOut = stock <= 0 || !isPriced(product) || !orderingOpen;

  return (
    <div className="space-y-3">
      {options.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink">Choose an option</legend>
          <div className="flex flex-wrap gap-2">
            {options.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setVariantId(o.id)}
                disabled={o.stock <= 0}
                aria-pressed={o.id === variantId}
                className={cn(
                  "min-h-10 rounded-xl border px-3.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 disabled:line-through",
                  o.id === variantId ? "border-purple-700 bg-purple-50 text-purple-900" : "border-line bg-card text-ink hover:border-purple-600/40",
                )}
              >
                {o.name}
                {o.price !== null && isPriced(product) && <span className="ml-1.5 font-normal text-muted">{formatPKR(o.price)}</span>}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {!soldOut && (
        <div className="flex flex-wrap items-center gap-3">
          <QuantitySelector value={quantity} max={Math.max(available, 1)} onChange={setQty} />
          {inCart > 0 && <span className="text-sm text-muted">{inCart} already in your cart</span>}
        </div>
      )}
      {quick ? (
        <AddToCartButton product={product} variant={variant} quantity={quantity} size="lg" className="h-12 w-full" />
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
          <AddToCartButton product={product} variant={variant} quantity={quantity} size="lg" className="h-12 w-full" />
          {!soldOut && <AddToCartButton product={product} variant={variant} quantity={quantity} size="lg" buyNow className="h-12 w-full" />}
          <WishlistButton productId={product.id} productName={product.name} withLabel />
        </div>
      )}
      {!soldOut && available === 0 && <p className="text-sm text-amber-700">You have the maximum available quantity in your cart.</p>}
    </div>
  );
}
