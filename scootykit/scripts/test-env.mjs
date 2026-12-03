// Work against a separate TEST Supabase project. See TEST_ENVIRONMENT.md.
//   npm run test:env -- check          read-only look at the test database
//   npm run test:env -- create-admin   make a test admin account
//   npm run test:env -- dev|build|start
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { checkTestEnv, parseEnv } from "./test-env-guard.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const testFile = path.resolve(root, process.env.SK_ENV_FILE || ".env.testing.local");
const [command, ...rest] = process.argv.slice(2);

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (!["check", "create-admin", "dev", "build", "start"].includes(command)) stop("Use: check | create-admin | dev | build | start");
const NORMAL_ENV_FILES = [".env", ".env.local", ".env.production", ".env.production.local"];
if (NORMAL_ENV_FILES.includes(path.basename(testFile).toLowerCase())) stop("The test values need their own file, such as .env.testing.local.");
if (!fs.existsSync(testFile)) stop(`Missing ${path.basename(testFile)}. Follow TEST_ENVIRONMENT.md first.`);

const test = parseEnv(fs.readFileSync(testFile, "utf8"));
const others = NORMAL_ENV_FILES
  .map((file) => ({ file, full: path.join(root, file) }))
  .filter(({ full }) => fs.existsSync(full))
  .map(({ file, full }) => ({ file, vars: parseEnv(fs.readFileSync(full, "utf8")) }));

const problems = checkTestEnv(test, others);
if (problems.length) stop(`Refusing to continue:\n- ${problems.join("\n- ")}`);
console.log(`Test project: ${new URL(test.NEXT_PUBLIC_SUPABASE_URL).host}`);

const client = (key) => createClient(test.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });

/** Second safety net: a database holding anything but TEST orders is not a test database. */
async function inspect() {
  const service = client(test.SUPABASE_SERVICE_ROLE_KEY);
  const orders = await service.from("orders").select("customer_name").limit(1000);
  if (orders.error) stop(`Couldn't read the database (${orders.error.message}). Was SETUP_DATABASE.sql run?`);
  const real = orders.data.filter((o) => !/^test\b/i.test(o.customer_name ?? ""));
  if (real.length) stop(`Refusing to continue: ${real.length} order(s) whose name doesn't start with "TEST". This may be a real store.`);
  return service;
}

async function check() {
  const service = await inspect();
  const anon = client(test.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const results = [];
  const report = (name, ok, detail = "") => results.push({ name, ok, detail });

  const categories = await anon.from("categories").select("id", { count: "exact", head: true });
  report("Visitors can read the 27 categories", categories.count === 27, `found ${categories.count ?? categories.error?.message}`);
  for (const table of ["orders", "product_sourcing", "coupons", "admin_users"]) {
    const { data, error } = await anon.from(table).select("*").limit(1);
    report(`Visitors cannot read ${table}`, Boolean(error) || data.length === 0, error ? "denied" : "no rows visible");
  }
  const bucket = await service.storage.getBucket("product-images");
  report("Image bucket exists, public, 5 MB limit", bucket.data?.public === true && Number(bucket.data.file_size_limit) === 5242880, bucket.error?.message ?? "");
  const upload = await anon.storage.from("product-images").upload(`probe/${crypto.randomUUID()}.png`, new Uint8Array([137, 80, 78, 71]), { contentType: "image/png" });
  report("Visitors cannot upload images", Boolean(upload.error), upload.error ? "denied" : "UPLOAD WAS ACCEPTED");
  const zones = await service.from("delivery_zones").select("id", { count: "exact", head: true });
  report("A delivery zone exists", (zones.count ?? 0) > 0);

  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail ? ` (${r.detail})` : ""}`);
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}

async function createAdmin() {
  const service = await inspect();
  if (test.SK_TEST_ADMIN_EMAIL) stop(`${path.basename(testFile)} already lists a test admin (${test.SK_TEST_ADMIN_EMAIL}).`);
  const email = rest[0] || `test-admin-${Date.now()}@example.com`;
  const password = `Tk1-${crypto.randomBytes(12).toString("base64url")}`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "TEST Admin" } });
  if (error) stop(`Couldn't create the user: ${error.message}`);
  const grant = await service.from("admin_users").insert({ user_id: data.user.id, role: "owner" });
  if (grant.error) stop(`User created, but admin access failed: ${grant.error.message}`);
  fs.appendFileSync(testFile, `\nSK_TEST_ADMIN_EMAIL=${email}\nSK_TEST_ADMIN_PASSWORD=${password}\n`);
  console.log(`Test admin ready: ${email}\nIts password was saved in ${path.basename(testFile)}.`);
}

if (command === "check") await check();
else if (command === "create-admin") await createAdmin();
else {
  // Values set here win over .env.local, so Next.js cannot fall back to production.
  const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
  spawn(process.execPath, [next, command, ...rest], { cwd: root, stdio: "inherit", env: { ...process.env, ...test } }).on("exit", (code) => process.exit(code ?? 1));
}
