import { isPriced } from "./pricing";

/** What the cart icon on a product card does. */
export type CardCartAction =
  | { kind: "add" }
  /** The product has options: the quick view opens so the shopper can choose one. */
  | { kind: "options" }
  | { kind: "disabled"; reason: "Coming soon" | "Out of stock" | "Max in cart" };

export const MAX_IN_CART = 50;

/**
 * Same rules as the Add to Cart button: nothing can be added without a price or while ordering is off
 * ("Coming soon"), when it is sold out, or when the cart already holds all that can be bought.
 */
export function cardCartAction(
  product: { price: number; stock: number; variants?: { stock: number }[] },
  orderingOpen: boolean,
  inCart: number,
): CardCartAction {
  if (!isPriced(product) || !orderingOpen) return { kind: "disabled", reason: "Coming soon" };
  const options = product.variants ?? [];
  if (options.length > 0) {
    return options.some((o) => o.stock > 0) ? { kind: "options" } : { kind: "disabled", reason: "Out of stock" };
  }
  if (product.stock <= 0) return { kind: "disabled", reason: "Out of stock" };
  if (inCart >= Math.min(product.stock, MAX_IN_CART)) return { kind: "disabled", reason: "Max in cart" };
  return { kind: "add" };
}

export interface Point {
  x: number;
  y: number;
}

/**
 * Points along a gentle arc from `from` to `to` (a quadratic curve whose middle rises above both ends),
 * used as keyframes for the "fly to basket" image. `lift` is how far above the higher end the arc peaks.
 */
export function flightPath(from: Point, to: Point, steps = 8, lift = 90): Point[] {
  const control = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - lift };
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    return {
      x: Math.round((u * u * from.x + 2 * u * t * control.x + t * t * to.x) * 10) / 10,
      y: Math.round((u * u * from.y + 2 * u * t * control.y + t * t * to.y) * 10) / 10,
    };
  });
}

/** The screen-reader message after an add, e.g. "Added 2 × Helmet to your cart. 5 items in your cart." */
export function addedMessage(name: string, added: number, cartCount: number, capped = false): string {
  const what = added > 1 ? `${added} × ${name}` : name;
  const total = `${cartCount} ${cartCount === 1 ? "item" : "items"} in your cart.`;
  return `Added ${what} to your cart${capped ? " (stock limit reached)" : ""}. ${total}`;
}
