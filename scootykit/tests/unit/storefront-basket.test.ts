import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { addedMessage, cardCartAction, flightPath, MAX_IN_CART } from "@/lib/commerce/card-actions";
import { announce, basketSnapshot, endFlight, startFlight, useBasket } from "@/lib/client/basket-store";

const product = (over: Partial<{ price: number; stock: number; variants: { stock: number }[] }> = {}) => ({ price: 4500, stock: 10, ...over });

describe("cardCartAction", () => {
  it("adds a priced product in stock while ordering is open", () => {
    expect(cardCartAction(product(), true, 0)).toEqual({ kind: "add" });
  });

  it("says Coming soon when ordering is off or there is no price, whatever the stock", () => {
    expect(cardCartAction(product(), false, 0)).toEqual({ kind: "disabled", reason: "Coming soon" });
    expect(cardCartAction(product({ price: 0 }), true, 0)).toEqual({ kind: "disabled", reason: "Coming soon" });
    expect(cardCartAction(product({ price: 0, stock: 0 }), true, 0)).toEqual({ kind: "disabled", reason: "Coming soon" });
  });

  it("says Out of stock when nothing is left", () => {
    expect(cardCartAction(product({ stock: 0 }), true, 0)).toEqual({ kind: "disabled", reason: "Out of stock" });
    expect(cardCartAction(product({ stock: -1 }), true, 0)).toEqual({ kind: "disabled", reason: "Out of stock" });
  });

  it("stops at the stock or the per-line maximum already in the cart", () => {
    expect(cardCartAction(product({ stock: 3 }), true, 2)).toEqual({ kind: "add" });
    expect(cardCartAction(product({ stock: 3 }), true, 3)).toEqual({ kind: "disabled", reason: "Max in cart" });
    expect(cardCartAction(product({ stock: 500 }), true, MAX_IN_CART)).toEqual({ kind: "disabled", reason: "Max in cart" });
  });

  it("asks to choose an option when the product has options, unless all are sold out", () => {
    expect(cardCartAction(product({ variants: [{ stock: 0 }, { stock: 4 }] }), true, 0)).toEqual({ kind: "options" });
    expect(cardCartAction(product({ variants: [{ stock: 0 }, { stock: 0 }] }), true, 0)).toEqual({ kind: "disabled", reason: "Out of stock" });
    expect(cardCartAction(product({ variants: [{ stock: 4 }] }), false, 0)).toEqual({ kind: "disabled", reason: "Coming soon" });
  });
});

describe("flightPath", () => {
  it("starts and ends exactly at the two points and rises above both in the middle", () => {
    const from = { x: 100, y: 600 };
    const to = { x: 1200, y: 400 };
    const pts = flightPath(from, to);
    expect(pts).toHaveLength(9);
    expect(pts[0]).toEqual(from);
    expect(pts[8]).toEqual(to);
    expect(Math.min(...pts.map((p) => p.y))).toBeLessThan(400);
    // x moves steadily towards the basket.
    pts.slice(1).forEach((p, i) => expect(p.x).toBeGreaterThan(pts[i].x));
  });

  it("honours the step count and the lift", () => {
    const flat = flightPath({ x: 0, y: 0 }, { x: 100, y: 0 }, 4, 0);
    expect(flat).toHaveLength(5);
    expect(flat.every((p) => p.y === 0)).toBe(true);
  });
});

describe("addedMessage", () => {
  it("names the product and the new cart total", () => {
    expect(addedMessage("Helmet", 1, 1)).toBe("Added Helmet to your cart. 1 item in your cart.");
    expect(addedMessage("Helmet", 2, 5)).toBe("Added 2 × Helmet to your cart. 5 items in your cart.");
    expect(addedMessage("Helmet", 1, 3, true)).toBe("Added Helmet to your cart (stock limit reached). 3 items in your cart.");
  });
});

describe("basket store", () => {
  it("counts items in the air, bounces on landing, and repeats messages for screen readers", () => {
    const start = basketSnapshot();
    startFlight(2);
    startFlight(1);
    expect(basketSnapshot().inFlight).toBe(start.inFlight + 3);
    endFlight(2);
    expect(basketSnapshot()).toMatchObject({ inFlight: start.inFlight + 1, landed: start.landed + 1 });
    endFlight(1);
    endFlight(5); // never below zero
    expect(basketSnapshot()).toMatchObject({ inFlight: 0, landed: start.landed + 3 });

    const msg = "Added Helmet to your cart. 1 item in your cart.";
    announce(msg);
    expect(basketSnapshot().message).toBe(msg);
    announce(msg);
    expect(basketSnapshot().message).toBe(`${msg}\u00a0`);
    expect(typeof useBasket).toBe("function");
  });
});

describe("storefront wiring", () => {
  const read = (p: string) => fs.readFileSync(path.join(__dirname, "../..", p), "utf8");

  it("no longer shows the Added to cart toast, and keeps the error toast", () => {
    const button = read("components/products/add-to-cart-button.tsx");
    const helper = read("lib/client/add-to-basket.ts");
    expect(button).not.toContain('"Added to cart"');
    expect(button).toContain("addToBasket(product, variant, quantity, event.currentTarget)");
    expect(helper).toContain("Maximum quantity reached");
    expect(helper).toContain("flyToBasket(from, result.added)");
    expect(helper).toContain("announce(addedMessage(");
  });

  it("marks the card, product page and quick view as places the image flies from", () => {
    expect(read("components/products/product-card.tsx")).toMatch(/article data-fly-scope/);
    expect(read("components/products/product-card.tsx")).toMatch(/div data-fly-source/);
    expect(read("components/products/product-gallery.tsx")).toContain("data-fly-source");
    expect(read("components/products/quick-view.tsx")).toContain("data-fly-scope");
    expect(read("app/(store)/product/[slug]/page.tsx")).toContain("data-fly-scope");
  });

  it("puts the basket mid-right, under the header, and keeps it off cart and checkout", () => {
    const css = read("components/layout/floating-basket.css");
    expect(css).toMatch(/\.sk-basket\s*\{[^}]*position:\s*fixed[^}]*top:\s*50%[^}]*right:\s*0/);
    expect(css).toMatch(/\.sk-basket\s*\{[^}]*z-index:\s*40/);
    const tsx = read("components/layout/floating-basket.tsx");
    expect(tsx).toContain('"/cart"');
    expect(tsx).toContain('"/checkout"');
    expect(tsx).toContain('aria-live="polite"');
    expect(read("app/(store)/layout.tsx")).toContain("<FloatingBasket />");
  });

  it("has no cart button in the header bar; the cart link stays only in the mobile menu", () => {
    const header = read("components/layout/header.tsx");
    const drawer = header.indexOf("Mobile drawer");
    const links = [...header.matchAll(/href="\/cart"/g)].map((m) => m.index ?? 0);
    expect(drawer).toBeGreaterThan(0);
    expect(links).toHaveLength(1);
    expect(links[0]).toBeGreaterThan(drawer);
  });

  it("puts a Track Order button in the header bar and takes Track Order out of the menus", () => {
    const header = read("components/layout/header.tsx");
    const drawer = header.indexOf("Mobile drawer");
    const track = [...header.matchAll(/href="\/track-order"/g)].map((m) => m.index ?? 0);
    expect(track).toHaveLength(1);
    expect(track[0]).toBeLessThan(drawer);
    expect(header).toContain('<span className="hidden text-xs font-bold sm:inline">Track Order</span>');
    const nav = header.slice(header.indexOf("const NAV_LINKS"), header.indexOf("];", header.indexOf("const NAV_LINKS")));
    expect(nav).not.toContain("track-order");
    expect(nav).toContain('"/contact"');
  });

  it("puts the basket right after the header in the page order, for keyboard and screen-reader users", () => {
    const layout = read("app/(store)/layout.tsx");
    const header = layout.indexOf("<Header ");
    const basket = layout.indexOf("<FloatingBasket />");
    const main = layout.indexOf("<main ");
    expect(header).toBeGreaterThan(0);
    expect(basket).toBeGreaterThan(header);
    expect(main).toBeGreaterThan(basket);
    expect(read("components/layout/floating-basket.tsx")).toMatch(/aria-label=\{`Cart \(/);
  });

  it("makes the phone basket about 87% of the original 38 x 46 with a 44 x 48 tap area, and keeps tablet/desktop at 56 x 62", () => {
    const css = read("components/layout/floating-basket.css");
    // the original phone tab (base rule)
    expect(css).toMatch(/\.sk-basket\s*\{[^}]*width:\s*38px;[^}]*height:\s*46px/);
    const phone = css.slice(css.indexOf("@media (max-width: 639.98px)"), css.indexOf("@media (min-width: 640px)"));
    expect(phone).toMatch(/\.sk-basket\s*\{[^}]*width:\s*33px;[^}]*height:\s*40px/);
    expect(phone).toMatch(/\.sk-basket::after\s*\{[^}]*content:\s*"";[^}]*right:\s*0;[^}]*width:\s*44px;[^}]*height:\s*48px/);
    expect(phone).toMatch(/\.sk-basket-icon svg\s*\{[^}]*width:\s*17px;[^}]*height:\s*17px/);
    expect(phone).toMatch(/\.sk-basket-count\s*\{[^}]*min-width:\s*16px;[^}]*height:\s*16px/);
    // the count keeps the original 10px bold text on phones
    expect(phone).not.toContain("font-size");
    expect(css).toMatch(/\.sk-basket-count\s*\{[^}]*font-size:\s*10px;[^}]*font-weight:\s*800/);
    expect(css).toMatch(/@media \(min-width: 640px\)\s*\{\s*\.sk-basket\s*\{[^}]*width:\s*56px;[^}]*height:\s*62px/);
  });

  it("puts the hero buttons on one line on phones and leaves tablet/desktop as before", () => {
    const hero = read("components/home/sections.tsx");
    expect(hero).toContain("grid grid-cols-2 gap-2.5 sm:flex sm:flex-row sm:gap-3");
    expect(hero).toContain('<span className="min-[410px]:hidden">Shop Now</span>');
    expect(hero).toContain('<span className="hidden min-[410px]:inline">Shop Accessories</span>');
    expect(hero).toContain('<span className="min-[410px]:hidden">Categories</span>');
    expect(hero).toContain('<span className="hidden min-[410px]:inline">Explore Categories</span>');
  });

  it("skips the flight with reduced motion", () => {
    expect(read("lib/client/fly-to-basket.ts")).toContain("(prefers-reduced-motion: reduce)");
  });

  it("validates the quick view slug and returns no admin fields", () => {
    const action = read("lib/actions/quick-view.ts");
    expect(action).toContain('"use server"');
    expect(action).toContain("safeParse(slug)");
    // Returned keys only (the comment above the object may name what is left out).
    expect(action).not.toMatch(/\b(sku|seo_title|seo_description|description|specifications|low_stock_threshold|features|status|created_at):/);
    expect(action).toContain("images: p.images");
  });

  it("guards the new branch from automatic Vercel deployments", () => {
    const vercel = JSON.parse(read("vercel.json"));
    expect(vercel.git.deploymentEnabled["storefront-basket-quickview"]).toBe(false);
    expect(vercel.git.deploymentEnabled["storefront-mobile-polish"]).toBe(false);
    expect(vercel.git.deploymentEnabled["basket-mobile-size"]).toBe(false);
    expect(vercel.git.deploymentEnabled.main).toBe(false);
  });
});
