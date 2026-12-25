# the-director

An end-to-end video direction, style, previewer, shader, and Remotion rendering skill. Give it a **raw idea** (it fact-checks, pitches a Script Overview, and builds a `PRODUCTION.md`) or a **finished voiceover script**, and it takes you through a locked **Visual Bible**, a packed **5-column breakdown**, reusable **character/prop/camera templates**, **Object Studio**, **Sea / GLSL shaders**, automated checks, and deterministic **Remotion** renders.

It has seven parts:
- **Director workflow** (`SKILL.md` + `references/director_workflow.md` + `assets/templates/PRODUCTION.md`): 3 modes (Full Production from idea, Pasted Script, Revision Patch), mandatory Phase 1 Visual Bible with web/image lookup, Phase 2 packed "Say Dog, See Dog" breakdown, and Asset Reuse & Scene Continuity Ledger.
- **Complete 1:1 `cartoon-shorts-kit` engine** (`assets/cartoon-shorts-kit/` + `references/styles/cartoon-shorts-kit/`): exact verbatim 2D-card character renderer (`kit/character/`: bean torso, no neck, `#321D26` plum ink, `#2E1415` ball hands, cylinder clothes, 2-bone IK skeleton with planted feet, `hats`/`hair`/`props3`, 9-shape `talk`, `faceChange`, `SiteLight`, skeleton `debug`), painted 3D object/set toolkit (`kit/`: `Builder`, `paintedWood`/`paintedMetal`/`paintedStone`, `cloth`, `Ropes`, `inkOutline`, `mountLight`/`skyBlend`, `materials`, `Sea`), `examples/pirate_ship/`, `checkers/`, and `audio/` tools.
- **Swappable `StyleProfile` system** (`assets/style/styleProfile.ts`): one built-in preset (`cartoon-shorts`, modeled on the measured look of `cartoon-shorts-kit`) plus a copy-paste template to create new styles anytime.
- **Modular reusable templates**: `characterTemplate.ts` (1 rig → N remixes + shared animations/expressions/visemes), `assetContracts.ts` (material tokens, prop remixes, `setState()`, named anchors, location moods), `realismHelpers.ts` (20-flag `FX` switches, per-subsystem PRNG, noise/FBM, Poisson disc scatter, contact-AO baking), and `cameraMoves.ts` (deterministic camera moves).
- **Object Studio previewer** (`assets/studio/`): standalone BoardUI + Three.js previewer (`Objects`, `Worlds`, `Cast`, `SFX`) with live Style Pack editing, TS/JSON export, `minY` metrics, and region-annotation AI issue reports.
- **Shaders & Remotion pipeline**: procedural Three.js `Sea` shader (`assets/sea/sea.ts`), instanced GLSL fire/hearth/embers/snow (`assets/glsl/`), and dual clean/captioned Remotion templates (`assets/remotion/`).
- **Zero-dependency helper scripts** (`scripts/`): `scaffold.mjs`, `fetch_assets.mjs`, `director_check.mjs`, `render_short.mjs`, and `render_sheet.mjs`.

## What you need
- **Node.js 18 or newer** (check with `node -v`).
- **About 1 GB free disk** if installing Remotion + Object Studio + Chrome Headless Shell (~125 MB downloaded once on first render) + optional Poly Haven assets (~20 MB core pack).
- **8 GB RAM or more** recommended. A graphics card (`--gl=angle`) makes WebGL renders much faster than CPU fallback (`--gl=swangle`).
- **Your own voice/audio** (and optional word timings): the skill does not generate voices, music, or SFX.
- **ffmpeg** on your `PATH` for audio probing (`director_check.mjs --audio`), chunk trimming/muxing (`render_short.mjs`), and contact sheets / loop strips (`render_sheet.mjs`).

## Quick start (3 steps)

### 1. Place the skill folder
Keep `the-director/` directly inside your workspace or global skills folder so `SKILL.md` sits at the top level:
- Workspace: `.agents/skills/the-director/SKILL.md`
- Global: `~/.gemini/config/skills/the-director/SKILL.md` (or your agent's equivalent skills folder)

Run the built-in self-check once to confirm links and `styleProfile.ts` mirror integrity:
```powershell
node .agents/skills/the-director/scripts/director_check.mjs --self-check
```

### 2. Scaffold a new short project
Run from your project root (PowerShell uses `npm.cmd` / `npx.cmd` if script execution policy blocks `.ps1` shims):

```powershell
# Basic Remotion + StyleProfile scaffold
node .agents/skills/the-director/scripts/scaffold.mjs --name=my_short --target=.

# Include Sea, Fire/Camp GLSL, Character template, and Object Studio
node .agents/skills/the-director/scripts/scaffold.mjs --name=my_short --target=. --with-sea --with-fire --with-camp --with-char --with-studio
```

What `scaffold.mjs` creates:
| Flag | Creates |
|---|---|
| *(default)* | `src/style/styleProfile.ts`, `shorts/<name>/{PRODUCTION.md,RULES.md,index.ts,Root.tsx,VideoTemplate.tsx,timeline.ts,stage.css}` |
| `--with-sea` | `src/fx/sea.ts` |
| `--with-fire` | `src/fx/{noiseGlsl,fireGlsl,fireEmitters}.ts` |
| `--with-camp` | `src/fx/{noiseGlsl,fireGlsl,fireEmitters,campGlsl,campEmitters}.ts` |
| `--with-char` | `src/character/characterTemplate.ts` |
| `--with-scene` | `src/scene/{assetContracts,realismHelpers}.ts` |
| `--with-cartoon-kit` | `kit/` (+ `kit/LICENSE`, `kit/LICENSE-mr-omi`), `checkers/`, `audio/` (verbatim 1:1 `cartoon-shorts-kit`) |
| `--with-pirate-ship` | `examples/pirate_ship/` (implies `--with-cartoon-kit` so `../../kit/` & `../../checkers/` resolve) |
| `--with-studio` | `studio/` (separate React 19 sub-app — **never** merge its `package.json` with a React 18 Remotion root!) |
| `--flat-style` | Puts `styleProfile.ts` inside `shorts/<name>/` and rewrites imports to `./styleProfile` |

Optional — download only the CC0 Poly Haven skies/textures your project uses:
```powershell
node .agents/skills/the-director/scripts/fetch_assets.mjs --list
node .agents/skills/the-director/scripts/fetch_assets.mjs --out=./public                              # core pack (~20 MB)
node .agents/skills/the-director/scripts/fetch_assets.mjs --out=./public --only=venice_sunset,red_brick
node .agents/skills/the-director/scripts/fetch_assets.mjs --out=./public --pack=all                   # 9 HDRIs + 20 PBR sets
```

Optional — launch Object Studio (separate sub-app):
```powershell
cd studio
npm.cmd install
npm.cmd run dev   # http://127.0.0.1:5195/
```

### 3. Direct, check, render & review
Ask your agent:
- **From an idea (Mode A):** *"Use `/the-director` to plan a 60-second short about …"* → stops at **Stop 1** (fact-check, `StyleProfile`, Script Overview), **Stop 2** (`PRODUCTION.md` + voice/audio), **Stop 3** (assets registered in Object Studio + 1 test still), and **Stop 4** (final video + pass/fail numbers).
- **From a script (Mode B):** *"Use `/the-director` on this script: …"* → Phase 1 Visual Bible + Phase 2 5-column breakdown + Reuse Ledger + `PRODUCTION.md`.
- **Small tweak (Mode C):** *"Fix … in shot 2"* → logs rule in `RULES.md`, patches scoped files, checks 1 targeted frame/range.

Core commands once built:
```powershell
# 1. Pre-flight check (manifest vs audio duration vs Studio catalog vs stray out/*.ts)
node .agents/skills/the-director/scripts/director_check.mjs --dir=shorts/my_short --audio=public/audio/voice.mp3 --catalog=studio/src/catalog.ts --out=out

# 2. Cost probe + 1 half-scale still (run BEFORE any full render)
node .agents/skills/the-director/scripts/render_short.mjs --entry=shorts/my_short/index.ts --mode=probe --total-frames=1800

# 3. Full render (clean master first, or both sequentially; use --gl=swangle if no GPU)
node .agents/skills/the-director/scripts/render_short.mjs --entry=shorts/my_short/index.ts --mode=master --gl=angle
node .agents/skills/the-director/scripts/render_short.mjs --entry=shorts/my_short/index.ts --mode=both --gl=swangle --mux=public/audio/mix.mp3

# 4. Chunked render for long videos (starts each chunk 5 frames early & trims warm-up frames)
node .agents/skills/the-director/scripts/render_short.mjs --entry=shorts/my_short/index.ts --mode=master --total-frames=1800 --chunk-size=600

# 5. Build ~800 px contact sheet + loop strip (last 12 f + first 6 f) for final review
node .agents/skills/the-director/scripts/render_sheet.mjs --input=out/master.mp4 --out=out/review
```

## Working rules
- **Reuse first:** check `PRODUCTION.md`'s Continuity Ledger and `studio/src/catalog.ts` before marking any asset `[NEW]`.
- **One Character Template, N Remixes, One Animation Library:** new characters and distinct NPCs are `createCharacterRemix()` data overrides, never bespoke rigs or duplicated animation files.
- **One system → N remixes everywhere:** parameterize props (`createPropRemix()`), swap state with `setState()` instead of `*_on`/`*_off` files, use `MaterialTokenSet`, attach to `getAnchor()`, reuse `cameraMoves.ts`, and keep one `timeline.ts` duration table.
- **Register every `[NEW]` asset in Object Studio** (`studio/src/catalog.ts`) with exact `PRODUCTION.md` IDs before wiring it into Remotion.
- **Register every new movie in the Studio Video Editor:** save each new movie/short as a `StudioProject` JSON in `studio/projects/<id>.json` (or `POST /api/projects` / **Editor → Movies → + New**) so it shows up in the Movies library UI.
- **Every user note becomes a rule** inside `shorts/<name>/RULES.md`.
- **Never self-approve:** run a fresh review pass on the ~800 px contact sheet (and loop strip for looping shorts); max 2 fix rounds per piece.

## If something goes wrong
| You see | Do this |
|---|---|
| `npm.ps1 cannot be loaded because running scripts is disabled` | Windows PowerShell: use `npm.cmd` and `npx.cmd`. |
| Black screen / WebGL error on headless Chrome | Switch `--gl=angle` to `--gl=swangle` (`render_short.mjs` forces `--concurrency=1` automatically). |
| First render hangs or browser missing | Remotion is downloading Chrome Headless Shell (~125 MB). If stuck, run `npx.cmd remotion browser ensure`. |
| `Cannot find module '../../src/style/styleProfile'` | Copy `assets/style/styleProfile.ts` to `src/style/styleProfile.ts`, or pass `--flat-style` to `scaffold.mjs`. |
| Tailwind classes collapse inside Remotion | Remotion's webpack doesn't run Vite's Tailwind v4 plugin; import layout utilities via `stage.css` in `index.ts`. |
| React peer conflict after adding Studio | Keep `studio/` as a separate sub-app (`cd studio && npm.cmd install`) — Studio uses React 19; Remotion/@R3F v8 typically uses React 18. |
| `tsc` breaks on draft files in `out/` | Save logs/drafts as `.log` or `.txt`, never `.ts`/`.tsx`. |
| Shaders show black squares or vanish | Guard `sqrt`/`pow`/divisors against zero/negative values, set `frustumCulled = false` on instanced meshes, and always pass `uSceneHeight` / `uDrift`. |
| `styleProfile.ts` mirror mismatch in `--self-check` | Edit `assets/style/styleProfile.ts` (canonical), then run `node scripts/director_check.mjs --self-check --sync-mirrors`. |

More detail in [references/troubleshooting.md](references/troubleshooting.md).

## Folder structure
```
the-director/
├── SKILL.md                  workflow entry, rules, tiered modes & reference index
├── README.md                 this file
├── NOTICE.md                 third-party CC0 asset, software & licence notices
├── scripts/
│   ├── scaffold.mjs          scaffolds a new short (+ optional FX/char/studio)
│   ├── fetch_assets.mjs      downloads verified CC0 Poly Haven HDRIs (9) & PBR textures (20)
│   ├── director_check.mjs    skill self-check & project pre-flight validator
│   ├── render_short.mjs      probe, master/captions/both, chunked trim, log piping & mux
│   └── render_sheet.mjs      ~800 px contact sheet + loop strip via ffmpeg
├── references/
│   ├── director_workflow.md  3 modes, Visual Bible, 5-col table, Reuse Ledger, 4 stops
│   ├── styles/
│   │   ├── cartoon_shorts_rules.md  measured style rules + full kit index
│   │   └── cartoon-shorts-kit/      all 9 verbatim cartoon-shorts-kit guides
│   ├── style_system.md       built-in cartoon-shorts spec + guide to create new styles
│   ├── character_template.md 1:1 kit/character/ guide + generic CharacterSpec & validator
│   ├── reusable_systems.md   props, setState(), tokens, anchors, locations, cameras, timeline, captions
│   ├── scene_realism.md      5 element groups, 20 technique-where-job entries, FX switches, giveaway audit
│   ├── studio_previewer.md   Object Studio setup, catalog.ts contract, region annotator
│   ├── sea_shader.md         Sea water shader, sun glint & golden low-sun path, foam, wakes
│   ├── glsl_effects.md       noiseGlsl, instanced fire/hearth/embers/snow & WebGL safety
│   ├── remotion_pipeline.md  setup, CLI flags, webpack CSS rule, audio sync
│   └── troubleshooting.md    symptom -> cause -> fix
└── assets/
    ├── cartoon-shorts-kit/   verbatim 1:1 kit/ (character + object/set builders), examples/pirate_ship/, checkers/, audio/, LICENSE*
    ├── templates/            PRODUCTION.md copy-ready template
    ├── style/                canonical styleProfile.ts (1 built-in: cartoon-shorts)
    ├── character/            characterTemplate.ts
    ├── camera/               cameraMoves.ts
    ├── scene/                assetContracts.ts, realismHelpers.ts
    ├── sea/                  sea.ts
    ├── examples/cartoon-shorts/island-sea/  reusable island + sea + reflected sky example
    ├── glsl/                 noiseGlsl.ts, fireGlsl.ts, fireEmitters.ts, campGlsl.ts, campEmitters.ts
    ├── remotion/             index.ts, Root.tsx, VideoTemplate.tsx, timeline.ts, CaptionOverlay.tsx, stage.css
    └── studio/               standalone BoardUI + Three.js Object Studio (src/styleProfile.ts mirror)
```

## Free assets (CC0, downloaded, not bundled)
All 29 assets (9 HDRI skies + 20 complete 1k PBR texture sets) come from **Poly Haven** (https://polyhaven.com, CC0) and are verified live via `api.polyhaven.com/files/<id>`. Run `node scripts/fetch_assets.mjs --list` to see every ID, or see [NOTICE.md](NOTICE.md) for direct Poly Haven links and saved filenames.

Core pack downloaded by default (`~20 MB`):
- **Skies (2k HDR):** `kloppenheim_06_puresky`, `rogland_moonlit_night`, `spruit_sunrise`
- **Texture (1k JPG):** `rough_linen` (`col`, `nor`, `rough`)

## Creating new styles
The skill ships with **one** built-in style (`cartoon-shorts`: `9:16`, `30 fps`, `87.7°` FOV, plum ink, `Neutral` tone mapping, sharp/no grain, word-by-word captions). Create new styles anytime either:
- **In Object Studio:** click **Save As New**, tweak controls (**Live** vs **Spec** badges), then **Copy TS** / **Copy JSON** into `Root.tsx`.
- **In code:** copy the blank template in [references/style_system.md](references/style_system.md) into `assets/style/styleProfile.ts`, then run `director_check.mjs --self-check --sync-mirrors`.

## Honest limits
- **Not a one-click video generator.** The skill structures planning, reuse, checks, and rendering; scene assets, voiceover, music, and SFX are still authored or supplied per project.
- **`assets/studio/` ships without `node_modules`** to stay lightweight; run `npm.cmd install` once inside your copied `studio/` folder.
- **No built-in voices or SFX.** Keep a clean master (`showCaptions: false`) so captions or extra languages never force re-rendering 3D/GLSL frames.
- **Cost before full renders:** always run `render_short.mjs --mode=probe` first — CPU rendering (`--gl=swangle`) is dramatically slower than GPU (`--gl=angle`).
- **Originality:** study visual craft by measuring it; never copy another channel's scripts, characters, frames, voices, or sounds.
- **Licences:** Remotion has its own commercial licence (free for individuals and small companies); see [NOTICE.md](NOTICE.md) for all third-party notices.
