// Ensures every relative import/export inside compiled dist/*.js files ends with .js
// so Node.js ESM and Vitest resolve them strictly without a bundler.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const REL_SPEC_RE = /((?:\bfrom\s+|\bimport\s+|\bimport\(\s*)["'])(\.\.?\/[^"']+)(["'])/g;

const distDir = path.resolve(process.argv[2] ?? "dist");
if (!existsSync(distDir)) {
  throw new Error(`dist directory not found: ${distDir}`);
}

let updated = 0;

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const file = path.join(dir, entry);
    if (statSync(file).isDirectory()) {
      walk(file);
      continue;
    }
    if (!entry.endsWith(".js")) continue;
    const before = readFileSync(file, "utf8");
    const after = before.replace(REL_SPEC_RE, (full, pre, spec, post) => {
      if (/\.(?:[cm]?js|json|css)$/.test(spec)) return full;
      const target = path.resolve(dir, spec);
      if (existsSync(target) && statSync(target).isDirectory() && existsSync(path.join(target, "index.js"))) {
        return `${pre}${spec}/index.js${post}`;
      }
      return `${pre}${spec}.js${post}`;
    });
    if (after !== before) {
      writeFileSync(file, after, "utf8");
      updated += 1;
    }
  }
}

walk(distDir);
console.log(`Normalized relative .js extensions in ${distDir} (${updated} files updated)`);
