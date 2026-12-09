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
const showcase = existsSync(path.join(process.cwd(), "public/images/showcase/helmet-1.webp"));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseHost = supabaseUrl ? new URL(supabaseUrl).hostname : undefined;

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The dev-only Next.js badge sits bottom-left, on top of the floating WhatsApp button.
  devIndicators: false,
  // Inlined into the build, so the running preview keeps the same answer.
  env: { NEXT_PUBLIC_SK_DEMO: demo ? "1" : "0", NEXT_PUBLIC_SK_HERO_RIDER: heroRider ? "1" : "0", NEXT_PUBLIC_SK_SHOWCASE: showcase ? "1" : "0" },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
  experimental: {
    serverActions: {
      // Product image uploads are capped at 5 MB in code and in the storage bucket.
      bodySizeLimit: "6mb",
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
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
