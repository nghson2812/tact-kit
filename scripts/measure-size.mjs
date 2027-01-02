// Measures raw and gzipped sizes of compiled @tact-kit/motion modules and stylesheets.
// Run after building @tact-kit/motion: node scripts/measure-size.mjs [--json]
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const ROOT = process.cwd().endsWith("packages/tact-motion")
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();
const DIST = path.join(ROOT, "packages/tact-motion/dist");
const CONTROLS_DIR = path.join(DIST, "controls");

if (!existsSync(CONTROLS_DIR)) {
  console.error(`Compiled dist not found at ${CONTROLS_DIR}. Run pnpm --filter @tact-kit/motion build first.`);
  process.exit(1);
}

const ENGINE_FILES = new Set(["scene.js", "ink.js", "things.js", "caret.js", "utils.js", "index.js"]);

function measureFile(filePath) {
  const buf = readFileSync(filePath);
  const gz = gzipSync(buf, { level: 9 });
  return { raw: buf.length, gzip: gz.length };
}

const engineFiles = [
  path.join(DIST, "springs.js"),
  path.join(DIST, "scheduler.js"),
  path.join(DIST, "media.js"),
  ...["scene.js", "ink.js", "things.js", "caret.js", "utils.js"]
    .map((f) => path.join(CONTROLS_DIR, f))
    .filter((f) => existsSync(f)),
];

let engineRaw = 0;
let engineGzip = 0;
const engineCombined = Buffer.concat(engineFiles.map((f) => readFileSync(f)));
engineRaw = engineCombined.length;
engineGzip = gzipSync(engineCombined, { level: 9 }).length;

const stylesPath = path.join(DIST, "styles.css");
const stylesSize = existsSync(stylesPath) ? measureFile(stylesPath) : { raw: 0, gzip: 0 };

const controls = readdirSync(CONTROLS_DIR)
  .filter((f) => f.endsWith(".js") && !ENGINE_FILES.has(f))
  .sort()
  .map((file) => {
    const name = file.replace(/\.js$/, "");
    const { raw, gzip } = measureFile(path.join(CONTROLS_DIR, file));
    return { name, file: `controls/${file}`, raw, gzip };
  });

const allControlsCombined = Buffer.concat(
  controls.map((c) => readFileSync(path.join(DIST, c.file))),
);
const totalJsCombined = Buffer.concat([engineCombined, allControlsCombined]);
const totalJs = {
  raw: totalJsCombined.length,
  gzip: gzipSync(totalJsCombined, { level: 9 }).length,
};

const report = {
  engine: { raw: engineRaw, gzip: engineGzip },
  styles: stylesSize,
  totalJs,
  controls,
};

const jsonFlag = process.argv.includes("--json");
const outIndex = process.argv.indexOf("--out");
if (outIndex !== -1 && process.argv[outIndex + 1]) {
  writeFileSync(process.argv[outIndex + 1], `${JSON.stringify(report, null, 2)}\n`);
}

if (jsonFlag) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const kb = (n) => `${(n / 1024).toFixed(2)} kB`;
  console.log(`@tact-kit/motion bundle sizes (compiled ESM, gzip level 9):`);
  console.log(`  Shared engine : ${kb(engineGzip).padStart(8)} gzip (${kb(engineRaw)} raw)`);
  console.log(`  Styles (CSS)  : ${kb(stylesSize.gzip).padStart(8)} gzip (${kb(stylesSize.raw)} raw)`);
  console.log(`  All JS total  : ${kb(totalJs.gzip).padStart(8)} gzip (${kb(totalJs.raw)} raw)`);
  console.log("");
  console.log("  Per-control JS (excluding shared engine):");
  for (const c of controls) {
    console.log(`    ${c.name.padEnd(20)} ${kb(c.gzip).padStart(8)} gzip (${kb(c.raw)} raw)`);
  }
}
