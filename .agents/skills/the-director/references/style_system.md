# Style System & Creating New Styles (`assets/style/styleProfile.ts`)

`the-director` ships with one built-in preset — **`cartoon-shorts`** — and a pure TypeScript contract (`assets/style/styleProfile.ts`) shared by Object Studio, Three.js scenes, and Remotion.

> **Single Source of Truth:** Edit `assets/style/styleProfile.ts` only, then sync the standalone Studio copy (`assets/studio/src/styleProfile.ts`) with:
> `node scripts/director_check.mjs --sync-mirrors`

## Built-In Preset: `cartoon-shorts`

> **Full measured rules & bundled 1:1 `cartoon-shorts-kit` engine:** read [`references/styles/cartoon_shorts_rules.md`](styles/cartoon_shorts_rules.md) whenever `ACTIVE_STYLE.id === 'cartoon-shorts'`. `assets/character/characterTemplate.ts`, `assets/sea/sea.ts`, `assets/glsl/`, and `assets/studio/` stay intact as the **generic template contracts** for any style, while `assets/cartoon-shorts-kit/` and `references/styles/cartoon-shorts-kit/` are the **concrete 1:1 `cartoon-shorts` implementation**.

| Axis | Default |
|---|---|
| Format & FPS | `9:16` (`1080×1920`), `30 fps`, `on-ones` cadence |
| Camera | Vertical FOV **`87.7°`** (`lensKit`: tight `74°`, wide `100°`), `cut` transitions, safe frame ON |
| Surface & Props | `as-authored`, `propStyle: 'match'`, `matte-painted`, `hero-dense` |
| Outline | `inverted-hull`, `scope: 'characters'`, plum ink `#3b2235`, `scale: 1.5` (world minimal/none) |
| Lighting & Grade | `GoldenHour`, `Neutral` tone mapping, `saturation: 1.12`, `contrast: 1.06`, `shadowTint: #2c2d3e` |
| Characters | `2d-card-billboard`, `stylized`, `canvas-painted` face following light, `castShadows: true` |
| Shaders | `fireStyle: 0.1`, `seaStroke: 1.0`, `seaWarm: 0.75` |
| Post & Captions | `grain: 0.0`, `vignette: 0.05`, `word-by-word` (`captionStyle: 'lower-third'`) |

## Schema & Runtime Status
Do not chase unimplemented knobs — check where each section is currently applied:

| Section / Field | Status | Consumer / Pure Helper |
|---|---|---|
| `camera.aspect`, `animation.targetFps`, `animation.cadence` | **Live** | Studio + Remotion `Root.tsx` & `stepTimeByCadence()` |
| `palette.saturation`, `palette.contrast` | **Live** | Studio + Remotion via `getCssGradeFilter(style)` |
| `lighting.{mood,toneMapping,exposureOffset,fogScale}` | **Studio + Helper** | `stage.applyMood` (12 exact `LIGHT_MOODS`); Remotion reads `exposureOffset` via `getCssGradeFilter(..., { includeExposure: true })` |
| `render.{finish,propStyle,roughnessBias,metalnessBias,toonSteps}` | **Studio** | `applyStudioStyle.ts` (`roughnessBias`/`metalnessBias` apply when `finish !== 'as-authored'`) |
| `outline.{mode,scope,color,scale}` | **Studio / Rig** | `scope: 'characters'` keeps ink off world meshes; rigs read `setOutlineScale` |
| `shaders.{fireStyle,seaStroke,seaWarm}` | **Live (GLSL)** | Wired to `uStyle`, `uStroke`, `uWarm` uniforms on fire/hearth & `Sea` shaders |
| `camera.{defaultFov,lensKit,showSafeFrame,transitionFeel}` | **Studio / Remotion** | FOV & safe frame in Studio; `transitionFeel` consumed by timeline transitions |
| `post.{grain,vignette,captions,captionStyle}` | **Studio / Remotion** | Vignette/grain overlays & caption layout preset |
| `animation.easing` | **Helper** | `evaluateEasing(t, style.animation.easing)` |
| `colorScript` | **Helper** | Per-act/beat overrides via `resolveStyleForBeat(base, beatIdOrMood)` |
| `palette.{accent,shadowTint,highlightTint}` | **Guide / Token** | Shared scene color-script tokens (accent also previews active style swatch) |
| `characters.{medium,proportions,faceRender,faceFollowsLight}`, `props.{materialFeel,detailDensity,bevelSoftness,contactShadow}`, `animation.{squashStretch,anticipation,cameraDrift,idleMotion}` | **Guide** | Authored-build targets for scene, rig, and asset generators |

## Creating or Customizing a Style

1. **Live in Object Studio (fastest):** Open **Inspector → Style Pack → Save As New**, tune sliders, then **Copy TS** (or download `activeStyle.ts`). `serializeStyleAsTs(profile, importPath)` defaults `importPath` to `'../../src/style/styleProfile'` so pasted files work directly with `assets/remotion/Root.tsx`.
2. **In code (reusable preset):** Copy `BUILTIN_STYLES[0]` inside `assets/style/styleProfile.ts`, adjust fields (always check `validateStyleProfile(profile)`), then run `node scripts/director_check.mjs --sync-mirrors`.

## Per-Act Color Script (Visual Progression)
Avoid locking an entire short to one lighting mood. Define optional `colorScript` overrides on your `ACTIVE_STYLE` and resolve per shot with `resolveStyleForBeat`:

```ts
import { resolveStyleForBeat, type StyleProfile } from '../../src/style/styleProfile';

const STYLE: StyleProfile = {
  ...ACTIVE_STYLE,
  colorScript: {
    hook: { mood: 'HookPunch', saturation: 1.18, contrast: 1.1 },
    crisis: { mood: 'TorchNight', shadowTint: '#1f1620', vignette: 0.14, fogScale: 1.3 },
    payoff: { mood: 'GoldenHour', saturation: 1.15, vignette: 0.04 },
  },
};

const shotStyle = resolveStyleForBeat(STYLE, shot.mood ?? shot.act);
```

## Wiring Helpers
- **Cadence:** `stepTimeByCadence(t, fps, style.animation.cadence)` (includes `+1e-6` float guard).
- **Easing:** `evaluateEasing(progress01, style.animation.easing)` (`linear` | `snappy` | `bouncy-overshoot` | `smooth-cinematic` | `stepped`).
- **CSS Grade:** `getCssGradeFilter(style)` (Studio WebGL already applies `exposureOffset`; pass `{ includeExposure: true }` in non-WebGL/DOM renders).
- **Hydration & Validation:** `normalizeStyleProfile(raw)` safely upgrades persisted/imported JSON; `validateStyleProfile(profile)` catches bad moods, hex colors, or inverted `lensKit` FOVs.
- **Shaders:** `fireMat.uniforms.uStyle.value = style.shaders.fireStyle;`, `sea.update({ stroke: style.shaders.seaStroke, warm: style.shaders.seaWarm, ... })`.
- **Remotion Resolution & FPS:** `getAspectDimensions(style.camera.aspect)` and `style.animation.targetFps`.
