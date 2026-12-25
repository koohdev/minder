# Reusable Systems — Build Once, Remix Everywhere

The same **"1 template + N data configs"** rule that powers `characterTemplate.ts` applies across props, states, palettes, locations, cameras, anchors, timelines, and captions. Keep the generic template modules (`assets/character/characterTemplate.ts`, `assets/scene/assetContracts.ts`, `assets/sea/sea.ts`, `assets/glsl/`, `assets/studio/`) for **any style**, and use the bundled `assets/cartoon-shorts-kit/` modules directly when rendering the **1:1 `cartoon-shorts` style**.

| System | Module | Rule |
|---|---|---|
| **Characters & Moves** | `assets/character/characterTemplate.ts` | 1 rig + N `CharacterSpec` remixes + 1 `SHARED_ANIMATIONS` library |
| **Material / Palette Tokens** | `assets/scene/assetContracts.ts` | Reference `tokens.wood`, `tokens.metal`, etc. — never hardcode raw hexes across 30 props |
| **Prop Templates + Jitter** | `assets/scene/assetContracts.ts` | 1 parameterized factory + `createPropRemix()` + `jitterValue(seed, ...)` |
| **Stateful Assets** | `assets/scene/assetContracts.ts` | 1 asset with `setState({ lit, open, damage })` — never `*_on.ts` / `*_off.ts` duplicates |
| **Named Anchors** | `assets/scene/assetContracts.ts` | Attach hands, props, fire emitters & foam to `getAnchor('name')` — no magic coords |
| **Location + Mood Swaps** | `assets/scene/assetContracts.ts` | 1 `loc_<id>` layout + swap `mood`, `skyHdri`, `propStates`, `activeShaders` |
| **Realism FX & Scatter** | `assets/scene/realismHelpers.ts` | 20 `FX` flags + `?off=`, per-subsystem PRNG, noise/FBM, Poisson scatter, `bakeContactAO()` |
| **Camera Move Library** | `assets/camera/cameraMoves.ts` | Reuse `pushIn`, `pullBack`, `orbit`, `pan`, `track`, `zoomHit`, `impactShake`, `addCameraDrift` |
| **Timeline & Audio Cues** | `assets/remotion/timeline.ts` | 1 `SHOTS` table drives Remotion sequences, frames, and `resolveAudioCues()` |
| **Decoupled Captions** | `assets/remotion/CaptionOverlay.tsx` | Clean master (`showCaptions: false`) + reusable overlay reading `words[]` |

---

## 1:1 `cartoon-shorts-kit` Object, Set, Lighting, Checker & Audio Toolkit (`assets/cartoon-shorts-kit/`)

When `StyleProfile.id === 'cartoon-shorts'` (or building painted 3D sets/objects for 2D card characters), build sets and props directly with the bundled verbatim `kit/` modules (`scaffold.mjs --with-cartoon-kit` copies `kit/`, `checkers/`, and `audio/` into your project root; add `--with-pirate-ship` for `examples/pirate_ship/`).

| Module | Key Exports | What It Builds |
|---|---|---|
| `kit/builder.ts` | `Builder` (`put`, `at`, `box`, `cyl`, `ball`, `done`) | Merges hundreds of rounded boxes/cylinders/spheres into 1 mesh per material (huge draw-call savings) |
| `kit/painted_wood.ts` | `woodTex`, `paintedWood`, `paintedMetal`, `flatPaint`, `paintedStone` | Clean procedural painted planks (seams, grain, nails, knots, box-projected or UV), iron, flat paint, cracked strata stone |
| `kit/cloth.ts` | `cloth`, `sailDrawing`, `Cloth`, `Drawing` | Wind-animated sails/flags with seams, reef points, patches, optional tears (`cutout`), bolt rope, backlit sun glow, `rough_linen` normal weave |
| `kit/rope.ts` | `Ropes` (`line`, `rope`, `coil`, `ratlines`, `mesh`), `catenary`, `ropeMat`, `ropeTime` | Merged catenary rigging, deck coils, shroud ratlines with helix strand shader & wind sway (`noInk = true`) |
| `kit/ink.ts` | `inkOutline`, `inkNormals`, `INK` | Constant-pixel inverted-hull outline using averaged corner normals (`userData.noInk` skips meshes) |
| `kit/light.ts` | `palette`, `mountLight`, `paintedSky`, `fog`, `contactShadow`, `worldMat`, `setSky`, `skyBlend` | 4096 crisp `PCFShadowMap` sun fitted per frame (`L.fit`), blue hemisphere fill, painted cumulus sky, sun-removed HDRI PMREM blend, contact shadow pools |
| `kit/materials.ts` | `roundedBox`, `texBase`, `texturesReady`, `pbrSet` | `RoundedBoxGeometry` helper + Poly Haven CC0 1k PBR loader (`rough_linen`) |
| `kit/sea.ts` | `Sea`, `WAVES`, `SeaColors`, `Foam` | Swell + painted comma strokes + foam capsule masks + wakes + `height()`/`floatHull()` buoyancy |
| `kit/character/props3.ts` | `barrel`, `mug`, `sword`, `pan`, `spyglass`, `LENS_MAT`, `spoon`, `hook`, `goldRing` | Ink-shelled painted hand/cast props in `D` (origin at grip point) |
| `examples/pirate_ship/` | `buildShip`, `SLOOP`, `deckBarrel`, `lantern`, `paintFlag`, `mountLights`, `PRESETS`, `mountWorld` | Full reference sloop, bulging stave barrel (matching `barrelRadius` collision math), hanging lantern with `light(k)`, skull flag, 3-time-of-day presets |
| `checkers/` | `camera_check.ts`, `contacts.ts`, `cam_dump.cjs`, `flaw_scan.py`, `hit_scan.py` | No-render camera/contact PASS/FAIL checks (`lathe`, `plane`, `capsuleY`, `topByRay`) + post-render flicker/pop/HIT scanners |
| `audio/` | `voice_prep.py`, `sfxlib.py`, `sound.py`, `loudness.py` | Fixed-gain `-18 LUFS` voice prep + `faster-whisper` word timings, CC0 SFX library indexer, `-14 LUFS` frame-exact mixer |

### Quick Object & Set Recipe (`kit/` — matches `examples/pirate_ship/`)
```ts
import { Builder } from '../../kit/builder';
import { paintedWood, paintedMetal } from '../../kit/painted_wood';
import { Ropes, ropeMat } from '../../kit/rope';
import { cloth, sailDrawing } from '../../kit/cloth';
import { inkOutline } from '../../kit/ink';

const B = new Builder();
const wood = paintedWood({ base: '#a8703c', width: 0.22, metres: 1.8 });
const iron = paintedMetal('#465060', { rough: 0.36, metal: 0.3 });
B.box(1.2, 0.8, 0.8, wood, 0, 0.4, 0, 0.02);
B.cyl(0.06, 1.0, iron, 0.5, 0.5, 0.35);
const propGroup = B.done(true);

const R = new Ropes();
R.coil([0, 0, 0.9], 0.38, 6, 0.018);
propGroup.add(R.mesh(ropeMat('#c9a46a')));

const banner = cloth({ corners: [[0, 0], [1.4, 0], [1.4, 0.9], [0, 0.9]], drawing: sailDrawing({ color: '#efe2c4' }), belly: 0.14, wind: 0.8 });
propGroup.add(banner);
inkOutline(propGroup, { width: 0.02, min: 3.2, max: 7 });
```
- **Single-source prop geometry:** put dimension functions (`barrelRadius`, `barrelLid`, `barrelLidRadius`) in `layout.ts` so both the Three.js mesh (`props.ts`) and `checkers/contacts.ts` read the exact same surface math.
- **No-render checks (`examples/pirate_ship/checks.ts` pattern):**
  `npx.cmd esbuild shorts/<name>/checks.ts --bundle --platform=node --outfile=out/checks.cjs --log-level=error && node out/checks.cjs`

---

## Quick Usage Snippets (Generic `assetContracts.ts` / `cameraMoves.ts` / `timeline.ts` / `realismHelpers.ts`)

### 1. Prop Remix + State + Anchors (`assetContracts.ts`)
```ts
import {
  createAnchorProvider,
  createMaterialTokens,
  createPropRemix,
  jitterValue,
  type PropSpec,
} from './assetContracts';

const tokens = createMaterialTokens({ accent: { color: '#f59e0b' } });

const BASE_LANTERN: PropSpec<{ lit: boolean }> = {
  id: 'prop_lantern_base',
  label: 'Lantern',
  templateId: 'lantern-default',
  category: 'Lighting',
  size: [0.3, 0.55, 0.3],
  materialKey: 'metal',
  wear: 0.25,
  seed: 1,
  initialState: { lit: false },
};

export const LANTERN_GATE = createPropRemix(BASE_LANTERN, {
  id: 'prop_lantern_gate',
  label: 'Gate Lantern',
  wear: jitterValue(42, 0.3, 0.15),
  seed: 42,
  initialState: { lit: true },
});

const anchors = createAnchorProvider({
  base: [0, 0, 0],
  flameTip: [0, 0.38, 0],
  gripHandle: [0, 0.52, 0],
});
// Fire emitter or hand attaches to anchors.getAnchor('flameTip') — never magic coords!
```

### 2. Shared Camera Moves (`cameraMoves.ts`)
```ts
import { addCameraDrift, impactShake, pushIn, type CameraPose } from './cameraMoves';

const base: CameraPose = { pos: [0, 1.4, 4.2], target: [0, 1.0, 0], fov: style.camera.defaultFov };
let cam = pushIn(base, 0.22, frame, 0, 45, style.animation.easing);
cam = impactShake(cam, frame, 45, 8, 0.06, 'y'); // physical impacts only
cam = addCameraDrift(cam, frame, fps, style.animation.cameraDrift);
```

### 3. Single Timeline & Drift Check (`timeline.ts`)
```ts
import { resolveAudioCues, validateTimelineDuration } from './timeline';

const check = validateTimelineDuration(SHOTS, audioDurationMs);
if (!check.ok) throw new Error(`Timeline drifted by ${check.deltaMs} ms`);

const resolved = resolveAudioCues(SHOTS, [{ id: 'slam', shotId: 'shot1', offsetFrame: 12, sfx: 'door_slam.wav' }], fps);
```

### 4. Scene Realism Switches, Poisson Scatter & Contact AO (`realismHelpers.ts`)
```ts
import { bakeContactAO, createRealismFlags, createSubsystemRng, scatter2D } from './realismHelpers';

const FX = createRealismFlags(typeof window !== 'undefined' ? window.location.search : '');
const rng = createSubsystemRng(1337, 'foliage');
const pts = scatter2D(FX.poisson, rng, -50, -50, 50, 50, 1.1); // grid fallback when FX.poisson = false
bakeContactAO(tPos, tAO, [{ x: 0, z: 0, r: 2.5, s: 0.55 }], { minAO: 0.12 });
```
