"use client";

import { useSyncExternalStore } from "react";
import { ArrowUp } from "lucide-react";
import { WhatsAppIcon } from "@/components/layout/social-icons";
import "./footer.css";

const SHOW_TOP_AFTER = 400;

function onScroll(notify: () => void) {
  window.addEventListener("scroll", notify, { passive: true });
  return () => window.removeEventListener("scroll", notify);
}

/** WhatsApp bottom-left (does nothing until a number is saved in admin Settings), back-to-top bottom-right. */
export function FloatingActions({ whatsapp }: { whatsapp: string | null }) {
  const scrolled = useSyncExternalStore(
    onScroll,
    () => window.scrollY > SHOW_TOP_AFTER,
    () => false,
  );

  function toTop() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" });
  }

  return (
    <>
      {whatsapp ? (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Chat with ScootyKit on WhatsApp" title="Chat on WhatsApp" className="sk-fab sk-fab-wa sk-fab-pulse">
          <WhatsAppIcon className="h-7 w-7" />
        </a>
      ) : (
        <button type="button" aria-disabled="true" aria-label="WhatsApp chat is not available yet" title="WhatsApp number coming soon" className="sk-fab sk-fab-wa sk-fab-off">
          <WhatsAppIcon className="h-7 w-7" />
        </button>
      )}
      <button type="button" onClick={toTop} aria-label="Back to top" title="Back to top" className={`sk-fab sk-fab-top ${scrolled ? "" : "sk-fab-hidden"}`}>
        <ArrowUp className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
    </>
  );
}
