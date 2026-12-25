// Zero-dependency generator: converts a PRODUCTION.md (`<!-- shot-manifest -->` JSON)
// or shots.json manifest directly into a Studio Video Editor movie JSON inside studio/projects/<slug>.json.
//
// Usage:
//   node .agents/skills/the-director/scripts/scaffold_movie.mjs --plan=shorts/<slug>/PRODUCTION.md --title="My Movie" [--id=my-movie] [--fps=30] [--out=studio/projects] [--dry-run]
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
};

if (flag("help") || args.includes("-h")) {
  console.log(
    `scaffold_movie.mjs — register a PRODUCTION.md shot manifest directly in studio/projects/<id>.json\n` +
      `Options:\n` +
      `  --plan=<path>    Path to PRODUCTION.md (with <!-- shot-manifest --> JSON) or shots.json (alias: --manifest)\n` +
      `  --title=<str>    Movie title displayed in Studio Editor\n` +
      `  --id=<slug>      Optional explicit movie ID (defaults to slugified title)\n` +
      `  --fps=24|30      Frame rate (default: 30)\n` +
      `  --out=<dir>      Output projects directory (default: studio/projects)\n` +
      `  --dry-run        Print generated JSON instead of writing to disk`
  );
  process.exit(0);
}

function slugify(input) {
  return (
    String(input || "movie")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "movie"
  );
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

function mapCameraMove(rawMove) {
  const m = String(rawMove || "").toLowerCase();
  if (m.includes("pull")) return "pullBack";
  if (m.includes("orbit")) return "orbit";
  if (m.includes("pan")) return "pan";
  if (m.includes("zoom") || m.includes("hit")) return "zoomHit";
  if (m.includes("hold") || m.includes("static")) return "hold";
  return "pushIn";
}

function defaultCamForMove(move) {
  switch (move) {
    case "pullBack":
      return {
        camStart: { pos: [3.2, 2.5, 9.4], target: [0.2, 1.4, 2.0], fov: 84 },
        camEnd: { pos: [4.8, 3.6, 13.8], target: [0.2, 1.4, 1.2], fov: 87.7 },
      };
    case "orbit":
      return {
        camStart: { pos: [-3.4, 2.6, 8.8], target: [0, 1.4, 1.8], fov: 82 },
        camEnd: { pos: [3.0, 2.6, 8.8], target: [0, 1.4, 1.8], fov: 82 },
      };
    case "pan":
      return {
        camStart: { pos: [-1.5, 2.8, 10.5], target: [-1.8, 1.4, 1.5], fov: 84 },
        camEnd: { pos: [1.5, 2.8, 10.5], target: [1.8, 1.4, 1.5], fov: 84 },
      };
    case "zoomHit":
      return {
        camStart: { pos: [-4.2, 2.9, 9.8], target: [0, 1.5, 1.6], fov: 86 },
        camEnd: { pos: [-2.6, 2.3, 6.4], target: [0, 1.5, 1.6], fov: 74 },
      };
    case "hold":
      return {
        camStart: { pos: [3.4, 2.6, 10.2], target: [0, 1.4, 1.8], fov: 84 },
        camEnd: { pos: [3.4, 2.6, 10.2], target: [0, 1.4, 1.8], fov: 84 },
      };
    default:
      return {
        camStart: { pos: [4.4, 3.3, 12.6], target: [0, 1.4, 1.8], fov: 86 },
        camEnd: { pos: [2.8, 2.4, 8.6], target: [0, 1.4, 2.0], fov: 82 },
      };
  }
}

const planArg = opt("plan") ?? opt("manifest");
if (!planArg) {
  console.error("Missing --plan=<PRODUCTION.md|shots.json>. Run --help for usage.");
  process.exit(1);
}

const planPath = resolve(planArg);
const raw = await readFile(planPath, "utf8");
const parsed = extractManifest(raw, planPath);
const rawShots = Array.isArray(parsed) ? parsed : parsed?.shots;
if (!Array.isArray(rawShots) || rawShots.length === 0) {
  console.error(`No shots array found in ${planPath}.`);
  process.exit(1);
}

const inferredTitle = (() => {
  const m = raw.match(/^#\s+Production Plan\s+[—-]\s+`?([^`\r\n]+)`?/m);
  return m ? m[1].trim() : "Untitled Movie";
})();
const title = (opt("title") || inferredTitle).trim() || "Untitled Movie";
const id = slugify(opt("id") || title);
const fps = opt("fps") === "24" ? 24 : 30;
const outDir = resolve(opt("out") || "studio/projects");

const shots = rawShots.map((s, idx) => {
  const cameraMove = mapCameraMove(s?.camera?.move || s?.cameraMove);
  const { camStart, camEnd } = defaultCamForMove(cameraMove);
  const loc = s?.locationId === "loc_cartoon_open_sea" ? "loc_cartoon_open_sea" : "loc_cartoon_island_sea";
  return {
    id: typeof s?.id === "string" && s.id.trim() ? s.id.trim() : `shot_${idx + 1}`,
    act: typeof s?.act === "string" && s.act.trim() ? s.act.trim() : idx === 0 ? "hook" : idx === rawShots.length - 1 ? "payoff" : "setup",
    title: typeof s?.title === "string" && s.title.trim() ? s.title.trim() : `${idx + 1}. ${s?.camera?.shotSize || "Shot"}`,
    locationId: loc,
    mood: typeof s?.mood === "string" && s.mood.trim() ? s.mood.trim() : "GoldenHour",
    durationMs: Math.max(500, Math.round(Number(s?.durationMs) || 3500)),
    cameraMove,
    easing: cameraMove === "zoomHit" ? "snappy" : "smooth-cinematic",
    camStart: s?.camStart ?? camStart,
    camEnd: s?.camEnd ?? camEnd,
    driftAmount: 0.3,
    vo: typeof s?.vo === "string" ? s.vo : "",
    speaker: s?.speaker === undefined ? "narrator" : s.speaker,
    showCaptions: true,
    actorOverrides: {},
  };
});

const movie = {
  version: 1,
  id,
  title,
  updatedAt: new Date().toISOString(),
  fps,
  actors: [],
  props: [],
  shots,
  annotations: [],
};

if (flag("dry-run")) {
  console.log(JSON.stringify(movie, null, 2));
  process.exit(0);
}

await mkdir(outDir, { recursive: true });
const dest = join(outDir, `${id}.json`);
const tmp = `${dest}.tmp`;
await writeFile(tmp, JSON.stringify(movie, null, 2), "utf8");
await rename(tmp, dest);
console.log(`Registered movie "${title}" -> ${dest} (${shots.length} shots, ${fps}fps)`);
