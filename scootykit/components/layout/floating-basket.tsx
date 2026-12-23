"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ShoppingBag } from "lucide-react";
import { useBasket } from "@/lib/client/basket-store";
import { useCartCount } from "@/lib/client/cart-store";
import "./floating-basket.css";

// Not needed where the cart itself is on screen.
const HIDDEN_ON = ["/cart", "/checkout"];

/**
 * Basket pinned to the middle of the right edge, like a sticky note. It opens the cart page. "Add to cart"
 * sends a small product image into it (lib/client/fly-to-basket.ts); the badge counts the items when the
 * image lands and the basket gives a short bounce. Also holds the screen-reader message for every add.
 */
export function FloatingBasket() {
  const pathname = usePathname();
  const count = useCartCount();
  const { inFlight, landed, message } = useBasket();
  const shown = Math.max(count - inFlight, 0);
  const iconRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (landed === 0 || !iconRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    iconRef.current.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.22) rotate(-6deg)" }, { transform: "scale(0.94)" }, { transform: "scale(1)" }],
      { duration: 450, easing: "ease-out" },
    );
  }, [landed]);

  const hidden = HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  return (
    <>
      {!hidden && (
        <Link href="/cart" data-basket className="sk-basket" aria-label={`Cart (${shown} ${shown === 1 ? "item" : "items"})`} title="View cart">
          <span ref={iconRef} data-basket-target className="sk-basket-icon">
            <ShoppingBag aria-hidden="true" />
            {shown > 0 && (
              <span data-basket-count className="sk-basket-count">
                {shown > 99 ? "99+" : shown}
              </span>
            )}
          </span>
        </Link>
      )}
      <p data-basket-live className="sr-only" aria-live="polite" role="status">
        {message}
      </p>
    </>
  );
}
