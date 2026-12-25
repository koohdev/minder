# `cartoon-shorts` Example — Island, Sea & Reflected Sky

Self-contained, reusable reference scene built directly on the **`cartoon-shorts`** `StyleProfile` (`9:16`, `30 fps`, `87.7°` vertical FOV, `Neutral` tone mapping, `GoldenHour` default, `seaStroke: 1.0`, `seaWarm: 0.75`, `outline.scope: 'characters'`, lineless painted world, colored shadows, bold 1-word sign, `≥ 3` living elements).

## Files in This Folder

| File | Export | Reusable Purpose |
|---|---|---|
| `moodPalette.ts` | `resolveSeaSkyTheme(mood, styleProfile)` | Coherent sky, cloud, sun/moon, sea, fog & practical glow palettes across all 12 `LIGHT_MOODS` |
| `cartoonSky.ts` | `CARTOON_SKY_GLSL`, `createCartoonSky(parent, radius?)` | Camera-centered painted sky dome (3-stop gradient, puffy cumulus clouds, sun/moon disc, craters, night stars) |
| `cartoonSea.ts` | `Sea`, `WAVES`, `seaColorsFromStyle` | Upgraded `Sea` shader reflecting `CARTOON_SKY_GLSL` in Fresnel water, turquoise island shallows, lapping surf rings, softened near-camera comma strokes, wakes & buoyancy |
| `paintedTextures.ts` | `make*Texture()` | Deterministic procedural gouache `CanvasTexture` builders (grain, bark, planks, palm frond cutout, stripes, buoy, harbor sign, cel flame) |
| `cartoonPalm.ts` | `buildCartoonPalm(cfg)` | Parameterized curved ringed-bark palm with wind-swaying V-folded feathered fronds (`minY = 0`) |
| `cartoonRowboat.ts` | `buildCartoonRowboat(opts)` | Painted lapstrake skiff with benches, brass oarlocks, resting oars & toggleable bow lantern (`minY = 0`) |
| `cartoonIsland.ts` | `buildCartoonIsland(state)`, `getIslandHeight`, `ISLAND_ZONE` | Sculpted island bluff/beach, shack, lantern dock, configurable `signText`, campfire, palms, rocks, ferns, starfish & cutaway collar (`minY = 0` with collar) |
| `cartoonOpenSea.ts` | `createCartoonOpenSeaWorld(opts)` | Standalone sea + reflected sky shader preview (`loc_cartoon_open_sea`) |
| `cartoonIslandSea.ts` | `createCartoonIslandSeaWorld(opts)` | Complete hero world with island, moored rowboat, buoy, seagulls & practical lights (`loc_cartoon_island_sea`) |

> **Imports:** Inside the skill folder, files reference `../../../scene/assetContracts` and `../../../style/styleProfile`. If you copy this folder into `src/examples/island-sea/`, update those two import paths to match your project (`../../scene/assetContracts` and `../../style/styleProfile`).

## Studio Registration Snippet (`studio/src/catalog.ts`)

```ts
import { createCartoonIslandSeaWorld } from '../src/examples/island-sea/cartoonIslandSea';
import { createCartoonOpenSeaWorld } from '../src/examples/island-sea/cartoonOpenSea';
import { buildCartoonIsland } from '../src/examples/island-sea/cartoonIsland';
import { buildCartoonRowboat } from '../src/examples/island-sea/cartoonRowboat';
import { buildCartoonPalm } from '../src/examples/island-sea/cartoonPalm';

// WORLD_ITEMS
{
  id: 'loc_cartoon_island_sea',
  label: 'Cartoon Island & Sea',
  collection: 'worlds',
  file: 'src/examples/island-sea/cartoonIslandSea.ts',
  mood: 'GoldenHour',
  desc: 'Cartoon-shorts island nestled in procedural sea with reflected painted sky, clouds, sun path, surf rings, shack, dock, rowboat, buoy & gulls.',
  cam: { pos: [4.8, 3.5, 14.5], target: [-0.6, 1.4, -1.8], fov: 87.7, near: 0.25, far: 6500 },
  create: (opts) => createCartoonIslandSeaWorld(opts),
  snippet: `import { createCartoonIslandSeaWorld } from '../src/examples/island-sea/cartoonIslandSea';`,
},
{
  id: 'loc_cartoon_open_sea',
  label: 'Sea & Reflected Sky',
  collection: 'shaders',
  file: 'src/examples/island-sea/cartoonOpenSea.ts',
  mood: 'GoldenHour',
  desc: 'Procedural Sea shader reflecting the painted cartoon sky, clouds, sun/moon & stars.',
  cam: { pos: [0, 4.2, 14.5], target: [-3.5, 2.2, -32.0], fov: 87.7, near: 0.25, far: 6500 },
  create: (opts) => createCartoonOpenSeaWorld(opts),
  snippet: `import { createCartoonOpenSeaWorld } from '../src/examples/island-sea/cartoonOpenSea';`,
},

// OBJECT_ITEMS
{
  id: 'prop_cartoon_island',
  label: 'Little Cartoon Island',
  collection: 'island',
  file: 'src/examples/island-sea/cartoonIsland.ts',
  category: 'Environment',
  desc: 'Sculpted painted cartoon island with shack, dock, campfire, palms & cutaway water collar.',
  creator: (opts) => buildCartoonIsland(opts),
  statePresets: [
    { id: 'golden', label: 'Golden Day', state: { showWaterCollar: true, nightGlow: 0.9, campfireOn: true, wind: 1.0 } },
    { id: 'night', label: 'Night Glow', state: { showWaterCollar: true, nightGlow: 2.3, campfireOn: true, wind: 0.7 } },
    { id: 'dry', label: 'No Collar', state: { showWaterCollar: false, nightGlow: 0.8, campfireOn: true, wind: 1.0 } },
    { id: 'calm', label: 'Fire Out', state: { showWaterCollar: true, nightGlow: 0.35, campfireOn: false, wind: 0.4 } },
  ],
  cam: { pos: [9.8, 6.2, 13.8], target: [-0.2, 1.5, 0.4], fov: 46 },
  snippet: `import { buildCartoonIsland } from '../src/examples/island-sea/cartoonIsland';`,
},
{
  id: 'prop_island_rowboat',
  label: 'Painted Rowboat',
  collection: 'island',
  file: 'src/examples/island-sea/cartoonRowboat.ts',
  category: 'Vehicle',
  desc: 'Curved painted wooden skiff with benches, oars & hanging bow lantern.',
  creator: (opts) => buildCartoonRowboat(opts),
  statePresets: [
    { id: 'lit', label: 'Lantern Lit', state: { lanternLit: true, hullColor: '#ffffff' } },
    { id: 'day', label: 'Daytime', state: { lanternLit: false, hullColor: '#ffffff' } },
    { id: 'mint', label: 'Seafoam Hull', state: { lanternLit: true, hullColor: '#d9f2ee' } },
  ],
  cam: { pos: [3.8, 2.3, 4.4], target: [0, 0.35, 0], fov: 40 },
  snippet: `import { buildCartoonRowboat } from '../src/examples/island-sea/cartoonRowboat';`,
},
{
  id: 'prop_island_palm',
  label: 'Curved Coconut Palm',
  collection: 'island',
  file: 'src/examples/island-sea/cartoonPalm.ts',
  category: 'Foliage',
  desc: 'Reusable ringed-bark curved coconut palm with wind-swaying feathered fronds.',
  creator: () => buildCartoonPalm(),
  statePresets: [
    { id: 'breeze', label: 'Breeze', state: { wind: 1.0 } },
    { id: 'gust', label: 'Trade Wind', state: { wind: 2.1 } },
    { id: 'calm', label: 'Calm', state: { wind: 0.15 } },
  ],
  cam: { pos: [4.3, 3.2, 5.6], target: [0.4, 2.7, 0.3], fov: 42 },
  snippet: `import { buildCartoonPalm } from '../src/examples/island-sea/cartoonPalm';`,
},
```

## Reuse & Customization Tips
- **Custom island sign:** pass `{ signText: 'PORT' }` to `buildCartoonIsland()` or `createCartoonIslandSeaWorld()` (1–4 words per `references/styles/cartoon_shorts_rules.md`).
- **Remixing palms:** call `buildCartoonPalm({ height, leanAngle, leanDir, frondCount, coconutCount, seed })`.
- **Remixing boats:** call `buildCartoonRowboat({ hullColor, stripeColor, lanternLit })`; use `boat.waterlineY`, `boat.length`, and `boat.beam` with `sea.floatHull(...)`.
- **Adding new props to the island:** query `getIslandHeight(x, z)` so every prop seats flush onto sand/bluff with zero floating gaps.

## Key Invariants Baked In
- **Sea winding (`+Y`):** `cartoonSea.ts` uses `idx.push(a, b, c, b, d, c)` and `doubleSide: true` so the ocean is never back-face culled (note: the older base `assets/sea/sea.ts` still relies on `doubleSide: true`).
- **Sky-in-sea consistency:** Both sky dome and sea Fresnel reflections call the exact same `sampleCartoonSky(...)` GLSL function from `CARTOON_SKY_GLSL`.
- **Studio camera range:** Worlds viewing the `2600 m` sky dome and `2800 m` sea need `camera.far >= 6500` (and `near >= 0.25`) so the horizon never clips.
- **Exact `minY = 0.000 m` grounding:** Standalone island cutaway clamps pilings and terrain skirt inside the seabed disc (`showWaterCollar: true`), and the rowboat uses an even profile count (`profiles = 8`) so the keel sits exactly on `y = 0`.
