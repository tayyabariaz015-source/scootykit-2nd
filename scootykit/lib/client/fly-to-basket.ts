"use client";
import { flightPath } from "@/lib/commerce/card-actions";
import { endFlight, startFlight } from "./basket-store";

const DURATION_MS = 700;

/**
 * Sends a small copy of the product image from `from` (the button that was pressed) into the floating basket.
 * The image is the one marked `data-fly-source` inside the nearest `data-fly-scope` (product card, quick view,
 * product page). The basket counts the items when the image lands. With reduced motion, or when the basket is
 * not on screen, nothing flies and the count updates at once.
 */
export function flyToBasket(from: Element | null, quantity: number) {
  if (typeof window === "undefined" || !from || quantity <= 0) return;
  const target = document.querySelector<HTMLElement>("[data-basket-target]");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const end = target?.getBoundingClientRect();
  if (reduce || !target || !end || end.width === 0 || typeof Element.prototype.animate !== "function") return;

  const start = from.getBoundingClientRect();
  const size = window.innerWidth < 640 ? 44 : 56;
  const source = from.closest("[data-fly-scope]")?.querySelector<HTMLImageElement>("[data-fly-source] img, img[data-fly-source]");
  const src = source?.currentSrc || source?.src;

  const flyer = document.createElement(src ? "img" : "span");
  if (src) {
    (flyer as HTMLImageElement).src = src;
    (flyer as HTMLImageElement).alt = "";
  }
  flyer.setAttribute("aria-hidden", "true");
  flyer.setAttribute("data-flyer", "");
  flyer.className = "sk-flyer";
  Object.assign(flyer.style, { width: `${size}px`, height: `${size}px` });

  // Inside an open dialog (quick view) the image must live in the dialog to show above its backdrop.
  (from.closest("dialog[open]") ?? document.body).appendChild(flyer);

  const points = flightPath(
    { x: start.left + start.width / 2 - size / 2, y: start.top + start.height / 2 - size / 2 },
    { x: end.left + end.width / 2 - size / 2, y: end.top + end.height / 2 - size / 2 },
  );
  const last = points.length - 1;
  const keyframes = points.map((p, i) => ({
    transform: `translate(${p.x}px, ${p.y}px) scale(${1 - (0.65 * i) / last})`,
    opacity: i === last ? 0.35 : 1,
  }));

  startFlight(quantity);
  let done = false;
  const land = () => {
    if (done) return;
    done = true;
    flyer.remove();
    endFlight(quantity);
  };
  const animation = flyer.animate(keyframes, { duration: DURATION_MS, easing: "cubic-bezier(0.45, 0, 0.25, 1)", fill: "forwards" });
  animation.onfinish = land;
  animation.oncancel = land;
  // Safety net: a background tab can hold the animation; never leave items uncounted.
  window.setTimeout(land, DURATION_MS + 600);
}
