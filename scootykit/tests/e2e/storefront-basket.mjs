// Storefront floating basket, "fly to basket" and product card quick actions (cart, quick view, copy link).
// LOCAL TEST STACK ONLY: it refuses any database that is not 127.0.0.1. It turns ordering off for one check
// (local database only) and always turns it back on.
//
// Needs puppeteer-core, Chrome, the app running against the local stack with ordering ON and demo products:
//   SK_LOCAL_ENV=<local stack .env file> BASE_URL=http://localhost:3100 CHROME_PATH=<chrome> SCREENSHOT_DIR=<dir> \
//   node tests/e2e/storefront-basket.mjs
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL || "http://localhost:3100";
const OUT = process.env.SCREENSHOT_DIR || ".";
const need = (k) => process.env[k] || (console.error(`Missing ${k}`), process.exit(2));
const env = Object.fromEntries(
  fs.readFileSync(need("SK_LOCAL_ENV"), "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#") && l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const DB = new URL(env.NEXT_PUBLIC_SUPABASE_URL);
if (env.SK_ENVIRONMENT !== "test" || DB.hostname !== "127.0.0.1") throw new Error("Refusing: this test uses only the local test stack (127.0.0.1).");
if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) throw new Error("Refusing: BASE_URL must be a local app.");

const results = [];
const check = (name, ok, extra = "") => results.push({ ok: Boolean(ok), line: `${ok ? "PASS" : "FAIL"}  ${name}${extra ? ` — ${extra}` : ""}` });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Runs one part of the test; an exception fails that part and the rest still runs. */
async function section(name, fn) {
  try {
    await fn();
  } catch (e) {
    check(`${name}: ran to the end`, false, String(e.message ?? e).split("\n")[0]);
  }
}

const headers = { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
async function rest(q, init = {}) {
  const r = await fetch(`${DB.origin}/rest/v1/${q}`, { ...init, headers: { ...headers, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`${q}: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}
const setOrdering = (on) => rest("store_settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ ordering_enabled: on }), headers: { Prefer: "return=minimal" } });

const products = await rest("products?select=id,name,slug,stock,price,short_description,category:categories(slug),images:product_images(id),variants:product_variants(id)&status=eq.active&order=name");
const [settings] = await rest("store_settings?select=ordering_enabled&id=eq.1");
if (!settings.ordering_enabled) throw new Error("Turn ordering ON in the local stack first (demo-setup).");
const simple = products.filter((p) => p.price > 0 && p.stock >= 5 && p.variants.length === 0);
const soldOut = products.find((p) => p.price > 0 && p.stock <= 0 && p.variants.length === 0);
if (simple.length < 4 || !soldOut) throw new Error("Need at least 4 products in stock and 1 sold out (run demo-setup and dashboard-sample).");
const [A, B, C, D] = simple;
const category = A.category.slug;
console.log(`${products.length} active products; using ${A.slug}, ${B.slug}, ${C.slug}, ${D.slug}; sold out ${soldOut.slug}; category ${category}`);

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const errors = [];
const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1 };
const MOBILE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

/** A fresh browser profile (empty cart) with a recorder for flying images, badge changes and the bounce. */
async function freshPage({ mobile = false, reduced = false } = {}) {
  const ctx = await browser.createBrowserContext();
  await ctx.overridePermissions(new URL(BASE).origin, ["clipboard-read", "clipboard-write", "clipboard-sanitized-write"]);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  if (mobile) {
    await page.emulate({
      viewport: MOBILE,
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    });
  } else await page.setViewport(DESKTOP);
  if (reduced) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.evaluateOnNewDocument(() => {
    const rec = (window.__sk = { flyers: [], badge: [], bounce: 0 });
    const badge = () => document.querySelector("[data-basket-count]")?.textContent ?? "";
    let last = null;
    new MutationObserver((muts) => {
      const t = performance.now();
      for (const m of muts) {
        m.addedNodes.forEach((n) => {
          if (n.nodeType === 1 && n.hasAttribute("data-flyer")) {
            const r = n.getBoundingClientRect();
            rec.flyers.push({ t0: t, t1: null, parent: n.parentElement?.tagName, src: n.currentSrc || n.src || "", w: Math.round(r.width), badgeAtStart: badge() });
          }
        });
        m.removedNodes.forEach((n) => {
          if (n.nodeType === 1 && n.hasAttribute?.("data-flyer")) {
            const f = rec.flyers.find((x) => x.t1 === null);
            if (f) f.t1 = t;
          }
        });
      }
      const b = badge();
      if (b !== last) {
        rec.badge.push({ t, b });
        last = b;
      }
      const icon = document.querySelector("[data-basket-target]");
      if (icon && icon.getAnimations().length) rec.bounce++;
    }).observe(document, { childList: true, subtree: true, characterData: true });
    // The bounce is a Web Animation without DOM changes: sample it.
    setInterval(() => {
      const icon = document.querySelector("[data-basket-target]");
      if (icon && icon.getAnimations().some((a) => a.playState === "running")) rec.bounce++;
    }, 20);
  });
  return page;
}

const go = async (page, path) => {
  const res = await page.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
  await page.waitForSelector("[data-basket], [data-basket-live]");
  return res.status();
};
const rec = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__sk)));
const resetRec = (page) => page.evaluate(() => Object.assign(window.__sk, { flyers: [], badge: [], bounce: 0 }));
const badgeText = (page) => page.$eval("body", () => document.querySelector("[data-basket-count]")?.textContent ?? "");
const live = (page) => page.$eval("[data-basket-live]", (e) => e.textContent.replace(/\u00a0/g, "").trim());
const toastText = (page) => page.evaluate(() => document.querySelector('[class*="z-[100]"]')?.textContent?.trim() ?? "");
const rect = (page, sel) =>
  page.evaluate((s) => {
    const e = typeof s === "string" ? document.querySelector(s) : null;
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom };
  }, sel);
const overlap = (a, b) => Boolean(a && b && a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b);
const card = (slug) => `article.sk-card:has(a[href="/product/${slug}"])`;
const btn = (slug, action) => `${card(slug)} .sk-ca-btn[data-action="${action}"]`;
/** Is the card's action bar on screen, inside the card image? */
const barShown = (page, slug) =>
  page.$eval(card(slug), (c) => {
    const img = c.querySelector("[data-fly-source]").getBoundingClientRect();
    const bar = c.querySelector(".sk-ca").getBoundingClientRect();
    return bar.height > 0 && bar.top >= img.top - 0.5 && bar.bottom <= img.bottom + 0.5 && bar.top < img.bottom - 10;
  });
const tip = (page, sel) =>
  page.$eval(sel, (b) => {
    const t = b.querySelector(".sk-ca-tip");
    return { text: t.textContent, opacity: Number(getComputedStyle(t).opacity) };
  });
async function show(page, slug) {
  await page.$eval(card(slug), (c) => c.scrollIntoView({ block: "center", behavior: "instant" }));
  await sleep(150);
}

// ---------------------------------------------------------------------------
// 1. Basket position on every page type, desktop and mobile
// ---------------------------------------------------------------------------
for (const [label, mobile] of [
  ["desktop", false],
  ["mobile", true],
]) {
  const page = await freshPage({ mobile });
  for (const [name, path] of [
    ["home", "/"],
    ["shop", "/shop"],
    ["category", `/category/${category}`],
    ["product", `/product/${A.slug}`],
  ]) {
    const status = await go(page, path);
    check(`${label} ${name}: page loads`, status === 200, `HTTP ${status}`);
    const vw = await page.evaluate(() => ({ w: document.documentElement.clientWidth, h: window.innerHeight }));
    const basket = await rect(page, "[data-basket]");
    check(`${label} ${name}: basket on screen`, basket && basket.w > 0);
    check(`${label} ${name}: basket pinned to the right edge`, basket && Math.abs(basket.r - vw.w) <= 1, basket && `right ${basket.r} of ${vw.w}`);
    check(`${label} ${name}: basket vertically centred`, basket && Math.abs(basket.y + basket.h / 2 - vw.h / 2) <= 2, basket && `centre ${basket.y + basket.h / 2} vs ${vw.h / 2}`);
    check(`${label} ${name}: basket size`, basket && (mobile ? basket.w === 33 && basket.h === 40 : basket.w === 56 && basket.h === 62), basket && `${basket.w}×${basket.h}`);
    check(`${label} ${name}: header has no cart button`, (await page.$$('header a[href="/cart"]')).length === 0);
    // Scroll so the back-to-top button appears too.
    await page.evaluate(() => window.scrollTo({ top: 1400, behavior: "instant" }));
    await sleep(500);
    const fabs = await page.$$eval(".sk-fab", (els) => els.filter((e) => getComputedStyle(e).visibility !== "hidden").map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom, label: e.getAttribute("aria-label") };
    }));
    const basket2 = await rect(page, "[data-basket]");
    check(`${label} ${name}: WhatsApp and back-to-top buttons visible`, fabs.length >= 2, fabs.map((f) => f.label).join(", "));
    check(`${label} ${name}: basket covers neither floating button`, fabs.every((f) => !overlap(basket2, f)));
    const header = await rect(page, "header");
    check(`${label} ${name}: basket clear of the header`, !overlap(basket2, header));
    const cards = await page.$$eval("article.sk-card", (els) => els.length);
    const bars = await page.$$eval("article.sk-card .sk-ca", (els) => els.length);
    if (name !== "product" || cards > 0) check(`${label} ${name}: every card has the 3-button bar`, cards > 0 && bars === cards, `${bars}/${cards}`);
    if (cards > 0) {
      const first = await page.$eval("article.sk-card", (c) => c.querySelector('a[href^="/product/"]').getAttribute("href").slice(9));
      await show(page, first);
      await page.mouse.move(2, 2);
      await sleep(350);
      const shown = await barShown(page, first);
      check(`${label} ${name}: bar ${mobile ? "always shown on touch" : "hidden until hover"}`, mobile ? shown : !shown);
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await sleep(200);
    await page.screenshot({ path: `${OUT}/${label}-${name}.png` });
  }
  await page.browserContext().close();
}

// ---------------------------------------------------------------------------
// 2. Desktop: hover bar, fly to basket, quick view, copy link, sold out, keyboard
// ---------------------------------------------------------------------------
await section("desktop", async () => {
  const page = await freshPage();
  await go(page, "/shop");
  const url0 = page.url();

  // Hover shows the bar, and the tooltip names the action.
  await show(page, A.slug);
  await page.hover(`${card(A.slug)} [data-fly-source]`);
  await sleep(350);
  check("hover: bar slides up inside the image", await barShown(page, A.slug));
  await page.hover(btn(A.slug, "cart"));
  await sleep(250);
  let t = await tip(page, btn(A.slug, "cart"));
  check("hover: cart tooltip", t.text === "Add to cart" && t.opacity === 1, JSON.stringify(t));
  const labels = await page.$$eval(`${card(A.slug)} .sk-ca-btn`, (bs) => bs.map((b) => b.getAttribute("aria-label")));
  check("bar buttons have labels", labels.join("|") === "Add to cart|Quick view|Copy link", labels.join("|"));
  await page.screenshot({ path: `${OUT}/desktop-card-hover.png`, clip: await page.$eval(card(A.slug), (c) => { const r = c.getBoundingClientRect(); return { x: r.x + scrollX - 20, y: r.y + scrollY - 50, width: r.width + 40, height: r.height + 70 }; }) });

  // Cart icon: the image flies, the badge counts on landing, the basket bounces, nothing else changes.
  await resetRec(page);
  await page.click(btn(A.slug, "cart"));
  await sleep(150);
  let r = await rec(page);
  check("cart icon: a product image flies", r.flyers.length === 1 && r.flyers[0].src.length > 0 && r.flyers[0].parent === "BODY" && r.flyers[0].w === 56, JSON.stringify(r.flyers[0] ?? {}));
  check("cart icon: badge waits for the landing", (await badgeText(page)) === "" && r.flyers[0]?.badgeAtStart === "");
  check("cart icon: basket label waits for the landing too", (await page.$eval("[data-basket]", (a) => a.getAttribute("aria-label"))) === "Cart (0 items)");
  await sleep(1100);
  r = await rec(page);
  const ms = r.flyers[0]?.t1 && r.flyers[0].t1 - r.flyers[0].t0;
  check("cart icon: flight takes about 0.7 s", ms >= 600 && ms <= 950, `${Math.round(ms)} ms`);
  check("cart icon: image removed after landing", (await page.$$("[data-flyer]")).length === 0);
  check("cart icon: badge 1 after landing", (await badgeText(page)) === "1");
  check("cart icon: basket bounced", r.bounce > 0, `${r.bounce} samples`);
  check("cart icon: page did not change", page.url() === url0);
  check("cart icon: no toast", (await toastText(page)) === "", await toastText(page));
  const openDialogs = await page.$$eval("dialog[open], [role=dialog]", (els) =>
    els.filter((e) => getComputedStyle(e).visibility !== "hidden" && e.getBoundingClientRect().width > 0).length,
  );
  check("cart icon: no dialog or drawer opened", openDialogs === 0, `${openDialogs} visible`);
  check("cart icon: screen-reader message", (await live(page)) === `Added ${A.name} to your cart. 1 item in your cart.`, await live(page));
  check("basket label counts items", (await page.$eval("[data-basket]", (a) => a.getAttribute("aria-label"))) === "Cart (1 item)");

  // The card's own "Add to Cart" button flies too.
  await resetRec(page);
  await show(page, B.slug);
  await page.click(`${card(B.slug)} button:not(.sk-ca-btn):not([aria-label*="wishlist"])`);
  await sleep(1200);
  r = await rec(page);
  check("card Add to Cart button: image flies", r.flyers.length === 1 && r.flyers[0].parent === "BODY");
  check("card Add to Cart button: badge 2", (await badgeText(page)) === "2");
  check("card Add to Cart button: message", (await live(page)) === `Added ${B.name} to your cart. 2 items in your cart.`);
  check("card Add to Cart button: no toast", (await toastText(page)) === "");

  // Quick view.
  await show(page, C.slug);
  await page.hover(`${card(C.slug)} [data-fly-source]`);
  await sleep(300);
  await page.click(btn(C.slug, "quick"));
  await page.waitForSelector("dialog.sk-qv[open]", { timeout: 5000 });
  check("quick view: opens as a modal dialog", await page.$eval("dialog.sk-qv", (d) => d.open && d.matches(":modal")));
  check("quick view: product name", (await page.$eval("dialog.sk-qv h2", (h) => h.textContent.trim())) === C.name);
  check("quick view: price", /Rs\.\s?[\d,]+/.test(await page.$eval("dialog.sk-qv", (d) => d.textContent)));
  if (C.short_description) check("quick view: short description", (await page.$eval("dialog.sk-qv", (d) => d.textContent)).includes(C.short_description.slice(0, 40)));
  await page.waitForFunction((n) => document.querySelectorAll('dialog.sk-qv [role="tab"]').length === n || n <= 1, { timeout: 5000 }, C.images.length).catch(() => {});
  const thumbs = await page.$$eval('dialog.sk-qv [role="tab"]', (x) => x.length);
  check("quick view: all product images", C.images.length <= 1 ? thumbs === 0 : thumbs === C.images.length, `${thumbs} thumbnails, ${C.images.length} images`);
  check("quick view: quantity picker", (await page.$$('dialog.sk-qv [aria-label="Increase quantity"]')).length === 1);
  check("quick view: no Buy Now or wishlist", !(await page.$eval("dialog.sk-qv", (d) => /Buy Now/.test(d.textContent))) && (await page.$$('dialog.sk-qv [aria-label*="wishlist"]')).length === 0);
  check("quick view: View full details link", (await page.$eval("dialog.sk-qv", (d) => [...d.querySelectorAll("a")].find((a) => /View full details/.test(a.textContent))?.getAttribute("href"))) === `/product/${C.slug}`);
  check("quick view: page scroll locked", (await page.evaluate(() => document.body.style.overflow)) === "hidden");
  await page.screenshot({ path: `${OUT}/desktop-quick-view.png` });

  await resetRec(page);
  await page.click('dialog.sk-qv [aria-label="Increase quantity"]');
  await page.$$eval("dialog.sk-qv button", (bs) => bs.find((b) => /Add to Cart/.test(b.textContent)).click());
  await sleep(150);
  r = await rec(page);
  check("quick view add: image flies from inside the dialog", r.flyers.length === 1 && r.flyers[0].parent === "DIALOG", JSON.stringify(r.flyers[0] ?? {}));
  await sleep(1100);
  check("quick view add: badge 4 (2 added)", (await badgeText(page)) === "4");
  check("quick view add: message", (await live(page)) === `Added 2 × ${C.name} to your cart. 4 items in your cart.`, await live(page));
  check("quick view add: dialog stays open, page unchanged", (await page.$$("dialog.sk-qv[open]")).length === 1 && page.url() === url0);
  check("quick view add: no toast", (await toastText(page)) === "");
  await page.screenshot({ path: `${OUT}/desktop-quick-view-added.png` });
  await page.keyboard.press("Escape");
  await sleep(300);
  check("quick view: Escape closes it", (await page.$$("dialog.sk-qv")).length === 0);
  check("quick view: page scroll restored", (await page.evaluate(() => document.body.style.overflow)) === "");
  // Backdrop click closes it too.
  await page.hover(`${card(C.slug)} [data-fly-source]`);
  await sleep(300);
  await page.click(btn(C.slug, "quick"));
  await page.waitForSelector("dialog.sk-qv[open]");
  await sleep(300);
  await page.mouse.click(8, 450);
  await sleep(300);
  check("quick view: backdrop click closes it", (await page.$$("dialog.sk-qv")).length === 0);

  // Copy link.
  await page.hover(`${card(D.slug)} [data-fly-source]`);
  await show(page, D.slug);
  await page.hover(btn(D.slug, "link"));
  await sleep(250);
  await page.click(btn(D.slug, "link"));
  await sleep(250);
  t = await tip(page, btn(D.slug, "link"));
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check("copy link: tooltip says Link copied", t.text === "Link copied" && t.opacity === 1, JSON.stringify(t));
  check("copy link: clipboard has the product link", clip === `${new URL(BASE).origin}/product/${D.slug}`, clip);
  check("copy link: page unchanged", page.url() === url0);
  await page.screenshot({ path: `${OUT}/desktop-link-copied.png`, clip: await page.$eval(card(D.slug), (c) => { const r = c.getBoundingClientRect(); return { x: r.x + scrollX - 20, y: r.y + scrollY - 50, width: r.width + 40, height: r.height + 70 }; }) });
  await sleep(1700);
  check("copy link: tooltip goes back to Copy link", (await tip(page, btn(D.slug, "link"))).text === "Copy link");

  // Sold out: disabled with a tooltip, nothing flies.
  await show(page, soldOut.slug);
  await page.hover(btn(soldOut.slug, "cart"));
  await sleep(300);
  t = await tip(page, btn(soldOut.slug, "cart"));
  const so = await page.$eval(btn(soldOut.slug, "cart"), (b) => ({ dis: b.getAttribute("aria-disabled"), label: b.getAttribute("aria-label") }));
  check("sold out: cart button disabled", so.dis === "true" && so.label === "Add to cart: Out of stock", JSON.stringify(so));
  check("sold out: tooltip Out of stock", t.text === "Out of stock" && t.opacity === 1);
  await page.screenshot({ path: `${OUT}/desktop-sold-out.png`, clip: await page.$eval(card(soldOut.slug), (c) => { const r = c.getBoundingClientRect(); return { x: r.x + scrollX - 20, y: r.y + scrollY - 50, width: r.width + 40, height: r.height + 70 }; }) });
  await resetRec(page);
  await page.click(btn(soldOut.slug, "cart"));
  await sleep(900);
  check("sold out: nothing flies, count unchanged", (await rec(page)).flyers.length === 0 && (await badgeText(page)) === "4");
  check("sold out: basket still shown", (await rect(page, "[data-basket]"))?.w > 0);

  // Keyboard: Tab from the heart into the bar shows it.
  await page.mouse.move(2, 2);
  await show(page, D.slug);
  await page.$eval(`${card(D.slug)} [aria-label*="wishlist"]`, (b) => b.focus());
  await page.keyboard.press("Tab");
  await sleep(350);
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("data-action"));
  check("keyboard: Tab reaches the cart icon", focused === "cart", focused);
  check("keyboard: focus shows the bar", await barShown(page, D.slug));
  t = await tip(page, btn(D.slug, "cart"));
  check("keyboard: focused button shows its tooltip", t.opacity === 1 && t.text === "Add to cart");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  check("keyboard: Tab order cart → quick view → copy link", (await page.evaluate(() => document.activeElement?.getAttribute("data-action"))) === "link");
  await page.screenshot({ path: `${OUT}/desktop-keyboard-focus.png`, clip: await page.$eval(card(D.slug), (c) => { const r = c.getBoundingClientRect(); return { x: r.x + scrollX - 20, y: r.y + scrollY - 50, width: r.width + 40, height: r.height + 70 }; }) });
  await page.keyboard.press("Enter");
  await sleep(200);
  check("keyboard: Enter copies the link", (await tip(page, btn(D.slug, "link"))).text === "Link copied");

  // Product page: the main Add to Cart flies from the gallery image.
  await go(page, `/product/${D.slug}`);
  const url1 = page.url();
  await resetRec(page);
  await page.$$eval("main button", (bs) => bs.find((b) => b.textContent.trim() === "Add to Cart").click());
  await sleep(150);
  r = await rec(page);
  check("product page: image flies from the gallery", r.flyers.length === 1 && r.flyers[0].src.length > 0 && r.flyers[0].w === 56, JSON.stringify(r.flyers[0] ?? {}));
  await sleep(1100);
  check("product page: badge 5", (await badgeText(page)) === "5");
  check("product page: page unchanged, no toast", page.url() === url1 && (await toastText(page)) === "");
  await page.screenshot({ path: `${OUT}/desktop-product-added.png` });

  // The basket opens the cart page and is not shown there.
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0" }), page.click("[data-basket]")]);
  check("basket click opens the cart page", new URL(page.url()).pathname === "/cart");
  check("basket hidden on the cart page", (await page.$$("[data-basket]")).length === 0);
  await page.waitForFunction(() => /Subtotal|Order summary/i.test(document.body.textContent), { timeout: 8000 }).catch(() => {});
  const cartText = await page.$eval("main", (m) => m.textContent);
  check("cart page lists the added products", [A, B, C, D].every((p) => cartText.includes(p.name)));

  // Buy Now on the product page still goes straight to checkout.
  await go(page, `/product/${B.slug}`);
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0" }), page.$$eval("main button", (bs) => bs.find((b) => b.textContent.trim() === "Buy Now").click())]);
  check("Buy Now still opens checkout", new URL(page.url()).pathname === "/checkout");
  await page.browserContext().close();
});

// ---------------------------------------------------------------------------
// 3. Mobile (touch): icons always on, smaller basket, tap feedback
// ---------------------------------------------------------------------------
await section("mobile", async () => {
  const page = await freshPage({ mobile: true });
  await go(page, "/shop");
  await show(page, A.slug);
  check("mobile: hover media query is none", await page.evaluate(() => matchMedia("(hover: none)").matches));
  const size = await page.$eval(btn(A.slug, "cart"), (b) => b.getBoundingClientRect().width);
  check("mobile: small round icons", size <= 32, `${size}px`);
  await resetRec(page);
  await page.tap(btn(A.slug, "cart"));
  await sleep(150);
  let r = await rec(page);
  check("mobile: tap flies a smaller image", r.flyers.length === 1 && r.flyers[0].w === 44, JSON.stringify(r.flyers[0] ?? {}));
  await page.screenshot({ path: `${OUT}/mobile-flying.png` });
  await sleep(1100);
  check("mobile: badge 1", (await badgeText(page)) === "1");
  check("mobile: message", (await live(page)) === `Added ${A.name} to your cart. 1 item in your cart.`);
  await page.screenshot({ path: `${OUT}/mobile-after-add.png` });

  await show(page, soldOut.slug);
  await resetRec(page);
  await page.tap(btn(soldOut.slug, "cart"));
  await sleep(250);
  const t = await tip(page, btn(soldOut.slug, "cart"));
  check("mobile: tapping a sold-out cart icon explains why", t.text === "Out of stock" && t.opacity === 1, JSON.stringify(t));
  check("mobile: nothing flies for sold out", (await rec(page)).flyers.length === 0);
  await page.screenshot({ path: `${OUT}/mobile-sold-out-tap.png` });

  await show(page, C.slug);
  await page.tap(btn(C.slug, "quick"));
  await page.waitForSelector("dialog.sk-qv[open]", { timeout: 5000 });
  await sleep(600);
  const qv = await rect(page, "dialog.sk-qv");
  check("mobile: quick view fits the screen", qv.x >= 0 && qv.r <= 390 && qv.h <= 844, JSON.stringify(qv));
  await page.screenshot({ path: `${OUT}/mobile-quick-view.png` });
  await page.tap('dialog.sk-qv [aria-label="Close quick view"]');
  await sleep(300);
  check("mobile: close button closes the quick view", (await page.$$("dialog.sk-qv")).length === 0);
  await page.browserContext().close();
});

// ---------------------------------------------------------------------------
// 4. Reduced motion: no flying image, only the badge
// ---------------------------------------------------------------------------
await section("reduced motion", async () => {
  const page = await freshPage({ reduced: true });
  await go(page, "/shop");
  await show(page, A.slug);
  await page.hover(`${card(A.slug)} [data-fly-source]`);
  await sleep(100);
  await resetRec(page);
  await page.click(btn(A.slug, "cart"));
  await sleep(120);
  check("reduced motion: badge updates at once", (await badgeText(page)) === "1");
  await sleep(1000);
  const r = await rec(page);
  check("reduced motion: no flying image", r.flyers.length === 0);
  check("reduced motion: no bounce", r.bounce === 0, `${r.bounce}`);
  check("reduced motion: message still announced", (await live(page)) === `Added ${A.name} to your cart. 1 item in your cart.`);
  await page.browserContext().close();
});

// ---------------------------------------------------------------------------
// 4b. No header cart button; hero buttons on one line on phones; phone basket (33 x 40, 44 x 48 tap area) that
//     leaves the hero text free and covers at most the last letters of a line while scrolling;
//     keyboard order. Phones 320/375/414, tablet 768, desktop 1440.
// ---------------------------------------------------------------------------
/** Text lines (of visible text in the page) that the basket covers, with how many px of each line it covers. */
const textUnderBasket = (page) =>
  page.evaluate(() => {
    const b = document.querySelector("[data-basket]").getBoundingClientRect();
    const hits = [];
    const walker = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue;
      const el = n.parentElement;
      if (!el || el.closest("[data-basket], .sr-only, [aria-hidden=true]")) continue;
      const st = getComputedStyle(el);
      if (st.visibility === "hidden" || Number(st.opacity) === 0) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        if (r.width && r.right > b.left + 0.5 && r.left < b.right && r.bottom > b.top && r.top < b.bottom) hits.push({ text: n.textContent.trim().slice(0, 40), ov: Math.round(Math.min(r.right, b.right) - Math.max(r.left, b.left)) });
      }
    }
    return hits;
  });
/** The Track Order button where the cart button used to be: last item of the header bar, purple, inside the page width. */
const trackButton = (page) =>
  page.evaluate(() => {
    const bar = document.querySelector('header nav[aria-label="Account"]');
    const items = [...bar.children].filter((e) => e.getBoundingClientRect().width > 0);
    const a = bar.querySelector('a[href="/track-order"]');
    if (!a) return null;
    const r = a.getBoundingClientRect();
    const box = document.querySelector("header .container-page").getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(document.querySelector("header .container-page")).paddingRight);
    const navLinks = [...document.querySelectorAll('header nav[aria-label="Main"] a, header nav[aria-label="Main"] button')].map((e) => e.textContent.trim());
    const sp = a.querySelector("span");
    return {
      last: items[items.length - 1] === a,
      // not squeezed: the label stays on one line, nothing is cut, the icons keep their size
      squeezed: a.scrollWidth > a.clientWidth + 0.5 || (getComputedStyle(sp).display !== "none" && sp.getClientRects().length !== 1) || items.some((e) => e !== a && Math.round(e.getBoundingClientRect().width) < 36),
      text: a.innerText.trim(),
      label: a.getAttribute("aria-label"),
      bg: getComputedStyle(a).backgroundColor,
      h: r.height,
      top: r.top,
      inside: r.right <= box.right - pad + 0.5,
      overflow: bar.scrollWidth > bar.clientWidth + 0.5 || document.querySelector("header").scrollWidth > document.querySelector("header").clientWidth,
      navHasTrack: navLinks.some((t) => /track order/i.test(t)),
      navLinks,
    };
  });
/** The small pill above the hero heading: text, lines, style, inside the page. */
const heroBadge = (page) =>
  page.evaluate(() => {
    const p = document.querySelector("main h1").previousElementSibling;
    const r = p.getBoundingClientRect();
    const cs = getComputedStyle(p);
    const range = document.createRange();
    range.selectNodeContents(p.lastChild);
    const lines = new Set([...range.getClientRects()].filter((x) => x.width).map((x) => Math.round(x.top))).size;
    const dot = p.querySelector("span[aria-hidden=true]");
    return { text: p.textContent.trim(), lines, font: cs.fontSize, weight: cs.fontWeight, pill: cs.borderRadius, dot: dot ? getComputedStyle(dot).backgroundColor : "", inside: r.left >= 0 && r.right <= document.documentElement.clientWidth, overflow: p.scrollWidth > p.clientWidth + 0.5 };
  });
const heroButtons = (page) =>
  page.evaluate(() => {
    const row = document.querySelector('main a[href="/shop"]').parentElement;
    return {
      display: getComputedStyle(row).display,
      dir: getComputedStyle(row).flexDirection,
      buttons: [...row.querySelectorAll("a")].map((a) => {
        const r = a.getBoundingClientRect();
        const cs = getComputedStyle(a);
        return { text: a.innerText.trim(), x: r.x, y: r.y, w: r.width, h: r.height, overflow: a.scrollWidth > a.clientWidth + 0.5, font: cs.fontSize, pad: cs.paddingLeft };
      }),
      content: row.getBoundingClientRect().width,
      pageOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
await section("header, hero buttons and phone basket", async () => {
  for (const w of [320, 375, 414]) {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.emulate({ viewport: { width: w, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" });
    await go(page, "/");
    await sleep(900);
    check(`${w}px: header has no cart button`, (await page.$$('header a[href="/cart"]')).length === 0);
    const hdr = await page.$eval("header", (h) => ({ over: h.scrollWidth > h.clientWidth, wish: Boolean(h.querySelector('a[href="/wishlist"]')?.getBoundingClientRect().width), menu: Boolean(h.querySelector('[aria-label="Open menu"]')?.getBoundingClientRect().width) }));
    check(`${w}px: header fits (menu, logo, wishlist), no overflow`, !hdr.over && hdr.wish && hdr.menu, JSON.stringify(hdr));
    const tb = await trackButton(page);
    check(`${w}px: Track Order button where the cart was (icon, purple, last in the bar)`, tb && tb.last && !tb.squeezed && tb.text === "" && tb.label === "Track Order" && tb.bg === "rgb(85, 66, 139)" && tb.h === 40 && tb.inside && !tb.overflow, JSON.stringify(tb));
    await page.tap('header [aria-label="Open menu"]');
    await page.waitForSelector('[role=dialog][aria-label="Menu"]');
    const drawer = await page.$$eval('nav[aria-label="Mobile main"] a, nav[aria-label="Mobile main"] button', (els) => els.map((e) => e.textContent.trim()));
    check(`${w}px: mobile menu has no Track Order entry`, drawer.length >= 4 && !drawer.some((t) => /track order/i.test(t)), drawer.join(" · "));
    await page.tap('[role=dialog] [aria-label="Close menu"]:not(.absolute)');
    await sleep(300);
    await page.tap('header a[href="/track-order"]');
    await page.waitForFunction(() => location.pathname === "/track-order", { timeout: 10000 }).catch(() => {});
    check(`${w}px: Track Order button opens the tracking page`, new URL(page.url()).pathname === "/track-order", page.url());
    await go(page, "/");
    await sleep(600);
    const hb = await heroButtons(page);
    const [s, c] = hb.buttons;
    const short = w < 410;
    check(`${w}px: hero buttons side by side on one line`, hb.display === "grid" && Math.abs(s.y - c.y) < 1 && s.h === 52 && c.h === 52, `${hb.display}, y ${s.y}/${c.y}, h ${s.h}/${c.h}`);
    check(`${w}px: each hero button half width`, Math.abs(s.w - c.w) < 1 && Math.abs(s.w + c.w + 10 - hb.content) < 1.5, `${s.w} + ${c.w} of ${hb.content}`);
    check(`${w}px: hero labels fit without overflow`, !s.overflow && !c.overflow && !hb.pageOverflow, `${s.text} | ${c.text}`);
    const badge = await heroBadge(page);
    check(`${w}px: hero badge reads "Make every daily ride feel better", one line, same pill and lime dot`, badge.text === "Make every daily ride feel better" && badge.lines === 1 && badge.font === "12px" && badge.weight === "600" && parseFloat(badge.pill) >= 9999 && badge.dot === "rgb(208, 255, 0)" && badge.inside && !badge.overflow, JSON.stringify(badge));
    check(`${w}px: hero labels ${short ? "short" : "full"}`, short ? s.text === "Shop Now" && c.text === "Categories" : s.text === "Shop Accessories" && c.text === "Explore Categories", `${s.text} | ${c.text}`);
    const tab = await rect(page, "[data-basket]");
    check(`${w}px: basket on the right edge, middle, about 87% of the original 38 x 46`, tab.w === 33 && tab.h === 40 && Math.abs(tab.r - w) <= 0.5 && Math.abs(tab.y + tab.h / 2 - 400) <= 1, JSON.stringify(tab));
    // Tap area: every point of a 44 x 44 square at the right edge, around the basket centre, opens the basket.
    const tap = await page.evaluate(() => {
      const b = document.querySelector("[data-basket]").getBoundingClientRect();
      const cy = b.top + b.height / 2;
      const pts = [];
      // x from 1px inside the right edge (the last pixel column) to 43.5px in
      for (const dx of [1, 22, 43.5]) for (const dy of [-21.5, 0, 21.5]) pts.push([innerWidth - dx, cy + dy]);
      return pts.filter(([x, y]) => !document.elementFromPoint(x, y)?.closest("[data-basket]")).map((p) => p.map(Math.round).join(","));
    });
    check(`${w}px: tap area at least 44 x 44`, tap.length === 0, tap.join(" ") || "all 9 points hit the basket");
    for (const y of [0, 500, 1200, 2000]) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      await sleep(250);
      const hits = await textUnderBasket(page);
      const most = Math.max(0, ...hits.map((h) => h.ov));
      // At the top the hero text is free; further down a line may pass behind the tab, by at most the 17px it reaches past the page margin.
      check(`${w}px: basket ${y === 0 ? "leaves the hero text free" : "covers at most the last letters of a line"} (scrolled ${y}px)`, y === 0 ? hits.length === 0 : most <= 17, hits.slice(0, 3).map((h) => `${h.text} (${h.ov}px)`).join(" | ") || "nothing covered");
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await sleep(200);
    await page.screenshot({ path: `${OUT}/mobile-${w}-home.png` });
    // The count sits inside the tab and keeps the original 10px text.
    await page.evaluate((l) => localStorage.setItem("scootykit:cart:v1", JSON.stringify([l])), { productId: A.id, slug: A.slug, name: A.name, price: Number(A.price), salePrice: null, image: null, stock: A.stock, quantity: 3 });
    await go(page, "/");
    await sleep(600);
    const inTab = await page.evaluate(() => {
      const b = document.querySelector("[data-basket]").getBoundingClientRect();
      const c = document.querySelector("[data-basket-count]").getBoundingClientRect();
      const cs = getComputedStyle(document.querySelector("[data-basket-count]"));
      return { count: document.querySelector("[data-basket-count]").textContent, inside: c.left >= b.left - 0.5 && c.right <= b.right + 0.5 && c.top >= b.top && c.bottom <= b.bottom, h: c.height, font: cs.fontSize, weight: cs.fontWeight };
    });
    check(`${w}px: count badge inside the tab and readable (16px, 10px bold)`, inTab.count === "3" && inTab.inside && inTab.h === 16 && inTab.font === "10px" && Number(inTab.weight) >= 700, JSON.stringify(inTab));
    await page.screenshot({ path: `${OUT}/mobile-${w}-basket-count.png`, clip: { x: w - 120, y: 330, width: 120, height: 140 } });
    // A real finger tap at the left edge of the tap area, outside the visible tab, opens the cart.
    const cy = await page.$eval("[data-basket]", (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; });
    await page.touchscreen.tap(w - 43, cy + 20);
    await page.waitForFunction(() => location.pathname === "/cart", { timeout: 10000 }).catch(() => {});
    check(`${w}px: a tap beside the tab (inside the 44px area) opens the cart`, new URL(page.url()).pathname === "/cart", page.url());
    await ctx.close();
  }
  for (const [label, w, h] of [["tablet", 768, 1024], ["desktop", 1440, 900]]) {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewport({ width: w, height: h });
    await go(page, "/");
    await sleep(900);
    check(`${label}: header has no cart button`, (await page.$$('header a[href="/cart"]')).length === 0);
    const search = await rect(page, 'header form[role="search"]');
    check(`${label}: search stays centred in the header`, Math.abs(search.x + search.w / 2 - w / 2) <= 1.5, `centre ${search.x + search.w / 2} of ${w}`);
    const tb = await trackButton(page);
    check(`${label}: Track Order button where the cart was (icon + text, purple, last in the bar, inside the page)`, tb && tb.last && !tb.squeezed && tb.text === "Track Order" && tb.bg === "rgb(85, 66, 139)" && tb.h === 40 && tb.inside && !tb.overflow, JSON.stringify(tb));
    const searchClear = await page.evaluate(() => {
      const s = document.querySelector('header form[role="search"]').getBoundingClientRect();
      const n = document.querySelector('header nav[aria-label="Account"]').getBoundingClientRect();
      return n.left - s.right;
    });
    check(`${label}: header buttons do not touch the search`, searchClear >= 12, `${searchClear}px apart`);
    if (label === "desktop") check("desktop: main navigation has no Track Order", tb && !tb.navHasTrack && tb.navLinks.length === 5, tb?.navLinks.join(" · "));
    const hb = await heroButtons(page);
    const [s, c] = hb.buttons;
    const badge = await heroBadge(page);
    check(`${label}: hero badge reads "Make every daily ride feel better", one line, same pill and lime dot`, badge.text === "Make every daily ride feel better" && badge.lines === 1 && badge.font === "12px" && badge.weight === "600" && parseFloat(badge.pill) >= 9999 && badge.dot === "rgb(208, 255, 0)" && badge.inside && !badge.overflow, JSON.stringify(badge));
    check(`${label}: hero buttons unchanged (row, full labels, 16px, 28px padding)`, hb.display === "flex" && hb.dir === "row" && s.text === "Shop Accessories" && c.text === "Explore Categories" && s.font === "16px" && c.font === "16px" && s.pad === "28px" && c.pad === "28px" && s.h === 52 && Math.abs(c.x - (s.x + s.w + 12)) < 1, `${hb.display} ${hb.dir} ${s.w}x${s.h} ${s.font} ${s.pad} | ${c.w}`);
    const tab = await rect(page, "[data-basket]");
    check(`${label}: basket unchanged (56 x 62)`, tab.w === 56 && tab.h === 62, `${tab.w}x${tab.h}`);
    await page.screenshot({ path: `${OUT}/${label}-header-hero.png` });
    if (label === "desktop") {
      // Keyboard: the basket is the next stop after the header, before anything in the page itself.
      const order = await page.evaluate(() => Boolean(document.querySelector("header").compareDocumentPosition(document.querySelector("[data-basket]")) & Node.DOCUMENT_POSITION_FOLLOWING) && Boolean(document.querySelector("[data-basket]").compareDocumentPosition(document.querySelector("main")) & Node.DOCUMENT_POSITION_FOLLOWING));
      check("keyboard: basket comes right after the header, before the page content", order);
      let reached = false;
      let mainFirst = false;
      for (let i = 0; i < 40 && !reached; i++) {
        await page.keyboard.press("Tab");
        const at = await page.evaluate(() => ({ basket: document.activeElement?.hasAttribute("data-basket"), inMain: Boolean(document.activeElement?.closest("main")) }));
        reached = at.basket;
        mainFirst ||= at.inMain;
      }
      check("keyboard: Tab reaches the basket before the page content", reached && !mainFirst);
      const focus = await page.$eval("[data-basket]", (a) => ({ outline: getComputedStyle(a).outlineStyle, label: a.getAttribute("aria-label"), href: a.getAttribute("href") }));
      check("keyboard: basket shows a focus ring and has a clear label", focus.outline === "solid" && focus.label === "Cart (0 items)" && focus.href === "/cart", JSON.stringify(focus));
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => location.pathname === "/cart", { timeout: 10000 }).catch(() => {});
      check("keyboard: Enter on the basket opens the cart page", new URL(page.url()).pathname === "/cart", page.url());
    }
    await ctx.close();
  }
});

// ---------------------------------------------------------------------------
// 5. Ordering OFF (local database only, always restored)
// ---------------------------------------------------------------------------
try {
  await section("ordering off", async () => {
  await setOrdering(false);
  const page = await freshPage();
  await go(page, "/shop");
  const states = await page.$$eval('.sk-ca-btn[data-action="cart"]', (bs) => bs.map((b) => `${b.getAttribute("aria-disabled")}|${b.getAttribute("aria-label")}`));
  check("ordering off: every cart icon disabled as Coming soon", states.length > 0 && states.every((s) => s === "true|Add to cart: Coming soon"), `${new Set(states).size} kinds: ${[...new Set(states)].join(", ")}`);
  await show(page, A.slug);
  await page.hover(btn(A.slug, "cart"));
  await sleep(300);
  const t = await tip(page, btn(A.slug, "cart"));
  check("ordering off: tooltip Coming soon", t.text === "Coming soon" && t.opacity === 1);
  await page.screenshot({ path: `${OUT}/desktop-ordering-off.png`, clip: await page.$eval(card(A.slug), (c) => { const r = c.getBoundingClientRect(); return { x: r.x + scrollX - 20, y: r.y + scrollY - 50, width: r.width + 40, height: r.height + 70 }; }) });
  await resetRec(page);
  await page.click(btn(A.slug, "cart"));
  await sleep(900);
  check("ordering off: nothing flies, nothing added", (await rec(page)).flyers.length === 0 && (await badgeText(page)) === "");
  check("ordering off: basket still shown", (await rect(page, "[data-basket]"))?.w > 0);
  await page.browserContext().close();
  });
} finally {
  await setOrdering(true);
  const [after] = await rest("store_settings?select=ordering_enabled&id=eq.1");
  check("ordering turned back on", after.ordering_enabled === true);
}

check("no console or page errors", errors.length === 0, errors.slice(0, 5).join(" | "));
await browser.close();

for (const r of results) console.log(r.line);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
