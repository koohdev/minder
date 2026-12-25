# Object Studio Previewer (`assets/studio/`)

Self-contained BoardUI + Three.js previewer for inspecting props, worlds, shader previews, cast rigs, and SFX in isolation — with live `StyleProfile` editing, orbit camera presets, named lighting moods, grounding & perf diagnostics, animation scrubbing, and region-annotation AI issue reports.

## Mandatory Rule: Register Every New Scene Asset
1. Build each asset as a reusable factory returning `{ group, update?, dispose?, cam? }`.
2. Register it in `studio/src/catalog.ts` under `OBJECT_ITEMS` (`prop_*`), `WORLD_ITEMS` (`loc_*`), `CHARACTER_ITEMS` (`char_*` / `npc_*`), or `SFX_ITEMS` (`sfx_*`, `'audio'` tab).
3. Inspect grounding (`minY ~ 0`), triangle/draw-call counts, lighting mood, camera presets, and cast lineup before wiring into Remotion.

## Mandatory Rule: Register Every New Movie in the Video Editor
The Studio Video Editor manages a **multi-movie library**, not a single project. Whenever you create a new movie or short:
1. Generate it directly from your plan with `node .agents/skills/the-director/scripts/scaffold_movie.mjs --plan=shorts/<slug>/PRODUCTION.md --title="<Title>"` **or** save a valid `StudioProject` JSON (`studio/src/editor/projectSchema.ts`) to **`studio/projects/<id>.json`** (or call `POST /api/projects` / **Editor → Movies → + New**).
2. Validate all movies with `node .agents/skills/the-director/scripts/director_check.mjs --projects=studio/projects --catalog=studio/src/catalog.ts`.
3. Verify it appears in the **Movies** list in the Editor left sidebar and opens cleanly.

Multi-movie Vite API endpoints (served by `studio/vite.config.ts`):
- `GET /api/projects` — list all movies (`{ projects: ProjectSummary[] }`, sorted by `updatedAt` desc; auto-migrates legacy `studio/project.json` if `studio/projects/` is empty).
- `POST /api/projects` — create/register a new movie (`{ ok, project, summary }`).
- `GET /api/projects/:id` — load a movie (`{ exists, project }`).
- `PUT /api/projects/:id` — save/update a movie (`{ ok, savedAt, summary }`; writes exclusively to `studio/projects/<id>.json`).
- `DELETE /api/projects/:id` — delete a movie (`{ ok, deletedId }`).

## Setup & Run (Windows PowerShell)
Keep Studio as a **separate sub-app** — Studio uses React 19, while typical Remotion projects use React 18, so never merge `studio/package.json` into the project root `package.json`.

```powershell
cd studio
npm.cmd install
npm.cmd run dev        # http://127.0.0.1:5195/
npm.cmd run typecheck  # tsc --noEmit
npm.cmd run build      # production bundle check
```

> **Type skew note:** Vendored `vendor/three/` is **Three.js r187** (`THREE.PCFShadowMap`; `PCFSoftShadowMap` was removed), while `package.json` declares `@types/three: ^0.169.0`. If you upgrade `@types/three`, verify `tsc --noEmit`.

## Zero-Drift Flow: `PRODUCTION.md` -> Studio -> Remotion
1. **`assets/style/styleProfile.ts`** is canonical (SHA-256 mirrored to `assets/studio/src/styleProfile.ts` and checked by `scripts/director_check.mjs`).
2. `studio/vite.config.ts` auto-resolves `./styleProfile` to `../style/styleProfile.ts` (in-skill), then `../src/style/styleProfile.ts` (copied project), falling back to local `./src/styleProfile.ts`.
3. Export styles from the **Style Pack** card using **Copy TS** / **Save .ts** (`Remotion` path `../../src/style/styleProfile` or `Local` path `./styleProfile`), **Copy JSON**, or **Import JSON**.
4. Keep every entry's `id` identical to its canonical ID in `PRODUCTION.md` (`loc_*`, `prop_*`, `char_*`, `npc_*`, `sfx_*`).

## Registration Entry Examples (`src/catalog.ts`)

### Prop / Object
```ts
OBJECT_ITEMS.push({
  id: 'prop_lantern_post',
  label: 'Lantern Post',
  collection: 'props',
  category: 'Lighting',
  file: 'src/props/lanternPost.ts',
  desc: 'Iron street lantern with emissive glass core.',
  creator: (opts) => buildLanternPost(opts), // opts may include { styleProfile }
  statePresets: [
    { id: 'off', label: 'Off', state: { lit: false } },
    { id: 'on', label: 'Lit', state: { lit: true } },
  ],
  cam: { pos: [2.4, 1.8, 3.0], target: [0, 1.0, 0], fov: 36 },
  snippet: `import { buildLanternPost } from '../src/props/lanternPost';`,
});
```

### World / Sea / Shader Preview (style-reactive)
```ts
WORLD_ITEMS.push({
  id: 'loc_open_sea',
  label: 'Open Sea',
  collection: 'shaders',
  file: 'src/worlds/openSeaPreview.ts',
  mood: 'GoldenHour',
  desc: 'Procedural Three.js Sea shader driven by active StyleProfile.',
  create: (opts) => createOpenSeaPreview(opts), // read opts?.styleProfile?.shaders
  snippet: `import { Sea } from '../src/sea/sea';`,
});
```

### Cast / Character — Option 1: 1:1 `cartoon-shorts-kit` (`kit/character/build.ts`, imports ONLY `three`)
```ts
import * as THREE from 'three';
import { buildCharacter, disposeCharacter } from '../kit/character/build';
import { applySiteLight } from '../kit/character/paint';
import { LEAD } from '../shorts/my_short/cast';
import { leadPose } from '../shorts/my_short/acting';

CHARACTER_ITEMS.push({
  id: 'char_lead',
  label: 'Lead (2D Card)',
  collection: 'cast',
  file: 'shorts/my_short/cast.ts',
  desc: '1:1 cartoon-shorts-kit 2D-card character with 3D IK skeleton.',
  create: () => {
    const group = new THREE.Group();
    let current: THREE.Group | null = null;
    const D_SCALE = 0.5;
    group.scale.setScalar(D_SCALE);
    const rebuild = (t: number, camPos?: THREE.Vector3) => {
      if (current) { group.remove(current); disposeCharacter(current); }
      const c = camPos ? group.worldToLocal(camPos.clone()) : new THREE.Vector3(0, 3, 6);
      current = buildCharacter(leadPose(Math.floor(t * 30)), LEAD.style, {
        cam: [c.x, c.y, c.z],
        light: [0.65, 0.62, -0.75],
        shadow: '#2e3a78',
        shadowStrength: 0.5,
      });
      group.add(current);
      applySiteLight(group, { color: '#fff0e0', ambient: '#b4c2e2' });
    };
    rebuild(0);
    return {
      group,
      update: (t, _dt, camPos) => rebuild(t, camPos),
      dispose: () => { if (current) { group.remove(current); disposeCharacter(current); current = null; } },
      cam: { pos: [0, 1.4, 3.2], target: [0, 0.85, 0], fov: 42 },
    };
  },
  snippet: `import { buildCharacter } from '../kit/character/build';`,
});
```
> **Note on `studio/` vendored Three.js JSM helpers:** `kit/character/*` imports **only `three`**, so it works immediately inside standalone `studio/`. If you also preview full `kit/` world builders inside `studio/` (`kit/builder.ts`, `kit/materials.ts`, `kit/rope.ts`, `kit/light.ts`), note those import `BufferGeometryUtils.js`, `RoundedBoxGeometry.js`, and `RGBELoader.js` — install `three` in `studio/` or copy those 3 files into `studio/vendor/three/jsm/` (only `controls/OrbitControls.js` is vendored by default).

### Cast / Character — Option 2: Generic `CharacterSpec` Remix (with duplicate-NPC diagnostics)
```ts
CHARACTER_ITEMS.push({
  id: 'npc_harbor_guard',
  label: 'Harbor Guard',
  collection: 'cast',
  file: 'src/characters/cast.ts',
  desc: 'Data remix on biped-default rig.',
  spec: HARBOR_GUARD_SPEC, // enables duplicate look check in Diagnostics card
  create: (opts) => buildFromTemplate(HARBOR_GUARD_SPEC, opts),
  snippet: `import { HARBOR_GUARD_SPEC } from '../src/characters/cast';`,
});
```

### Controller Hooks Read by `ThreeViewport.tsx`
- **Objects (`creator(opts)`):** `{ group, setState?(state), update?(t, dt, styleProfile), dispose?(), cam? }`
- **Worlds (`create(opts)`):** `{ group, update?(t, dt, camera, styleProfile), dispose?(), cam?, anchors?, mood? }`
- **Cast (`create(opts)`):** matches `CharacterRigHandle` — `{ group, setMove?, setExpression?, setViseme?, setHandProps?, setEmotionTint?, setOutlineScale?, update?(t, dt, camPos), dispose?(), cam? }`
- Mark helper/sky/guide meshes with `userData.isStudioHelper = true` so style overrides, bounding boxes, and raycast reports skip them cleanly.

## Live Style Editing, Diagnostics & Shortcuts
- **10 Style Axes** (`references/style_system.md`): `render`, `outline` (with `scope: 'characters' | 'world' | 'all'`), `lighting`, `palette`, `shaders`, `characters`, `props`, `animation`, `camera`, and `post`. All changes persist in `localStorage` and preview immediately (including `metalnessBias`, `bevelSoftness`, `contactShadow`, `anticipation`, palette swatches, and `captionStyle`).
- **Diagnostics Card:** Live `minY` grounding warning (`|minY| > 0.02m`), triangles/meshes/materials/draw calls, `validateStyleProfile()`, and `auditCatalog()` (duplicate IDs, naming prefixes, missing `file`/`snippet`, duplicate NPC `spec` looks).
- **Keyboard Shortcuts:** `Space` play/pause · `1`–`6` camera presets · `R` reset camera · `I` inspect box · `G` toggle plinth · `L` cast lineup · `←`/`→` step 1 frame · `[`/`]` prev/next asset · `/` focus filter.
- **Region Annotation:** Click **Inspect Box** (or `I`), drag over an issue, add a note, and click **Copy AI Issue Report** for raycasted part paths, world hit point, bounding boxes, camera pose, and scene metrics.
