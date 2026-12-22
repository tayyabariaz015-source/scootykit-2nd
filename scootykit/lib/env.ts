export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/**
 * Search engines may index the site only when SK_ALLOW_INDEXING=1 is set for the public launch.
 * Every other build (protected preview, review, local, test) sends noindex everywhere.
 */
export const ALLOW_INDEXING = process.env.SK_ALLOW_INDEXING === "1";

/** Design preview: demo catalogue and no database connection. See lib/demo/flag.ts. */
export const DEMO_PREVIEW = process.env.NEXT_PUBLIC_SK_DEMO === "1";

// Every database client reads these two, so a preview has nothing to connect to.
export const SUPABASE_URL = DEMO_PREVIEW ? "" : (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
export const SUPABASE_ANON_KEY = DEMO_PREVIEW ? "" : (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "");

/** True when the public Supabase env vars are present. */
export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}
