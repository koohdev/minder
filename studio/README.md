# Object Studio Previewer

Self-contained BoardUI + Three.js previewer for inspecting 3D objects, props, worlds, cast rigs, and SFX with live `StyleProfile` editing, lighting moods, camera presets, grounding/perf diagnostics, animation scrubbing, and region-annotation AI issue reports.

## Rule: Register Every New Scene Asset Here
Register every prop (`prop_*`), world (`loc_*`), character/NPC (`char_*`/`npc_*`), or SFX (`sfx_*`, `'audio'` tab) in `src/catalog.ts` before wiring it into Remotion.

## Rule: Register Every New Movie in the Video Editor
Every new movie/short must be registered in the multi-movie library so it appears in the **Editor → Movies** list: save a valid `StudioProject` JSON (`src/editor/projectSchema.ts`) to `studio/projects/<id>.json`, send `POST /api/projects`, or create it via **Editor → Movies → + New**. Legacy `studio/project.json` is auto-migrated on first read and kept synced to the most recently saved movie.

## Setup & Run (Windows PowerShell)
Keep Studio separate from a React 18 Remotion root app — Studio runs on React 19.

```powershell
npm.cmd install
npm.cmd run dev        # http://127.0.0.1:5195/
npm.cmd run typecheck  # tsc --noEmit
npm.cmd run build      # production build check
```

> **Note:** Vendored `vendor/three/` is **Three.js r187** (`THREE.PCFShadowMap`), while `package.json` declares `@types/three: ^0.169.0`. Verify `npm.cmd run typecheck` if you bump `@types/three`.

## Key Features
- **Zero-drift `StyleProfile`:** `vite.config.ts` auto-resolves `./styleProfile` to `../style/styleProfile.ts` (skill repo) or `../src/style/styleProfile.ts` (copied project), falling back to local `./src/styleProfile.ts`. Export via **Copy TS** (`Remotion` or `Local` import path), **Save .ts**, **Copy JSON**, or **Import JSON**.
- **Diagnostics:** Live `minY` grounding warning, tris/meshes/materials/draw calls, style validation, and catalog audit (duplicate IDs, prefixes, missing `file`/`snippet`, duplicate NPC looks via optional `spec`).
- **SFX Serving:** `/sfx/*` serves `public/sfx/` with HTTP `Range` (206) support in both `dev` and `preview` servers.
- **Shortcuts:** `Space` play/pause · `1`–`6` camera presets · `R` reset cam · `I` inspect box · `G` plinth · `L` cast lineup · `←`/`→` step frame · `[`/`]` prev/next · `/` filter.
- **Registration:** Push entries to `OBJECT_ITEMS`, `WORLD_ITEMS`, `CHARACTER_ITEMS`, and `SFX_ITEMS` in `src/catalog.ts`. See `references/studio_previewer.md` for full examples.
