# Remotion Video Pipeline

Deterministic Three.js / WebGL / SVG rendering pipeline using `StyleProfile`, a unified `ShotSpec` manifest, and zero-dependency Node `.mjs` helper scripts.

## 1. Starter Files & Canonical Targets
Scaffold automatically with:
```powershell
node <skill>/scripts/scaffold.mjs --name=<slug> --out=. [--with-sea] [--with-fire] [--with-camp] [--with-char] [--with-studio] [--dry-run]
```
Copies:
- `assets/style/styleProfile.ts` → `src/style/styleProfile.ts` (use `--flat-style` to place beside `Root.tsx` and rewrite imports to `./styleProfile`).
- `assets/remotion/*` → `shorts/<slug>/`:
  - `index.ts` — imports `./stage.css` first (Remotion's webpack does **not** run Vite's Tailwind v4 plugin), then registers `RemotionRoot`.
  - `timeline.ts` — authoritative `ShotSpec` schema, cumulative-boundary `computeShotSegments(shots, fps)`, `totalDurationFrames`, `gainDbToLinear`, `gradeFilterFromStyle`, `resolveShotStyle`, and `getTransitionStyle`.
  - `Root.tsx` — declares `MainVideo` (`showCaptions: false`) and `MainVideoCaptions` (`showCaptions: true`) with `calculateMetadata` so `--props` overrides to `styleProfile` (`aspect`, `targetFps`) or `shots` dynamically update composition dimensions, FPS, and duration.
  - `VideoTemplate.tsx` — wires `StyleProfile` grading (`palette` + `lighting.exposureOffset`), per-shot `colorScript` overrides, `post.{grain,vignette,captions,captionStyle}`, transitions (`cut|crossfade|whip|match` with trailing outgoing overlap), J/L-cut `audioOffsetMs` + `sfxCues` (`sfxMap`), guarded `useDeterministicTick`, and opt-in `showSafeFrame` prop (defaults `false` on master renders so safe-zone guides never burn in).
  - `CaptionOverlay.tsx` — decoupled word-by-word / clean-subtitle overlay driven by `WordTiming[]` and `StyleProfile` (`post.captions`, `post.captionStyle`, `palette.accent`).
  - `stage.css` — standalone layout utilities (no hard-edged border vignettes).

## 2. Pre-Flight & Asset Fetch
```powershell
# Windows PowerShell: use npm.cmd / npx.cmd (--legacy-peer-deps if @babel/core conflicts)
npm.cmd install --legacy-peer-deps
npm.cmd run typecheck

# Download optional Poly Haven CC0 HDRIs/textures into ./public (atomic, retries, --dry-run/--force/--only)
node <skill>/scripts/fetch_assets.mjs --out=./public

# Validate shot manifest timing sum (vs ffprobe audio), asset/SFX IDs, stray out/*.ts, and styleProfile mirror
node <skill>/scripts/director_check.mjs --plan=shorts/<slug>/PRODUCTION.md --audio=public/audio/mix.mp3 --catalog=studio/src/catalog.ts --out=out
```
When using Studio (`--with-studio`), also register the new movie in the **Studio Video Editor** by saving a valid `StudioProject` JSON to `studio/projects/<id>.json` (or calling `POST /api/projects` / **Editor → Movies → + New**) so it appears in the **Movies** list.
To verify the skill folder itself (links, frontmatter length, `styleProfile.ts` SHA-256 mirror parity):
```powershell
node <skill>/scripts/director_check.mjs --self-check [--sync-mirrors]
```

## 3. Probe, Render & Review Sheet
`render_short.mjs` wraps `npx.cmd` on Windows, logs noisy progress to `logs/render.log` (printing only flagged lines + last 5 lines), trims 5 warm-up frames when chunking, and runs renders sequentially:

```powershell
# 1. Half-scale still + 10-frame timing probe (estimate = elapsed × totalFrames/10 × 1.3 safety factor)
node <skill>/scripts/render_short.mjs --entry=shorts/<slug>/index.ts --mode=probe --total-frames=1800 --gl=angle

# 2. Clean master + captioned variant sequentially (+ optional audio re-mux)
node <skill>/scripts/render_short.mjs --entry=shorts/<slug>/index.ts --mode=both --gl=angle --mux=public/audio/mix.mp3

# 3. No GPU / ANGLE unavailable (forces --concurrency=1)
node <skill>/scripts/render_short.mjs --entry=shorts/<slug>/index.ts --mode=master --gl=swangle

# 4. Chunked long render (auto-starts 5 frames early, trims warm-up frames, concats via ffmpeg)
node <skill>/scripts/render_short.mjs --entry=shorts/<slug>/index.ts --mode=master --total-frames=1800 --chunk-size=600

# 5. Fast revision patch (targeted frame range only)
node <skill>/scripts/render_short.mjs --entry=shorts/<slug>/index.ts --mode=master --frames=240-360 --gl=angle

# 6. Contact sheet (~800 px) + seamless-loop strip (last 12 + first 6 frames)
node <skill>/scripts/render_sheet.mjs --video=out/master.mp4 --out=out/review
```
If Chrome Headless Shell is missing, run `npx.cmd remotion browser ensure`.

## 4. Audio & Frame-Clock Rules
- Keep one `ShotSpec` array whose `durationMs` sum matches the exact master audio duration.
- `computeShotSegments()` uses cumulative boundary rounding so `sum(durationInFrames) === Math.round((totalMs / 1000) * fps)` with zero drift.
- Drive continuous previews from `audio.currentTime`; drive Remotion renders and shader `uTime` from `frame / fps` (never `clock.getElapsedTime()` or `performance.now()`).

Common render, WebGL, and process fixes live in [troubleshooting.md](troubleshooting.md).
