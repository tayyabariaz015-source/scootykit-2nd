import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";
import { isDemoBuild } from "./lib/demo/flag";

const demo = isDemoBuild(process.env, process.cwd());
if (demo) {
  // Keep database settings out of the preview bundle altogether.
  for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) process.env[name] = "";
  const host = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  if (host) process.env.NEXT_PUBLIC_SITE_URL = `https://${host}`;
}

// The approved animated hero rider is tracked in git. A build without the file shows the official logo in its place.
const heroRider = existsSync(path.join(process.cwd(), "public/images/hero/rider-sprite.webp"));

// Product cut-outs for the "Rider essentials" cards: local only until the photo rights are confirmed.
// (2026-12-17: the showcases now use illustrative renders of the active catalogue, ess3-/cat3-/spot3- files.)
const showcase = existsSync(path.join(process.cwd(), "public/images/showcase/ess3-helmet-1.webp"));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : undefined;
const supabaseHost = supabaseUrl?.hostname;
// https on Supabase; plain http only for a local test stack on this machine.
const supabaseProtocol = supabaseUrl?.protocol === "http:" && ["127.0.0.1", "localhost"].includes(supabaseUrl.hostname) ? "http" : "https";
const supabasePort = supabaseProtocol === "http" ? supabaseUrl?.port : undefined;
// Previews and drafts send noindex in a header too, so even files (images, PDFs) stay out of search.
const allowIndexing = process.env.SK_ALLOW_INDEXING === "1";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // A second local build (e.g. against the test stack) can use its own folder so it never touches .next.
  ...(process.env.SK_DIST_DIR ? { distDir: process.env.SK_DIST_DIR } : {}),
  poweredByHeader: false,
  // The dev-only Next.js badge sits bottom-left, on top of the floating WhatsApp button.
  devIndicators: false,
  // Inlined into the build, so the running preview keeps the same answer.
  env: { NEXT_PUBLIC_SK_DEMO: demo ? "1" : "0", NEXT_PUBLIC_SK_HERO_RIDER: heroRider ? "1" : "0", NEXT_PUBLIC_SK_SHOWCASE: showcase ? "1" : "0" },
  images: {
    formats: ["image/avif", "image/webp"],
    // Only a local test stack on this machine serves images from 127.0.0.1; hosted builds keep the SSRF guard.
    ...(supabaseProtocol === "http" ? { dangerouslyAllowLocalIP: true } : {}),
    remotePatterns: supabaseHost
      ? [{ protocol: supabaseProtocol, hostname: supabaseHost, ...(supabasePort ? { port: supabasePort } : {}), pathname: "/storage/v1/object/public/**" }]
      : [],
  },
  experimental: {
    serverActions: {
      // Product image uploads are capped at 5 MB in code and in the storage bucket.
      bodySizeLimit: "6mb",
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: allowIndexing ? securityHeaders : [...securityHeaders, { key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
