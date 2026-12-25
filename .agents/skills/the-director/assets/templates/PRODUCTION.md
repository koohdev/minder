# Production Plan — `<PROJECT_TITLE>`

> Single source of truth for script, style, Visual Bible, color script, shot breakdown, `ShotSpec` manifest, Reuse Ledger, and verification. Log every revision note as a numbered entry in `shorts/<name>/RULES.md`.

## 1. Project, Mode & Active Style
- **Slug / Folder:** `shorts/<name>/`
- **Mode:** `<A: Full | B: Pasted Script | C: Revision Patch>`
- **Duration / WPM:** `~<SS>s` (`<WORD_COUNT>` words @ `~145 WPM` or exact audio ms)
- **Active `StyleProfile`:** `<style_id>` → exported to `shorts/<name>/activeStyle.ts` (`src/style/styleProfile.ts` mirror verified)
- **Format:** `<9:16 | 16:9 | 1:1>` · `<WIDTH>x<HEIGHT>` · `<24 | 30 | 60> fps` · cadence `<on-ones | on-twos | on-threes>`
- **Audio Master:** `public/audio/<file>.mp3` (`<EXACT_MS>` ms) · `words.json` (`<yes/no>`)
- **Approval Stops:**
  - [ ] Stop 1: Angle, fact-check, `StyleProfile` & Script Overview *(skip in Mode B/C)*
  - [ ] Stop 2: Full Script & Audio Master ready
  - [ ] Stop 3: Studio assets + movie registered in Editor + 1 half-scale test still approved
  - [ ] Stop 4: Master render (+ optional captions), review sheet & pass/fail summary

---

## 2. Script Overview, Retention Plan & Full Voiceover

### Fact-Check Notes (real / historical / canon claims)
- Claim 1 — Source: `<url / summary>`
- Claim 2 — Source: `<url / summary>`

### Story, Retention & Loop Plan
- **Dual Hook (1–3 s — visual + verbal):** `<frame 0 action + spoken line>`
- **Curiosity Gap / Open Loop:** `<question held until climax>`
- **Dramatic Spine (Want → Obstacle → Turn → Stakes):** `<1–2 lines>`
- **Pattern Interrupts (every 2–5 s):** `<angle jumps, reveals, prop state flips, sonic shifts>`
- **Breathing Room (pre-climax hold):** `<beat / duration>`
- **Climax / Payoff:** `<visual + emotional peak answering the open loop>`
- **Seamless Loop Handoff (if looping):** `<last 12 f → first 6 f pose, motion & audio tail>`
- **VO Craft Check:** [ ] active verbs · [ ] concrete nouns · [ ] varied sentence cadence · [ ] sonic contrast/pauses

### Full Voiceover Script
> Narration-only copy also saved to `voice_<lang>.txt` (one sentence per line, no stage directions).

```text
[Paste approved voiceover script here]
```

---

## 3. Phase 1 — Research, Visual Bible & Act Color Script

### Characters (`char_<id>`)
> **For `cartoon-shorts`:** author `cast.ts` as pure `Style3` + `Face` data for `assets/cartoon-shorts-kit/kit/character/` (`clothes` layers, `hat`/`hair`, `mark`, `width`, `size`, optional `furCollar`/`coatTail`/`hook`/`ponytail`/`earring`/`hairs`, `hangings`) — **never** generic 3D boxes/spheres. For custom 3D rigs, use `CharacterSpec` remixes (`biped-default`).

| ID | Role | `Style3` / Template & Slot Overrides (clothes, hat/hair, palette, mark, props) | Ref / Note |
|---|---|---|---|
| `char_lead` | Lead | `kit/character` (`Style3`) or `biped-default` · | |

### Factions / Groups (`fac_<id>`)
| ID | Group | Uniform, Gear, Insignia, Vehicle Motifs | Ref / Note |
|---|---|---|---|
| `fac_` | | | |

### Locations / Settings (`loc_<id>`)
| ID | Location | Architecture, Materials, Landmarks, Lighting Mood, Atmosphere | Ref / Note |
|---|---|---|---|
| `loc_main_street` | | | |

### 3D Scene Realism Plan (`technique → where → job`, optional for 2D-only)
> See `references/scene_realism.md` and `assets/scene/realismHelpers.ts`. Assign ≥ 1 technique per visible element; respect active `StyleProfile`.

| Group | Element | Technique (`FX` flag) → Where → Job |
|---|---|---|
| Ground & rock | | |
| Built things | | |
| Plants | | |
| Water | | |
| Light & air | | |

### Distinct NPC Roster (`npc_<id>` — zero clones, `validateCharacterRoster()` pass)
| ID | Role | Distinct Overrides (garment, color, headgear, build, prop, seed) | First Seen |
|---|---|---|---|
| `npc_` | | `biped-default` · | |

### Emotional Arc & Color Script
| Act / Beats | Emotion / Energy | `LIGHT_MOODS` / `colorScript` Key | Palette, Contrast & Fog Shift | Visual Motif / Callback |
|---|---|---|---|---|
| Hook (`shot0`) | | `GoldenHour` | | |
| Escalation | | | | |
| Climax / Payoff | | | | |
| Resolution / Loop | | | | |

---

## 4. Phase 2 — Timed & Packed Breakdown (5-Column Table)

> ~140–150 WPM (or `words.json`) · Literal "Say Dog, See Dog" + subtext · Packed FG/MG/BG · Varied `EWS/WS/MS/MCU/CU/ECU` · Motivated camera · J/L-cuts & sound bridges.

| Timestamp | Voiceover (VO) | Scene Description | Objects & Assets List | Action & Animations |
|---|---|---|---|---|
| `00:00 - 00:04` | | `[WS · low-3/4 · push to reveal]` | • **FG:** `prop_lantern_01` `[NEW]`<br>• **MG:** `char_lead` `[NEW]`<br>• **BG:** `loc_main_street` `[NEW]` | |

---

## 5. Shot & Audio Cue Manifest (`<!-- shot-manifest -->`)

> Machine-checked by `scripts/director_check.mjs` and consumed by `assets/remotion/timeline.ts`. Replace sample entries; keep `sum(durationMs)` equal to exact audio master ms. `audioOffsetMs < 0` = J-cut, `> 0` = L-cut.

<!-- shot-manifest -->
```json
[
  {
    "id": "shot0",
    "durationMs": 4000,
    "locationId": "loc_main_street",
    "assets": ["prop_lantern_01", "char_lead"],
    "camera": { "shotSize": "WS", "angle": "low-3/4", "move": "slow push-in", "motivation": "reveal setting and tension" },
    "transitionIn": { "type": "cut", "durationMs": 0, "audioOffsetMs": 0 },
    "mood": "GoldenHour",
    "speaker": "narrator",
    "vo": "Opening hook line.",
    "captionCues": [{ "text": "Opening hook line.", "startMs": 0, "endMs": 3200 }],
    "sfxCues": [{ "id": "sfx_wind_bed", "atMs": 0, "gainDb": -14 }]
  },
  {
    "id": "shot1",
    "durationMs": 4000,
    "locationId": "loc_main_street",
    "assets": ["prop_lantern_01", "char_lead"],
    "camera": { "shotSize": "CU", "angle": "eye-level", "move": "static hold", "motivation": "land reaction" },
    "transitionIn": { "type": "cut", "durationMs": 0, "audioOffsetMs": -180 },
    "mood": "GoldenHour",
    "speaker": "char_lead",
    "vo": "Quoted character line.",
    "captionCues": [{ "text": "Quoted character line.", "startMs": 0, "endMs": 2800 }],
    "sfxCues": [{ "id": "sfx_lantern_clink", "atMs": 450, "gainDb": -8 }]
  }
]
```

---

## 6. Asset Reuse & Scene Continuity Ledger

| Location ID | Scenes Used | Persistent Props (+ state changes) | Assigned Distinct NPCs | Reuse / Build Notes |
|---|---|---|---|---|
| `loc_main_street` | `shot0`, `shot1` | `prop_lantern_01` (lit) | | Build once; toggle state only |

### Studio Registration Checklist (`studio/src/catalog.ts` & `studio/projects/`)
- [ ] New movie/short registered in Studio Video Editor (`studio/projects/<id>.json` via `POST /api/projects` or **Editor → Movies → + New**)
- [ ] `[NEW]` `loc_*` registered in `WORLD_ITEMS` (`'worlds'` tab)
- [ ] `[NEW]` `prop_*` / shader previews registered in `OBJECT_ITEMS` (`'objects'` tab)
- [ ] `[NEW]` `char_*` / `npc_*` registered in `CHARACTER_ITEMS` (`'characters'` tab)
- [ ] `[NEW]` `sfx_*` placed in `public/sfx/` and registered in `SFX_ITEMS` (`'audio'` tab / UI **SFX**)
- [ ] `validateCharacterRoster()` clean (zero clones, readable contrast)
- [ ] Inspected `minY` grounding, camera presets, lighting moods & active `StyleProfile`

---

## 7. Verification & Revision Log

### Automated & Visual Checks
- [ ] `node scripts/director_check.mjs --plan=shorts/<name>/PRODUCTION.md --audio=public/audio/<file>.mp3` passed
- [ ] *(if `cartoon-shorts-kit`)* `checks.ts` (`camera_check.ts` + `contacts.ts`) prints `RESULT: PASS`; `flaw_scan.py` run on clean no-captions render
- [ ] 1 half-scale test still inspected after latest layout/style change
- [ ] Lip-sync verified: mouths `'closed'` on narrator / non-speaking lines (`speaker`)
- [ ] Cross-shot invariants checked: limb/layer occlusion, no hard-edged vignette borders, real HDRI/textured sky
- [ ] 3D giveaway check (3 zoomed spots: material seam, ground contact, plant/scatter group — 5 yes/no questions all **no**, before/after logged; optional `?off=<flag>` top impact: `<flag>`)
- [ ] Cost probe (`render_short.mjs --mode=probe`): `10 frames @ 0.5x` = `<X>s` → est. full = `<Y> min`
- [ ] Contact sheet (~800 px) & loop strip (if looping) inspected (`render_sheet.mjs`) — max 2 fix rounds
- [ ] Clean master (`showCaptions: false`) + optional captioned variant delivered (exact audio duration, no NaN/clipping)

### Revision / `RULES.md` Delta Log
| Rule # | Beat / Asset | Feedback → Rule Added | Verified |
|---|---|---|---|
| 1 | | | [ ] |
