# Procedural Three.js `Sea` Shader (`assets/sea/sea.ts`)

Self-contained Three.js water module (imports only `three`) with deterministic swell, reflected sky, sun/moon glint lane, golden low-sun path, stylized comma wave strokes, capsule foam rings, V-wakes, drift, buoyancy math, and clean `dispose()`.

## 1. Quick Integration

```ts
import * as THREE from "three";
import { Sea, WAVES, seaColorsFromStyle } from "./sea";
import { ACTIVE_STYLE } from "../style/styleProfile";

const sea = new Sea(scene, WAVES, { rings: 260, sides: 256, radius: 3000 });
const colors = seaColorsFromStyle(ACTIVE_STYLE, {
  near: "#15637a",
  far: "#2b6f94",
  crest: "#4cc0c8",
  sky: "#6fa8dc",
  horizon: "#d8eaf7",
  foam: "#f3f7fa",
  fog: "#cfe2f2",
  fogD: [180, 1800], // scaled inversely by ACTIVE_STYLE.lighting.fogScale
  sunGlint: 1.0,
});

// Every frame (t = frame / fps):
sea.update(t, camera, {
  ...colors,
  sun: new THREE.Vector3(0.4, 0.22, -0.9).normalize(),
  sunCol: "#ffd08a",
});

// Cleanup on unmount / shot change:
sea.dispose();
```

`seaColorsFromStyle(style, overrides?)` maps `style.shaders.seaStroke` → `stroke`, `style.shaders.seaWarm` → `warm`, and divides `fogD` by `max(style.lighting.fogScale, 0.1)`. Passing zero overrides yields a neutral ocean default.

## 2. Sun Path & Stylized Strokes
- **Specular glint (`sunGlint`)**: sharp reflection (`powPos(sd, 900.0)`) + broad glow (`powPos(sd, 60.0)`) + twinkling spark cells along `powPos(sd, 18.0)`. Works for sun or moon.
- **Low-sun warm path (`warm`)**: when `warm > 0` and `uSun.y < 0.6`, azimuth-aligned water warms toward `uSunCol` with a FBM-modulated golden glitter trail (`0` for noon/overcast, `0.6–1.0` for golden hour).
- **Wave strokes (`stroke`)**: two distance-blended comma layers (near ~3 m, far 3× up to 420 m) with bright crest commas, dark trough commas, and animated whitecaps.

## 3. Mesh, Units & Safety Guards
- Units are **metres**, `y = 0` is calm sea level. Radial mesh centers on `uCam` snapped to a `4 m` grid so waves do not swim. Waves fade from `120 m` to `420 m` to prevent horizon aliasing.
- Wave arrays are padded to 4 entries with precomputed `(dx, dz, k, omega)` on CPU; `len`, `fogD`, `sun`, and `wake.dir` are guarded against zero-length / divide-by-zero / `pow(0, e)` NaNs across ANGLE and SwiftShader.
- Zero per-frame `THREE.Color` or wave-array allocations in `update()` / `height()` / `floatHull()`.
- Early-outs skip ripples beyond 140 m, strokes beyond 420 m, Voronoi `cells()` when no foam/crest is present, and the entire lighting body behind full fog (`fo >= 0.999`).
- Includes `#include <tonemapping_fragment>` and `#include <colorspace_fragment>`.

## 4. Foam Capsules, V-Wakes, Drift & Buoyancy
- **Foam capsules (`MAXE = 8`)**: `sea.foam = [{ a: [x0, z0], b: [x1, z1], r: 2.2 }]` (`a === b` for a buoy/pillar).
- **V-wakes (`MAXK = 4`)**: `sea.wakes = [{ c: [x, z], dir: [cos(ry), sin(ry)], L: 18, B: 5, vel: 4.5 }]` (`dir` is normalized safely on CPU).
- **Current / drift**: `sea.drift = (t) => [t * 0.8, 0]` (drifts waves, strokes, and foam together).
- **Exact buoyancy**: `sea.height(x, z, t)` and `sea.floatHull(x, z, headingY, length, beam, t)` match the vertex shader 4-wave sum (`sea.roll` scales pitch/roll, default `1`).

## 5. Performance Notes
- Use `{ rings: 160, sides: 160 }` when testing under software WebGL (`--gl=swangle`).
- Pass `{ doubleSide: false }` if the camera never goes underwater.
