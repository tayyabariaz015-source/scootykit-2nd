import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pauseWhenHidden } from "@/components/admin/dashboard/pause-when-hidden";

class FakeDocument extends EventTarget {
  hidden = false;
  setHidden(hidden: boolean) {
    this.hidden = hidden;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

describe("pauseWhenHidden", () => {
  it("marks the element paused only while the tab is hidden", () => {
    const doc = new FakeDocument();
    const el = { dataset: {} as DOMStringMap };
    const stop = pauseWhenHidden(doc as unknown as Document, el);
    expect(el.dataset.paused).toBeUndefined();
    doc.setHidden(true);
    expect(el.dataset.paused).toBe("true");
    doc.setHidden(false);
    expect(el.dataset.paused).toBeUndefined();
    stop();
    doc.setHidden(true);
    expect(el.dataset.paused).toBeUndefined();
  });

  it("starts paused when the tab is already hidden", () => {
    const doc = new FakeDocument();
    doc.hidden = true;
    const el = { dataset: {} as DOMStringMap };
    pauseWhenHidden(doc as unknown as Document, el);
    expect(el.dataset.paused).toBe("true");
  });
});

describe("logo badge CSS", () => {
  const css = fs.readFileSync(path.join(__dirname, "../../app/globals.css"), "utf8");

  it("turns the ring anticlockwise once every 12 to 15 seconds", () => {
    expect(css).toMatch(/@keyframes sk-badge-spin\s*\{\s*to\s*\{\s*transform:\s*rotate\(-360deg\)/);
    const seconds = Number(/\.sk-badge-ring\s*\{[^}]*animation:\s*sk-badge-spin\s+([\d.]+)s linear infinite/.exec(css)?.[1]);
    expect(seconds).toBeGreaterThanOrEqual(12);
    expect(seconds).toBeLessThanOrEqual(15);
  });

  it("draws the outer border in ScootyKit lime, 6px wide", () => {
    expect(css).toMatch(/\.sk-badge\s*\{\s*box-shadow:\s*0 0 0 6px var\(--color-lime-400\);/);
    expect(css).toMatch(/--color-lime-400:\s*#d0ff00;/);
  });

  it("pauses when hidden and stops completely with reduced motion", () => {
    expect(css).toMatch(/\.sk-badge\[data-paused\] \*\s*\{\s*animation-play-state:\s*paused/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.sk-badge,\s*\.sk-badge \*\s*\{\s*animation:\s*none !important/);
  });
});
