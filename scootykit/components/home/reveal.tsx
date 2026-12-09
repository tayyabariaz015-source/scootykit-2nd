"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Gentle fade-and-rise the first time an element scrolls into view.
// The server renders it visible, so nothing is ever hidden without JavaScript.
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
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
        observer.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.classList.remove("sk-reveal-wait");
    };
  }, []);

  return (
    <div ref={ref} className={`sk-reveal ${className ?? ""}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}
