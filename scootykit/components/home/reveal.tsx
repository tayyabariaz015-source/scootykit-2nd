"use client";

import { useEffect, useRef, type ReactNode } from "react";
import "./motion.css";

// Gentle fade-and-rise the first time an element scrolls into view.
// With `stagger`, the block stays still and its `.sk-si` children (headings, cards) rise one after another.
// The server renders everything visible, so nothing is ever hidden without JavaScript.
export function Reveal({ children, delay = 0, stagger = false, className }: { children: ReactNode; delay?: number; stagger?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // already on screen at load: leave it alone rather than blink
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add("sk-reveal-wait");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.classList.remove("sk-reveal-wait");
        el.classList.add("sk-reveal-in");
        observer.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.classList.remove("sk-reveal-wait", "sk-reveal-in");
    };
  }, []);

  return (
    <div ref={ref} className={`sk-reveal ${stagger ? "sk-stagger" : ""} ${className ?? ""}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}
