import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Owner request 2026-12-23: three footer tweaks on phones only (below 640px). Tablet and desktop keep their classes.
// The layout itself is measured in tests/e2e/footer-mobile.mjs; these checks keep the class strings from drifting.
const footer = fs.readFileSync(path.join(__dirname, "../../components/layout/footer.tsx"), "utf8");
const contactBlock = footer.slice(footer.indexOf('title="Contact Us"'), footer.indexOf("</FooterColumn>", footer.indexOf('title="Contact Us"')));
const linksRow = footer.slice(footer.indexOf("COMPANY_LINKS.map") - 400, footer.indexOf("COMPANY_LINKS.map") + 300);

describe("footer on phones", () => {
  it("puts Phone and WhatsApp in two equal columns and Email on its own line, only below 640px", () => {
    expect(contactBlock).toContain('<ul className="space-y-4 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-4 max-sm:space-y-0">');
    expect(contactBlock).toContain('label === "Email" ? "flex items-center gap-3 max-sm:col-span-2" : "flex items-center gap-3 max-sm:min-w-0"');
    // Phone and WhatsApp numbers wrap inside their column on phones; Email keeps break-all everywhere.
    expect(contactBlock).toContain('"sk-link break-all font-medium max-sm:[word-break:normal] max-sm:[overflow-wrap:anywhere]"');
    expect(contactBlock).toContain('label === "Email" ? "sk-link break-all font-medium"');
    // Address and hours (when the owner saves them) stay full width below.
    expect(contactBlock.match(/flex items-start gap-3 max-sm:col-span-2/g)).toHaveLength(2);
    // Order stays Phone, WhatsApp, Email; "Send us a message" unchanged.
    const contacts = footer.slice(footer.indexOf("const contacts"), footer.indexOf("];", footer.indexOf("const contacts")));
    expect(contacts.indexOf('label: "Phone"')).toBeLessThan(contacts.indexOf('label: "WhatsApp"'));
    expect(contacts.indexOf('label: "WhatsApp"')).toBeLessThan(contacts.indexOf('label: "Email"'));
    expect(contactBlock).toContain('<Link href="/contact" className="sk-link mt-5 inline-block text-sm font-bold text-purple-900">');
  });

  it("hides the PKR line on phones and keeps the copyright and payment lines", () => {
    expect(footer).toContain('<span className="max-sm:hidden">Prices in Pakistani Rupees (PKR)</span>');
    expect(footer).toContain("ScootyKit. All rights reserved.");
    expect(footer).toMatch(/settings\.cod_enabled && \(\s*<span className="inline-flex items-center gap-1\.5">/);
  });

  it("hides About in the links row on phones and keeps the other three on one line", () => {
    expect(linksRow).toContain(
      '<ul className="flex flex-wrap justify-center gap-x-7 gap-y-2 border-t border-line py-4 text-sm text-ink/80 max-sm:flex-nowrap max-sm:gap-x-4 max-sm:whitespace-nowrap max-sm:text-[13px]">',
    );
    expect(linksRow).toContain('className={l.href === "/about" ? "max-sm:hidden" : undefined}');
    const links = footer.slice(footer.indexOf("const COMPANY_LINKS"), footer.indexOf("];", footer.indexOf("const COMPANY_LINKS")));
    expect([...links.matchAll(/href: "([^"]+)"/g)].map((m) => m[1])).toEqual(["/about", "/shop", "/privacy", "/terms"]);
  });

  it("keeps the About page itself and its sitemap entry", () => {
    expect(fs.existsSync(path.join(__dirname, "../../app/(store)/about/page.tsx"))).toBe(true);
    expect(fs.readFileSync(path.join(__dirname, "../../app/sitemap.ts"), "utf8")).toContain('"/about"');
  });

  it("guards the branch from automatic Vercel deployments", () => {
    const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, "../../vercel.json"), "utf8"));
    expect(vercel.git.deploymentEnabled["footer-mobile-polish"]).toBe(false);
    expect(vercel.git.deploymentEnabled.main).toBe(false);
  });
});
