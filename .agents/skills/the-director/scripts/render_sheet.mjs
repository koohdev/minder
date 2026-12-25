// Builds an ~800 px review contact sheet and a seamless-loop strip (last N + first M frames) via ffmpeg.
// Zero npm dependencies; uses spawnSync argument arrays (safe on Windows PowerShell).
//
// Usage:
//   node <skill>/scripts/render_sheet.mjs --input=out/master.mp4 [--out=out/review] [--cols=4] [--rows=4] [--width=800] [--loop-tail=12] [--loop-head=6] [--only=both|sheet|loop] [--dry-run]
import { spawnSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fb = null) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fb;
};

if (flag("help") || args.includes("-h")) {
  console.log(
    `render_sheet.mjs --input=<video.mp4> [options]\n` +
      `  --out=<dir>         Output directory (default: out/review)\n` +
      `  --cols=4            Contact-sheet columns (default: 4)\n` +
      `  --rows=4            Contact-sheet rows (default: 4)\n` +
      `  --width=800         Approx total sheet width in px (default: 800)\n` +
      `  --loop-tail=12      Trailing frames included in loop strip (default: 12)\n` +
      `  --loop-head=6       Leading frames included in loop strip (default: 6)\n` +
      `  --only=both|sheet|loop  (default: both)\n` +
      `  --dry-run           Print ffmpeg commands without running`
  );
  process.exit(0);
}

const INPUT = opt("input") ?? opt("video");
if (!INPUT) {
  console.error("Error: --input=<video.mp4> (or --video=<video.mp4>) is required.");
  process.exit(1);
}

const inputPath = resolve(INPUT);
const outDir = resolve(opt("out", "out/review"));
const COLS = Math.max(1, Number(opt("cols", "4")));
const ROWS = Math.max(1, Number(opt("rows", "4")));
const WIDTH = Math.max(240, Number(opt("width", "800")));
const TAIL = Math.max(1, Number(opt("loop-tail", "12")));
const HEAD = Math.max(1, Number(opt("loop-head", "6")));
const ONLY = opt("only", "both");
const DRY = flag("dry-run");

function probeFrameCount(video) {
  const res = spawnSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-count_packets",
      "-show_entries",
      "stream=nb_read_packets",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      video,
    ],
    { encoding: "utf8" }
  );
  if (res.error || res.status !== 0) {
    throw new Error(`ffprobe failed: ${res.error?.message || res.stderr.trim()}`);
  }
  const n = Number.parseInt(res.stdout.trim(), 10);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`Could not determine frame count from "${res.stdout.trim()}"`);
  }
  return n;
}

function runFfmpeg(ffArgs, label) {
  console.log(`> ${label}: ffmpeg ${ffArgs.join(" ")}`);
  if (DRY) return;
  const res = spawnSync("ffmpeg", ffArgs, { encoding: "utf8" });
  if (res.error || res.status !== 0) {
    console.error(`FAILED ${label}:\n${res.stderr || res.error?.message}`);
    process.exit(1);
  }
  console.log(`ok  ${label}`);
}

const totalFrames = DRY ? 180 : probeFrameCount(inputPath);
if (!DRY) await mkdir(outDir, { recursive: true });

if (ONLY === "both" || ONLY === "sheet") {
  const slots = COLS * ROWS;
  const step = Math.max(1, Math.floor(totalFrames / slots));
  const cellW = Math.max(80, Math.floor(WIDTH / COLS));
  const sheetPath = join(outDir, "contact_sheet.png");
  const expr = `select='not(mod(n\\,${step}))',scale=${cellW}:-2,tile=${COLS}x${ROWS}`;
  runFfmpeg(
    ["-y", "-i", inputPath, "-vf", expr, "-frames:v", "1", "-update", "1", sheetPath],
    `contact sheet (${totalFrames} frames, step=${step}) -> ${sheetPath}`
  );
}

if (ONLY === "both" || ONLY === "loop") {
  const tailStart = Math.max(0, totalFrames - TAIL);
  const loopTailCount = totalFrames - tailStart;
  const loopHeadCount = Math.min(totalFrames, HEAD);
  const loopTotal = loopTailCount + loopHeadCount;
  const loopCols = Math.min(6, loopTotal);
  const loopRows = Math.ceil(loopTotal / loopCols);
  const cellW = Math.max(80, Math.floor(WIDTH / loopCols));
  const loopPath = join(outDir, "loop_strip.png");
  const filterComplex =
    `[0:v]split=2[vt][vh];` +
    `[vt]trim=start_frame=${tailStart},setpts=PTS-STARTPTS[t];` +
    `[vh]trim=end_frame=${loopHeadCount},setpts=PTS-STARTPTS[h];` +
    `[t][h]concat=n=2:v=1:a=0,scale=${cellW}:-2,tile=${loopCols}x${loopRows}[out]`;
  runFfmpeg(
    ["-y", "-i", inputPath, "-filter_complex", filterComplex, "-map", "[out]", "-frames:v", "1", "-update", "1", loopPath],
    `loop strip (last ${loopTailCount} -> first ${loopHeadCount} frames) -> ${loopPath}`
  );
}
