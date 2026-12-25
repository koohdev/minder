// Windows PowerShell-safe Remotion render wrapper with cost probe, chunk warm-up trim,
// log redirection (prints errors/warnings + last 5 lines only), and optional audio mux.
//
// Usage:
//   Probe cost + 1 still:
//     node <skill>/scripts/render_short.mjs --entry=shorts/<name>/index.ts --mode=probe --total-frames=1800
//   Master / captions / both (sequential, never parallel):
//     node <skill>/scripts/render_short.mjs --entry=shorts/<name>/index.ts --mode=master --gl=angle
//     node <skill>/scripts/render_short.mjs --entry=shorts/<name>/index.ts --mode=both --gl=swangle --mux=public/audio/mix.mp3
//   Chunked render (starts each chunk 5 frames early & trims warm-up frames with ffmpeg):
//     node <skill>/scripts/render_short.mjs --entry=shorts/<name>/index.ts --mode=master --total-frames=1800 --chunk-size=600
import { spawnSync } from "node:child_process";
import { mkdir, open, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fb = null) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fb;
};

if (flag("help") || args.includes("-h")) {
  console.log(
    `render_short.mjs --entry=shorts/<name>/index.ts [options]\n` +
      `  --mode=probe|master|captions|both   (default: probe)\n` +
      `  --comp-master=MainVideo             (default: MainVideo)\n` +
      `  --comp-captions=MainVideoCaptions   (default: MainVideoCaptions)\n` +
      `  --out=out                           (default: out)\n` +
      `  --log=logs/render.log               (default: logs/render.log)\n` +
      `  --gl=angle|swangle                  (default: angle; swangle forces concurrency=1)\n` +
      `  --concurrency=N                     (default: 2 for angle, 1 for swangle)\n` +
      `  --crf=16                            (default: 16)\n` +
      `  --timeout=120000                    (default: 120000)\n` +
      `  --props=<path-or-json>              (optional Remotion --props)\n` +
      `  --frames=0-90                       (optional targeted range for fast patch render)\n` +
      `  --total-frames=N                    (needed for probe estimate or --chunk-size)\n` +
      `  --chunk-size=N                      (split render, 5 warm-up frames trimmed per chunk)\n` +
      `  --probe-frame=60                    (frame used for probe still, default: 60)\n` +
      `  --mux=<audio-file>                  (ffmpeg -map 0:v:0 -map 1:a:0 re-mux after master)\n` +
      `  --dry-run                           (print commands without executing)`
  );
  process.exit(0);
}

let ENTRY = opt("entry");
if (!ENTRY) {
  try {
    const shortsDir = resolve("shorts");
    const entries = await readdir(shortsDir, { withFileTypes: true });
    const hits = [];
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const cand = join("shorts", e.name, "index.ts");
      try {
        await stat(resolve(cand));
        hits.push(cand);
      } catch {}
    }
    if (hits.length === 1) ENTRY = hits[0];
  } catch {}
}
if (!ENTRY) {
  console.error("Error: --entry=shorts/<name>/index.ts is required (auto-detect works when exactly one shorts/*/index.ts exists).");
  process.exit(1);
}

const MODE = opt("mode", "probe");
const COMP_MASTER = opt("comp-master", "MainVideo");
const COMP_CAPTIONS = opt("comp-captions", "MainVideoCaptions");
const OUT_DIR = resolve(opt("out", "out"));
const LOG_FILE = resolve(opt("log", "logs/render.log"));
const GL = opt("gl", "angle");
const CONC = opt("concurrency", GL === "swangle" ? "1" : "2");
const CRF = opt("crf", "16");
const TIMEOUT = opt("timeout", "120000");
const PROPS = opt("props");
const FRAMES = opt("frames");
const TOTAL_FRAMES = opt("total-frames") ? Number(opt("total-frames")) : null;
const CHUNK_SIZE = opt("chunk-size") ? Number(opt("chunk-size")) : null;
const PROBE_FRAME = opt("probe-frame", "60");
const MUX_AUDIO = opt("mux");
const DRY = flag("dry-run");
const WARMUP = 5;
const SAFETY_FACTOR = 1.3;

const NPX = process.platform === "win32" ? "npx.cmd" : "npx";

async function runLogged(cmd, cmdArgs, label) {
  console.log(`> ${label}: ${cmd} ${cmdArgs.join(" ")}`);
  if (DRY) return { ok: true, elapsedMs: 0 };

  await mkdir(resolve(LOG_FILE, ".."), { recursive: true });
  const t0 = Date.now();
  const res = spawnSync(cmd, cmdArgs, {
    encoding: "utf8",
    shell: process.platform === "win32" && cmd.endsWith(".cmd"),
    maxBuffer: 32 * 1024 * 1024,
  });
  const elapsedMs = Date.now() - t0;
  const combined = `${res.stdout || ""}\n${res.stderr || ""}`;
  const fh = await open(LOG_FILE, "a");
  try {
    await fh.write(`\n=== ${label} (${new Date().toISOString()}) ===\n${combined}\n`);
  } finally {
    await fh.close();
  }

  const lines = combined.split(/\r?\n/).filter(Boolean);
  const flagged = lines.filter((l) => /\b(error|err|warn|warning|failed|timeout|exception)\b/i.test(l));
  const tail = lines.slice(-5);
  if (flagged.length > 0) {
    console.log("  flagged lines:");
    for (const l of flagged.slice(-15)) console.log(`    ${l}`);
  }
  for (const l of tail) console.log(`  ${l}`);

  if (res.error || res.status !== 0) {
    console.error(`FAILED ${label} (exit=${res.status ?? res.error?.message}). Full log: ${LOG_FILE}`);
    return { ok: false, elapsedMs };
  }
  console.log(`ok  ${label} (${(elapsedMs / 1000).toFixed(1)}s)`);
  return { ok: true, elapsedMs };
}

function commonFlags() {
  const f = [`--gl=${GL}`, `--timeout=${TIMEOUT}`];
  if (PROPS) f.push(`--props=${PROPS}`);
  return f;
}

async function renderComposition(compId, outputPath) {
  await mkdir(OUT_DIR, { recursive: true });
  if (!CHUNK_SIZE || !TOTAL_FRAMES || FRAMES) {
    const rArgs = [
      "remotion",
      "render",
      ENTRY,
      compId,
      outputPath,
      `--crf=${CRF}`,
      `--concurrency=${CONC}`,
      ...commonFlags(),
    ];
    if (FRAMES) rArgs.push(`--frames=${FRAMES}`);
    return (await runLogged(NPX, rArgs, `render ${compId}`)).ok;
  }

  const tmpDir = join(OUT_DIR, `_chunks_${compId}`);
  if (!DRY) await mkdir(tmpDir, { recursive: true });
  console.log("  note: chunked concat strips audio per chunk to avoid AAC splice clicks; pass --mux=<audio> for final audio.");
  const trimmedPaths = [];
  for (let start = 0; start < TOTAL_FRAMES; start += CHUNK_SIZE) {
    const end = Math.min(TOTAL_FRAMES - 1, start + CHUNK_SIZE - 1);
    const renderStart = start === 0 ? 0 : Math.max(0, start - WARMUP);
    const trimFrames = start - renderStart;
    const rawChunk = join(tmpDir, `raw_${start}_${end}.mp4`);
    const trimChunk = join(tmpDir, `chunk_${start}_${end}.mp4`);

    const ok1 = await runLogged(
      NPX,
      [
        "remotion",
        "render",
        ENTRY,
        compId,
        rawChunk,
        `--frames=${renderStart}-${end}`,
        `--crf=${CRF}`,
        `--concurrency=${CONC}`,
        ...commonFlags(),
      ],
      `chunk ${start}-${end} (warmup ${trimFrames})`
    );
    if (!ok1.ok) return false;

    const ffArgs =
      trimFrames > 0
        ? [
            "-y",
            "-i",
            rawChunk,
            "-vf",
            `select='gte(n\\,${trimFrames})',setpts=PTS-STARTPTS`,
            "-c:v",
            "libx264",
            "-crf",
            CRF,
            "-an",
            trimChunk,
          ]
        : ["-y", "-i", rawChunk, "-c:v", "copy", "-an", trimChunk];
    const ok2 = await runLogged("ffmpeg", ffArgs, `prep chunk ${start}-${end} (trim ${trimFrames}, video-only)`);
    if (!ok2.ok) return false;
    trimmedPaths.push(trimChunk);
  }

  const listPath = join(tmpDir, "concat.txt");
  if (!DRY) {
    const content = trimmedPaths.map((p) => `file '${p.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n");
    await writeFile(listPath, content, "utf8");
  }
  const okCat = await runLogged(
    "ffmpeg",
    ["-y", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", outputPath],
    `concat ${compId}`
  );
  if (okCat.ok && !DRY) {
    await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
  return okCat.ok;
}

if (!["probe", "master", "captions", "both"].includes(MODE)) {
  console.error(`Unknown --mode=${MODE}. Expected probe|master|captions|both.`);
  process.exit(1);
}

if (!DRY) await mkdir(OUT_DIR, { recursive: true });

if (MODE === "probe") {
  const stillPath = join(OUT_DIR, `probe_frame${PROBE_FRAME}.png`);
  const probeMp4 = join(OUT_DIR, "probe_10f.mp4");
  const sRes = await runLogged(
    NPX,
    ["remotion", "still", ENTRY, COMP_MASTER, stillPath, `--frame=${PROBE_FRAME}`, "--scale=0.5", ...commonFlags()],
    `probe still f${PROBE_FRAME}`
  );
  if (!sRes.ok) process.exit(1);

  const pRes = await runLogged(
    NPX,
    [
      "remotion",
      "render",
      ENTRY,
      COMP_MASTER,
      probeMp4,
      "--frames=0-9",
      "--scale=0.5",
      `--concurrency=${CONC}`,
      ...commonFlags(),
    ],
    "probe 10 frames"
  );
  if (!pRes.ok) process.exit(1);
  if (TOTAL_FRAMES && !DRY) {
    const estSec = ((pRes.elapsedMs / 1000) * (TOTAL_FRAMES / 10) * SAFETY_FACTOR).toFixed(0);
    console.log(
      `Estimate for ${TOTAL_FRAMES} frames (x${SAFETY_FACTOR} safety factor, scale 0.5 baseline): ~${estSec}s (full-res may take longer).`
    );
  }
  process.exit(0);
}

if (MODE === "master" || MODE === "both") {
  const masterPath = join(OUT_DIR, "master.mp4");
  if (!(await renderComposition(COMP_MASTER, masterPath))) process.exit(1);
  if (MUX_AUDIO) {
    const muxedPath = join(OUT_DIR, "final.mp4");
    const mRes = await runLogged(
      "ffmpeg",
      [
        "-y",
        "-i",
        masterPath,
        "-i",
        resolve(MUX_AUDIO),
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-shortest",
        "-movflags",
        "+faststart",
        muxedPath,
      ],
      "ffmpeg audio mux"
    );
    if (!mRes.ok) process.exit(1);
  }
}

if (MODE === "captions" || MODE === "both") {
  const ccPath = join(OUT_DIR, "master_captions.mp4");
  if (!(await renderComposition(COMP_CAPTIONS, ccPath))) process.exit(1);
}
