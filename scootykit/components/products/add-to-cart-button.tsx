"use client";
import { ShoppingBag } from "lucide-react";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { addToBasket } from "@/lib/client/add-to-basket";
import { addToCart, lineKey, toCartItem, useCart } from "@/lib/client/cart-store";
import { toast } from "@/lib/client/toast-store";
import { isPriced } from "@/lib/commerce/pricing";
import { Button, ButtonLink } from "@/components/ui/button";
import type { ProductSummary, ProductVariant } from "@/types";
import { useOrderingOpen } from "./ordering-context";

export { toCartItem };

export function AddToCartButton({
  product,
  variant = null,
  quantity = 1,
  size = "md",
  className,
  buyNow,
  label,
}: {
  product: ProductSummary;
  /** The chosen option; required when the product has options. */
  variant?: ProductVariant | null;
  quantity?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  buyNow?: boolean;
  label?: string;
}) {
  const router = useRouter();
  const lines = useCart();
  const orderingOpen = useOrderingOpen();
  const needsOption = (product.variants?.length ?? 0) > 0;
  const stock = variant ? variant.stock : product.stock;
  const inCart = lines.find((l) => lineKey(l) === lineKey({ productId: product.id, variantId: variant?.id ?? null }))?.quantity ?? 0;
  const soldOut = stock <= 0;
  const maxed = !soldOut && inCart >= Math.min(stock, 50);

  function handle(event: MouseEvent<HTMLButtonElement>) {
    if (buyNow) {
      if (inCart === 0) {
        const { added } = addToCart(toCartItem(product, variant), quantity);
        if (added === 0) {
          toast({ title: "Maximum quantity reached", description: `Only ${stock} available.`, tone: "error" });
          return;
        }
      }
      router.push("/checkout");
      return;
    }
    // The image flies into the floating basket; the page itself does not change.
    addToBasket(product, variant, quantity, event.currentTarget);
  }

  if (!isPriced(product)) {
    return (
      <Button variant="outline" size={size} disabled className={className}>
        Coming soon
      </Button>
    );
  }
  if (!orderingOpen) {
    return (
      <Button variant="outline" size={size} disabled className={className}>
        Ordering opens soon
      </Button>
    );
  }
  if (needsOption && !variant) {
    // Product cards have no option picker: send the shopper to the product page.
    if (product.stock <= 0) {
      return (
        <Button variant="outline" size={size} disabled className={className}>
          Out of stock
        </Button>
      );
    }
    return (
      <ButtonLink href={`/product/${product.slug}`} variant={buyNow ? "secondary" : "primary"} size={size} className={className}>
        Choose options
      </ButtonLink>
    );
  }
  if (soldOut) {
    return (
      <Button variant="outline" size={size} disabled className={className}>
        Out of stock
      </Button>
    );
  }
  return (
    <Button variant={buyNow ? "secondary" : "primary"} size={size} onClick={handle} disabled={maxed && !buyNow} className={className}>
      {!buyNow && <ShoppingBag className="h-4 w-4" />}
      {label ?? (buyNow ? "Buy Now" : maxed ? "Max in cart" : "Add to Cart")}
    </Button>
  );
}
