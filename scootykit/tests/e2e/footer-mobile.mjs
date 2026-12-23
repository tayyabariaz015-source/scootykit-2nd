// Footer on phones (owner request 2026-12-23): Phone and WhatsApp side by side, Email below; no PKR line in the
// purple bar; About hidden in the links row and the other three links on one line. Tablet and desktop unchanged.
// LOCAL TEST STACK ONLY: it refuses any database that is not 127.0.0.1. For one part it saves long contact details in
// the local store settings and always puts the old values back.
//
//   SK_LOCAL_ENV=<local stack .env file> BASE_URL=http://localhost:3100 CHROME_PATH=<chrome> SCREENSHOT_DIR=<dir> \
//   node tests/e2e/footer-mobile.mjs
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
const CONTACT_KEYS = ["contact_phone", "whatsapp_number", "contact_email", "business_address", "business_hours"];
const [saved] = await rest(`store_settings?select=${CONTACT_KEYS.join(",")},cod_enabled&id=eq.1`);
const [cat] = await rest("categories?select=slug&is_visible=eq.true&order=sort_order&limit=1");
const patchSettings = (body) => rest("store_settings?id=eq.1", { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=minimal" } });

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const errors = [];
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
async function open(path, w, h, mobile) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  if (mobile) await page.emulate({ viewport: { width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, userAgent: UA });
  else await page.setViewport({ width: w, height: h });
  await page.goto(`${BASE}${path}`, { waitUntil: "load" });
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 10000 }).catch(() => {});
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await sleep(700);
  return { ctx, page };
}

/** Geometry of the three footer parts the owner asked about. */
const footerParts = (page) =>
  page.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const shown = (e) => e && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0;
    const footer = document.querySelector("footer");
    const contactHead = [...footer.querySelectorAll("h2")].find((h) => h.textContent.trim() === "Contact Us");
    const col = contactHead.parentElement;
    const ul = col.querySelector("ul");
    const items = [...ul.children].map((li) => {
      const label = li.querySelector(".uppercase")?.textContent.trim() ?? li.textContent.trim().slice(0, 20);
      const icon = li.querySelector("span.grid");
      const text = li.querySelector("span.min-w-0");
      const value = text?.lastElementChild;
      return {
        label,
        ...box(li),
        icon: icon ? box(icon) : null,
        value: value ? { text: value.textContent.trim(), ...box(value), lines: Math.round(value.getBoundingClientRect().height / parseFloat(getComputedStyle(value).lineHeight || "24")) } : null,
        overflow: li.scrollWidth > li.clientWidth + 0.5 || (text && text.scrollWidth > text.clientWidth + 0.5),
      };
    });
    const message = col.querySelector('a[href="/contact"]');
    const row = [...footer.querySelectorAll("ul")].find((u) => u.querySelector('a[href="/terms"]'));
    const links = [...row.querySelectorAll("li")].map((li) => ({ href: li.querySelector("a").getAttribute("href"), text: li.textContent.trim(), shown: shown(li), rects: li.querySelector("a").getClientRects().length, ...box(li) }));
    const bar = footer.querySelector(".bg-purple-900");
    const barTexts = [...bar.querySelectorAll("p, span")].filter((e) => !e.classList.contains("sr-only")).map((e) => ({ text: e.textContent.trim(), shown: shown(e) }));
    const fabs = [...document.querySelectorAll(".sk-fab")].filter(shown).map(box);
    return {
      grid: getComputedStyle(ul).display,
      ul: box(ul),
      items,
      message: message ? { text: message.textContent.trim(), shown: shown(message) } : null,
      row: { ...box(row), font: getComputedStyle(row).fontSize, gap: getComputedStyle(row).columnGap, overflow: row.scrollWidth > row.clientWidth + 0.5 },
      links,
      barTexts,
      fabs,
      pageOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      footerOverflow: footer.scrollWidth > footer.clientWidth,
    };
  });
const overlaps = (a, b) => a.r > b.x && a.x < b.r && a.b > b.y && a.y < b.b;

/** Phone checks; `tag` says which contact details are saved. */
async function phoneChecks(path, tag, w) {
  const { ctx, page } = await open(path, w, 800, true);
  const f = await footerParts(page);
  const [phone, wa, email, ...rest] = f.items;
  check(`${w}px ${tag}: contact list order Phone, WhatsApp, Email`, phone.label === "Phone" && wa.label === "WhatsApp" && email.label === "Email", f.items.map((i) => i.label).join(", "));
  check(`${w}px ${tag}: Phone and WhatsApp side by side on one line`, f.grid === "grid" && Math.abs(phone.y - wa.y) < 1 && wa.x >= phone.r, `y ${phone.y}/${wa.y}, phone ends ${phone.r}, WhatsApp starts ${wa.x}`);
  check(`${w}px ${tag}: two equal columns`, Math.abs(phone.w - wa.w) < 1 && Math.abs(phone.x - f.ul.x) < 1 && Math.abs(wa.r - f.ul.r) < 1, `${phone.w} / ${wa.w} of ${f.ul.w}`);
  check(`${w}px ${tag}: same icon + label style in both columns`, phone.icon && wa.icon && phone.icon.w === 40 && wa.icon.w === 40 && Math.abs(phone.icon.y - wa.icon.y) < 1);
  check(`${w}px ${tag}: Email on its own line below, full width`, email.y >= Math.max(phone.b, wa.b) && Math.abs(email.w - f.ul.w) < 1, `email top ${email.y}, columns end ${Math.max(phone.b, wa.b)}`);
  check(`${w}px ${tag}: address/hours (if saved) full width below Email`, rest.every((r) => r.y >= email.b && Math.abs(r.w - f.ul.w) < 1), rest.map((r) => r.label).join(", ") || "none saved");
  check(`${w}px ${tag}: contact texts stay inside their column`, f.items.every((i) => !i.overflow && (!i.value || (i.value.r <= i.r + 0.5 && i.value.x >= i.x))), f.items.map((i) => `${i.label}: ${i.value?.text} (${i.value?.lines} line)`).join(" | "));
  check(`${w}px ${tag}: "Send us a message" still there`, f.message?.shown && f.message.text === "Send us a message");
  const purple = f.barTexts.filter((t) => t.shown).map((t) => t.text);
  check(`${w}px ${tag}: purple bar without the PKR line, copyright and payment lines kept`, !purple.some((t) => /Pakistani Rupees/.test(t)) && purple.some((t) => /All rights reserved/.test(t)) && (!saved.cod_enabled || purple.some((t) => t === "Cash on Delivery")), purple.join(" | "));
  const visible = f.links.filter((l) => l.shown);
  check(`${w}px ${tag}: About hidden in the links row`, f.links.some((l) => l.href === "/about" && !l.shown));
  check(`${w}px ${tag}: Shop · Privacy Policy · Terms & Conditions on one line`, visible.map((l) => l.text).join("|") === "Shop|Privacy Policy|Terms & Conditions" && visible.every((l) => Math.abs(l.y - visible[0].y) < 1 && l.rects === 1) && !f.row.overflow, visible.map((l) => `${l.text}@${Math.round(l.y)}`).join(", "));
  const left = visible[0].x - f.row.x, right = f.row.r - visible[visible.length - 1].r;
  check(`${w}px ${tag}: links row centred`, Math.abs(left - right) <= 1, `${left.toFixed(1)} | ${right.toFixed(1)}, ${f.row.font}, gap ${f.row.gap}`);
  check(`${w}px ${tag}: no overflow in the footer or page`, !f.pageOverflow && !f.footerOverflow);
  check(`${w}px ${tag}: floating buttons do not cover the links row (scrolled to the end)`, f.fabs.every((b) => visible.every((l) => !overlaps(b, l))), f.fabs.map((b) => `${Math.round(b.x)},${Math.round(b.y)}`).join(" "));
  const footer = await page.$("footer");
  await footer.screenshot({ path: `${OUT}/footer-${tag}-${w}.png` });
  await ctx.close();
}

await section("phones, current contact details", async () => {
  for (const w of [320, 375, 414]) await phoneChecks("/", "current", w);
});

await section("phones, long contact details (local settings, restored after)", async () => {
  try {
    // Placeholder details (local database only), as long as real ones.
    await patchSettings({ contact_phone: "+92 300 0000000", whatsapp_number: "+92 321 0000000", contact_email: "customer.support.team@example.com", business_address: "Shop 00, Test Street, Test Town, Lahore", business_hours: "Mon–Sat, 10am–7pm" });
    for (const w of [320, 375, 414]) await phoneChecks(`/category/${cat.slug}`, "filled", w);
  } finally {
    await patchSettings(saved);
  }
  const [back] = await rest(`store_settings?select=${CONTACT_KEYS.join(",")}&id=eq.1`);
  check("local contact settings put back", CONTACT_KEYS.every((k) => back[k] === saved[k]));
});

await section("tablet and desktop unchanged", async () => {
  for (const [label, w, h] of [["sm-640", 640, 900], ["tablet", 768, 1024], ["laptop", 1024, 768], ["desktop", 1440, 900]]) {
    const { ctx, page } = await open("/", w, h, false);
    const f = await footerParts(page);
    const [phone, wa, email] = f.items;
    check(`${label}: contact list stacked as before (one per line)`, f.grid === "block" && wa.y >= phone.b && email.y >= wa.b, `${f.grid}`);
    check(`${label}: PKR line shown in the purple bar`, f.barTexts.some((t) => t.shown && /Prices in Pakistani Rupees \(PKR\)/.test(t.text)));
    const visible = f.links.filter((l) => l.shown);
    check(`${label}: links row with all four links, 14px, 28px gap`, visible.map((l) => l.text).join("|") === "About ScootyKit|Shop|Privacy Policy|Terms & Conditions" && f.row.font === "14px" && f.row.gap === "28px", `${visible.map((l) => l.text).join(", ")} ${f.row.font} ${f.row.gap}`);
    check(`${label}: no overflow`, !f.pageOverflow && !f.footerOverflow);
    const footer = await page.$("footer");
    await footer.screenshot({ path: `${OUT}/footer-${label}.png` });
    await ctx.close();
  }
});

check("no uncaught browser errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
for (const r of results) console.log(r.line);
const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
