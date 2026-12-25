// Zero-dependency validator for `the-director` skill and short projects.
//
// Usage:
//   Skill self-check:
//     node <skill>/scripts/director_check.mjs --self-check [--sync-mirrors] [--forbid=token1,token2]
//   Project pre-flight:
//     node <skill>/scripts/director_check.mjs --dir=shorts/<name> [--audio=public/audio/voice.mp3] [--expected-ms=60000] [--catalog=studio/src/catalog.ts] [--out=out]
//     node <skill>/scripts/director_check.mjs --manifest=shots.json [--audio=...] [--catalog=...]
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, readFile, readdir, stat } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
};

if (flag("help") || args.includes("-h")) {
  console.log(
    `director_check.mjs — validate skill integrity or a short project's manifest/assets/audio\n` +
      `Skill mode:\n` +
      `  --self-check            Verify markdown links, SKILL.md frontmatter <=1000 chars, styleProfile mirror SHA-256\n` +
      `  --sync-mirrors          Copy canonical assets/style/styleProfile.ts -> assets/studio/src/styleProfile.ts\n` +
      `  --forbid=a,b            Fail if any listed token appears in skill docs/code\n` +
      `Project mode:\n` +
      `  --dir=shorts/<name>     Folder containing PRODUCTION.md (with <!-- shot-manifest --> JSON) or shots.json\n` +
      `  --manifest=<path>       Explicit JSON manifest or markdown file path (alias: --plan)\n` +
      `  --audio=<path>          Compare manifest durationMs sum against ffprobe audio duration\n` +
      `  --expected-ms=<num>     Compare manifest durationMs sum against exact integer ms\n` +
      `  --catalog=<path>        Cross-check asset IDs, locationId, and sfxCues against Studio catalog.ts\n` +
      `  --projects=<dir>        Validate every *.json movie file in studio/projects/ (IDs, fps, shots, catalog refs)\n` +
      `  --out=<dir>             Fail if stray .ts/.tsx files sit inside out/ (breaks tsc)`
  );
  process.exit(0);
}

const SKILL_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];
const err = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

async function sha256(filePath) {
  const buf = await readFile(filePath);
  return createHash("sha256").update(buf).digest("hex");
}

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function checkStyleMirror(sync) {
  const canonical = join(SKILL_DIR, "assets", "style", "styleProfile.ts");
  const mirror = join(SKILL_DIR, "assets", "studio", "src", "styleProfile.ts");
  if (!(await exists(canonical)) || !(await exists(mirror))) {
    err("Missing styleProfile.ts canonical or studio mirror.");
    return;
  }
  if (sync) {
    await copyFile(canonical, mirror);
    console.log("Synced mirror: assets/style/styleProfile.ts -> assets/studio/src/styleProfile.ts");
  }
  const [h1, h2] = await Promise.all([sha256(canonical), sha256(mirror)]);
  if (h1 !== h2) {
    err(
      `styleProfile.ts mirror drift detected! canonical=${h1.slice(0, 12)} studio=${h2.slice(0, 12)}. Re-run with --sync-mirrors.`
    );
  } else {
    console.log(`ok  styleProfile mirror SHA-256 ${h1.slice(0, 12)}`);
  }
}

async function walkFiles(dir, skipDirs = new Set(["node_modules", "dist", "vendor", ".git"])) {
  const out = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    if (skipDirs.has(e.name)) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walkFiles(full, skipDirs)));
    else out.push(full);
  }
  return out;
}

async function runSelfCheck() {
  await checkStyleMirror(flag("sync-mirrors"));

  // 1. Frontmatter description length check
  const skillMd = await readFile(join(SKILL_DIR, "SKILL.md"), "utf8");
  const fmMatch = skillMd.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fmMatch) {
    err("SKILL.md missing YAML frontmatter.");
  } else {
    const descMatch = fmMatch[1].match(/^description:\s*(.+)$/m);
    if (!descMatch) {
      err("SKILL.md frontmatter missing description.");
    } else {
      const desc = descMatch[1].trim().replace(/^["']|["']$/g, "");
      if (desc.length > 1000) {
        err(`SKILL.md description is ${desc.length} chars (must be <= 1000).`);
      } else {
        console.log(`ok  SKILL.md description (${desc.length} chars)`);
      }
    }
  }

  // 2. Check markdown relative links & obvious skill-internal backticked paths
  const mdFiles = [
    join(SKILL_DIR, "SKILL.md"),
    join(SKILL_DIR, "NOTICE.md"),
    join(SKILL_DIR, "assets", "templates", "PRODUCTION.md"),
    ...(await walkFiles(join(SKILL_DIR, "references"))).filter((f) => f.endsWith(".md")),
  ];
  const checkedPaths = new Set();
  for (const md of mdFiles) {
    const text = await readFile(md, "utf8");
    const relDir = dirname(md);
    // Standard markdown links [label](target)
    for (const m of text.matchAll(/\[[^\]]+\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
      const raw = m[1].trim();
      if (/^(https?:|mailto:|file:|#)/.test(raw)) continue;
      const cand = resolve(relDir, raw);
      checkedPaths.add(cand);
      if (!(await exists(cand))) err(`Broken markdown link in ${md}: ${raw}`);
    }
    // Backticked skill-root paths (references/*, assets/*, scripts/*)
    for (const m of text.matchAll(/`((?:references|assets|scripts)\/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+)`/g)) {
      const raw = m[1];
      if (raw.includes("<") || raw.includes("*")) continue;
      const cand = resolve(SKILL_DIR, raw);
      checkedPaths.add(cand);
      if (!(await exists(cand))) err(`Missing skill path referenced in ${md}: ${raw}`);
    }
  }
  console.log(`ok  checked ${checkedPaths.size} skill-relative path refs`);

  // 3. Optional forbidden-token leak check
  const forbidRaw = opt("forbid");
  if (forbidRaw) {
    const tokens = forbidRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const files = await walkFiles(SKILL_DIR);
    for (const f of files) {
      if (!/\.(md|ts|tsx|js|mjs|json|css|html)$/i.test(f)) continue;
      const text = await readFile(f, "utf8");
      for (const tok of tokens) {
        if (text.toLowerCase().includes(tok.toLowerCase())) {
          err(`Forbidden token "${tok}" found in ${f}`);
        }
      }
    }
  }
}

function extractManifest(rawText, filePath) {
  if (extname(filePath).toLowerCase() === ".json") {
    return JSON.parse(rawText);
  }
  const markerIdx = rawText.indexOf("<!-- shot-manifest -->");
  const slice = markerIdx >= 0 ? rawText.slice(markerIdx) : rawText;
  const block = slice.match(/```json\s*([\s\S]*?)```/i);
  if (!block) return null;
  return JSON.parse(block[1]);
}

function probeAudioMs(audioPath) {
  const res = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", audioPath],
    { encoding: "utf8" }
  );
  if (res.error || res.status !== 0) {
    warn(`ffprobe unavailable or failed for ${audioPath}: ${res.error?.message || res.stderr.trim()}`);
    return null;
  }
  const sec = Number.parseFloat(res.stdout.trim());
  return Number.isFinite(sec) ? Math.round(sec * 1000) : null;
}

function extractCatalogIds(catalogSource) {
  const ids = new Set();
  for (const m of catalogSource.matchAll(/\bid\s*:\s*['"]([^'"]+)['"]/g)) {
    ids.add(m[1]);
  }
  return ids;
}

async function runProjectCheck() {
  const dirArg = opt("dir");
  const manifestArg = opt("manifest") ?? opt("plan");
  let manifestPath = manifestArg ? resolve(manifestArg) : null;
  if (!manifestPath && dirArg) {
    const base = resolve(dirArg);
    const jsonCand = join(base, "shots.json");
    const mdCand = join(base, "PRODUCTION.md");
    if (await exists(jsonCand)) manifestPath = jsonCand;
    else if (await exists(mdCand)) manifestPath = mdCand;
  }
  if (!manifestPath || !(await exists(manifestPath))) {
    err("Could not find shots.json or PRODUCTION.md (pass --dir=shorts/<name> or --manifest=<path>).");
    return;
  }

  const raw = await readFile(manifestPath, "utf8");
  let parsed;
  try {
    parsed = extractManifest(raw, manifestPath);
  } catch (e) {
    err(`Invalid shot manifest JSON in ${manifestPath}: ${e.message}`);
    return;
  }
  if (!parsed) {
    warn(`No <!-- shot-manifest --> JSON block found in ${manifestPath}; skipping shot checks.`);
    return;
  }

  const shots = Array.isArray(parsed) ? parsed : parsed.shots;
  if (!Array.isArray(shots) || shots.length === 0) {
    err("Shot manifest must be a non-empty array or { shots: [...] }.");
    return;
  }

  const seenIds = new Set();
  const catalogIds = opt("catalog") && (await exists(resolve(opt("catalog"))))
    ? extractCatalogIds(await readFile(resolve(opt("catalog")), "utf8"))
    : null;
  if (opt("catalog") && !catalogIds) warn(`Catalog not found: ${opt("catalog")}`);

  let totalMs = 0;
  let prevCamKey = null;

  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    const label = s?.id || `index ${i}`;
    if (!s?.id || typeof s.id !== "string") err(`Shot ${label} missing string id.`);
    else if (seenIds.has(s.id)) err(`Duplicate shot id: "${s.id}".`);
    else seenIds.add(s.id);

    if (!Number.isFinite(s?.durationMs) || s.durationMs <= 0) {
      err(`Shot "${label}" has invalid durationMs: ${s?.durationMs}.`);
    } else {
      totalMs += s.durationMs;
    }

    if (s?.locationId && !s.locationId.startsWith("loc_")) {
      warn(`Shot "${label}" locationId "${s.locationId}" does not start with "loc_".`);
    }
    if (catalogIds && s?.locationId && !catalogIds.has(s.locationId)) {
      err(`Shot "${label}" locationId "${s.locationId}" missing from catalog.ts.`);
    }

    if (Array.isArray(s?.assets)) {
      for (const id of s.assets) {
        if (!/^(prop|char|npc|loc)_/.test(id)) {
          warn(`Shot "${label}" asset "${id}" lacks standard prefix (prop_|char_|npc_|loc_).`);
        }
        if (catalogIds && !catalogIds.has(id)) {
          err(`Shot "${label}" asset "${id}" missing from catalog.ts.`);
        }
      }
    }

    if (Array.isArray(s?.sfxCues)) {
      for (const cue of s.sfxCues) {
        if (catalogIds && cue?.id && !catalogIds.has(cue.id)) {
          err(`Shot "${label}" sfxCue "${cue.id}" missing from catalog.ts.`);
        }
        if (Number.isFinite(cue?.atMs) && (cue.atMs < 0 || cue.atMs > s.durationMs)) {
          warn(`Shot "${label}" sfxCue "${cue.id}" atMs=${cue.atMs} outside [0, ${s.durationMs}].`);
        }
      }
    }

    if (s?.camera) {
      const camKey = `${s.camera.shotSize || ""}|${s.camera.angle || ""}`;
      if (prevCamKey && camKey !== "|" && camKey === prevCamKey) {
        warn(`Consecutive identical camera framing (${camKey}) at shot "${label}".`);
      }
      prevCamKey = camKey;
      if (!s.camera.motivation) {
        warn(`Shot "${label}" camera is missing "motivation".`);
      }
    }

    if (s?.vo && s.speaker === undefined) {
      warn(`Shot "${label}" has VO text without explicit speaker ("narrator" | "char_*" | null).`);
    }
  }

  console.log(`ok  parsed ${shots.length} shots, totalMs=${totalMs}`);

  const expectedArg = opt("expected-ms");
  if (expectedArg !== null) {
    const exp = Number(expectedArg);
    if (!Number.isFinite(exp)) err(`Invalid --expected-ms=${expectedArg}`);
    else if (Math.abs(totalMs - exp) > 2) {
      err(`Timing sum mismatch: manifest=${totalMs}ms vs expected=${exp}ms (delta=${totalMs - exp}ms).`);
    } else {
      console.log(`ok  manifest matches --expected-ms (${exp}ms)`);
    }
  }

  const audioArg = opt("audio");
  if (audioArg) {
    const audioPath = resolve(audioArg);
    if (!(await exists(audioPath))) err(`Audio file not found: ${audioPath}`);
    else {
      const audioMs = probeAudioMs(audioPath);
      if (audioMs !== null) {
        const delta = totalMs - audioMs;
        if (Math.abs(delta) > 50) {
          err(`Audio sync drift: manifest=${totalMs}ms vs audio=${audioMs}ms (delta=${delta}ms).`);
        } else if (Math.abs(delta) > 10) {
          warn(`Minor audio delta: manifest=${totalMs}ms vs audio=${audioMs}ms (delta=${delta}ms).`);
        } else {
          console.log(`ok  manifest matches audio (${audioMs}ms, delta=${delta}ms)`);
        }
      }
    }
  }

  // Stray .ts/.tsx inside out/ breaks tsc
  const outArg = opt("out");
  if (outArg && (await exists(resolve(outArg)))) {
    const stray = (await walkFiles(resolve(outArg))).filter((f) => /\.(ts|tsx)$/.test(f));
    if (stray.length > 0) {
      err(`Stray TS files in out/ (save drafts as .txt/.log): ${stray.join(", ")}`);
    }
  }
}

async function runProjectsCheck() {
  const dirArg = opt("projects");
  const projectsDir = resolve(dirArg);
  if (!(await exists(projectsDir))) {
    err(`Projects directory not found: ${projectsDir}`);
    return;
  }
  const catalogIds = opt("catalog") && (await exists(resolve(opt("catalog"))))
    ? extractCatalogIds(await readFile(resolve(opt("catalog")), "utf8"))
    : null;
  if (opt("catalog") && !catalogIds) warn(`Catalog not found: ${opt("catalog")}`);

  const files = (await readdir(projectsDir)).filter((f) => f.toLowerCase().endsWith(".json"));
  if (files.length === 0) {
    warn(`No *.json movie files found in ${projectsDir}`);
    return;
  }

  const seenProjectIds = new Set();
  for (const file of files) {
    const full = join(projectsDir, file);
    let doc;
    try {
      doc = JSON.parse(await readFile(full, "utf8"));
    } catch (e) {
      err(`Invalid movie JSON in ${file}: ${e.message}`);
      continue;
    }
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
      err(`Movie file ${file} must contain a JSON object.`);
      continue;
    }
    if (!doc.id || typeof doc.id !== "string") {
      err(`Movie ${file} missing string id.`);
    } else if (seenProjectIds.has(doc.id)) {
      err(`Duplicate movie id "${doc.id}" across projects directory (${file}).`);
    } else {
      seenProjectIds.add(doc.id);
    }
    if (!doc.title || typeof doc.title !== "string") {
      err(`Movie ${file} missing string title.`);
    }
    if (doc.fps !== 24 && doc.fps !== 30) {
      err(`Movie ${file} has invalid fps: ${doc.fps} (expected 24 or 30).`);
    }
    if (!Array.isArray(doc.shots) || doc.shots.length === 0) {
      err(`Movie ${file} must have a non-empty shots array.`);
      continue;
    }
    const actorUids = new Set(Array.isArray(doc.actors) ? doc.actors.map((a) => a?.uid).filter(Boolean) : []);
    if (Array.isArray(doc.props)) {
      for (const p of doc.props) {
        if (!p?.kind || typeof p.kind !== "string") {
          err(`Movie ${file} has prop missing kind.`);
        } else if (catalogIds && !catalogIds.has(p.kind)) {
          err(`Movie ${file} prop kind "${p.kind}" missing from catalog.ts.`);
        }
      }
    }
    const seenShotIds = new Set();
    for (let i = 0; i < doc.shots.length; i++) {
      const s = doc.shots[i];
      const label = s?.id || `index ${i}`;
      if (!s?.id || typeof s.id !== "string") err(`Movie ${file} shot ${label} missing string id.`);
      else if (seenShotIds.has(s.id)) err(`Movie ${file} has duplicate shot id "${s.id}".`);
      else seenShotIds.add(s.id);

      if (!Number.isFinite(s?.durationMs) || s.durationMs <= 0) {
        err(`Movie ${file} shot "${label}" has invalid durationMs: ${s?.durationMs}.`);
      }
      if (catalogIds && s?.locationId && !catalogIds.has(s.locationId)) {
        err(`Movie ${file} shot "${label}" locationId "${s.locationId}" missing from catalog.ts.`);
      }
      if (s?.actorOverrides && typeof s.actorOverrides === "object") {
        for (const uid of Object.keys(s.actorOverrides)) {
          if (!actorUids.has(uid)) {
            warn(`Movie ${file} shot "${label}" actorOverrides references unknown actor uid "${uid}".`);
          }
        }
      }
    }
    console.log(`ok  movie ${file} (${doc.title}, ${doc.shots.length} shots, ${doc.fps}fps)`);
  }
}

if (flag("self-check") || flag("sync-mirrors")) {
  await runSelfCheck();
}
if (opt("dir") || opt("manifest") || opt("plan")) {
  await runProjectCheck();
}
if (opt("projects")) {
  await runProjectsCheck();
}
if (!flag("self-check") && !flag("sync-mirrors") && !opt("dir") && !opt("manifest") && !opt("plan") && !opt("projects")) {
  console.error("Specify --self-check, --projects=<dir>, or --dir=shorts/<name> / --manifest=<path>. Run --help for usage.");
  process.exit(1);
}

for (const w of warnings) console.warn(`WARN  ${w}`);
for (const e of errors) console.error(`FAIL  ${e}`);
console.log(`Summary: ${errors.length} error(s), ${warnings.length} warning(s).`);
process.exit(errors.length ? 1 : 0);
