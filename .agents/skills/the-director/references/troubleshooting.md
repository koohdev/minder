# Technical Troubleshooting & Process Gotchas

Single symptom → cause → fix table for deterministic Three.js / GLSL / Remotion production. Workflow commands live in [remotion_pipeline.md](remotion_pipeline.md).

## Environment & Rendering
| Symptom | Cause | Fix |
|---|---|---|
| Black screen or WebGL crash with no GPU | Headless Chromium lacks hardware GL | Pass `--gl=swangle` in `render_short.mjs` (automatically forces `--concurrency=1`) |
| Render stalls or times out | Heavy 1080p/60fps WebGL frames on CPU | Run `--mode=probe --total-frames=N` first (estimates `elapsed × totalFrames / 10 × 1.3` safety factor) and confirm ETA before full render |
| Disk fills up mid-render | Each Remotion bundle copies `public/` to temp | Keep only active assets in `public/`; clear old temp bundles after finishing |
| Two language/caption renders kill each other | Parallel Remotion bundles | Use `--mode=both` (runs master then captions sequentially) or overlay captions externally |
| External audio mux creates silent track | Render had no audio stream | Use `--mux=<audio>` (passes `-map 0:v:0 -map 1:a:0`) |
| `tsc` fails on scratch drafts | Stray `.ts`/`.tsx` files inside `out/` | Save drafts/logs as `.txt`/`.log`; `director_check.mjs --out=out` flags strays |
| First frame of a split batch has shifted lighting | Cold headless tab warm-up | Pass `--chunk-size=N` in `render_short.mjs` (starts 5 frames early & trims warm-up) |
| Huge terminal output eats context | Raw Remotion/ffmpeg progress spam | `render_short.mjs` appends full output to `logs/render.log` and prints flagged lines + last 5 lines |
| `fetch_assets.mjs` refuses to run or left corrupt file | Target resolved inside skill folder, or interrupted download | Pass `--out=./public` from project root; rerun with `--force` if replacing an older corrupt file (new writes use atomic `.part` + rename) |

## Shaders, Geometry & WebGL
| Symptom | Cause | Fix |
|---|---|---|
| Black squares / NaN blocks | `pow(negative/0, frac)`, zero-length `normalize()`, `smoothstep` edge inversion, or div-by-zero | Guard divisors (`max(x, 1e-4)`), use `powPos(x, e)` / `x * sqrt(max(x, 0.0) + 0.001)`, clamp `uIntensity >= 0`, use safe normalize helpers |
| Dark dashed ring floating on reflective water (`Reflector`) | `NaN` emitted by beam/atmosphere `pow()` inside the planar reflection pass | Clamp `pow(clamp(x, 0.0, 1.0), e)` in overlay shaders and guard reflection lookups (`refl.r != refl.r || ...`) falling back to sky color |
| Scattered grass/props float off jagged cliff edges | Placed from raw height field after horizontal cliff vertex displacement | Exclude steep cliff-band masks (`band > 0.03`) or evaluate placement after displacement |
| `THREE.PCFSoftShadowMap` missing or error in Studio | Removed in Three.js r187 (vendored in `assets/studio/vendor/three/`) | Use `THREE.PCFShadowMap` on r187+; check installed Three.js version before configuring `shadowMap.type` |
| Instanced fire/particles vanish randomly | Frustum culling uses base plane bounds | Set `frustumCulled = false` (handled by `createFireMesh` / `createEmberPoints` / `createSnowPoints` factories) |
| Flickering strips on floors/walls | Coplanar faces (z-fighting) | Offset decals 3–4 mm above surfaces and slabs 1 cm above floors |
| Retimed render crashes with non-finite gradient | Fractional frame index reading an array (`undefined` → `NaN`) | Wrap frame/phase array indices with `Math.floor()`; use `stepTimeByCadence()` |
| Particles shrink or bloat at `--scale=0.5` | Hardcoded `gl_PointSize` | Multiply `gl_PointSize` by `uScaleY * uPixelRatio` (pass `canvasH / sceneHeight` and `renderer.getPixelRatio()`) |
| Tailwind classes collapse inside Remotion | Remotion's webpack does not run Vite's Tailwind v4 plugin | Keep layout utilities imported via `stage.css` in `shorts/<slug>/index.ts` |
| Unrequested flickering lights | Random intensity animation | Keep scene lights steady; flicker only flames gently (~±4%) |
| GPU memory climbs across shots | Un-disposed `Sea` or instanced FX | Call `sea.dispose()` and factory handle `.dispose()` on unmount/shot teardown |

## Production & Process
| Symptom | Cause | Fix |
|---|---|---|
| `styleProfile.ts` diverges between skill & Studio | Manual edit to only one copy | Run `director_check.mjs --self-check` (and `--sync-mirrors` to copy canonical `assets/style/styleProfile.ts` → `assets/studio/src/styleProfile.ts`) |
| Asset rebuilt twice or missing from Studio | No ID ledger check | Run `director_check.mjs --plan=... --catalog=studio/src/catalog.ts` before marking anything `[NEW]` |
| New movie missing from Studio Video Editor | Created only under `shorts/<slug>/` or legacy `studio/project.json` | Save a valid `StudioProject` JSON to `studio/projects/<id>.json` (or `POST /api/projects` / **Editor → Movies → + New**) so it appears in the **Movies** list |
| Same mistake comes back after feedback | Feedback stayed only in chat | Log every note as a numbered rule in `shorts/<slug>/RULES.md` |
| Reviewer approves a broken shot | Self-reviewing without contact sheet | Generate `contact_sheet.png` via `render_sheet.mjs` and inspect fresh against `PRODUCTION.md` + `RULES.md` |
| Ending fails to loop cleanly | Last shot unaligned to `f0` | Generate `loop_strip.png` via `render_sheet.mjs` and match position, velocity, lighting, and audio tail |
| Audio drifts from visuals | Shot durations guessed separately | Keep one `<!-- shot-manifest -->` JSON block checked by `director_check.mjs --audio=...` and routed through `computeShotSegments()` |
