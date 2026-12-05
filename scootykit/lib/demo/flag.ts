/**
 * Decides at build time whether this is a design preview: demo catalogue, no database.
 *
 * Any Vercel build that is not Production is one. It stays that way when Vercel's
 * system variables are hidden, so a preview can never fall back to the live database
 * by accident. SK_PREVIEW_DATABASE=1 opts a preview back in (only with a test database).
 */
export function isDemoBuild(env: Record<string, string | undefined>, cwd: string): boolean {
  if (env.SK_DEMO_PREVIEW === "1") return true;
  const onVercel = env.VERCEL === "1" || cwd.startsWith("/vercel/");
  return onVercel && env.VERCEL_ENV !== "production" && env.SK_PREVIEW_DATABASE !== "1";
}
