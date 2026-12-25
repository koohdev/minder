# Director Workflow — Craft, Breakdown, Manifest & Guardrails

Canonical reference for **story direction, film grammar, asset continuity, tiered approval stops, and production invariants**. Keep one living plan per project (`shorts/<name>/PRODUCTION.md`, copied from `assets/templates/PRODUCTION.md`) and append every revision note to `shorts/<name>/RULES.md`.

---

## 1. Three Entry Modes (Tiered Approval Stops)

Pick the lightest mode that fits the request — do not block simple iterations behind unnecessary gates.

| Mode | Trigger | Flow & Stops |
|---|---|---|
| **A — Full New Production** | Raw idea / topic | **1.** Fact-check real claims (2 solid sources preferred; drop what fails). **2.** Pitch `StyleProfile`, aspect (`9:16`/`16:9`/`1:1`), FPS, length, and crisp **Script Overview** (hook, curiosity gap, spine, payoff, loop, WPM budget). **→ Stop 1.** **3.** Write full VO + `voice_<lang>.txt` + `shorts/<name>/PRODUCTION.md`. **→ Stop 2** (user supplies audio + optional `words.json`). *(Stops 1 & 2 may be batched when the user asks for an immediate draft.)* |
| **B — Pasted Script** | Finished VO script | Skip Stop 1. Run Phase 1 (Visual Bible + color script) → Phase 2 (5-col table + `<!-- shot-manifest -->` JSON) → Reuse Ledger → save `PRODUCTION.md` → run `scripts/director_check.mjs`. Confirm plan/audio (**Stop 2**) before building unless asked to build directly. |
| **C — Revision / Fast-Path Patch** | Scoped note / tweak | Skip re-running Phase 1 & 2. Log a numbered rule in `shorts/<name>/RULES.md`, patch only affected shot/asset/line, re-run `director_check.mjs` + one targeted `--frames` or still check, and deliver the delta. |

### Complete Stop Table (Modes A & B)

| Stop | User Approves | Hard Gate |
|---|---|---|
| **Stop 1** | Angle, fact-check, `StyleProfile`, Script Overview | Do not write/code the full video before angle & style lock (unless batched) |
| **Stop 2** | Full script inside `PRODUCTION.md` + audio master (`words.json` if any) | Audio duration becomes the single master clock |
| **Stop 3** | Registered Studio assets + movie registered in Studio Editor + **one** half-scale test still | Do not animate/render the full cut until set, timeline & look pass |
| **Stop 4** | Final master (+ optional captions) + pass/fail numbers | Never upload/publish; review sheet & loop strip first |

---

## 2. Storytelling, Retention & Voiceover Craft

Design the story before breaking shots. Apply this checklist during Script Overview and VO drafting:

- **Dual Visual + Verbal Hook (1–3 s):** Open mid-action. Frame 0 must show tension, scale, or an odd visual *while* the first sentence poses a concrete stake or contradiction. Ban slow fade-ins, logos, greetings, and throat-clearing.
- **Curiosity Gap / Open Loop:** Promise a question, reversal, or hidden mechanism in the first 3–5 s that is only resolved at the climax/payoff. Never spoil the answer in the hook.
- **Dramatic Spine:** Anchor even a 45 s short on **Want → Obstacle → Turn → Stakes**. If no one wants anything or nothing resists them, rewrite the angle.
- **Show-Don't-Tell Subtext:** Pair literal visual anchors ("Say Dog, See Dog") with emotional or causal consequence. Instead of merely showing an object named in VO, stage who reaches for it, what it breaks, or what looms behind it.
- **Retention & Pacing Rhythm:**
  - **Pattern interrupt every 2–5 s** (Shorts) or **4–7 s** (16:9): jump shot size/angle, flip lighting/prop state, reveal new depth, or drop an audio sting.
  - **Escalation ladder:** Each beat raises risk, speed, scale, or irony.
  - **Breathing room:** Insert one deliberate 0.5–1.5 s hold, quiet gap, or stripped sound bed just before the climax so the turn hits harder.
  - **Twist / Payoff:** Deliver the open loop cleanly with an unmistakable visual peak.
- **Seamless Loop Engineering (for looping Shorts):** Match the last ~12 frames into the first ~6 frames on **subject placement, camera velocity direction, lighting mood, and audio tail** (sentence bridge or decaying ambience). Verify using `scripts/render_sheet.mjs` loop strip.
- **Voiceover (VO) Craft:** Write for the ear — active verbs, concrete nouns, zero filler adjectives, and varied sentence rhythm (alternate 4–7 word punches with 10–14 word setups). Target **~140–150 WPM** baseline (130–140 for heavy drama, 155–165 for crisp explainers). Plan sonic contrast: tight/dry voice, sparse bed under dialogue, intentional silence before key words.

---

## 3. Phase 1: Research, Visual Bible & Act Color Script

Complete **before** Phase 2 and write into `PRODUCTION.md`:

1. **Inventory Every Entity:** Characters (`char_<id>`), Factions (`fac_<id>`), Locations (`loc_<id>`), Distinct NPCs (`npc_<id>`), Reusable Props (`prop_<id>`), and Audio/SFX (`sfx_<id>`).
2. **Research Real / Canon References:** Web and image lookup for uniforms, architecture, eras, vehicles, props, and likenesses. Never guess when source material exists.
3. **Lock Original Designs:** Where no reference exists, define silhouette, proportions (matching active `StyleProfile`), layered clothing/gear, palette, headgear/marks, and material/weather cues.
4. **Build the Distinct NPC Roster:** Every background character gets a unique `npc_<id>` built as a data-only `CharacterSpec` remix (`references/character_template.md`). Vary silhouette, garment, color, headgear, build, prop, and deterministic `seed`. Run `validateCharacterRoster()` — zero clones.
5. **Define the Act / Beat Color Script:** Plot palette and lighting shifts across the arc (e.g., baseline calm → rising warmth/contrast → climax peak → aftermath/loop match) using `StyleProfile.colorScript` / `LIGHT_MOODS` IDs, plus recurring **visual motifs** (object, shape, or color echoed across acts).
6. **Plan 3D Scene Realism (for 3D `loc_*` environments):** List every visible element under **Ground & rock**, **Built things**, **Plants**, **Water**, and **Light & air**, then assign one line each as **`technique → where → job`** (never decorative buzzwords) and put active techniques behind isolated seeded `FX` switches (`references/scene_realism.md`, `assets/scene/realismHelpers.ts`). Respect the active `StyleProfile` (e.g., `Neutral` vs `ACESFilmic` tone mapping).

---

## 4. Phase 2: Timed & Packed Breakdown + Film Grammar

### Scene Craft & Shot-Level Film Grammar
- **Timestamps & Pacing:** `MM:SS - MM:SS` at ~140–150 WPM, or locked to exact `words.json` / audio timestamps when audio exists.
- **Literal "Say Dog, See Dog" + Subtext:** Every spoken phrase maps to concrete visible action/object. Never skip lines.
- **Packed FG / MG / BG Depth:** Layer foreground frame anchor, midground subject/action, and background scale/atmosphere. Zero empty single-object frames, flat vector rectangles, or bare primitive boxes — specify articulated trim, bevels, fasteners, decals, clutter, contact shadows, and textured/HDRI environments. For 3D scenes, enforce the `technique → where → job` table in `references/scene_realism.md`.
- **Blocking & Staging:** Keep silhouettes readable against their background value; stage character spacing and depth planes deliberately rather than lining everyone flat at `z = 0`.
- **Eyeline Match & 180-Degree Rule:** Keep screen direction and gaze axis consistent across consecutive shots in the same location. Only cross the 180° line on purpose (disorientation or reveal) via a neutral bridge shot or visible camera move.
- **Shot Size & Angle Variety:** Tag shot size (`EWS` / `WS` / `MS` / `MCU` / `CU` / `ECU`) and avoid repeating the same angle or size on consecutive beats unless holding intentionally for dramatic tension.
- **Motivated Camera Moves:** Every push, pull, orbit, tilt, or pan needs a story reason (*reveal*, *escalate*, *isolate*, *track*, *match*). Never drift aimlessly.
- **Transitions & Audio Bridges:**
  - `cut` — default crisp narrative progression.
  - `crossfade` — passage of time or soft emotional shift.
  - `whip` — energetic spatial jump (direction-matched blur).
  - `match` — visual match-cut linking shape, pose, or motion across worlds.
  - **J-cut** (`audioOffsetMs < 0`) — next shot's audio leads the picture cut.
  - **L-cut** (`audioOffsetMs > 0`) — outgoing shot's audio trails past the cut.
  - **Sound bridge** — ambience/SFX carries seamlessly across a location cut.

### Exact 5-Column Output Table

| Timestamp | Voiceover (VO) | Scene Description | Objects & Assets List | Action & Animations |
|---|---|---|---|---|
| `00:00 - 00:04` | Exact spoken line(s) | `[WS · low angle · push to reveal]` Packed FG/MG/BG setting, mood/color-script key, blocking/eyeline, main action | • **FG:** `prop_...` `[REUSE]`<br>• **MG:** `char_...` `[NEW]`, `npc_...` `[NEW]`<br>• **BG:** `loc_...` `[REUSE]` | Concrete physical motion, shared move/expression/viseme, camera motivation, transition in (`cut`/`match`/J- or L-cut), shaders/SFX cues |

---

## 5. Machine-Checkable `ShotSpec` Manifest (`<!-- shot-manifest -->`)

Include a fenced `json` array immediately beneath `<!-- shot-manifest -->` inside `PRODUCTION.md` (or external `shots.json`) so `scripts/director_check.mjs` and `assets/remotion/timeline.ts` consume the exact same source of truth:

```json
{
  "id": "shot0",
  "durationMs": 4000,
  "locationId": "loc_main_street",
  "assets": ["prop_lantern_01", "char_lead"],
  "camera": { "shotSize": "WS", "angle": "low-3/4", "move": "slow push-in", "motivation": "reveal threat" },
  "transitionIn": { "type": "cut", "durationMs": 0, "audioOffsetMs": 0 },
  "mood": "GoldenHour",
  "speaker": "narrator",
  "vo": "Opening hook line.",
  "captionCues": [{ "text": "Opening hook line.", "startMs": 0, "endMs": 3200 }],
  "sfxCues": [{ "id": "sfx_wind_bed", "atMs": 0, "gainDb": -14 }]
}
```

- `sum(durationMs)` must equal exact audio master length (ms).
- `transitionIn.type`: `'cut' | 'crossfade' | 'whip' | 'match'`. `audioOffsetMs < 0` = J-cut, `> 0` = L-cut.
- `mood`: matches a `LIGHT_MOODS` ID or a `StyleProfile.colorScript` key.
- `speaker`: `'narrator' | 'char_<id>' | 'npc_<id>' | null` — enforces lip-sync discipline.
- `sfxCues[].id`: matches `SFX_ITEMS` (`'audio'` tab in Object Studio).

---

## 6. Asset Reuse & Scene Continuity Ledger

| Location ID | Scenes Used | Persistent Props (+ state changes) | Assigned Distinct NPCs | Reuse / Build Notes |
|---|---|---|---|---|
| `loc_<name>` | Beats 1, 4, 7 | `prop_lantern_01` (lit → shattered at Beat 7) | `npc_guard_01`, `npc_vendor_01` | Build once; toggle state/lighting/damage only |

- **Exact ID parity** across `PRODUCTION.md` ↔ `studio/src/catalog.ts`:
  - `loc_*` → `WORLD_ITEMS` (`'worlds'` tab)
  - `prop_*` → `OBJECT_ITEMS` (`'objects'` tab)
  - `char_*` / `npc_*` → `CHARACTER_ITEMS` (`'characters'` tab)
  - `sfx_*` → `SFX_ITEMS` (`'audio'` tab, UI label **SFX**)
- **Check `studio/src/catalog.ts` first** before marking any asset `[NEW]`. Same location = same `loc_<id>` with anchored persistent props.
- **Register every new movie in the Studio Video Editor:** Save each new short/movie as a `StudioProject` JSON in `studio/projects/<id>.json` (or `POST /api/projects` / **Editor → Movies → + New**) so it appears in the **Movies** library UI and stays switchable alongside existing movies.

---

## 7. Production, Continuity & Playback Invariants

- **Lip-sync speaker discipline:** Animate mouth visemes **only** when `speaker === charId`. During narrator or other-speaker lines, hold mouth `'closed'` (subtle head/eye/breath acting is fine).
- **Cross-shot visual invariants:** Maintain consistent layer/limb occlusion order across shots (e.g., for 2D card rigs, render arms behind the torso unless intentionally crossing forward). Avoid hard-edged rectangular border vignettes stroked over stages; use real HDRI/textured skies and clouds rather than flat SVG ellipse clouds or hard diagonal sunbeam polygons that show edges on zoom/pan. Reuse canonical palettes and environment modules across same-location shots.
- **Single master clock & non-looping preview:** Drive continuous reels from `audio.currentTime` and cumulative-boundary `computeShotSegments(shots, fps)` (avoids rounding drift). In interactive single-shot previewers, keep playback at `loop = false` with an explicit `resetKey` on Play All / Reset so completed shots restart from frame `0` instead of freezing.
- **One builds, one judges:** After rendering, run a fresh review pass (subagent or second pass) against `PRODUCTION.md`, `RULES.md`, an ~800 px contact sheet, and loop strip (if looping) — one concise fix list, **max 2 fix rounds**.
- **Still before video + cost-first renders:** Render and inspect one half-scale still after any layout/style change before a full render. Probe 10 frames via `scripts/render_short.mjs --mode=probe` before committing to full renders.
- **3-spot zoomed giveaway check (3D environments):** On Stop 3 stills and Stop 4 contact sheets, zoom into **(1) where two materials meet**, **(2) where an object touches the ground**, and **(3) a group of plants/scattered items** — verify no clone twins, broken straight edges, floating bases without contact AO, flat single-colour surfaces, or pure-black shade (`references/scene_realism.md`). Use single-switch `?off=<flag>` ablation to rank what moves the frame most.
- **Windows & repo hygiene:** Use `npm.cmd` / `npx.cmd` on PowerShell (`--legacy-peer-deps` on peer conflicts). Run `scripts/fetch_assets.mjs --out=./public` only for projects that need Poly Haven HDRIs/textures. Keep `.env` and `dist/` out of git.
