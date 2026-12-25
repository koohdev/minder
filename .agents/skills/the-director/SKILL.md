---
name: the-director
description: End-to-end video direction and rendering skill for shorts and story videos. Turns an idea or script into a Visual Bible, color script, NPC roster, 5-column breakdown, Reuse Ledger, and ShotSpec JSON manifest. Bundles the complete 1:1 cartoon-shorts-kit (2D card characters with 3D IK skeleton, hats/hair/faces/props3, painted wood/cloth/rope/ink/light/sea builders, pirate_ship example, checkers, audio tools, and measured references), swappable StyleProfile packs, CharacterTemplate system, scene-realism pass, Object Studio, Sea/GLSL shaders, Remotion templates, and helper scripts. Trigger on video/short ideas, scripts, Visual Bible, B-roll, PRODUCTION.md, StyleProfile, Object Studio, 3D scene realism, cartoon-shorts cast/characters/NPCs/objects, Sea/GLSL shaders, or Remotion renders.
---

# The Director

End-to-end video direction and deterministic rendering stack, kept **strictly show-agnostic** — invent per-script designs in Phase 1 (Visual Bible) and express craft/medium through a `StyleProfile` pack.

1. **Direction & Craft** — Dual 1–3 s hook, dramatic spine, retention pacing, film grammar (blocking, eyeline, 180°, J/L-cuts), act color script, loop engineering, Visual Bible, Reuse Ledger, and `ShotSpec` manifest (`references/director_workflow.md`).
2. **`StyleProfile` SSOT** — Canonical zero-dependency contract in `assets/style/styleProfile.ts` (mirrored to `assets/studio/src/styleProfile.ts`) covering finish, outlines, lighting moods, `colorScript`, character medium, props, cadence/easing, shaders, camera, and post.
3. **1:1 `cartoon-shorts-kit` Engine (Characters, Objects, Sets, Checkers & Audio)** — Complete verbatim bundle in `assets/cartoon-shorts-kit/`: `kit/character/` (2D card characters with bean torso, irregular white head, `#321D26` plum ink, `#2E1415` ball hands, cylinder-wrapped clothes, two-bone IK skeleton with planted feet, `hats`, `hair`, `props3`, 9-shape `talk`, `faceChange`, `loose_eyes`, `SiteLight`, skeleton `debug`), `kit/` (`Builder`, `paintedWood`/`paintedMetal`/`paintedStone`, `cloth`, `Ropes`, `inkOutline`, `mountLight`/`skyBlend`, `materials`, `Sea`), `examples/pirate_ship/`, `checkers/`, and `audio/` — plus all 9 measured specs in `references/styles/cartoon-shorts-kit/`.
4. **`CharacterTemplate` SSOT (Non-`cartoon-shorts` / Metadata)** — One rig factory, one shared animation/expression/viseme library, N data-only `CharacterSpec` remixes, deterministic crowd generator, and clone/contrast validator (`assets/character/characterTemplate.ts`).
5. **Scene Realism Pass** — Anti-AI-giveaway 3D environment workflow (`technique → where → job` across 5 element groups), 20 isolated `FX` switches with per-subsystem seeded PRNG, Poisson scatter, contact-AO baking, 3-spot zoomed giveaway check, and single-switch ablation (`references/scene_realism.md`, `assets/scene/realismHelpers.ts`).
6. **Object Studio & Multi-Movie Editor** — Self-contained BoardUI + Three.js previewer (`objects`, `worlds`, `characters`, `audio` / `SFX`, `editor` tabs) with live style editing, multi-movie library (`studio/projects/<id>.json`), diagnostics, scrubbing, region annotations, and JSON/TS export.
7. **Procedural `Sea` & GLSL FX** — Ocean shader with Fresnel/sun path/wakes/buoyancy (`assets/sea/sea.ts`) plus instanced fire, hearth, embers, and snow (`assets/glsl/`).
8. **Remotion Pipeline & Scripts** — Deterministic `ShotSpec` timeline, dual clean/captioned compositions, standalone `stage.css`, and zero-dep Node helper scripts (`scripts/`).

## Core Invariants (Canonical Details in `references/director_workflow.md`)
- **1:1 `cartoon-shorts` cast & objects (NO lookalikes):** When `StyleProfile.id === 'cartoon-shorts'` (or building 2D-card characters in a painted 3D world), ALWAYS build the cast verbatim with `assets/cartoon-shorts-kit/kit/character/` (`buildCharacter`, `Style3`, `Pose3`, `Face`, `solvePose`, `stepWalk`, `talk`, `blinkAt`, `faceChange`, `props3`) and sets/objects with `assets/cartoon-shorts-kit/kit/` (`Builder`, `paintedWood`, `paintedMetal`, `paintedStone`, `cloth`, `Ropes`, `inkOutline`, `mountLight`, `skyBlend`, `Sea`). Never hand-build a 3D puppet, add nose/ears/blush/neck, or approximate the bean rig from generic `characterTemplate.ts` boxes/spheres.
- **Reuse first, zero clones:** Check the Reuse Ledger and `studio/src/catalog.ts` before marking anything `[NEW]`. Register every new `loc_*` (`WORLD_ITEMS`), `prop_*` (`OBJECT_ITEMS`), `char_*`/`npc_*` (`CHARACTER_ITEMS`), and `sfx_*` (`SFX_ITEMS`, `'audio'` tab).
- **Register every new movie in the Editor:** Whenever creating a new movie/short, register it in the Studio Video Editor by saving a valid `StudioProject` JSON to `studio/projects/<id>.json` (or calling `POST /api/projects` / **Editor → Movies → + New**) so it immediately appears in the Movies list and survives reloads.
- **One rig, N remixes:** Never hand-build bespoke NPC rigs or duplicate animations; for `cartoon-shorts`, `cast.ts` is pure `Style3` + `Face` data. For custom 3D rigs, validate rosters with `validateCharacterRoster()`.
- **Packed craft, zero lazy geometry:** Fill FG/MG/BG; no flat vector rectangles, bare primitive boxes, or hard-edged rectangular border vignettes. For 3D `loc_*` environments, assign **`technique → where → job`** across all 5 element groups and run the 3-spot zoomed giveaway audit (`references/scene_realism.md`).
- **One master clock & lip-sync discipline:** Derive shot timing from cumulative `durationMs` matching exact audio length; keep mouths `'closed'` during narrator or off-screen lines.
- **User notes become rules:** Append every revision note as a numbered entry in `shorts/<name>/RULES.md`. Never edit approved stops unasked; never upload/publish.

## Bundled Files

| Path | Purpose |
|---|---|
| `references/director_workflow.md` | Canonical craft guide: 3 modes, storytelling/hook/loop craft, film grammar, 5-col table, `ShotSpec` manifest, Reuse Ledger, guardrails |
| `references/style_system.md` | `StyleProfile` knob status table (live vs helper vs guide), `colorScript`, creating/exporting styles, mirror sync rule |
| `references/styles/cartoon_shorts_rules.md` | Measured script, camera, CIELAB light, acting, subtitle & sound rules + full index to bundled `cartoon-shorts-kit` |
| `references/styles/cartoon-shorts-kit/` | All 9 verbatim `cartoon-shorts-kit` specs (`character_sheet.md`, `character_techniques.md`, `acting_and_poses.md`, `camera_and_cuts.md`, `look_and_light.md`, `production_sheet.md`, `script.md`, `sound_and_subtitles.md`, `known_errors.md`) |
| `references/character_template.md` | 1:1 `kit/character/` guide + step-by-step recipes for new cast & custom pieces (hats/hair/clothes/marks/props/poses) + generic `CharacterSpec` template & validator |
| `references/reusable_systems.md` | "1 template + N configs" across props, material tokens, anchors, locations, cameras, timeline, and captions |
| `references/scene_realism.md` | 3D anti-AI-giveaway pass: 5 element groups, 20 `technique → where → job` entries, `FX` switches, 3-spot zoomed check, ablation ranking |
| `references/studio_previewer.md` | Object Studio setup, `catalog.ts` asset & multi-movie Editor registration (`studio/projects/<id>.json`), diagnostics, shortcuts, region-annotation workflow |
| `references/sea_shader.md` | `Sea` constructor, `seaColorsFromStyle`, waves, sun path, foam/wakes, buoyancy, `dispose()` |
| `references/glsl_effects.md` | Shared `noiseGlsl.ts`, fire/hearth/ember/snow shaders, factory helpers, WebGL safety rules |
| `references/remotion_pipeline.md` | `timeline.ts`, `calculateMetadata`, CLI flags, chunked renders, contact sheets, webpack CSS rule |
| `references/troubleshooting.md` | Symptom → cause → fix table (WebGL, NaN, z-fighting, warm-up batches, muxing, Windows) |
| `assets/templates/PRODUCTION.md` | Copy-ready plan: overview, retention/loop plan, Visual Bible, color script, 5-col table, `<!-- shot-manifest -->` JSON, Reuse Ledger |
| `assets/style/styleProfile.ts` | **Canonical** `StyleProfile` schema, `LIGHT_MOODS`, `resolveStyleForBeat`, `evaluateEasing`, `getCssGradeFilter`, `serializeStyleAsTs` |
| `assets/character/characterTemplate.ts` | Generic `CharacterSpec`, `SHARED_RIG_JOINTS`, `SHARED_ANIMATIONS`, `SHARED_EXPRESSIONS`, `SHARED_VISEMES`, `createCrowdVariants`, `validateCharacterRoster` |
| `assets/cartoon-shorts-kit/` | **Complete verbatim 1:1 `cartoon-shorts-kit`**: `kit/character/` (9 files), `kit/` (8 files), `examples/pirate_ship/`, `checkers/` (5 files), `audio/` (4 files), `LICENSE`, `LICENSE-mr-omi`, `docs/example_still.jpg` |
| `assets/camera/cameraMoves.ts` | Zero-dep deterministic camera move library (`pushIn`, `pullBack`, `orbit`, `pan`, `track`, `zoomHit`, `impactShake`, `addCameraDrift`) |
| `assets/scene/assetContracts.ts` | Material/palette tokens, `createPropRemix`, seeded jitter, stateful asset contract, named anchors, and `loc_*` mood-swap specs |
| `assets/scene/realismHelpers.ts` | 20-flag `FX` switches, `?off=` parser, `H`-toggle panel, per-subsystem RNG, 2D/3D noise/FBM/ridged, Poisson disc scatter, `bakeContactAO` |
| `assets/studio/` | Self-contained Object Studio previewer (`src/styleProfile.ts` is a byte-identical mirror of `assets/style/styleProfile.ts`) |
| `assets/sea/sea.ts` | Self-contained procedural ocean shader (`three` only) |
| `assets/examples/cartoon-shorts/island-sea/` | Reusable `cartoon-shorts` example: reflected sky dome, enhanced `Sea`, 12-mood palette, gouache textures, island/palm/rowboat props & Studio snippet |
| `assets/glsl/` | `noiseGlsl.ts`, `fireGlsl.ts`, `fireEmitters.ts`, `campGlsl.ts`, `campEmitters.ts` (`three` only) |
| `assets/remotion/` | `index.ts`, `Root.tsx`, `VideoTemplate.tsx`, `CaptionOverlay.tsx`, `timeline.ts`, `stage.css` |
| `scripts/` | `scaffold.mjs`, `fetch_assets.mjs`, `director_check.mjs`, `render_short.mjs`, `render_sheet.mjs` (zero-dep Node `.mjs`) |
| `NOTICE.md` | Third-party CC0 assets, vendored Three.js, Studio/Remotion deps, fonts & licences |

## Tiered Modes & Copy Target Paths

| Mode | When to use | Stops |
|---|---|---|
| **A — Full Production** | Raw idea / topic | Stop 1 (angle, facts, style, overview) → Stop 2 (`PRODUCTION.md` + audio) → Stop 3 (Studio + 1 still) → Stop 4 (render + review). Stops 1 & 2 may be batched if requested. |
| **B — Pasted Script** | Finished VO script | Skip Stop 1 → Phase 1 + Phase 2 + `PRODUCTION.md` + `director_check.mjs` → Stop 2/3 → Stop 4. |
| **C — Revision Patch** | Scoped fix / tweak | Skip Phase 1/2 → append `RULES.md` entry → patch scoped files → `director_check.mjs` + 1 targeted `--frames`/still check. |

### Canonical Copy Targets (Automated by `scripts/scaffold.mjs`)
- `assets/templates/PRODUCTION.md` → `shorts/<name>/PRODUCTION.md`
- `assets/style/styleProfile.ts` → `src/style/styleProfile.ts` (matches `Root.tsx` import `../../src/style/styleProfile`)
- Studio **Copy TS** / **Download** → `shorts/<name>/activeStyle.ts`
- `assets/remotion/*` → `shorts/<name>/`
- Optional: `assets/cartoon-shorts-kit/{kit,checkers,audio}` → `kit/`, `checkers/`, `audio/` (`--with-cartoon-kit`; add `--with-pirate-ship` for `examples/pirate_ship/`), `assets/studio/` → `studio/`, `assets/sea/sea.ts` → `src/fx/sea.ts`, `assets/glsl/*` → `src/fx/`

## Quick Commands (Windows PowerShell: use `npm.cmd` / `npx.cmd`)

```powershell
# 1. Scaffold a new short (add --with-cartoon-kit --with-pirate-ship for 1:1 2D-card characters & painted 3D kit; or --with-sea --with-fire --with-camp --with-studio)
node scripts/scaffold.mjs --name=<slug> --out=. --with-cartoon-kit --with-pirate-ship

# 2. Fetch CC0 Poly Haven HDRIs & linen texture only when scenes need them
node scripts/fetch_assets.mjs --out=./public

# 3. Validate manifest timing sums, IDs, camera variety, speakers & styleProfile mirror
node scripts/director_check.mjs --plan=shorts/<slug>/PRODUCTION.md --audio=public/audio/<file>.mp3

# 4. Probe 10 frames (cost-first), render clean master (+ optional captions), build ~800px review sheets
node scripts/render_short.mjs --mode=probe --gl=angle
node scripts/render_short.mjs --mode=both --gl=angle --mux=public/audio/<file>.mp3
node scripts/render_sheet.mjs --video=out/<slug>_master.mp4 --out=out/review/
```

On npm peer conflicts (e.g. React/Vite/Remotion `@babel/core`), install with `npm.cmd install --legacy-peer-deps`. Never commit `.env` or `dist/`.

## Read Next
- Idea, script, Visual Bible, B-roll breakdown, film grammar, or Reuse Ledger → `references/director_workflow.md`
- Pick, edit, or export a `StyleProfile` → `references/style_system.md`
- Create a **1:1 `cartoon-shorts` cast character, hat/hair, face, pose, or hand prop** → `references/styles/cartoon-shorts-kit/character_sheet.md`, `references/styles/cartoon-shorts-kit/character_techniques.md`, `references/styles/cartoon-shorts-kit/acting_and_poses.md`, and `assets/cartoon-shorts-kit/kit/character/`
- Create a **1:1 `cartoon-shorts` object, set, wood/stone/cloth/rope, lighting, or ink line** → `references/styles/cartoon-shorts-kit/look_and_light.md`, `references/reusable_systems.md`, and `assets/cartoon-shorts-kit/kit/` (`examples/pirate_ship/`)
- Create a character, distinct NPC, expression, viseme, or shared move (custom 3D / metadata) → `references/character_template.md`
- Reuse prop remixes, material tokens, anchors, stateful assets, or camera moves → `references/reusable_systems.md`
- 3D environment looks fake/low-poly/"like a game", or plan `technique → where → job` & `FX` switches → `references/scene_realism.md`
- Launch Object Studio or register assets → `references/studio_previewer.md`
- Ocean water / wakes / sun path → `references/sea_shader.md`
- Instanced fire, hearth, embers, or snow → `references/glsl_effects.md`
- Remotion CLI, `timeline.ts`, chunks, audio sync, or CSS → `references/remotion_pipeline.md`
- Render/WebGL/NaN/muxing bugs → `references/troubleshooting.md`
