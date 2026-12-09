"use client";

import type { PointerEvent, ReactNode } from "react";

// Writes the pointer position (-1..1) onto the card under the cursor as --px / --py;
// essentials.css turns that into parallax. Mouse only, and off for reduced motion.
export function ParallaxGrid({ children, className }: { children: ReactNode; className?: string }) {
  function move(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const card = (e.target as HTMLElement).closest<HTMLElement>("[data-parallax]");
    if (!card) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty("--px", (((e.clientX - box.left) / box.width) * 2 - 1).toFixed(3));
    card.style.setProperty("--py", (((e.clientY - box.top) / box.height) * 2 - 1).toFixed(3));
  }

  function leave(e: PointerEvent<HTMLDivElement>) {
    const card = (e.target as HTMLElement).closest<HTMLElement>("[data-parallax]");
    if (!card || card.contains(e.relatedTarget as Node | null)) return;
    card.style.removeProperty("--px");
    card.style.removeProperty("--py");
  }

  return (
    <div className={className} onPointerMove={move} onPointerOut={leave}>
      {children}
    </div>
  );
}
