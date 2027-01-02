// Builds a static shadcn-compatible registry from packages/tact-ui/src/ and
// packages/tact-motion/src/. Each component gets registry/r/<name>.json with
// its raw source, npm deps, and internal registryDependencies.
// Run: node scripts/build-registry.mjs
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const UI_SRC_DIR = path.join(ROOT, "packages/tact-ui/src");
const MOTION_SRC_DIR = path.join(ROOT, "packages/tact-motion/src");
const MOTION_CONTROLS_DIR = path.join(MOTION_SRC_DIR, "controls");
const OUT_DIR = path.join(ROOT, "registry");
const ITEM_DIR = path.join(OUT_DIR, "r");
const BASE_URL = process.env.REGISTRY_BASE_URL ?? "https://nghson2812.github.io/tact-kit/r";

rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(ITEM_DIR, { recursive: true });

const IMPORT_RE = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
const BUILTINS = new Set(["react", "react-dom"]);

function packageName(spec) {
  return spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
}

function cleanRelativeTarget(spec) {
  return spec.slice(2).replace(/\.(?:ts|tsx|css)$/, "");
}

function externalDependencies(contents) {
  const deps = new Set();
  for (const content of contents) {
    for (const match of content.matchAll(IMPORT_RE)) {
      const spec = match[1];
      if (spec.startsWith(".") || spec.startsWith("node:")) continue;
      const pkg = packageName(spec);
      if (!BUILTINS.has(pkg)) deps.add(pkg);
    }
  }
  return [...deps].sort();
}

function relativeImports(content) {
  const specs = [];
  for (const match of content.matchAll(IMPORT_RE)) {
    const spec = match[1];
    if (spec.startsWith("./") || spec.startsWith("../")) specs.push(spec);
  }
  return specs;
}

const allItems = [];

// ---------------------------------------------------------------------------
// @tact-kit/ui: bundle matching <name>.tsx / <name>.ts / <name>.css files
// into one item so .css and .tsx files never overwrite each other.
// ---------------------------------------------------------------------------
const uiFiles = readdirSync(UI_SRC_DIR)
  .filter((f) => /\.(?:ts|tsx|css)$/.test(f) && !f.includes(".test.") && f !== "index.ts")
  .sort();

const uiBaseName = (file) => file.replace(/\.(?:ts|tsx|css)$/, "");
const uiGroups = new Map();
for (const file of uiFiles) {
  const base = uiBaseName(file);
  if (!uiGroups.has(base)) uiGroups.set(base, []);
  uiGroups.get(base).push(file);
}
const uiItemNames = new Set(uiGroups.keys());

for (const [name, files] of uiGroups) {
  // Prefer the component source first; CSS rides along as a second file.
  const ordered = [...files].sort((a, b) => {
    const rank = (f) => (f.endsWith(".tsx") ? 0 : f.endsWith(".ts") ? 1 : 2);
    return rank(a) - rank(b) || a.localeCompare(b);
  });
  const contents = new Map(ordered.map((f) => [f, readFileSync(path.join(UI_SRC_DIR, f), "utf8")]));
  const sourceFiles = ordered.filter((f) => !f.endsWith(".css"));
  const type = ordered.some((f) => f.endsWith(".tsx"))
    ? "registry:ui"
    : ordered.some((f) => f.endsWith(".ts"))
      ? "registry:lib"
      : "registry:file";

  const regDeps = new Set();
  for (const file of sourceFiles) {
    for (const spec of relativeImports(contents.get(file))) {
      if (!spec.startsWith("./")) continue;
      const target = cleanRelativeTarget(spec);
      if (target !== name && uiItemNames.has(target)) regDeps.add(target);
    }
  }

  const item = {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name,
    type,
    title: name,
    description: `${name} from @tact-kit/ui`,
    dependencies: externalDependencies(sourceFiles.map((f) => contents.get(f))),
    registryDependencies: [...regDeps].sort().map((n) => `${BASE_URL}/${n}.json`),
    files: ordered.map((file) => {
      const isCss = file.endsWith(".css");
      const fileType = isCss
        ? "registry:file"
        : file.endsWith(".tsx")
          ? "registry:ui"
          : "registry:lib";
      return {
        path: `packages/tact-ui/src/${file}`,
        content: contents.get(file),
        type: fileType,
        ...(isCss ? { target: `src/styles/tact/${file}` } : {}),
      };
    }),
  };
  allItems.push(item);
}

// ---------------------------------------------------------------------------
// @tact-kit/motion: shared ink engine + styles + one item per Ink control.
// File targets preserve the packages/tact-motion/src layout (without "src/")
// so relative imports between controls and engine files resolve unchanged.
// ---------------------------------------------------------------------------
const MOTION_TARGET_ROOT = "components/tact-motion";
const motionTarget = (rel) => `${MOTION_TARGET_ROOT}/${rel}`;

const motionEngineCandidates = [
  "springs.ts",
  "scheduler.ts",
  "media.ts",
  "controls/scene.ts",
  "controls/ink.tsx",
  "controls/things.tsx",
  "controls/caret.ts",
  "controls/utils.ts",
];
const engineFiles = motionEngineCandidates.filter((rel) =>
  existsSync(path.join(MOTION_SRC_DIR, rel)),
);
if (engineFiles.length === 0) {
  throw new Error("No @tact-kit/motion engine files found");
}

const engineContents = new Map(
  engineFiles.map((rel) => [rel, readFileSync(path.join(MOTION_SRC_DIR, rel), "utf8")]),
);
allItems.push({
  $schema: "https://ui.shadcn.com/schema/registry-item.json",
  name: "ink-engine",
  type: "registry:lib",
  title: "ink-engine",
  description: "Shared engine for @tact-kit/motion ink controls",
  dependencies: externalDependencies([...engineContents.values()]),
  registryDependencies: [],
  files: engineFiles.map((rel) => ({
    path: `packages/tact-motion/src/${rel}`,
    content: stripTsExtensions(engineContents.get(rel)),
    type: rel.endsWith(".tsx") ? "registry:ui" : "registry:lib",
    target: motionTarget(rel),
  })),
});

const motionStylesPath = path.join(MOTION_SRC_DIR, "styles.css");
if (!existsSync(motionStylesPath)) {
  throw new Error("Missing packages/tact-motion/src/styles.css");
}
allItems.push({
  $schema: "https://ui.shadcn.com/schema/registry-item.json",
  name: "ink-styles",
  type: "registry:file",
  title: "ink-styles",
  description: "Shared styles for @tact-kit/motion ink controls",
  dependencies: [],
  registryDependencies: [],
  files: [
    {
      path: "packages/tact-motion/src/styles.css",
      content: readFileSync(motionStylesPath, "utf8"),
      type: "registry:file",
      target: "src/styles/tact-motion.css",
    },
  ],
});

// Engine-only control files are shipped in ink-engine, not as controls.
const ENGINE_CONTROL_FILES = new Set([
  "scene.ts",
  "ink.tsx",
  "things.tsx",
  "caret.ts",
  "utils.ts",
  "index.ts",
]);
const controlFiles = readdirSync(MOTION_CONTROLS_DIR)
  .filter(
    (f) =>
      /\.(?:ts|tsx)$/.test(f) &&
      !f.includes(".test.") &&
      !ENGINE_CONTROL_FILES.has(f),
  )
  .sort();
const controlBaseName = (file) => file.replace(/\.(?:ts|tsx)$/, "");
function stripTsExtensions(source) {
  return source.replace(
    /((?:\bfrom\s+|\bimport\s+|\bimport\(\s*)["'])(\.\.?\/[^"']+)\.(?:ts|tsx)(["'])/g,
    "$1$2$3",
  );
}
const controlBases = new Set(controlFiles.map(controlBaseName));

for (const file of controlFiles) {
  const base = controlBaseName(file);
  const name = `ink-${base}`;
  const content = readFileSync(path.join(MOTION_CONTROLS_DIR, file), "utf8");
  const regDeps = new Set(["ink-engine", "ink-styles"]);
  for (const spec of relativeImports(content)) {
    if (!spec.startsWith("./")) continue;
    const target = cleanRelativeTarget(spec);
    if (target !== base && controlBases.has(target)) regDeps.add(`ink-${target}`);
  }
  allItems.push({
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name,
    type: "registry:ui",
    title: name,
    description: `${base} from @tact-kit/motion`,
    dependencies: externalDependencies([content]),
    registryDependencies: [...regDeps].sort().map((n) => `${BASE_URL}/${n}.json`),
    files: [
      {
        path: `packages/tact-motion/src/controls/${file}`,
        content: stripTsExtensions(content),
        type: file.endsWith(".tsx") ? "registry:ui" : "registry:lib",
        target: motionTarget(`controls/${file}`),
      },
    ],
  });
}

// Guard against item-name collisions before writing anything.
const seenNames = new Set();
for (const item of allItems) {
  if (!item.name || item.name === "registry") {
    throw new Error(`Invalid registry item name: ${JSON.stringify(item.name)}`);
  }
  if (seenNames.has(item.name)) {
    throw new Error(`Registry item name collision: ${item.name}`);
  }
  seenNames.add(item.name);
}

for (const item of allItems) {
  writeFileSync(path.join(ITEM_DIR, `${item.name}.json`), `${JSON.stringify(item, null, 2)}\n`);
}

const manifest = {
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: "tact-kit",
  homepage: "https://github.com/nghson2812/tact-kit",
  items: allItems.map((item) => ({
    name: item.name,
    type: item.type,
    title: item.title,
    description: item.description,
    dependencies: item.dependencies,
    registryDependencies: item.registryDependencies,
    url: `${BASE_URL}/${item.name}.json`,
  })),
};
writeFileSync(path.join(ITEM_DIR, "registry.json"), `${JSON.stringify(manifest, null, 2)}\n`);
writeFileSync(
  path.join(OUT_DIR, "index.html"),
  `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>tact-kit registry</title>
<style>body{font:15px/1.6 system-ui,sans-serif;max-width:48rem;margin:3rem auto;padding:0 1rem;color:#0b1222}code{background:#eef2fa;padding:.15em .4em;border-radius:4px}li{margin:.35rem 0}</style></head>
<body>
<h1>@tact-kit registry</h1>
<p>Install any individual component or control directly with the shadcn CLI:</p>
<pre><code>npx shadcn add ${BASE_URL}/button.json
npx shadcn add ${BASE_URL}/ink-action-button.json</code></pre>
<p>Full manifest: <a href="./r/registry.json">r/registry.json</a> (${allItems.length} items).</p>
<ul>${allItems.map((i) => `<li><a href="./r/${i.name}.json"><code>${i.name}</code></a> (${i.type.replace("registry:", "")})</li>`).join("\n")}</ul>
</body></html>\n`,
);
console.log(`Built shadcn registry with ${allItems.length} items in registry/r/`);
