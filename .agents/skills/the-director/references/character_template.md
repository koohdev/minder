# Character Systems — 1:1 `cartoon-shorts-kit` & Generic `CharacterTemplate`

> **WHICH CHARACTER SYSTEM TO USE?**
>
> | Style / Goal | Use This (NO Substitutes!) | Why |
> |---|---|---|
> | **`cartoon-shorts` / 2D card characters in a painted 3D world** | **`assets/cartoon-shorts-kit/kit/character/`** (1:1 exact renderer) | Exact measured bean body, irregular white head (no neck), `#321D26` plum ink, `#2E1415` ball hands, curved stick limbs + 2-bone IK + planted feet, cylinder-wrapped `clothes`, `straw`/`tricorn` hats & spiky `hair`, 9-shape `talk`, `faceChange`, `SiteLight`, `props3`. **Never** approximate this cast with 3D boxes/spheres, cheek blush, necks, or generic `characterTemplate.ts` geometry! |
> | **Non-`cartoon-shorts` custom 3D rigs / roster metadata** | **`assets/character/characterTemplate.ts`** (`CharacterSpec`) | Zero-dep schema, crowd generator, and `validateCharacterRoster()` duplicate/contrast gate. |

---

## Part A — 1:1 `cartoon-shorts-kit` Character System (`assets/cartoon-shorts-kit/kit/character/`)

Read the verbatim measured specs before designing any cast member:
- [`styles/cartoon-shorts-kit/character_sheet.md`](styles/cartoon-shorts-kit/character_sheet.md) (proportions in `D`, ink, color table, 14 common mistakes)
- [`styles/cartoon-shorts-kit/character_techniques.md`](styles/cartoon-shorts-kit/character_techniques.md) (light-following face shade, cylinder clothes, IK skeleton, planted feet)
- [`styles/cartoon-shorts-kit/acting_and_poses.md`](styles/cartoon-shorts-kit/acting_and_poses.md) (timing, 1 f face swaps, chain reactions, big exaggeration, grip)

### Module Map
| File | Key Exports | Role |
|---|---|---|
| `skeleton.ts` | `DIM`, `ik2`, `solvePose`, `local`, `Pose3`, `Face`, `Eyes`, `Mouth`, `MouthShape`, `Foot`, `Joints`, `V3` | Pure 3D two-bone IK solver (`D = 1` head width, feet planted in world space) |
| `paint.ts` | `INK` (`#321D26`), `HAND_INK` (`#2E1415`), `paintMat`, `inkMat`, `stripesTex`, `bandanaTex`, `clothesTex`, `blobTex`, `drawFace`, `faceTex`, `cigarTip`, `applySiteLight`, `Layer`, `Mark`, `SiteLight`, `Lamp`, `Grate`, `Spot` | Light-reactive painted ShaderMaterial, canvas clothes/bandana/face renderer, grate & spot shadows |
| `hats.ts` | `Hat`, `Hair`, `makeHat`, `makeHair`, `capGeo`, `edgeGeo`, `backness` | Painted volume `straw`/`tricorn` hats & spiky `hair` cap that drops to the nape |
| `build.ts` | `buildCharacter`, `disposeCharacter`, `gripOf`, `Style3`, `Env`, `Hanging`, `RED_PIRATE`, `BLUE_PIRATE` | Rebuilds the full 2D-card character on the solved skeleton every frame (`disposeCharacter` frees per-frame trash) |
| `motion.ts` | `STEP_F` (`10.6`), `walk`, `stepWalk`, `stations`, `swingFoot`, `blinkAt`, `faceChange`, `talk`, `MOUTHS`, `clamp`, `smooth`, `ramp`, `mix`, `mix3`, `Word`, `WalkPlan`, `StepPlan` | Pure frame-based planted-foot walks, blinks, ~10 f face swaps, and 9-shape syllable lip-sync |
| `props3.ts` | `barrel`, `mug`, `sword`, `pan`, `spyglass`, `LENS_MAT`, `spoon`, `hook`, `goldRing` | Painted ink-shelled hand/cast props in `D` |
| `Character3.tsx` | `Character3`, `SceneNode`, `Background`, `cameraByPixel`, `Camera3`, `Cam3` | `@react-three/fiber` wrapper + pixel-framed camera helper |
| `debug.ts` | `setSkeletonDebug`, `skeletonDebugDefault`, `addSkeletonOverlay` | Non-depth-tested joint/bone overlay (yellow dots, cyan bones, magenta spine) |
| `loose_eyes.ts` | `LooseEyes`, `drawLooseEyes`, `makeLooseEyes`, `EYES_W`, `EYES_H` | Standalone white eyes over black gag plane |

### Exact `Style3`, `Layer`, `Hat`, `Hair`, `Mark` & `Face` Options
- **Measured `DIM` (in `D` = head width, scaled to world meters via `D_SCALE`, e.g. `0.5` m/D):** `headR: 0.5`, `headH: 0.93`, `spineLen: 1.28`, `chin: 1.08`, `rmax: 0.365`, `rtop: 0.31`, `thigh: 0.65`, `shin: 0.65`, `upperArm: 0.66`, `forearm: 0.46`, `stroke: 0.031`, `hand: 0.08`, `foot: 0.22`, `inkHead: 0.055`, `inkTorso: 0.045`.
- **`Style3` required:** `stripeA`, `stripeB`, `bandana`, `dots`, `skin`, `skinShade: [r, g, b]`.
- **`Style3` optional:** `button`, `width` (bean scale, default `1`), `clothes: Layer[]` (`plain` | `stripes` | `band` | `open` | `panel` | `tail` | `buttons` | `ribs`), `hat: Hat | null` (`straw` | `tricorn` | `null` = none; omitted = polka-dot bandana), `hair: Hair` (`color`, `theta`, `amp`, `spikes`, `tufts`, `vol`, `fall`), `mark: Mark` (`scar` | `slash` | `patch` | `noEye` | `slashV` | `mustache` | `stitched`), `seed`, `hangings: Hanging[]` (`sword`), `furCollar`, `hook`, `hairs`, `coatTail`, `earring`, `size`, `ponytail`.
- **`Face`:** `eyes` (`moon` | `line` | `chevron` | `O` | `arc` | `blank` | `ring` | `big`), `lid`, `blink`, `mouth` (`smirk` | `line` | `wavy` | `teeth` | `o` | `laugh` | `smile` | `talk`), `mouthScale`, `mouthTilt`, `mouthX`, `mouthOpen`, `brows: { ang, height } | null`, `eyesY`, `talk`, `patch`, `markEye`, `locks`, `cigar`, `look`.
- **`Pose3`:** `hips`, `turn`, `lean`, `bend`, `head: { turn, tilt, dx, dy, faceY, hatY, hatTilt, swing }`, `footR`, `footL`, `handR`, `handL`, `coat`, `hook`, `rubber: { R, L, fist, r }`, `elbowPoleR/L`, `kneePoleR/L`, `face`.
- **Hard invariants (`character_sheet.md`):** NO neck, NO nose/ears/blush/wrinkles (mustache acts as nose), dark ball hands `#2E1415` (`0.16 D`), plum ink `#321D26` (never `#000`), `2–4` big saturated shapes (`S = 0.58–0.94`), at most 1 face mark, feet planted (`0 px` slide), face always looks at camera.

### Copy-Ready `cast.ts` + Render Call (matches `assets/cartoon-shorts-kit/examples/pirate_ship/`)
```ts
import { buildCharacter, disposeCharacter, type Env, type Style3 } from '../../kit/character/build';
import { applySiteLight } from '../../kit/character/paint';
import { addSkeletonOverlay } from '../../kit/character/debug';
import type { Face, Pose3 } from '../../kit/character/skeleton';

const SKIN = '#FFF3E3';
export const LEAD: { id: string; style: Style3; face: Face } = {
  id: 'char_lead',
  style: {
    stripeA: '#E54826', stripeB: '#F9F0E7', bandana: '#E13525', dots: '#FBEDE6',
    skin: SKIN, skinShade: [0.82, 0.78, 0.94], width: 1.12,
    clothes: [
      { t: 'plain', color: '#27409A' },
      { t: 'open', s0: 0.46, s1: 1.28, a0: 0.1, a1: 0.3, inner: '#F8EEDF' },
      { t: 'buttons', ang: 0.5, s0: 0.62, s1: 0.94, n: 3, r: 0.04, color: '#F2B92E' },
      { t: 'band', s0: 0.28, s1: 0.46, color: '#E3352B' },
    ],
    hat: { t: 'tricorn', color: '#22306B', trim: '#F2B92E' },
    hair: { color: '#3B2A26', theta: 0.75 },
    mark: { t: 'mustache' },
  },
  face: { eyes: 'moon', lid: 0.42, mouth: 'teeth', brows: { ang: -0.14, height: 0 }, eyesY: 0.035 },
};

// Build per frame inside a group scaled by D_SCALE (e.g. 0.5 m per D), passing cam & light in D-space:
const g = buildCharacter(pose, LEAD.style, env);
if (debugSkeleton) addSkeletonOverlay(g);
parent.add(g);
applySiteLight(parent, siteLight);
// On next frame / unmount:
parent.remove(g);
disposeCharacter(g);
```
> Copy `assets/cartoon-shorts-kit/examples/pirate_ship/cast.ts` + `acting.ts` + `checks.ts` verbatim as your starting template, and check contacts/camera with zero rendering before animating. **Note:** `kit/character/*` imports **only `three`** (except `Character3.tsx` which also imports `react` and `@react-three/fiber`). Do not rewrite `kit/character/` silently — if a new hat, garment layer, or mark is truly missing, explain the minimal addition and ask first.

---

## How to Make New Cast Members & Custom Pieces (Step-by-Step)

### Template vs. Concrete Style (Why Both Systems Exist)
`the-director` separates **generic template contracts** from **concrete style renderers**:

| Generic Template Layer (Any Style) | Concrete 1:1 `cartoon-shorts` Implementation |
|---|---|
| `assets/character/characterTemplate.ts` (`CharacterSpec`, `SHARED_ANIMATIONS`, `validateCharacterRoster`) | `assets/cartoon-shorts-kit/kit/character/` (`buildCharacter`, `Style3`, `Pose3`, `Face`, `motion`, `hats`, `props3`) |
| `assets/sea/sea.ts` (base ocean shader) | `assets/cartoon-shorts-kit/kit/sea.ts` (exact kit ocean) & `assets/examples/cartoon-shorts/island-sea/` (sky-reflecting example) |
| `assets/scene/assetContracts.ts` (material/prop/anchor contracts) | `assets/cartoon-shorts-kit/kit/` (`Builder`, `paintedWood`, `cloth`, `Ropes`, `inkOutline`, `mountLight`) |
| `assets/studio/` (previewer shell) | Wraps either `kit/character/` (for `cartoon-shorts`) or a custom renderer (for new styles) |

### Recipe 1: Add a New Character to a Remotion Short (`shorts/<name>/cast.ts`)
1. Copy `assets/cartoon-shorts-kit/examples/pirate_ship/` to `shorts/<name>/` (or scaffold with `--with-cartoon-kit --with-pirate-ship`).
2. Add a new `CastMember` entry in `shorts/<name>/cast.ts` as **pure `Style3` + `Face` data**:
   - Pick **near-white skin** (`#FEF9F6`, `#FFF3E3`, `#FBF6F1`, `#FDF8F5`, `#FFF9F8`) with **daylight lilac shadow** `skinShade: [0.916, 0.89, 0.946]` (matching `build.ts` `RED_PIRATE`).
   - Pick **2–4 big saturated clothing shapes** (`S = 0.58–0.94`), clearly distinct from the lead and other NPCs.
   - Give every character a **unique silhouette** via `hat` (`tricorn` / `straw` / omitted=`bandana` / `null`), `hair`, `width` (`0.9–1.2`), `size` (`0.9–1.1`), and optional `coatTail`, `furCollar`, `ponytail`, `earring`, `hook`, `hangings`.
   - Use **at most 1 face `mark`** (`mustache`, `patch`, `scar`, `slash`, `slashV`, `stitched`). **No nose, ears, neck, or cheek blush.**
   - Set a deterministic `seed` so the hand-drawn head/bean wobble stays unique and locked per frame.
3. Add a pure pose function `myCharPose(f: number): Pose3` in `shorts/<name>/acting.ts` using `stance()`, `stepWalk()`, `talk()`, `blinkAt()`, `faceChange()`, `ramp()`, `mix3()`.
4. Add clearance/foot/hand checks in `shorts/<name>/checks.ts` and run `esbuild` + `node out/checks.cjs` until `RESULT: PASS`.

### Recipe 2: Add a New Character to Object Studio (`CHARACTER_PRESETS` / `catalog.ts`)
1. In your Studio project's preset list (e.g. `studio/src/editor/projectSchema.ts` `CHARACTER_PRESETS` — or directly in `studio/src/catalog.ts` `CHARACTER_ITEMS`), add a new `CharacterSpec` with:
   - `id` prefixed `char_` or `npc_` (matching `PRODUCTION.md`).
   - Unique `palette.{primary, secondary, accent}` (check primary-vs-accent contrast `>= 1.8:1` and RGB distance `>= 30` from lead/other NPCs).
   - Unique `head.{hairStyle, headgear, eyewear, mark}`, `outfit.{top, outerwear}`, `accessories`, `loadout`, and `seed`.
2. Run **`validateCharacterRoster(CHARACTER_PRESETS)`** — fix any `errors`, `warnings`, or `duplicates` before rendering.
3. Wire your Studio wrapper (`buildCharacter(pose, specToStyle3(spec), env)`) to pass `camPos` into `update(t, dt, camPos)` so the 2D head/face always tracks the camera.
4. **If `project.json` persists actors on disk:** hard-refresh any open Studio tab (`Ctrl+Shift+R`) after editing `project.json` or presets so stale browser state doesn't auto-save old specs back over your new cast.

### Recipe 3: Author Brand-New Custom Pieces (Keep 1:1 Fidelity)
Never invent a separate 3D puppet. Extend **one piece at a time** using the exact `paintMat` + `inkMat(INK, THREE.BackSide)` (`#321D26`) style:

| Piece You Need | Where to Add | Exact Rules to Keep 1:1 Look |
|---|---|---|
| **New clothing layer** (collar, sash, apron, pocket, stripe) | `kit/character/paint.ts` (`Layer` union + `clothesTex()`) | Draw inside the `1024×640` torso wrap (`X(ang)`, `Y(s)`), stroke borders with `INK` (`#321D26`, width `T`), keep 2–4 big clean shapes |
| **New `Hat`** (cap, helmet, crown, beanie) | `kit/character/hats.ts` (`Hat` union + `makeHat()`), or attach to head frame in wrapper | Use `lathe` + `inflate(profile, 0.04)` `BackSide` ink shell with `painted()` mat. **Suppress `hair.tufts`, `hair.vol`, and `hair.fall`** (or `hair: undefined` for beanies/bandanas) so hair never clips through the hat! |
| **New `Hair` style** | `Style3.hair` config (or `hats.ts` `makeHair()`) | Tune `theta` (front hairline), `amp`/`spikes` (fringe), `tufts` (crown spikes), `vol` (puff), `fall` (`{ phi, width, length }`), or `ponytail` |
| **New face `Mark`** | `kit/character/paint.ts` (`Mark` union + `drawFace()`) | Draw in `D` coords using `FACE_INK` (`#2B1820`), scaled by `comp` and shifted by `dx`/`dy` so it slides cleanly when turning |
| **New eyewear / glasses** (wrapper overlay) | Attach in head frame at `dCam = max(dist - (BIAS + 0.585), ...)` | Apply the **exact same `rel`, `slide`, `comp`, `dx = (sg * slide) / 2`, `ey = -(eyesY + faceY)` math** as `build.ts`, hide when `|rel| >= 2.2`, keep lens radius `<= 0.096 D` so rims never hit the mouth |
| **New hand prop** (`props3`) | `kit/character/props3.ts` | Put **origin at the exact grip point** where the `#2E1415` ball hand (`0.08 D` radius) rests; build with `paintMat` + `BackSide` `inkMat(INK)` shell; cache by `light`; attach to `jt.handR` / `jt.handL` |
| **New pose / move** | `acting.ts` (or wrapper `evalPose()`) | Pure function of frame `f` (no state, no `Math.random()`); use `stance()` + `stepWalk()` + `blinkAt()` + `ramp()`; set **`head.turn = camAz`** (±small `0.06–0.12` offset max) so eyes and mouth stay centered toward the camera at 3/4 angles |
| **Badge / button overlap check** | `clothes` layer ordering | Keep badges off double-breasted coat lapels (`outerwear === 'field_coat'`), or shift `ang` outward (`0.74`) so buttons stay symmetrical |

### Recipe 4: Make a Brand-New Reusable Style Pack (Beyond `cartoon-shorts`)
1. Create a new `StyleProfile` preset in `assets/style/styleProfile.ts` (and run `node scripts/director_check.mjs --self-check --sync-mirrors`).
2. Add its measured rules doc at `references/styles/<style_id>_rules.md`.
3. Build a single rig factory implementing `CharacterRigHandle<THREE.Group>` from Part B (`assets/character/characterTemplate.ts`) and reuse `validateCharacterRoster()` + `SHARED_ANIMATIONS` + `SHARED_EXPRESSIONS` + `SHARED_VISEMES`.

### Visual Verification Checklist (Always Run After Cast Edits)
- [ ] `validateCharacterRoster()` returns `0` errors, `0` warnings, `0` duplicates.
- [ ] Check every cast member **individually** AND in **Lineup** mode (`2. Front` + 3/4 orbit).
- [ ] Confirm `minY = 0.000m`, zero hair clipping through hats/caps/beanies, glasses/sunglasses centered with space above the mouth, faces stay centered at 3/4 angles, and hand props connect to `#2E1415` ball hands with zero gap.

---

## Part B — Generic Modular Character Template (`assets/character/characterTemplate.ts`)

Use Part B for **non-`cartoon-shorts` custom 3D rigs** or as metadata/roster validation alongside Part A.

**Rule:** Treat characters like a **game character creator in code** — **1 shared rig factory + N data-only remixes + 1 shared animation library**. Never duplicate a rig or write separate animations per character.

## Remix vs. New Base Topology
- **Remix (`createCharacterRemix`):** every human/humanoid character (lead, villain, guard, merchant, crowd NPC) — vary palette, outfit, hair/headgear, proportions, face, accessories, and hand props.
- **New `baseTemplateId`:** *only* when body topology genuinely changes (quadruped, winged creature, wheeled robot).

## Joint, Socket & Facing Conventions
Neutral pose (`createDefaultRigPose()`): meters, **`+Y` up**, **`+Z` forward**, feet grounded at `y = 0`. For `2d-card-billboard` rigs, render arms **behind** the torso path so shoulder caps tuck cleanly (draw an arm in front only for intentional cross-body actions).

| Group | Canonical Names | Purpose |
|---|---|---|
| Core (`SHARED_RIG_JOINTS`) | `root`, `hips`, `spine`, `neck`, `head`, `shoulderL/R`, `armL/R`, `handL/R`, `legL/R`, `footL/R` | Base biped skeleton required on all `'biped-default'` rigs |
| Extended (`EXTENDED_RIG_JOINTS`) | `chest`, `elbowL/R`, `kneeL/R` | Optional mid-limb & torso bends for pointing, crouching, running |
| Sockets (`RIG_SOCKETS`) | `propR`, `propL`, `eyeTarget` | Attachment points for handheld props and gaze look-at |

## Runtime Rig Contract (`CharacterRigHandle<TObj>`)
Every `buildFromTemplate(spec, style)` factory should return this contract (matches `studio/src/catalog.ts`):
```ts
{ group, setMove?, setExpression?, setViseme?, setHandProps?, setEmotionTint?, setOutlineScale?, update?, dispose?, cam? }
```
- `update(t, dt?, cameraOrTarget?)` runs deterministically from `t` (never `Math.random()` or wall clock).
- `setOutlineScale(scale)` respects `style.outline.scope` (`'characters'` / `'all'`).

## Expressions, Lip-Sync Visemes & Acting Presets
- **Expressions (`SHARED_EXPRESSIONS`):** `neutral`, `happy`, `sad`, `angry`, `surprised`, `focused`, `skeptical`, `determined`, `scared`, `smirk`.
- **Lip-Sync Visemes (`SHARED_VISEMES`):** `closed`, `small`, `open`, `wide`, `round`, `fv`, `mbp`.
  - **Discipline rule:** keep `viseme = 'closed'` during silence and **narrator / off-screen VO lines**. Open mouth shapes only during that specific character's quoted or on-screen spoken lines.
- **Acting Presets (`SHARED_ACTING_PRESETS`):** ready-made move + expression + viseme + gaze bundles (`neutral_idle`, `explain`, `alarmed`, `suspicious`, `triumphant`, `weary`, `command`, `sneak`).

## Quick Cast & Crowd Recipe
```ts
import {
  createCharacterRemix,
  createCrowdVariants,
  createSeededRng,
  validateCharacterRoster,
  type CharacterSpec,
} from './characterTemplate';

export const CHAR_LEAD: CharacterSpec = createCharacterRemix({
  id: 'char_lead',
  name: 'Lead',
  role: 'lead',
  palette: { primary: '#2d4b73', accent: '#f59e0b', hair: '#1f1b18' },
  outfit: { outerwear: 'field_coat', beltGear: 'utility_belt' },
  head: { hairStyle: 'swept_back', headgear: 'none' },
  seed: 101,
});

// Deterministic distinct background NPCs in one call (no Math.random())
export const CROWD_NPCS: CharacterSpec[] = createCrowdVariants(6, {
  idPrefix: 'npc_town',
  namePrefix: 'Townsperson',
  startSeed: 200,
  rightHandPool: ['none', 'lantern', 'crate', 'parcel'],
});

// Pre-registration gate: catches duplicate IDs, exact & near-hex clones,
// silhouette collisions, low contrast, bad hex, and lead-vs-NPC color blend.
const check = validateCharacterRoster([CHAR_LEAD, ...CROWD_NPCS]);
if (check.errors.length > 0) throw new Error(check.errors.join('\n'));
if (check.warnings.length > 0) console.warn(check.warnings);
```
- Use `createSeededRng(seed)` for any custom procedural variation.
- `findDuplicateCharacterLooks(specs)` remains exported for quick exact-duplicate checks (normalized `#rgb`/`#rrggbb` + full palette, hair/headgear/eyewear/mark, outfit, and accessory fields).

## Shared Animations & Studio Registration
- Add each new move (e.g. `salute`, `dig`, `carry_box`) **once** to the project's shared animation module and `SHARED_ANIMATIONS` (targeting `ALL_RIG_JOINTS` and `baseTemplateId: 'biped-default'`). Every remix inherits it automatically.
- Register every `CharacterSpec` in `studio/src/catalog.ts` under `CHARACTER_ITEMS` wrapping `buildFromTemplate(spec, style)`, with `id` identical to `PRODUCTION.md` (`char_*` / `npc_*`). Keep `MOVE_NAMES` aligned with `SHARED_ANIMATIONS` IDs.
