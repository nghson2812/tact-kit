#!/usr/bin/env node
// Cold-install verification gate for @tact-kit/motion.
//
// 1. Builds the package and packs it with pnpm pack into /tmp/tact-motion-cold-install-*.
// 2. Inspects the tarball contents (no .d.ts.map files, required entrypoints, "use client").
// 3. Installs the tarball into three fresh, isolated consumer apps and verifies each:
//    - Vite + React 18 (tsc, vite build, SSR renderToStaticMarkup with Disclosure)
//    - Vite + React 19 (tsc, vite build, SSR renderToStaticMarkup with Disclosure)
//    - Next.js 15 App Router with React 19 (next build with Server Components)
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const motionDir = path.join(rootDir, "packages", "tact-motion");
const tempDir = mkdtempSync(path.join(tmpdir(), "tact-motion-cold-install-"));

const pnpmCmd = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";

const TYPESCRIPT_RANGE = "^5.8.0";
const VITE_RANGE = "^7.0.0";

function log(message = "") {
  process.stdout.write(`${message}\n`);
}

function check(label, condition, details = "") {
  if (!condition) {
    throw new Error(`Check failed: ${label}${details ? ` (${details})` : ""}`);
  }
  log(`[PASS] ${label}${details ? ` — ${details}` : ""}`);
}

function exec(label, cmd, args, opts = {}) {
  const started = Date.now();
  const result = spawnSync(cmd, args, {
    cwd: opts.cwd ?? rootDir,
    env: { ...process.env, ...(opts.env ?? {}) },
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const elapsed = ((Date.now() - started) / 1000).toFixed(1);
  if (result.error) {
    throw new Error(`${label}: failed to start ${cmd}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.trim();
    throw new Error(
      `${label}: ${cmd} ${args.join(" ")} exited with code ${result.status} after ${elapsed}s\n${output}`,
    );
  }
  return {
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    elapsed,
  };
}

function writeFiles(dir, files) {
  for (const [relativePath, content] of Object.entries(files)) {
    const filePath = path.join(dir, relativePath);
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, content, "utf8");
  }
}

function installedVersion(dir, pkg) {
  try {
    const pkgPath = path.join(dir, "node_modules", ...pkg.split("/"), "package.json");
    return JSON.parse(readFileSync(pkgPath, "utf8")).version;
  } catch {
    return "unknown";
  }
}

function readTarEntry(tgz, entry) {
  const result = exec(`read ${entry}`, "tar", ["-xOzf", tgz, entry], { cwd: tempDir });
  return result.stdout;
}

function logOutput(output) {
  for (const line of output.split(/\r?\n/)) {
    if (line.trim().length > 0) log(`    ${line}`);
  }
}

// ---------------------------------------------------------------------------
// 1. Build and pack
// ---------------------------------------------------------------------------
function buildAndPack() {
  log("== 1. Build and pack ==");
  log(`Temporary directory: ${tempDir}`);

  const build = exec("build", pnpmCmd, ["--filter", "@tact-kit/motion", "build"], { cwd: rootDir });
  log(`[PASS] pnpm --filter @tact-kit/motion build (${build.elapsed}s)`);

  const pack = exec("pack", pnpmCmd, ["pack", "--pack-destination", tempDir], { cwd: motionDir });
  const tarballs = readdirSync(tempDir).filter((name) => name.endsWith(".tgz"));
  if (tarballs.length !== 1) {
    throw new Error(`Expected exactly one packed tarball in ${tempDir}, found: ${tarballs.join(", ") || "none"}`);
  }
  const tgz = path.join(tempDir, tarballs[0]);
  log(`[PASS] pnpm pack --pack-destination ${tempDir} (${pack.elapsed}s) — ${tarballs[0]}`);
  return tgz;
}

// ---------------------------------------------------------------------------
// 2. Tarball inspection
// ---------------------------------------------------------------------------
function inspectTarball(tgz) {
  log("\n== 2. Tarball inspection ==");

  const listing = exec("tar -tzf", "tar", ["-tzf", tgz], { cwd: tempDir });
  const entries = listing.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  log(`[PASS] tar -tzf ${path.basename(tgz)} — ${entries.length} entries`);

  const declarationMaps = entries.filter((entry) => entry.endsWith(".d.ts.map"));
  check(
    'Tarball contains zero ".d.ts.map" files',
    declarationMaps.length === 0,
    `${declarationMaps.length} found${declarationMaps.length ? `: ${declarationMaps.join(", ")}` : ""}`,
  );

  const requiredFiles = [
    "package/dist/index.js",
    "package/dist/controls/index.js",
    "package/dist/engine.js",
    "package/dist/styles.css",
    "package/dist/controls.css",
  ];
  for (const entry of requiredFiles) {
    check(`Tarball contains ${entry}`, entries.includes(entry));
  }

  const sampledControlEntries = ["disclosure", "switch", "ink", "action-button", "toast"].map(
    (name) => `package/dist/controls/${name}.js`,
  );
  for (const entry of sampledControlEntries) {
    check(`Tarball contains ${entry}`, entries.includes(entry));
  }

  const useClientEntries = [
    "package/dist/index.js",
    "package/dist/controls/index.js",
    "package/dist/engine.js",
    ...sampledControlEntries,
  ];
  for (const entry of useClientEntries) {
    const source = readTarEntry(tgz, entry);
    const firstLine = (source.split(/\r?\n/, 1)[0] ?? "").trim();
    check(
      `"use client"; is first line of ${entry.replace(/^package\//, "")}`,
      firstLine === '"use client";',
      firstLine,
    );
  }
}

// ---------------------------------------------------------------------------
// Vite harness files (React 18 and React 19)
// ---------------------------------------------------------------------------
function vitePackageJson({ name, react, reactDom, typesReact, typesReactDom, tgz }) {
  return `${JSON.stringify(
    {
      name,
      private: true,
      type: "module",
      scripts: {
        typecheck: "tsc --noEmit",
        build: "vite build",
      },
      dependencies: {
        "@tact-kit/motion": `file:${tgz}`,
        react,
        "react-dom": reactDom,
      },
      devDependencies: {
        "@types/react": typesReact,
        "@types/react-dom": typesReactDom,
        typescript: TYPESCRIPT_RANGE,
        vite: VITE_RANGE,
      },
    },
    null,
    2,
  )}\n`;
}

const VITE_TSCONFIG = `${JSON.stringify(
  {
    compilerOptions: {
      target: "ES2022",
      lib: ["ES2022", "DOM", "DOM.Iterable"],
      module: "ESNext",
      moduleResolution: "Bundler",
      jsx: "react-jsx",
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      isolatedModules: true,
      allowSyntheticDefaultImports: true,
      esModuleInterop: true,
    },
    include: ["src"],
  },
  null,
  2,
)}\n`;

const VITE_INDEX_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Cold install verification</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;

const VITE_MAIN_TSX = `import * as React from "react";
import { createRoot } from "react-dom/client";
import {
  ActionButton,
  Disclosure,
  StatusBadge,
  Switch,
  type ActionButtonProps,
  type DisclosureProps,
  type StatusBadgeProps,
  type SwitchProps,
} from "@tact-kit/motion";
import {
  Switch as LegacySwitch,
  type SwitchProps as LegacySwitchProps,
} from "@tact-kit/motion/controls";
import {
  createSpring,
  prefersReduced,
  tune,
  type Size,
} from "@tact-kit/motion/engine";
import "@tact-kit/motion/styles.css";
import "@tact-kit/motion/controls.css";

export type RootPropTypes = [
  ActionButtonProps,
  DisclosureProps,
  StatusBadgeProps,
  SwitchProps,
];

const defaultSize: Size = "default";

const disclosureProps: DisclosureProps = {
  summary: "Cold install disclosure",
  defaultOpen: true,
  size: defaultSize,
  children: <p>Body content</p>,
};

const switchProps: SwitchProps = {
  defaultChecked: true,
  "aria-label": "Sample switch",
};

const legacySwitchProps: LegacySwitchProps = {
  checked: false,
  "aria-label": "Legacy switch",
};

const badgeProps: StatusBadgeProps = {
  tone: "success",
  children: "Ready",
};

const actionProps: ActionButtonProps = {
  children: "Run action",
  onAction: async () => {},
};

function App() {
  const reduced = prefersReduced();
  const spring = createSpring(0, 120, 18);
  tune(spring, 1, 120, 18);
  return (
    <main data-reduced={String(reduced)} data-spring={String(spring.t)}>
      <Disclosure {...disclosureProps} />
      <Switch {...switchProps} />
      <LegacySwitch {...legacySwitchProps} />
      <StatusBadge {...badgeProps} />
      <ActionButton {...actionProps} />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
`;

const VITE_SSR_SCRIPT = `import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Disclosure, StatusBadge, Switch } from "@tact-kit/motion";

const messages = [];
const capture = (...args) =>
  messages.push(args.map((arg) => (typeof arg === "string" ? arg : String(arg))).join(" "));

const originalError = console.error;
const originalWarn = console.warn;
console.error = capture;
console.warn = capture;

let html = "";
let thrown = null;
try {
  html = renderToStaticMarkup(
    React.createElement(
      "main",
      null,
      React.createElement(
        Disclosure,
        { summary: "SSR Disclosure", defaultOpen: true },
        "Disclosure body",
      ),
      React.createElement(Switch, { defaultChecked: true, "aria-label": "SSR switch" }),
      React.createElement(StatusBadge, { tone: "success" }, "Ready"),
    ),
  );
} catch (error) {
  thrown = error;
} finally {
  console.error = originalError;
  console.warn = originalWarn;
}

if (thrown) {
  console.error(thrown);
  process.exit(1);
}

const inertWarnings = messages.filter((message) => /inert/i.test(message));
if (inertWarnings.length > 0) {
  console.error("React emitted inert warning(s) during SSR:\\n" + inertWarnings.join("\\n"));
  process.exit(1);
}
if (messages.length > 0) {
  console.error("React emitted warning(s) during SSR:\\n" + messages.join("\\n"));
  process.exit(1);
}
if (!html.includes("tm-fold") || !html.includes("SSR Disclosure")) {
  console.error("Unexpected SSR markup: " + html.slice(0, 300));
  process.exit(1);
}

console.log(
  "renderToStaticMarkup OK (" +
    html.length +
    " bytes, " +
    messages.length +
    " warnings, " +
    inertWarnings.length +
    " inert warnings)",
);
`;

function runViteHarness({ number, title, slug, react, reactDom, typesReact, typesReactDom, tgz }) {
  log(`\n== Harness ${number}: ${title} ==`);
  const dir = path.join(tempDir, `harness-${number}-${slug}`);
  writeFiles(dir, {
    "package.json": vitePackageJson({
      name: `cold-install-${slug}`,
      react,
      reactDom,
      typesReact,
      typesReactDom,
      tgz,
    }),
    "tsconfig.json": VITE_TSCONFIG,
    "index.html": VITE_INDEX_HTML,
    "src/vite-env.d.ts": '/// <reference types="vite/client" />\n',
    "src/main.tsx": VITE_MAIN_TSX,
    "ssr.mjs": VITE_SSR_SCRIPT,
  });

  const install = exec("npm install", npmCmd, ["install", "--no-audit", "--no-fund", "--loglevel=error"], {
    cwd: dir,
  });
  log(
    `[PASS] npm install (${install.elapsed}s) — react ${installedVersion(dir, "react")}, ` +
      `react-dom ${installedVersion(dir, "react-dom")}, ` +
      `@types/react ${installedVersion(dir, "@types/react")}, ` +
      `vite ${installedVersion(dir, "vite")}, typescript ${installedVersion(dir, "typescript")}`,
  );

  const typecheck = exec("tsc --noEmit", npmCmd, ["run", "typecheck"], { cwd: dir });
  log(`[PASS] tsc --noEmit (${typecheck.elapsed}s)`);
  if (typecheck.stdout.trim()) logOutput(typecheck.stdout);
  if (typecheck.stderr.trim()) logOutput(typecheck.stderr);

  const build = exec("vite build", npmCmd, ["run", "build"], { cwd: dir });
  log(`[PASS] vite build (${build.elapsed}s)`);
  logOutput(build.stdout);
  if (build.stderr.trim()) logOutput(build.stderr);

  const ssr = exec("SSR render", process.execPath, ["ssr.mjs"], { cwd: dir });
  log(`[PASS] renderToStaticMarkup (${ssr.elapsed}s) — ${ssr.stdout.trim()}`);
}

// ---------------------------------------------------------------------------
// Next.js App Router harness
// ---------------------------------------------------------------------------
const NEXT_TSCONFIG = `${JSON.stringify(
  {
    compilerOptions: {
      target: "ES2017",
      lib: ["dom", "dom.iterable", "esnext"],
      allowJs: true,
      skipLibCheck: true,
      strict: true,
      noEmit: true,
      esModuleInterop: true,
      module: "esnext",
      moduleResolution: "bundler",
      resolveJsonModule: true,
      isolatedModules: true,
      jsx: "preserve",
      incremental: true,
      plugins: [{ name: "next" }],
    },
    include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
    exclude: ["node_modules"],
  },
  null,
  2,
)}\n`;

const NEXT_LAYOUT_TSX = `import type { ReactNode } from "react";
import "@tact-kit/motion/styles.css";

export const metadata = {
  title: "Cold install verification",
  description: "Verifies @tact-kit/motion from a packed tarball in Next.js App Router",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
`;

const NEXT_PAGE_TSX = `import {
  Disclosure,
  Loading,
  Notice,
  Progress,
  StatusBadge,
  Switch,
} from "@tact-kit/motion";

export default function Page() {
  return (
    <main>
      <h1>Next.js App Router cold install</h1>
      <Disclosure summary="Open the details" defaultOpen>
        <p>Rendered from a Server Component.</p>
      </Disclosure>
      <Switch defaultChecked aria-label="Sample switch" />
      <StatusBadge tone="success">Ready</StatusBadge>
      <Loading label="Loading" />
      <Progress value={40} label="Progress" />
      <Notice tone="info" title="Notice">
        Server-rendered notice.
      </Notice>
    </main>
  );
}
`;

function runNextHarness(tgz) {
  log("\n== Harness 3: Next.js App Router (React 19) ==");
  const dir = path.join(tempDir, "harness-3-next");
  writeFiles(dir, {
    "package.json": `${JSON.stringify(
      {
        name: "cold-install-next",
        private: true,
        type: "module",
        scripts: {
          build: "next build",
        },
        dependencies: {
          "@tact-kit/motion": `file:${tgz}`,
          next: "^15.1.0",
          react: "^19.0.0",
          "react-dom": "^19.0.0",
        },
        devDependencies: {
          "@types/node": "^22.0.0",
          "@types/react": "^19.0.0",
          "@types/react-dom": "^19.0.0",
          typescript: TYPESCRIPT_RANGE,
        },
      },
      null,
      2,
    )}\n`,
    "tsconfig.json": NEXT_TSCONFIG,
    "next-env.d.ts": '/// <reference types="next" />\n/// <reference types="next/image-types/global" />\n',
    "next.config.mjs": `/** @type {import("next").NextConfig} */
const nextConfig = {};
export default nextConfig;
`,
    "app/layout.tsx": NEXT_LAYOUT_TSX,
    "app/page.tsx": NEXT_PAGE_TSX,
  });

  const install = exec("npm install", npmCmd, ["install", "--no-audit", "--no-fund", "--loglevel=error"], {
    cwd: dir,
  });
  log(
    `[PASS] npm install (${install.elapsed}s) — next ${installedVersion(dir, "next")}, ` +
      `react ${installedVersion(dir, "react")}, react-dom ${installedVersion(dir, "react-dom")}, ` +
      `@types/react ${installedVersion(dir, "@types/react")}, typescript ${installedVersion(dir, "typescript")}`,
  );

  const build = exec("next build", npmCmd, ["run", "build"], {
    cwd: dir,
    env: { NEXT_TELEMETRY_DISABLED: "1", CI: "1" },
  });
  log(`[PASS] next build (${build.elapsed}s)`);
  logOutput(`${build.stdout}\n${build.stderr}`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const tgz = buildAndPack();
  inspectTarball(tgz);

  const harnesses = [
    {
      number: 1,
      title: "Vite + React 18",
      slug: "vite-react18",
      react: "^18.3.1",
      reactDom: "^18.3.1",
      typesReact: "^18.3.12",
      typesReactDom: "^18.3.1",
    },
    {
      number: 2,
      title: "Vite + React 19",
      slug: "vite-react19",
      react: "^19.0.0",
      reactDom: "^19.0.0",
      typesReact: "^19.0.0",
      typesReactDom: "^19.0.0",
    },
  ];

  const results = [];
  for (const harness of harnesses) {
    try {
      runViteHarness({ ...harness, tgz });
      results.push({ name: `Harness ${harness.number}: ${harness.title}`, passed: true });
    } catch (error) {
      results.push({ name: `Harness ${harness.number}: ${harness.title}`, passed: false, error });
      log(`[FAIL] Harness ${harness.number}: ${harness.title}`);
      log(error instanceof Error ? error.message : String(error));
    }
  }

  try {
    runNextHarness(tgz);
    results.push({ name: "Harness 3: Next.js App Router (React 19)", passed: true });
  } catch (error) {
    results.push({ name: "Harness 3: Next.js App Router (React 19)", passed: false, error });
    log("[FAIL] Harness 3: Next.js App Router (React 19)");
    log(error instanceof Error ? error.message : String(error));
  }

  log("\n== Summary ==");
  log("[PASS] Tarball inspection");
  for (const result of results) {
    log(`[${result.passed ? "PASS" : "FAIL"}] ${result.name}`);
  }

  const failed = results.filter((result) => !result.passed);
  if (failed.length > 0) {
    process.exitCode = 1;
    return;
  }
  log("\nAll cold-install checks passed.");
}

try {
  await main();
} finally {
  rmSync(tempDir, { recursive: true, force: true });
  log(`Cleaned up ${tempDir}`);
}
