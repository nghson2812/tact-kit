// Builds a static shadcn-compatible registry from packages/tact-ui/src/.
// Each component gets registry/r/<name>.json with its raw source, npm deps,
// and internal registryDependencies. Run: node scripts/build-registry.mjs
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "packages/tact-ui/src");
const OUT_DIR = path.join(ROOT, "registry");
const ITEM_DIR = path.join(OUT_DIR, "r");
const BASE_URL = process.env.REGISTRY_BASE_URL ?? "https://nghson2812.github.io/tact-kit/r";

rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(ITEM_DIR, { recursive: true });

const allFiles = readdirSync(SRC_DIR)
  .filter((f) => /\.(?:ts|tsx|css)$/.test(f) && !f.includes(".test.") && f !== "index.ts")
  .sort();

const nameOf = (file) => file.replace(/\.(?:ts|tsx|css)$/, "");
const byName = new Map(allFiles.map((f) => [nameOf(f), f]));

const IMPORT_RE = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
const BUILTINS = new Set(["react", "react-dom"]);

function analyze(file, content) {
  const deps = new Set();
  const regDeps = new Set();
  for (const match of content.matchAll(IMPORT_RE)) {
    const spec = match[1];
    if (spec.startsWith("./")) {
      const target = spec.slice(2).replace(/\.(?:ts|tsx)$/, "");
      if (byName.has(target) && byName.get(target) !== file) {
        regDeps.add(target);
      }
      continue;
    }
    if (spec.startsWith(".") || spec.startsWith("node:")) continue;
    const pkg = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
    if (!BUILTINS.has(pkg)) deps.add(pkg);
  }
  return {
    dependencies: [...deps].sort(),
    registryDependencies: [...regDeps].sort().map((n) => `${BASE_URL}/${n}.json`),
  };
}

const items = [];
for (const file of allFiles) {
  const name = nameOf(file);
  const content = readFileSync(path.join(SRC_DIR, file), "utf8");
  const isCss = file.endsWith(".css");
  const type = isCss ? "registry:file" : file.endsWith(".tsx") ? "registry:ui" : "registry:lib";
  const target = isCss ? `src/styles/tact/${file}` : undefined;
  const { dependencies, registryDependencies } = isCss
    ? { dependencies: [], registryDependencies: [] }
    : analyze(file, content);

  const item = {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name,
    type,
    title: name,
    description: `${name} from @nghson/tact-ui`,
    dependencies,
    registryDependencies,
    files: [
      {
        path: `packages/tact-ui/src/${file}`,
        content,
        type,
        ...(target ? { target } : {}),
      },
    ],
  };
  writeFileSync(path.join(ITEM_DIR, `${name}.json`), `${JSON.stringify(item, null, 2)}\n`);
  items.push({
    name,
    type,
    title: name,
    description: item.description,
    dependencies,
    registryDependencies,
    url: `${BASE_URL}/${name}.json`,
  });
}

const manifest = {
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: "tact-ui",
  homepage: "https://github.com/nghson2812/tact-kit",
  items,
};
writeFileSync(path.join(ITEM_DIR, "registry.json"), `${JSON.stringify(manifest, null, 2)}\n`);
writeFileSync(
  path.join(OUT_DIR, "index.html"),
  `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>tact-ui registry</title>
<style>body{font:15px/1.6 system-ui,sans-serif;max-width:48rem;margin:3rem auto;padding:0 1rem;color:#0b1222}code{background:#eef2fa;padding:.15em .4em;border-radius:4px}li{margin:.35rem 0}</style></head>
<body>
<h1>@nghson/tact-ui registry</h1>
<p>Install any individual component directly with the shadcn CLI:</p>
<pre><code>npx shadcn add ${BASE_URL}/button.json</code></pre>
<p>Full manifest: <a href="./r/registry.json">r/registry.json</a> (${items.length} items).</p>
<ul>${items.map((i) => `<li><a href="./r/${i.name}.json"><code>${i.name}</code></a> (${i.type.replace("registry:", "")})</li>`).join("\n")}</ul>
</body></html>\n`,
);
console.log(`Built shadcn registry with ${items.length} items in registry/r/`);
