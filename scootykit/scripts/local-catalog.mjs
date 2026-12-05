// Run the shop with the git-ignored local catalogue and photos. No database is used.
import { spawn } from "node:child_process";
import path from "node:path";

const next = path.join("node_modules", "next", "dist", "bin", "next");
spawn(process.execPath, [next, "dev"], {
  stdio: "inherit",
  env: { ...process.env, SK_DEMO_PREVIEW: "1", SK_LOCAL_CATALOG: "1" },
}).on("exit", (code) => process.exit(code ?? 0));
