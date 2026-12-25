import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Owner request 2026-12-23: new wording for the small badge above the hero heading, same pill style.
const hero = fs.readFileSync(path.join(__dirname, "../../components/home/sections.tsx"), "utf8");

describe("home hero badge", () => {
  it("reads exactly the owner's line, in the same pill with the lime dot", () => {
    const badge = hero.slice(hero.indexOf('<p style={{ "--sk-d": "0ms" }'), hero.indexOf("</p>", hero.indexOf('<p style={{ "--sk-d": "0ms" }')));
    expect(badge).toContain(
      'className="sk-hero-in mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-card px-3.5 py-1.5 text-xs font-semibold text-purple-900"',
    );
    expect(badge).toContain('<span className="h-2 w-2 shrink-0 rounded-full bg-lime-400 ring-1 ring-purple-900/30" aria-hidden="true" />');
    expect(badge.replace(/<[^>]+>/g, "").replace(/^[^>]*>/, "").trim()).toBe("Make every daily ride feel better");
    expect(hero).not.toContain("Built for electric scooty &amp; scooter riders in Pakistan");
  });

  it("guards the branch from automatic Vercel deployments", () => {
    const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, "../../vercel.json"), "utf8"));
    expect(vercel.git.deploymentEnabled["hero-badge-text"]).toBe(false);
    expect(vercel.git.deploymentEnabled.main).toBe(false);
  });
});
