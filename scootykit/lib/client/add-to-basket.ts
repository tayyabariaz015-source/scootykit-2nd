"use client";
import type { ProductSummary, ProductVariant } from "@/types";
import { addedMessage } from "@/lib/commerce/card-actions";
import { addToCart, cartStore, toCartItem } from "./cart-store";
import { announce } from "./basket-store";
import { flyToBasket } from "./fly-to-basket";
import { toast } from "./toast-store";

/**
 * Adds a product to the cart the storefront way: a small copy of its image flies from `from` into the floating
 * basket and screen readers hear what was added. Nothing else on the page changes. Returns how many were added.
 */
export function addToBasket(
  product: ProductSummary,
  variant: ProductVariant | null,
  quantity: number,
  from: Element | null,
): { added: number; capped: boolean } {
  const result = addToCart(toCartItem(product, variant), quantity);
  if (result.added === 0) {
    const stock = variant ? variant.stock : product.stock;
    toast({ title: "Maximum quantity reached", description: `Only ${stock} available.`, tone: "error" });
    return result;
  }
  flyToBasket(from, result.added);
  const count = cartStore.get().reduce((n, l) => n + l.quantity, 0);
  const name = variant ? `${product.name} (${variant.name})` : product.name;
  announce(addedMessage(name, result.added, count, result.capped));
  return result;
}
