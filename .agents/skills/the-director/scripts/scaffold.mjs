// Scaffolds a new short project from the-director skill assets with clean import paths.
// Zero npm dependencies; refuses to overwrite existing files unless --force is passed.
//
// Usage:
//   node <skill>/scripts/scaffold.mjs --name=my_short --target=. [--with-sea] [--with-fire] [--with-camp] [--with-studio] [--dry-run] [--force]
//
// Default layout created under <target>:
//   src/style/styleProfile.ts          (canonical StyleProfile contract)
//   shorts/<name>/PRODUCTION.md        (filled template header)
//   shorts/<name>/RULES.md             (numbered feedback log starter)
//   shorts/<name>/index.ts, Root.tsx, VideoTemplate.tsx, timeline.ts, stage.css
// Optional:
//   --with-sea     -> src/fx/sea.ts
//   --with-fire    -> src/fx/{noiseGlsl,fireGlsl,fireEmitters}.ts
//   --with-camp    -> src/fx/{noiseGlsl,fireGlsl,fireEmitters,campGlsl,campEmitters}.ts
//   --with-studio       -> studio/ (copies assets/studio/ excluding node_modules & dist)
//   --with-cartoon-kit  -> kit/, checkers/, audio/ (+ kit/LICENSE & kit/LICENSE-mr-omi) verbatim 1:1
//   --with-pirate-ship  -> examples/pirate_ship/ (+ implies --with-cartoon-kit so ../../kit/ imports work)
//   --with-char         -> src/character/characterTemplate.ts
//   --with-camera       -> src/camera/cameraMoves.ts
//   --with-scene        -> src/scene/{assetContracts,realismHelpers}.ts
//   --flat-style        -> copies styleProfile.ts into shorts/<name>/styleProfile.ts and rewrites imports to ./styleProfile
import { cp, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
};

if (flag("help") || args.includes("-h")) {
  console.log(
    `scaffold.mjs --name=<short> [--target=.] [options]\n` +
      `Options:\n` +
      `  --name=<slug>    Short folder name under shorts/ (required)\n` +
      `  --target=<dir>   Project root directory (alias: --out, default: cwd)\n` +
      `  --flat-style     Place styleProfile.ts beside Root.tsx instead of src/style/\n` +
      `  --with-sea       Copy procedural Sea water shader -> src/fx/sea.ts\n` +
      `  --with-fire      Copy noiseGlsl + fireGlsl + fireEmitters -> src/fx/\n` +
      `  --with-camp      Copy hearth/snow shaders (+ required fireEmitters/noiseGlsl) -> src/fx/\n` +
      `  --with-char      Copy characterTemplate.ts -> src/character/\n` +
      `  --with-camera    Copy cameraMoves.ts -> src/camera/\n` +
      `  --with-scene         Copy assetContracts.ts + realismHelpers.ts -> src/scene/\n` +
      `  --with-studio        Copy Object Studio previewer -> studio/\n` +
      `  --with-cartoon-kit   Copy 1:1 cartoon-shorts-kit -> kit/, checkers/, audio/ (+ LICENSE files in kit/)\n` +
      `  --with-pirate-ship   Copy 1:1 pirate_ship example -> examples/pirate_ship/ (implies --with-cartoon-kit)\n` +
      `  --dry-run            Print planned writes without modifying disk\n` +
      `  --force              Overwrite existing files`
  );
  process.exit(0);
}

const rawName = opt("name");
if (!rawName || !/^[a-z0-9][a-z0-9_-]*$/i.test(rawName)) {
  console.error("Error: provide a valid --name=<slug> (letters, digits, _, -).");
  process.exit(1);
}

const SKILL_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = resolve(opt("target") ?? opt("out") ?? process.cwd());
const SHORT_DIR = join(TARGET, "shorts", rawName);
const DRY = flag("dry-run");
const FORCE = flag("force");
const FLAT_STYLE = flag("flat-style");

const exists = async (p) => {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
};

let created = 0;
let skipped = 0;

async function writeText(dest, content) {
  if (!FORCE && (await exists(dest))) {
    console.log(`skip (exists)  ${dest}`);
    skipped++;
    return;
  }
  if (DRY) {
    console.log(`[dry-run] write  ${dest}`);
    created++;
    return;
  }
  await mkdir(dirname(dest), { recursive: true });
  await writeFile(dest, content, "utf8");
  console.log(`write  ${dest}`);
  created++;
}

async function copyFileSafe(src, dest, transform) {
  if (!FORCE && (await exists(dest))) {
    console.log(`skip (exists)  ${dest}`);
    skipped++;
    return;
  }
  if (DRY) {
    console.log(`[dry-run] copy   ${dest}`);
    created++;
    return;
  }
  await mkdir(dirname(dest), { recursive: true });
  if (transform) {
    const text = await readFile(src, "utf8");
    await writeFile(dest, transform(text), "utf8");
  } else {
    await cp(src, dest);
  }
  console.log(`copy   ${dest}`);
  created++;
}

// 1. StyleProfile
const styleSrc = join(SKILL_DIR, "assets", "style", "styleProfile.ts");
const styleDest = FLAT_STYLE
  ? join(SHORT_DIR, "styleProfile.ts")
  : join(TARGET, "src", "style", "styleProfile.ts");
await copyFileSafe(styleSrc, styleDest);

// 2. Remotion starter files
const remotionSrcDir = join(SKILL_DIR, "assets", "remotion");
const remotionFiles = await readdir(remotionSrcDir);
for (const file of remotionFiles) {
  const src = join(remotionSrcDir, file);
  const dest = join(SHORT_DIR, file);
  const rewrite =
    FLAT_STYLE && (file.endsWith(".ts") || file.endsWith(".tsx"))
      ? (text) => text.replaceAll("../../src/style/styleProfile", "./styleProfile")
      : undefined;
  await copyFileSafe(src, dest, rewrite);
}

// 3. PRODUCTION.md & RULES.md
await copyFileSafe(
  join(SKILL_DIR, "assets", "templates", "PRODUCTION.md"),
  join(SHORT_DIR, "PRODUCTION.md"),
  (text) => text.replaceAll("<name>", rawName)
);
await writeText(
  join(SHORT_DIR, "RULES.md"),
  `# ${rawName} — Production Rules\n\nLog every user note as a numbered rule so fixed mistakes never return.\n\n1. Keep \`durationMs\` sum in the shot manifest matched to the exact master audio length.\n`
);

// 4. Optional FX modules
const fxDir = join(TARGET, "src", "fx");
if (flag("with-sea")) {
  await copyFileSafe(join(SKILL_DIR, "assets", "sea", "sea.ts"), join(fxDir, "sea.ts"));
}
const needFire = flag("with-fire") || flag("with-camp");
if (needFire) {
  for (const f of ["noiseGlsl.ts", "fireGlsl.ts", "fireEmitters.ts"]) {
    await copyFileSafe(join(SKILL_DIR, "assets", "glsl", f), join(fxDir, f));
  }
}
if (flag("with-camp")) {
  for (const f of ["campGlsl.ts", "campEmitters.ts"]) {
    await copyFileSafe(join(SKILL_DIR, "assets", "glsl", f), join(fxDir, f));
  }
}
if (flag("with-char")) {
  await copyFileSafe(
    join(SKILL_DIR, "assets", "character", "characterTemplate.ts"),
    join(TARGET, "src", "character", "characterTemplate.ts")
  );
}
if (flag("with-camera")) {
  await copyFileSafe(
    join(SKILL_DIR, "assets", "camera", "cameraMoves.ts"),
    join(TARGET, "src", "camera", "cameraMoves.ts")
  );
}
if (flag("with-scene")) {
  for (const f of ["assetContracts.ts", "realismHelpers.ts"]) {
    await copyFileSafe(
      join(SKILL_DIR, "assets", "scene", f),
      join(TARGET, "src", "scene", f)
    );
  }
}

async function copyDirSafe(src, dest, filter) {
  if (!FORCE && (await exists(dest))) {
    console.log(`skip (exists)  ${dest}`);
    skipped++;
    return;
  }
  if (DRY) {
    console.log(`[dry-run] copy dir  ${src} -> ${dest}`);
    created++;
    return;
  }
  await mkdir(dirname(dest), { recursive: true });
  await cp(src, dest, { recursive: true, force: FORCE, filter });
  console.log(`copy   ${dest}`);
  created++;
}

// 4b. Optional 1:1 cartoon-shorts-kit (2D card characters + painted 3D set/object toolkit + checkers + audio)
const needCartoonKit = flag("with-cartoon-kit") || flag("with-pirate-ship");
if (needCartoonKit) {
  const cskDir = join(SKILL_DIR, "assets", "cartoon-shorts-kit");
  await copyDirSafe(join(cskDir, "kit"), join(TARGET, "kit"));
  await copyFileSafe(join(cskDir, "LICENSE"), join(TARGET, "kit", "LICENSE"));
  await copyFileSafe(join(cskDir, "LICENSE-mr-omi"), join(TARGET, "kit", "LICENSE-mr-omi"));
  await copyDirSafe(join(cskDir, "checkers"), join(TARGET, "checkers"));
  await copyDirSafe(join(cskDir, "audio"), join(TARGET, "audio"));
}
if (flag("with-pirate-ship")) {
  const cskDir = join(SKILL_DIR, "assets", "cartoon-shorts-kit");
  await copyDirSafe(join(cskDir, "examples", "pirate_ship"), join(TARGET, "examples", "pirate_ship"));
}

// 5. Optional Studio previewer
if (flag("with-studio")) {
  await copyDirSafe(
    join(SKILL_DIR, "assets", "studio"),
    join(TARGET, "studio"),
    (p) => !/[\\/](node_modules|dist)([\\/]|$)/.test(p)
  );
}

console.log(`Done (${created} planned/written, ${skipped} skipped).`);
console.log(
  `Next:\n` +
    `  node ${join(SKILL_DIR, "scripts", "director_check.mjs")} --dir=${join("shorts", rawName)}\n` +
    `  node ${join(SKILL_DIR, "scripts", "render_short.mjs")} --entry=${join("shorts", rawName, "index.ts")} --mode=probe` +
    (needCartoonKit
      ? `\n  # cartoon-shorts-kit cast/objects: copy examples/pirate_ship/ to shorts/<name>/ or import ../../kit/character/build\n` +
        `  # Fetch Poly Haven CC0 skies/linen once: node ${join(SKILL_DIR, "scripts", "fetch_assets.mjs")} --out=./public\n` +
        `  # Run no-render checks: npx.cmd esbuild examples/pirate_ship/checks.ts --bundle --platform=node --outfile=out/checks.cjs --log-level=error && node out/checks.cjs`
      : "")
);
