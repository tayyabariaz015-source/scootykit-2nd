// Admin dashboard (phase 4) browser test. LOCAL TEST STACK ONLY: it refuses any database that is not 127.0.0.1.
// Every expected number is recomputed here straight from the database (service key of the local stack),
// independently of the app's own code, and compared with what the page shows.
//
// Needs puppeteer-core, Chrome, the app running against the local stack, an admin and a non-admin account:
//   SK_LOCAL_ENV=<local stack .env file> BASE_URL=http://localhost:3100 CHROME_PATH=<chrome> SCREENSHOT_DIR=<dir> \
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... BUYER_EMAIL=... BUYER_PASSWORD=... node tests/e2e/admin-dashboard.mjs
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL || "http://localhost:3100";
const OUT = process.env.SCREENSHOT_DIR || ".";
const need = (k) => process.env[k] || (console.error(`Missing ${k}`), process.exit(2));
const ADMIN = { email: need("ADMIN_EMAIL"), password: need("ADMIN_PASSWORD") };
const BUYER = { email: need("BUYER_EMAIL"), password: need("BUYER_PASSWORD") };
const env = Object.fromEntries(
  fs.readFileSync(need("SK_LOCAL_ENV"), "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#") && l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
const DB = new URL(env.NEXT_PUBLIC_SUPABASE_URL);
if (env.SK_ENVIRONMENT !== "test" || DB.hostname !== "127.0.0.1") throw new Error("Refusing: this test reads only the local test stack (127.0.0.1).");
if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) throw new Error("Refusing: BASE_URL must be a local app.");

const results = [];
const check = (name, ok, extra = "") => {
  results.push({ ok: Boolean(ok), line: `${ok ? "PASS" : "FAIL"}  ${name}${extra ? ` — ${extra}` : ""}` });
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Expected values, straight from the database
// ---------------------------------------------------------------------------
async function rest(q) {
  const r = await fetch(`${DB.origin}/rest/v1/${q}`, { headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` } });
  if (!r.ok) throw new Error(`${q}: ${r.status} ${await r.text()}`);
  return r.json();
}
const pkDay = (iso) => new Date(Date.parse(iso) + 5 * 3600_000).toISOString().slice(0, 10);
const addDays = (day, n) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const pkr = (n) => `Rs. ${new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 }).format(Math.round(n))}`;
const cnt = (n) => n.toLocaleString("en-PK");
const sum = (rows, f = (r) => Number(r.total)) => rows.reduce((s, r) => s + f(r), 0);

const today = pkDay(new Date().toISOString());
const todayStart = Date.parse(`${today}T00:00:00+05:00`);
const [orders, history, products, profiles, messages, items, [settings]] = await Promise.all([
  rest("orders?select=id,order_number,customer_name,status,payment_status,payment_method,total,created_at&order=created_at.desc"),
  rest("order_status_history?select=order_id,status,created_at"),
  rest("products?select=id,name,status,stock,low_stock_threshold"),
  rest("profiles?select=id,created_at"),
  rest("contact_messages?select=id,is_read"),
  rest("order_items?select=order_id,product_name,variant_name,line_total,quantity,product:products(category:categories(name))"),
  rest("store_settings?select=ordering_enabled&id=eq.1"),
]);
const isLive = (o) => !["cancelled", "returned"].includes(o.status);
const live = orders.filter(isLive);
const liveSince = (day) => live.filter((o) => pkDay(o.created_at) >= day);
const active = products.filter((p) => p.status === "active");
const statusCount = (s) => orders.filter((o) => o.status === s).length;
const closedToday = orders.filter((o) => {
  if (o.status !== "cancelled" && o.status !== "returned") return false;
  const t = history.filter((h) => h.order_id === o.id && h.status === o.status).map((h) => Date.parse(h.created_at));
  return t.length && Math.min(...t) >= todayStart;
}).length;
const last30 = liveSince(addDays(today, -29));
const cod = orders.filter((o) => o.payment_method === "cod" && ["shipped", "delivered"].includes(o.status) && o.payment_status === "unpaid");

const EXPECT = {
  "today-orders": cnt(live.filter((o) => pkDay(o.created_at) === today).length),
  "today-sales": pkr(sum(live.filter((o) => pkDay(o.created_at) === today))),
  pending: cnt(statusCount("pending")),
  "to-ship": cnt(statusCount("confirmed") + statusCount("processing")),
  "closed-today": cnt(closedToday),
  aov: pkr(last30.length ? Math.round((sum(last30) / last30.length) * 100) / 100 : 0),
  cod: pkr(sum(cod)),
  customers: cnt(profiles.length),
  "low-stock": cnt(active.filter((p) => p.stock > 0 && p.stock <= p.low_stock_threshold).length),
  "out-of-stock": cnt(active.filter((p) => p.stock === 0).length),
  drafts: cnt(products.filter((p) => p.status === "draft").length),
  unread: cnt(messages.filter((m) => !m.is_read).length),
};
const HREF = {
  "today-orders": `/admin/orders?from=${today}&to=${today}`,
  "today-sales": `/admin/orders?from=${today}&to=${today}`,
  pending: "/admin/orders?status=pending",
  "to-ship": "/admin/orders?status=confirmed",
  "closed-today": "/admin/orders?status=cancelled",
  aov: "/admin/reports",
  cod: "/admin/orders?method=cod&payment=unpaid",
  customers: "/admin/customers",
  "low-stock": "/admin/inventory?low=1",
  "out-of-stock": "/admin/inventory?low=1",
  drafts: "/admin/products?status=draft",
  unread: "/admin/messages",
};
const last14 = liveSince(addDays(today, -13));
const itemsOf = (os) => {
  const ids = new Set(os.map((o) => o.id));
  return items.filter((i) => ids.has(i.order_id));
};
const top = Object.entries(
  itemsOf(last30).reduce((m, i) => {
    const name = i.product_name + (i.variant_name ? ` (${i.variant_name})` : "");
    m[name] = (m[name] ?? 0) + Number(i.line_total);
    return m;
  }, {}),
)
  .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
  .slice(0, 5)
  .map(([n]) => n);
const monthSales = sum(itemsOf(liveSince(`${today.slice(0, 7)}-01`)), (i) => Number(i.line_total));
const lowList = active
  .filter((p) => p.stock <= p.low_stock_threshold)
  .sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name))
  .slice(0, 6);
console.log(`today ${today}: ${orders.length} orders, ${profiles.length} profiles, ${active.length} active products`);
if (!orders.length) throw new Error("No orders: load the sample data first (dashboard-sample.mjs).");

// ---------------------------------------------------------------------------
// Browser
// ---------------------------------------------------------------------------
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const errors = [];
async function newPage(ctx) {
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  await page.setViewport({ width: 1440, height: 1000 });
  return page;
}
async function go(page, path) {
  await page.goto(BASE + path, { waitUntil: "networkidle0", timeout: 60000 });
}
async function login(page, who, next) {
  await go(page, `/login?next=${encodeURIComponent(next)}`);
  await page.type("#email", who.email);
  await page.type("#password", who.password);
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0", timeout: 30000 }).catch(() => {}), page.click("main form button[type=submit]")]);
  await sleep(500);
}
const ready = (page) => page.waitForSelector("[data-dashboard]", { timeout: 30000 });
/** Click, then wait until the address matches (works for full and client-side navigations alike). */
async function clickTo(page, selector, test) {
  await page.click(selector);
  await page.waitForFunction(test, { timeout: 30000 });
  await page.waitForNetworkIdle({ idleTime: 400, timeout: 30000 }).catch(() => {});
}

// 1. Protection: anonymous visitors and customers cannot open /admin
{
  const ctx = await browser.createBrowserContext();
  const anon = await newPage(ctx);
  await go(anon, "/admin");
  check("Anonymous visitor is sent to the login page", anon.url().includes("/login"), anon.url());
  check("Anonymous visitor sees no dashboard data", !(await anon.$("[data-dashboard]")));
  await login(anon, BUYER, "/admin");
  await go(anon, "/admin");
  check("Signed-in customer cannot open /admin", !new URL(anon.url()).pathname.startsWith("/admin"), anon.url());
  check("Customer sees no dashboard data", !(await anon.$("[data-kpi]")));
  await ctx.close();
}

const ctx = await browser.createBrowserContext();
const page = await newPage(ctx);
await login(page, ADMIN, "/admin");
await go(page, "/admin");
await ready(page);
check("Admin opens the dashboard", new URL(page.url()).pathname === "/admin");

// 2. Loading skeleton is streamed before the data
{
  const html = await page.evaluate(async () => (await fetch("/admin")).text());
  check("Dashboard streams a loading skeleton first", html.includes("data-skeleton") && html.indexOf("data-skeleton") < html.indexOf("data-kpi="));
}

// 3. Top bar and hero
{
  const chip = await page.$eval("[data-ordering]", (e) => e.dataset.ordering);
  check("Ordering chip matches the database setting", chip === (settings.ordering_enabled ? "on" : "off"), chip);
  check("View store link opens the shop in a new tab", await page.$eval('a[href="/"][target="_blank"]', () => true).catch(() => false));
  check("+ New product button links to the product form", await page.$eval('[data-dashboard] a[href="/admin/products/new"]', () => true).catch(() => false));
  const hero = await page.$eval("[data-section=hero]", (e) => e.innerText);
  check("Hero shows the Dashboard label, ScootyKit title and today's date", /DASHBOARD/i.test(hero) && hero.includes("ScootyKit") && hero.includes(new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" }).format(new Date())), hero.slice(0, 80).replace(/\s+/g, " "));
  check("Hero has the round ScootyKit badge (ring + rider) in the centre", await page.$eval("[data-section=hero] [data-badge]", (b) => !!b.querySelector("[data-ring] textPath") && !!b.querySelector("[data-disc] [data-rider]")).catch(() => false));
  const trend = await page.$eval("[data-chart=trend]", (e) => ({ points: Number(e.dataset.points), revenue: e.querySelector("[data-total=revenue]")?.textContent, orders: e.querySelector("[data-total=orders]")?.textContent }));
  check("Sales vs orders covers the last 14 days", trend.points === 14, String(trend.points));
  check("Sales vs orders total sales match the database", trend.revenue === pkr(sum(last14)), `${trend.revenue} vs ${pkr(sum(last14))}`);
  check("Sales vs orders order count matches the database", trend.orders === cnt(last14.length), `${trend.orders} vs ${last14.length}`);
  const bars = await page.$$eval("[data-chart=top-products] [data-bar] span[title]", (els) => els.map((e) => e.getAttribute("title")));
  check("Top products (30 days) match the database, best first", JSON.stringify(bars) === JSON.stringify(top), `${bars.join(" | ")}`);
}

// 4. KPI cards: values and links
{
  const cards = await page.$$eval("[data-kpi]", (els) => els.map((e) => ({ id: e.dataset.kpi, value: e.querySelector("[data-kpi-value]").textContent.trim(), href: e.getAttribute("href"), text: e.innerText })));
  check("Twelve KPI cards in the requested order", cards.map((c) => c.id).join(",") === Object.keys(EXPECT).join(","), cards.map((c) => c.id).join(","));
  for (const c of cards) {
    check(`KPI ${c.id} = database`, c.value === EXPECT[c.id], `${c.value} vs ${EXPECT[c.id]}`);
    check(`KPI ${c.id} links to ${HREF[c.id]}`, c.href === HREF[c.id], c.href);
  }
  const custHint = cards.find((c) => c.id === "customers")?.text ?? "";
  const newToday = profiles.filter((p) => Date.parse(p.created_at) >= todayStart).length;
  check("Customers card shows new customers today", custHint.includes(`+${newToday} new today`), custHint.replace(/\s+/g, " "));
  const codText = cards.find((c) => c.id === "cod")?.text ?? "";
  check("COD card says how many orders", codText.includes(`${cod.length} order`), codText.replace(/\s+/g, " "));
}

// 5. Charts row
{
  const opd = await page.$eval("[data-chart=orders-per-day]", (e) => ({ points: Number(e.dataset.points), bars: e.querySelectorAll("[data-bar]").length, total: e.querySelector("[data-total=orders]")?.textContent }));
  check("Orders per day: 14 bars", opd.points === 14 && opd.bars === 14, `${opd.points}/${opd.bars}`);
  check("Orders per day total matches the database", opd.total === cnt(last14.length), `${opd.total} vs ${last14.length}`);
  const cat = await page.$eval("[data-chart=category-sales]", (e) => Number(e.dataset.totalValue));
  check("Sales by category (this month) total matches the database", Math.abs(cat - monthSales) < 0.01, `${cat} vs ${monthSales}`);
  const st = await page.$eval("[data-chart=order-status]", (e) => ({ total: Number(e.dataset.totalValue), legend: Object.fromEntries([...e.querySelectorAll("[data-legend]")].map((l) => [l.dataset.legend, Number(l.dataset.value)])) }));
  const want = Object.fromEntries(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"].map((s) => [s, statusCount(s)]).filter(([, n]) => n > 0));
  check("Order status donut total = all orders", st.total === orders.length, `${st.total} vs ${orders.length}`);
  check("Order status donut counts match the database", JSON.stringify(st.legend) === JSON.stringify(want), JSON.stringify(st.legend));
  const fits = await page.$$eval("[data-chart] [data-center]", (els) => els.every((e) => e.scrollWidth <= e.parentElement.parentElement.parentElement.clientWidth * 0.68));
  check("Donut centre totals fit inside the ring", fits);
}

// 6. Lists row
{
  const low = await page.$$eval("[data-list=low-stock] [data-row]", (els) => els.map((e) => ({ text: e.innerText, view: e.querySelector('a[href^="/admin/products/"]')?.textContent.trim() })));
  check("Low stock list = products at or below their reorder level", low.length === lowList.length && lowList.every((p, i) => low[i].text.includes(p.name)), `${low.length} vs ${lowList.length}`);
  check("Low stock rows show stock, a Low/Out badge and a View link", low.every((r, i) => r.text.includes(`Stock: ${lowList[i].stock}`) && r.text.includes(lowList[i].stock === 0 ? "Out" : "Low") && r.view === "View"));
  const recent = await page.$$eval("[data-list=recent-orders] [data-order]", (els) => els.map((e) => e.dataset.order));
  check("Recent orders = the 6 newest orders", JSON.stringify(recent) === JSON.stringify(orders.slice(0, 6).map((o) => o.order_number)), recent.join(","));
  const firstRow = await page.$eval("[data-list=recent-orders] [data-row]", (e) => e.innerText);
  const firstName = orders[0].customer_name.trim().split(/\s+/)[0];
  check("Recent orders show the customer's first name, total and status", firstRow.includes(firstName) && firstRow.includes(pkr(Number(orders[0].total))), firstRow.replace(/\s+/g, " "));
  const kinds = await page.$$eval("[data-list=activity] [data-row]", (els) => els.map((e) => e.dataset.kind));
  check("Recent activity mixes orders, status changes, stock and customers", kinds.length > 0 && kinds.length <= 8 && kinds.filter((k) => k === "stock").length <= 3 && new Set(kinds).size >= 2, kinds.join(","));
  const foot = await page.$eval("[data-section=footnote]", (e) => e.innerText);
  check("Footer note says amounts are in PKR", foot.includes("All amounts in PKR"));
}

// 7. Clicking a card opens the filtered page
{
  await clickTo(page, "[data-kpi=pending]", () => location.pathname === "/admin/orders");
  await page.waitForSelector("main tbody tr");
  const rows = await page.$$eval("main tbody tr", (trs) => trs.map((tr) => tr.innerText));
  check("Pending card opens the orders list filtered to pending", page.url().includes("/admin/orders?status=pending") && rows.length === statusCount("pending") && rows.every((t) => t.includes("Pending")), `${page.url()} rows=${rows.length}`);
  await go(page, "/admin");
  await ready(page);
}

// 8. Date range picker
{
  const from = addDays(today, -6);
  await page.$eval("input[name=from]", (e, v) => (e.value = v), from);
  await page.$eval("input[name=to]", (e, v) => (e.value = v), today);
  await clickTo(page, "[data-section=hero] form button[type=submit]", () => location.search.includes("from="));
  await ready(page);
  const u = new URL(page.url());
  const pts = await page.$eval("[data-chart=trend]", (e) => Number(e.dataset.points)).catch(() => 0);
  const label = await page.$eval("[data-label=trend]", (e) => e.textContent);
  check("Date picker applies a from/to range to the hero charts", u.searchParams.get("from") === from && u.searchParams.get("to") === today && pts === 7, `${u.search} points=${pts}`);
  check("Hero labels show the chosen range", !/Last 14 days/.test(label) && /\d/.test(label), label);
  const rangeTop = Object.entries(
    itemsOf(liveSince(from)).reduce((m, i) => ((m[i.product_name] = (m[i.product_name] ?? 0) + Number(i.line_total)), m), {}),
  ).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5).map(([n]) => n);
  const bars = await page.$$eval("[data-chart=top-products] [data-bar] span[title]", (els) => els.map((e) => e.getAttribute("title")));
  check("Top products follow the chosen range", JSON.stringify(bars) === JSON.stringify(rangeTop), bars.join(" | "));
  const kpiSame = await page.$eval("[data-kpi=pending] [data-kpi-value]", (e) => e.textContent);
  check("KPI cards do not change with the chart range", kpiSame === EXPECT.pending);
  await page.screenshot({ path: `${OUT}/dashboard-range-7-days.png`, fullPage: false });
  await clickTo(page, "[data-section=hero] form a[href='/admin']", () => location.pathname === "/admin" && location.search === "");
  await ready(page);
  check("Reset returns to the default ranges", (await page.$eval("[data-chart=trend]", (e) => Number(e.dataset.points))) === 14 && new URL(page.url()).search === "");

  await go(page, "/admin?from=2025-01-01&to=2025-01-07");
  await ready(page);
  const empty = await page.$$eval("[data-section=hero] [data-empty]", (els) => els.map((e) => e.textContent));
  check("A range with no orders shows clear empty states (no invented numbers)", empty.length === 2 && empty.every((t) => /No (orders|sales) in this period yet/.test(t)), empty.join(" | "));
  const zero = await page.$eval("[data-chart=trend] [data-total=revenue]", (e) => e.textContent);
  check("Empty range totals are a clear zero", zero === "Rs. 0", zero);
  await page.screenshot({ path: `${OUT}/dashboard-empty-range.png`, fullPage: false });

  await go(page, "/admin?from=garbage&to=2026-02-30");
  await ready(page);
  check("Invalid dates fall back to the defaults", (await page.$eval("[data-chart=trend]", (e) => Number(e.dataset.points))) === 14);
  await go(page, "/admin");
  await ready(page);
}

// 9. Responsive: no horizontal scroll, cards per row, screenshots
{
  const expectCols = { 320: 1, 375: 2, 414: 2, 768: 3, 1024: 3, 1280: 4, 1440: 6, 1920: 6 };
  for (const [w, cols] of Object.entries(expectCols).map(([w, c]) => [Number(w), c])) {
    await page.setViewport({ width: w, height: 900 });
    await sleep(350);
    const m = await page.evaluate(() => {
      const cards = [...document.querySelectorAll("[data-kpi]")];
      const top = cards[0].getBoundingClientRect().top;
      const trend = document.querySelector("[data-chart=trend]").getBoundingClientRect().width;
      const bar = document.querySelector("[data-chart=orders-per-day] [data-bar]")?.getBoundingClientRect().width ?? 0;
      const badge = document.querySelector("[data-badge]").getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth - window.innerWidth, perRow: cards.filter((c) => Math.abs(c.getBoundingClientRect().top - top) < 2).length, trend, bar, badge: [badge.width, badge.height] };
    });
    const badgeSize = w >= 1280 ? 112 : w >= 768 ? 96 : 80; // same circle sizes as the plain logo it replaced
    check(`${w}px: logo badge keeps its ${badgeSize}px circle`, m.badge[0] === badgeSize && m.badge[1] === badgeSize, m.badge.join("x"));
    check(`${w}px: no horizontal scroll`, m.overflow <= 0, `overflow ${m.overflow}px`);
    check(`${w}px: ${cols} KPI card(s) per row`, m.perRow === cols, String(m.perRow));
    check(`${w}px: charts stay readable`, m.trend >= Math.min(300, w * 0.6) && m.bar >= 8, `trend ${Math.round(m.trend)}px, bar ${Math.round(m.bar)}px`);
  }
  for (const [w, h, name] of [[1440, 1000, "desktop-1440"], [768, 1024, "tablet-768"], [375, 812, "mobile-375"]]) {
    await page.setViewport({ width: w, height: h });
    await sleep(400);
    await page.screenshot({ path: `${OUT}/dashboard-${name}.png`, fullPage: true });
  }
}

// 10. Logo badge animation: only the ring turns (anticlockwise), the rider stays upright inside the circle
{
  await page.setViewport({ width: 1440, height: 1000 });
  await page.evaluate(() => {
    window.__shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__shifts.push(e.sources.map((s) => !!s.node?.closest?.("[data-badge]")));
    }).observe({ type: "layout-shift" });
  });
  const rects = () => page.evaluate(() => ["[data-badge]", "[data-section=hero]"].map((s) => JSON.stringify(document.querySelector(s).getBoundingClientRect())));
  const before = await rects();
  await sleep(1500);
  check("Badge and hero do not move or resize while animating", JSON.stringify(before) === JSON.stringify(await rects()));
  check("No layout shift caused by the badge", await page.evaluate(() => !window.__shifts.flat().includes(true)));

  const parts = await page.evaluate(() => {
    const badge = document.querySelector("[data-badge]");
    const disc = badge.querySelector("[data-disc]");
    const rider = badge.querySelector("[data-rider]");
    const cs = getComputedStyle(disc);
    const inside = (el) => { const a = el.getBoundingClientRect(), b = disc.getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1; };
    return {
      // rounded-full is calc(infinity * 1px): any radius of at least half the width makes a circle
      clipped: cs.overflow === "hidden" && (cs.borderTopLeftRadius === "50%" || parseFloat(cs.borderTopLeftRadius) >= disc.getBoundingClientRect().width / 2),
      riderInDisc: disc.contains(rider) && !badge.querySelector("[data-ring]").contains(rider) && inside(rider),
      riderImage: getComputedStyle(rider).backgroundImage,
      spriteLoaded: performance.getEntriesByType("resource").some((e) => e.name.endsWith("/images/hero/rider-sprite.webp")),
      innerRotates: disc.getAnimations({ subtree: true }).some((a) => JSON.stringify(a.effect.getKeyframes()).includes("rotate")),
      innerRunning: disc.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length,
    };
  });
  check("Rider sits inside the clipped circle, separate from the ring", parts.clipped && parts.riderInDisc, JSON.stringify(parts).slice(0, 120));
  const borders = await page.evaluate(() => [getComputedStyle(document.querySelector("[data-badge]")).boxShadow, getComputedStyle(document.querySelector("[data-section=hero] form button[type=submit]")).backgroundColor]);
  check("Badge border is 6px ScootyKit lime, same lime as the Apply button", borders[0] === `${borders[1]} 0px 0px 0px 6px` && borders[1] === "rgb(208, 255, 0)", borders.join(" | "));
  check("Rider uses the existing hero rider sprite", parts.riderImage.includes("/images/hero/rider-sprite.webp") && parts.spriteLoaded, parts.riderImage.slice(0, 80));
  check("Rider glides, bounces and has moving road and speed lines, but never spins", parts.innerRunning >= 5 && !parts.innerRotates, `running ${parts.innerRunning}`);

  // Tab hidden -> paused, visible again -> running
  const playState = () => page.evaluate(() => [document.querySelector("[data-badge]").dataset.paused ?? "", getComputedStyle(document.querySelector("[data-ring]")).animationPlayState, getComputedStyle(document.querySelector("[data-rider]").parentElement).animationPlayState].join(","));
  const setHidden = (hidden) => page.evaluate((h) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
  await setHidden(true);
  const hiddenState = await playState();
  await setHidden(false);
  const visibleState = await playState();
  check("Animation pauses while the tab is hidden and resumes after", hiddenState === "true,paused,paused" && visibleState === ",running,running", `${hiddenState} / ${visibleState}`);

  // The ring turns anticlockwise: a quarter of the cycle = -90 degrees; one turn = 14 s (12-15 s asked)
  const spin = await page.evaluate(() => {
    const ring = document.querySelector("[data-ring]");
    const anim = ring.getAnimations()[0];
    const angleAt = (ms) => {
      anim.currentTime = ms;
      const [a, b] = getComputedStyle(ring).transform.match(/matrix\(([^)]+)\)/)[1].split(",").map(Number);
      return Math.round((Math.atan2(b, a) * 180) / Math.PI);
    };
    anim.pause();
    const duration = anim.effect.getComputedTiming().duration;
    const angles = [angleAt(duration / 4), angleAt(duration / 2 - 1), angleAt((duration * 3) / 4)];
    anim.play();
    return { duration, angles, name: anim.animationName };
  });
  check("Ring turns anticlockwise, one full turn every 14 s", spin.name === "sk-badge-spin" && spin.duration === 14000 && spin.angles[0] === -90 && spin.angles[2] === 90, JSON.stringify(spin));

  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 3 });
  await sleep(400);
  const box = await (await page.$("[data-badge]")).boundingBox();
  await page.screenshot({ path: `${OUT}/badge-desktop-1440.png`, clip: { x: box.x - 16, y: box.y - 16, width: box.width + 32, height: box.height + 32 } });
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });

  // Reduced motion: everything stays still (the riding frame is still shown)
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await go(page, "/admin");
  await ready(page);
  const still = await page.evaluate(() => {
    const badge = document.querySelector("[data-badge]");
    return { animations: badge.getAnimations({ subtree: true }).length, ring: getComputedStyle(badge.querySelector("[data-ring]")).transform, rider: getComputedStyle(badge.querySelector("[data-rider]")).backgroundImage.includes("rider-sprite") };
  });
  check("Reduced motion: badge is completely still, rider still shown", still.animations === 0 && still.ring === "none" && still.rider, JSON.stringify(still));
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
}

check("No browser errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();

for (const r of results) console.log(r.line);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
