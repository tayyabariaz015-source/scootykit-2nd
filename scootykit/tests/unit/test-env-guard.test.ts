import { describe, expect, it } from "vitest";
import { checkTestEnv, parseEnv } from "../../scripts/test-env-guard.mjs";

const production = {
  file: ".env.local",
  vars: {
    NEXT_PUBLIC_SUPABASE_URL: "https://realstore.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "prod-anon",
    SUPABASE_SERVICE_ROLE_KEY: "prod-secret",
  },
};

const good = {
  SK_ENVIRONMENT: "test",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  NEXT_PUBLIC_SUPABASE_URL: "https://testproject.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon",
  SUPABASE_SERVICE_ROLE_KEY: "test-secret",
};

describe("test environment guard", () => {
  it("accepts a separate test project", () => {
    expect(checkTestEnv(good, [production])).toEqual([]);
  });

  it("refuses the production project even when it is labelled test", () => {
    const sameProject = { ...good, NEXT_PUBLIC_SUPABASE_URL: "https://RealStore.supabase.co/" };
    expect(checkTestEnv(sameProject, [production]).join()).toContain("same project");
  });

  it("refuses a production key without printing it", () => {
    const problems = checkTestEnv({ ...good, SUPABASE_SERVICE_ROLE_KEY: "prod-secret" }, [production]).join();
    expect(problems).toContain("SUPABASE_SERVICE_ROLE_KEY is the same key");
    expect(problems).not.toContain("prod-secret");
  });

  it("refuses missing, unlabelled or placeholder values", () => {
    expect(checkTestEnv({ ...good, SUPABASE_SERVICE_ROLE_KEY: "" })).toContain("SUPABASE_SERVICE_ROLE_KEY is missing");
    expect(checkTestEnv({ ...good, SK_ENVIRONMENT: "production" }).join()).toContain("must be exactly");
    expect(checkTestEnv({ ...good, NEXT_PUBLIC_SUPABASE_URL: "https://your-project-ref.supabase.co" }).join()).toContain("placeholder");
  });

  it("reads comments, quotes and Windows line endings", () => {
    expect(parseEnv('# note\r\nA="one"\r\nB=two\r\n')).toEqual({ A: "one", B: "two" });
  });
});
