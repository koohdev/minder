# Custom Instanced GLSL Shaders (`assets/glsl/`)

Instanced flame, ember, and snowfall modules (depend only on `three`). Every flame batch renders in **one WebGL draw call** via `InstancedBufferGeometry` using top-left scene coordinates mapped into an `OrthographicCamera`.

## 1. File Dependencies (Copy Safely)
Use `scripts/scaffold.mjs --with-fire` or `--with-camp` so dependencies stay intact:
- **Multi-variant fire + embers:** `noiseGlsl.ts` + `fireGlsl.ts` + `fireEmitters.ts`
- **Hearth/lantern + swirling embers + snow:** `noiseGlsl.ts` + `fireGlsl.ts` + `fireEmitters.ts` (provides `seededRand` & shared types) + `campGlsl.ts` + `campEmitters.ts`

## 2. Ready-to-Use Factory Helpers (Recommended)
Factories automatically set `frustumCulled = false`, `transparent: true`, `depthWrite: false`, wire `styleProfile.shaders.fireStyle`, clamp negative intensities, default `sceneHeight` to `1080`, and return `{ object, geometry, material, update(timeSec, overrides?), dispose() }`.

```ts
import { createFireMesh, createEmberPoints, type FireEmitter } from "./fireEmitters";
import { createHearthFireMesh, createHearthEmberPoints, createSnowPoints } from "./campEmitters";
import { ACTIVE_STYLE } from "../style/styleProfile";

const emitters: FireEmitter[] = [
  { x: 420, y: 680, w: 90, h: 110, lean: 18, tiltDeg: 0, layer: 1, variant: 0, seed: 1.3 },
  { x: 640, y: 710, w: 28, h: 36, lean: 4, tiltDeg: 0, layer: 1, variant: 2, seed: 4.7 },
];

const fire = createFireMesh(emitters, { sceneHeight: 1080, styleProfile: ACTIVE_STYLE });
const embers = createEmberPoints(emitters, { count: 48, sceneHeight: 1080, scaleY: canvasH / 1080, pixelRatio: renderer.getPixelRatio() });
const snow = createSnowPoints({ sceneWidth: 1920, sceneHeight: 1080, heatOrigin: [960, 780], heatRadius: 24000, scaleY: canvasH / 1080, pixelRatio: renderer.getPixelRatio() });

scene.add(fire.object, embers.object, snow.object);

// Every frame (t = frame / fps):
fire.update(t);
embers.update(t);
snow.update(t);

// Cleanup:
fire.dispose(); embers.dispose(); snow.dispose();
```

## 3. Shader Variants & Key Uniforms
- **`fireGlsl.ts` variants:** `0` blaze, `1` wide surface/rooftop fire, `2` tight torch, `3` taller beacon.
- **`campGlsl.ts` variants:** `0` main hearth, `1` side tongue, `2` small lantern (`0.45` halo multiplier).
- **Shared uniforms:** `uTime` (`frame / fps`), `uIntensity` (clamped `>= 0`), `uStyle` (`0` cel-banded → `1` smooth volumetric, mapped from `StyleProfile.shaders.fireStyle`), `uSceneHeight` (required for ortho Y-flip).
- **Points uniforms:** `uPixelRatio`, `uScaleY` (`canvasH / sceneHeight` so particle weight stays identical at `--scale=0.5`), `uDrift` (embers), `uSceneSize` (snow, guarded `>= 1`), `uHeatOrigin`, `uHeatRadius` (snow warm tint falloff in px²).

## 4. Safety & Notes
- Always build emitters via `buildFireInstancedGeometry` / `buildEmberGeometry` / `buildHearthFireInstancedGeometry` / `buildHearthEmberGeometry` / `buildSnowGeometry` if constructing custom materials. Empty `emitters` arrays safely return zero-vertex geometry.
- `gl_PointSize` is clamped to `[0, 128]`. Shared `noiseGlsl.ts` holds `snoise`, `fbm`, and `shadeFlameColor`.
- Shader NaN/culling rules live in [troubleshooting.md](troubleshooting.md).
