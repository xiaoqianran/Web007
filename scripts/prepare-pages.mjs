#!/usr/bin/env node
/**
 * Prepare TanStack Start SPA output for GitHub Pages.
 * - Prefer dist/client (SPA / no-nitro build)
 * - Copy _shell.html → index.html + 404.html for SPA routing
 * - Emit .nojekyll
 */
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync, copyFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const candidates = ["dist/client", ".output/public", "dist"];
const out = "_site";

const src = candidates.find((d) => existsSync(d) && readdirSync(d).length > 0);
if (!src) {
  console.error("[prepare-pages] No static build output found in:", candidates.join(", "));
  process.exit(1);
}

console.log(`[prepare-pages] Using ${src} → ${out}`);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(src, out, { recursive: true });

const shell = join(out, "_shell.html");
const index = join(out, "index.html");
if (existsSync(shell) && !existsSync(index)) {
  copyFileSync(shell, index);
  console.log("[prepare-pages] Copied _shell.html → index.html");
}
if (existsSync(index)) {
  copyFileSync(index, join(out, "404.html"));
  console.log("[prepare-pages] Wrote 404.html (SPA fallback)");
}

writeFileSync(join(out, ".nojekyll"), "");
console.log("[prepare-pages] Wrote .nojekyll");

const files = readdirSync(out);
console.log("[prepare-pages] Contents:", files.join(", "));
if (!files.includes("index.html") && !files.includes("_shell.html")) {
  console.error("[prepare-pages] Missing index.html");
  process.exit(1);
}
