"use client";

import { useId, useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import "./faq.css";

export type FaqItem = { id: string; q: string; a: ReactNode };

// One question open at a time. Closed answers are `inert`, so their links are skipped by the keyboard.
// Desktop: two independent columns (odd questions left, even right), so opening one card never stretches or
// pushes its neighbour. Mobile: the column wrappers vanish (display: contents) and `order` restores 1..8.
export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<string | null>(items[0]?.id ?? null);
  const base = useId();

  const card = (item: FaqItem, index: number) => {
        const isOpen = open === item.id;
        const buttonId = `${base}-q-${item.id}`;
        const panelId = `${base}-a-${item.id}`;
        return (
          <div key={item.id} className="sk-si sk-faq-item" data-open={isOpen} style={{ order: index }}>
            <h3>
              <button type="button" id={buttonId} className="sk-faq-q" aria-expanded={isOpen} aria-controls={panelId} onClick={() => setOpen(isOpen ? null : item.id)}>
                <span>{item.q}</span>
                <span className="sk-faq-icon" aria-hidden="true">
                  <Plus className="sk-faq-plus" strokeWidth={2.5} />
                  <Minus className="sk-faq-minus" strokeWidth={2.5} />
                </span>
              </button>
            </h3>
            <div id={panelId} role="region" aria-labelledby={buttonId} className="sk-faq-panel" inert={!isOpen}>
              <div>
                <div className="sk-faq-a">{item.a}</div>
              </div>
            </div>
          </div>
        );
  };

  return (
    <div className="flex flex-col gap-3 sm:gap-4 md:flex-row md:items-start md:gap-5">
      <div className="contents md:flex md:min-w-0 md:flex-1 md:flex-col md:gap-5">{items.map((item, i) => (i % 2 === 0 ? card(item, i) : null))}</div>
      <div className="contents md:flex md:min-w-0 md:flex-1 md:flex-col md:gap-5">{items.map((item, i) => (i % 2 === 1 ? card(item, i) : null))}</div>
    </div>
  );
}
