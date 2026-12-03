// Pure checks that keep test commands away from a real store. No I/O.

export const REQUIRED = [
  "SK_ENVIRONMENT",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];

const SECRET_KEYS = ["NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];

/** Minimal KEY=VALUE reader (comments, quotes and Windows line endings). */
export function parseEnv(text) {
  const vars = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (match) vars[match[1]] = match[2].trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  return vars;
}

const hostOf = (url) => {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return null;
  }
};

/**
 * Returns the reasons the test file must not be used (empty = safe to continue).
 * `others` are the project's normal env files, which may hold production values.
 * Messages never include a key's value.
 */
export function checkTestEnv(test, others = []) {
  const problems = [];
  for (const name of REQUIRED) {
    if (!test[name]) problems.push(`${name} is missing`);
    else if (/your-|<|>/.test(test[name])) problems.push(`${name} still has a placeholder value`);
  }
  if (test.SK_ENVIRONMENT && test.SK_ENVIRONMENT !== "test") problems.push("SK_ENVIRONMENT must be exactly: test");

  const testHost = hostOf(test.NEXT_PUBLIC_SUPABASE_URL);
  if (test.NEXT_PUBLIC_SUPABASE_URL && !testHost) problems.push("NEXT_PUBLIC_SUPABASE_URL is not a valid URL");

  for (const { file, vars } of others) {
    if (testHost && hostOf(vars.NEXT_PUBLIC_SUPABASE_URL) === testHost) {
      problems.push(`The test Supabase URL is the same project as ${file}. Use a separate test project`);
    }
    const used = SECRET_KEYS.map((k) => vars[k]).filter(Boolean);
    for (const name of SECRET_KEYS) {
      if (test[name] && used.includes(test[name])) problems.push(`${name} is the same key as in ${file}`);
    }
  }
  return problems;
}
