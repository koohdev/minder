# Scene Realism — Technique, Job, Switches & Giveaway Audit

Make 3D environments (`loc_*`) stop looking synthetic, low-poly, or "like a game". Generic instructions like *"make it realistic"* or a loose list of graphics buzzwords fail because techniques end up dropped in the wrong place. **What works is naming a concrete technique, the exact element it goes on, and the job it must do there.**

Adapted into `the-director` from the free **Scene Realism** skill by Magg (`NOTICE.md`), kept **strictly show-agnostic** and wired to `StyleProfile` and `assets/scene/realismHelpers.ts`.

---

## StyleProfile Compatibility
Apply all 20 techniques on photorealistic / atmospheric 3D worlds. On stylized styles (e.g., `cartoon-shorts`), keep the **structural craft** (`toneMapping`, `gi`, `poisson`, `ao`, `fresnel`, `atmosphere`) while honoring the active `StyleProfile`:
- **Tone mapping:** read `style.lighting.toneMapping` (`ACESFilmic` for sunlit/sunset realism; `Neutral` for `cartoon-shorts`).
- **Surface finish & shaders:** defer stylized paint/stroke response to `style.render.finish`, `style.props.materialFeel`, and `style.shaders.{fireStyle,seaStroke,seaWarm}`.
- **Three.js r187 shadow constant:** inside Object Studio (vendored Three.js r187), use `THREE.PCFShadowMap` — `THREE.PCFSoftShadowMap` was removed in r187 (check the project's Three.js version before setting shadow type).
- **Textures:** procedural canvas/GLSL textures keep worlds zero-network and deterministic; pair with CC0 Poly Haven HDRIs/PBR sets via `scripts/fetch_assets.mjs` only when a `loc_*` needs real photographic maps.

---

## Step 1 — List Visible Elements (5 Groups)
Before writing scene code for a 3D `loc_*`, record every visible element in `PRODUCTION.md` Phase 1 under these five groups:
- **Ground and rock** — cliffs, terrain, boulders, paths, sand, mud
- **Built things** — wood, metal, stone walls, plaster, roofs, ropes, glass
- **Plants** — trees, grass tufts, shrubs, ferns, moss
- **Water** — sea, rivers, waterfalls, puddles, foam, spray
- **Light and air** — sun/moon, sky dome, clouds, fog/haze, light beams, dust, birds

---

## Step 2 — Assign `technique → where → job`
Write one line per element in `PRODUCTION.md`: **`technique → exact element → what it must do`**. Assign **at least one technique to every element**, and add **zero techniques for decoration alone**.

Example: `Displacement mapping → cliff faces → break straight edges into jagged ridges so no silhouette reads like a wall.`

| Giveaway in the frame | Technique (`FX` flag) | Typical job | `the-director` module / hook |
|---|---|---|---|
| Smooth blob rocks, straight cliff edges | **Displacement mapping** (`displacement`) | Break up cliff outlines, shoreline masks & rock faces | `fbm3D` / `ridged2D` in `realismHelpers.ts` |
| Every surface is one flat colour | **Procedural texture** (`proceduralTex`) | Wood grain, rock strata, rain streaks, grass mottling, slate, clouds | Canvas/GLSL noise (`noiseGlsl.ts`) or `fetch_assets.mjs` |
| Two materials meet in a hard line | **Texture splatting** (`splatting`) | Blend grass/cliff by slope, dark wet band at waterline, moss tops, dirt paths | `smoothstep` + noise mask in `onBeforeCompile` |
| Plants/stones placed in visible rows | **Poisson disc sampling** (`poisson`) | Scatter grass, shrubs, stones & trees with natural gaps + random scale/rot/tint | `scatter2D()` + `createSubsystemRng()` in `realismHelpers.ts` |
| Leaves and blades are solid quads | **Alpha mask** (`alphaMask`) | `alphaTest` canvas cut-outs for blades, sprigs, leaves & frayed edges | `THREE.CanvasTexture` + `alphaTest: 0.5` |
| Trees read as lollipops | **Fractal / L-system branching** (`fractalTrees`) | Trunks split into branches then twigs (biased by wind if coastal) | Recursive `CylinderGeometry` merged + instanced leaf cards |
| Objects float, creases stay bright | **Ambient occlusion** (`ao`) | Horizon vertex AO in gullies, contact rings under props/walls, dark rock bellies & grass roots | `bakeContactAO()` in `realismHelpers.ts` + `props.contactShadow` |
| Everything looks brand new | **Edge wear** (`edgeWear`) | Chipped paint near bases/seams, rust on metal, worn post corners, frayed rope | Noise + edge-distance mask on roughness/metalness/albedo |
| No shadows, or razor-hard black ones | **Soft shadows** (`softShadows`) | Long directional shadows of posts, railings, towers & trees across planks/ground | 1 key shadow-casting light, tight frustum (`PCFShadowMap` on r187+) |
| Water is a flat blue plane | **Planar reflection** (`planarReflection`) + **normal ripples** (`ripples`) + **Fresnel** (`fresnel`) | Mirror cliffs/sky; shimmering glitter path; dark close, mirror-like at horizon | `assets/sea/sea.ts` (`Sea`) or Three.js `Reflector` (NaN-guarded) |
| Water sits frozen | **Flow / UV scrolling + foam mask** (`flowFoam`) | Rolling ripples and shoreward white foam lines wrapping rock shelves | `Sea` drift/capsules (`assets/sea/sea.ts`) or baked shore-depth map |
| Nothing moves in the air | **Particle system** (`particles`) | Spray bursts at rocks, dust motes in beams, drifting embers/snow, distant birds | `assets/glsl/fireEmitters.ts`, `campEmitters.ts`, or `THREE.Points` |
| Waterfalls, spray & smoke look like solid sheets | **Turbulence texture** (`turbulence`) | Break foam rings, spray droplets & shafts into lace, strands & wisps | Animated `fbm` in `noiseGlsl.ts` / fragment shader |
| Light comes from nowhere | **Volumetric lighting / god rays** (`volumetric`) | Visible beam cones, sun shafts through gaps, warm lamp glow sprite | Additive soft-edge cone + `pow(clamp(...))` guard |
| Leaves and sails look like opaque paper | **Subsurface scattering** (`sss`) | Back-light tint where low sun glows through grass, foliage & fabric | `pow(max(dot(V, sunDir), 0.0), 3.0)` additive tint |
| Shadows are dead black, colours don't mix | **Global illumination** (`gi`) | Hemisphere sky light + warm bounce fill lift shade with colour | `HemisphereLight` + shadowless bounce `DirectionalLight` |
| Far hills look as sharp as foreground | **Atmospheric perspective** (`atmosphere`) | Match fog colour to horizon so distance fades in depth & contrast | `FogExp2` scaled by `StyleProfile.lighting.fogScale` |
| Highlights clip, sky reads flat | **Tone mapping + sRGB + gradient sky** (`toneMapping`) | Soft highlight roll-off on sun & water, believable sky gradient & clouds | `StyleProfile.lighting.toneMapping` + `SRGBColorSpace` |

---

## Step 3 — Build Behind Isolated `FX` Switches
Use `assets/scene/realismHelpers.ts` so every technique can be tested alone without disturbing any other subsystem:
- **One flags object:** `const FX = createRealismFlags(location.search);` (supports `?off=poisson,splatting`).
- **One seeded stream per subsystem:** `createSubsystemRng(SEED, 'grass')`, `createSubsystemRng(SEED, 'boulders')`, etc. Never share a global `Math.random()` — toggling one flag must change **only** that technique.
- **Optional preview panel:** `mountRealismPanel(FX)` draws a borderless toggle overlay (`H` hides). Clean up with its returned dispose function.
- **Performance budget:** Use `InstancedMesh` for repeated grass/stones/posts, keep **one** shadow-casting directional light with a tight shadow frustum, and hold total geometry to a few hundred thousand triangles for smooth preview/render speeds.
- **Zero unrequested network fetches:** Build procedural textures/noise in code by default; only fetch CC0 Poly Haven assets via `scripts/fetch_assets.mjs` when intentionally opted in.

```ts
import {
  bakeContactAO,
  createRealismFlags,
  createSubsystemRng,
  mountRealismPanel,
  scatter2D,
} from './realismHelpers';

const SEED = 1337;
const FX = createRealismFlags(typeof window !== 'undefined' ? window.location.search : '');
// Optional browser-only debug toggle panel (`H` hides):
// const disposePanel = mountRealismPanel(FX);

const grassRng = createSubsystemRng(SEED, 'grass');
const grassPts = scatter2D(FX.poisson, grassRng, -60, -40, 60, 40, 0.95);

// Multiply baked contact rings onto an existing terrain vertex AO buffer:
bakeContactAO(tPos, tAO, [{ x: 4, z: 2, r: 4.3, s: 0.65 }], {
  minAO: 0.12,
  bounds: { cx: -45, cz: -10, halfExtent: 170 },
});
```

---

## Step 4 — 3-Spot Zoomed Giveaway Check (5 Questions)
During **Stop 3** (half-scale test still) and **Stop 4** (`render_sheet.mjs` review), inspect **three zoomed crops** in addition to the wide frame:
1. **Where two materials meet** (e.g., grass edge meeting rock, waterline, path border).
2. **Where an object touches the ground** (e.g., post, boulder, wall base, building corner).
3. **A group of plants / scattered objects** (e.g., tufts, bushes, stones, props).

Answer all five questions strictly:
1. Are any two plants, stones, or props the same size and turned the same way?
2. Is any edge perfectly straight that nature would break?
3. Does anything float, without a dark contact line/ring under it?
4. Is any surface one flat colour from edge to edge?
5. Is anything in the shade pure black?

Fix every **"yes"**, capture again, and log the before/after delta in `PRODUCTION.md` Section 7 (append recurring rules to `shorts/<name>/RULES.md`).

---

## Step 5 — Single-Switch Ablation ("What Mattered Most")
When diagnosing why a 3D scene still looks flat — or before locking a hero shot — flip each `FX` flag off **one at a time** (via `?off=<flag>`), compare against all-on, and rank what changes the frame most.

### Reference Benchmark (Sunset Coastal Scene, Mean Pixel Delta vs All-On)
> Measured example from the bundled Scene Realism ablation (960×540, averaged across 2 camera distances). Use as a **priority guide**, not a rigid law — rankings shift by camera distance, time of day, and hero subject.

| Priority | Flag(s) | Observed impact | Takeaway |
|---|---|---|---|
| **Tier 1 (frame-defining)** | `toneMapping` | **54.2** (~7× next flag) | Start with tone mapping + sRGB + gradient sky first; highlights clip and skies collapse without it |
| **Tier 2 (value & material depth)** | `gi` (7.2), `fresnel` (6.6), `flowFoam` (5.2), `poisson` (5.1), `displacement` (4.7), `alphaMask` (4.6), `atmosphere` (4.6), `ao` (4.3) | **4.3–7.2** | Coloured shade, water angle response, natural scatter, jagged silhouettes, aerial depth & contact AO sell wide shots |
| **Tier 3 (surface & motion polish)** | `planarReflection` (3.4), `ripples` (3.3), `sss` (3.0), `proceduralTex` (3.0), `volumetric` (2.5), `softShadows` (1.3) | **1.3–3.4** | Elevate hero framing and lighting direction |
| **Tier 4 (close-up craft)** | `fractalTrees` (0.6), `turbulence` (0.4), `splatting` (0.2), `particles` (0.2), `edgeWear` (0.1) | **0.1–0.6** | Low pixel delta in wide shots, critical in CU/ECU shots and foreground anchors |

---

## Common 3D Environment Pitfalls
- **Dark dashed ring floating on reflective water:** `pow(negative/0, frac)` in a beam/atmosphere shader emitting `NaN` into the `Reflector` pass. Clamp `pow(clamp(x, 0.0, 1.0), e)` and guard reflection texels against `NaN` (`refl.r != refl.r`) falling back to sky color (`references/troubleshooting.md`).
- **Grass/props floating off jagged cliff edges:** placing scattered items using the un-displaced height field after horizontally pushing cliff vertices. Exclude steep cliff-band masks (`band > 0.03`) or place relative to displaced terrain.
- **Over-chipped "dalmatian" paint/plaster:** applying edge-wear noise uniformly across flat faces. Confine wear thresholds near bases, band boundaries, and geometry corners.
- **Foreground bare patches:** scattering foliage only around the hero landmark while forgetting the camera path's near foreground. Run a denser secondary Poisson pass inside the camera's near zone.
- **Regular "sausage ring" stone walls:** identical segment lengths/heights tangent to a curve. Randomize length, height, depth, yaw, tilt, and small XYZ offsets per stone.
