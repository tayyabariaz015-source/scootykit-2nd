"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";

const STEP_MS = 1500;

// A product card that steps through its photographed angles only while the shopper is on it.
// Mouse: hover. Keyboard: focus. Touch: tap the picture to start or stop; the rest of the card opens the category.
export function TurnCard({ href, views, className, children }: { href: string; views: number; className: string; children: ReactNode }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const touch = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState(0);

  const start = useCallback(() => {
    if (views < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPlaying(true);
  }, [views]);

  const stop = useCallback(() => {
    setPlaying(false);
    setView(0);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const next = () => setView((v) => (v + 1) % views);
    let timer: number | undefined;
    // the first turn starts almost at once, then settles into a slow rhythm
    const first = window.setTimeout(() => {
      next();
      timer = window.setInterval(next, STEP_MS);
    }, 200);
    // a tap anywhere else ends a touch turn
    const outside = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) stop();
    };
    document.addEventListener("pointerdown", outside);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("pointerdown", outside);
    };
  }, [playing, views, stop]);

  function click(e: MouseEvent<HTMLAnchorElement>) {
    if (!touch.current || views < 2 || !(e.target as HTMLElement).closest("[data-turn-stage]")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    if (playing) stop();
    else start();
  }

  return (
    <Link
      ref={ref}
      href={href}
      className={className}
      data-view={view}
      onPointerEnter={(e: PointerEvent) => e.pointerType === "mouse" && start()}
      onPointerLeave={(e: PointerEvent) => e.pointerType === "mouse" && stop()}
      onPointerDown={(e: PointerEvent) => (touch.current = e.pointerType !== "mouse")}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && start()}
      onBlur={stop}
      onClick={click}
    >
      {children}
    </Link>
  );
}
