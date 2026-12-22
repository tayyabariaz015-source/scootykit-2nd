"use client";
import { createPersistedStore } from "./persisted-store";
import { clampQuantity } from "@/lib/commerce/pricing";
import type { ProductSummary, ProductVariant } from "@/types";

export interface CartLine {
  productId: string;
  /** Chosen size/colour, or null for products without options. */
  variantId: string | null;
  variantName: string | null;
  slug: string;
  name: string;
  price: number;
  salePrice: number | null;
  image: string | null;
  stock: number;
  quantity: number;
}

export const MAX_PER_LINE = 50;
const EMPTY: CartLine[] = [];

/** One cart line per product + option. */
export const lineKey = (l: { productId: string; variantId?: string | null }) => `${l.productId}:${l.variantId ?? ""}`;

function validate(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return EMPTY;
  return raw
    .filter(
      (l): l is CartLine =>
        l && typeof l.productId === "string" && typeof l.name === "string" && typeof l.quantity === "number" && l.quantity > 0,
    )
    // Carts saved before options existed have no variant fields.
    .map((l) => ({ ...l, variantId: typeof l.variantId === "string" ? l.variantId : null, variantName: typeof l.variantName === "string" ? l.variantName : null }))
    .slice(0, 50);
}

export const cartStore = createPersistedStore<CartLine[]>("scootykit:cart:v1", EMPTY, validate);

/** Price and stock of a product, or of the chosen option when it has its own. */
export function toCartItem(p: ProductSummary, variant?: ProductVariant | null): Omit<CartLine, "quantity"> {
  return {
    productId: p.id,
    variantId: variant?.id ?? null,
    variantName: variant?.name ?? null,
    slug: p.slug,
    name: p.name,
    price: variant?.price ?? p.price,
    salePrice: variant?.price != null ? null : p.sale_price,
    image: p.image?.url ?? null,
    stock: variant ? variant.stock : p.stock,
  };
}

/** Fresh server data for every line that still exists; lines whose product or option is gone are left out. */
export function freshItems(lines: Pick<CartLine, "productId" | "variantId">[], products: ProductSummary[]): Omit<CartLine, "quantity">[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  return lines.flatMap((l) => {
    const p = byId.get(l.productId);
    if (!p) return [];
    const options = p.variants ?? [];
    if (options.length === 0) return l.variantId ? [] : [toCartItem(p)];
    const v = options.find((o) => o.id === l.variantId);
    return v ? [toCartItem(p, v)] : [];
  });
}

export function addToCart(item: Omit<CartLine, "quantity">, quantity = 1): { added: number; capped: boolean } {
  let added = 0;
  let capped = false;
  const key = lineKey(item);
  cartStore.set((lines) => {
    const existing = lines.find((l) => lineKey(l) === key);
    const current = existing?.quantity ?? 0;
    const target = clampQuantity(current + quantity, item.stock, MAX_PER_LINE);
    added = Math.max(target - current, 0);
    capped = target < current + quantity;
    if (target <= 0) return lines;
    if (existing) return lines.map((l) => (lineKey(l) === key ? { ...l, ...item, quantity: target } : l));
    return [...lines, { ...item, quantity: target }];
  });
  return { added, capped };
}

export function setQuantity(key: string, quantity: number) {
  cartStore.set((lines) =>
    lines
      .map((l) => (lineKey(l) === key ? { ...l, quantity: clampQuantity(quantity, l.stock, MAX_PER_LINE) } : l))
      .filter((l) => l.quantity > 0),
  );
}

export function removeFromCart(key: string) {
  cartStore.set((lines) => lines.filter((l) => lineKey(l) !== key));
}

export function clearCart() {
  cartStore.set([]);
}

/** Replace cached price/stock/name with fresh server data; drop unavailable products and options. */
export function refreshCartLines(fresh: Omit<CartLine, "quantity">[]) {
  const map = new Map(fresh.map((f) => [lineKey(f), f]));
  cartStore.set((lines) =>
    lines
      .filter((l) => map.has(lineKey(l)))
      .map((l) => {
        const f = map.get(lineKey(l))!;
        return { ...l, ...f, quantity: clampQuantity(l.quantity, f.stock, MAX_PER_LINE) };
      })
      .filter((l) => l.quantity > 0),
  );
}

/** What the server and checkout need for each line. */
export const toOrderItems = (lines: CartLine[]) =>
  lines.map((l) => ({ product_id: l.productId, variant_id: l.variantId, quantity: l.quantity }));

export function useCart() {
  return cartStore.useStore();
}

export function useCartCount() {
  return cartStore.useStore().reduce((n, l) => n + l.quantity, 0);
}
