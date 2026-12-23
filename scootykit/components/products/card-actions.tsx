"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Eye, Link2, ShoppingBag } from "lucide-react";
import { addToBasket } from "@/lib/client/add-to-basket";
import { announce } from "@/lib/client/basket-store";
import { lineKey, useCart } from "@/lib/client/cart-store";
import { cardCartAction } from "@/lib/commerce/card-actions";
import type { ProductSummary } from "@/types";
import { useOrderingOpen } from "./ordering-context";
import "./card-actions.css";

const loadQuickView = () => import("./quick-view").then((m) => m.QuickView);
const QuickView = dynamic(loadQuickView, { ssr: false });

/** Copies text to the clipboard, with the old textarea way for browsers without the Clipboard API. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

function ActionButton({
  label,
  tip,
  disabled,
  pressed,
  onClick,
  onIntent,
  children,
  name,
}: {
  label: string;
  /** Visible tooltip text; defaults to the label. */
  tip?: string;
  disabled?: boolean;
  /** Keep the tooltip on screen (e.g. "Link copied"). */
  pressed?: boolean;
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
  onIntent?: () => void;
  children: ReactNode;
  name: string;
}) {
  return (
    <button
      type="button"
      className="sk-ca-btn"
      data-action={name}
      aria-label={label}
      aria-disabled={disabled || undefined}
      data-tip-open={pressed || undefined}
      onClick={onClick}
      onPointerEnter={onIntent}
      onFocus={onIntent}
    >
      {children}
      <span className="sk-ca-tip" aria-hidden="true">
        {tip ?? label}
      </span>
    </button>
  );
}

/**
 * The slim bar of three icon buttons at the bottom of a product card image: add to cart (flies into the basket),
 * quick view and copy link. It slides up on hover or keyboard focus; on touch screens the icons always show.
 */
export function CardActions({ product }: { product: ProductSummary }) {
  const lines = useCart();
  const orderingOpen = useOrderingOpen();
  const [quick, setQuick] = useState(false);
  const [flash, setFlash] = useState<{ action: string; text: string } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const inCart = lines.find((l) => lineKey(l) === lineKey({ productId: product.id, variantId: null }))?.quantity ?? 0;
  const cart = cardCartAction(product, orderingOpen, inCart);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function show(action: string, text: string) {
    setFlash({ action, text });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFlash(null), 1600);
  }

  function onCart(e: MouseEvent<HTMLButtonElement>) {
    if (cart.kind === "disabled") {
      // Touch screens have no hover: a tap shows why the button does nothing.
      show("cart", cart.reason);
      return;
    }
    if (cart.kind === "options") {
      setQuick(true);
      return;
    }
    addToBasket(product, null, 1, e.currentTarget);
  }

  async function onCopy() {
    const ok = await copyText(new URL(`/product/${product.slug}`, window.location.origin).toString());
    const text = ok ? "Link copied" : "Copy failed";
    show("link", text);
    announce(ok ? `Link to ${product.name} copied.` : "The link could not be copied.");
  }

  const cartLabel = cart.kind === "options" ? "Choose options" : "Add to cart";
  return (
    <>
      <div className="sk-ca" role="group" aria-label={`Quick actions for ${product.name}`}>
        <ActionButton
          name="cart"
          label={cart.kind === "disabled" ? `${cartLabel}: ${cart.reason}` : cartLabel}
          tip={flash?.action === "cart" ? flash.text : cart.kind === "disabled" ? cart.reason : cartLabel}
          disabled={cart.kind === "disabled"}
          pressed={flash?.action === "cart"}
          onClick={onCart}
          onIntent={cart.kind === "options" ? loadQuickView : undefined}
        >
          <ShoppingBag aria-hidden="true" />
        </ActionButton>
        <ActionButton name="quick" label="Quick view" onClick={() => setQuick(true)} onIntent={loadQuickView}>
          <Eye aria-hidden="true" />
        </ActionButton>
        <ActionButton name="link" label="Copy link" tip={flash?.action === "link" ? flash.text : undefined} pressed={flash?.action === "link"} onClick={onCopy}>
          <Link2 aria-hidden="true" />
        </ActionButton>
      </div>
      {/* Portalled out of the card, so hovering the dialog does not trigger the card hover effects behind it. */}
      {quick && createPortal(<QuickView product={product} onClose={() => setQuick(false)} />, document.body)}
    </>
  );
}
