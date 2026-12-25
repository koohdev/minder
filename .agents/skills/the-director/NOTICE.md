# Third-Party Assets, Software & Notices

## Third-Party Assets (downloaded by `scripts/fetch_assets.mjs`, not bundled)
Downloaded from **Poly Haven** (https://polyhaven.com), licence **CC0** (public domain; attribution optional, credited here), exclusively from `https://dl.polyhaven.org/file/ph-assets/`:

| Asset | Poly Haven page | Saved as |
|---|---|---|
| Rough Linen (diffuse, normal GL, roughness, 1k) | https://polyhaven.com/a/rough_linen | `public/tex/rough_linen_{col,nor,rough}_1k.jpg` |
| Kloppenheim 06 Pure Sky (HDRI, 2k) | https://polyhaven.com/a/kloppenheim_06_puresky | `public/sky/kloppenheim_06_puresky_2k.hdr` |
| Rogland Moonlit Night (HDRI, 2k) | https://polyhaven.com/a/rogland_moonlit_night | `public/sky/rogland_moonlit_night_2k.hdr` |
| Spruit Sunrise (HDRI, 2k) | https://polyhaven.com/a/spruit_sunrise | `public/sky/spruit_sunrise_2k.hdr` |

## Bundled / Vendored in `assets/studio/`
- **Three.js (r187)** & **`OrbitControls.js`** (`assets/studio/vendor/three/build/three.core.js`, `three.module.js`, `jsm/controls/OrbitControls.js`) — MIT licence (https://threejs.org).
- **BoardUI-derived UI components & theme styles** (`assets/studio/components/`, `assets/studio/styles/`, `assets/studio/utils/`) — built around BoardUI / Untitled UI-style React Aria patterns; review original component licence terms before external redistribution.

## Software Installed via `npm` / Python (not bundled)
- **Remotion** (https://www.remotion.dev) — free for individuals and small companies; larger companies require a paid licence. Review https://www.remotion.dev/license before commercial use.
- **Core / Remotion stack:** **three.js** (MIT), **React** & **React DOM** (MIT), **TypeScript** (Apache-2.0), **esbuild** (MIT). **@react-three/fiber** (MIT) is optional and not used by `assets/studio/`.
- **Object Studio dependencies (`assets/studio/package.json`):** **react-aria-components** (Apache-2.0), **@remixicon/react** (Apache-2.0), **tailwind-merge** (MIT), **tailwindcss** & **@tailwindcss/vite** (MIT), **vite** (MIT), **@vitejs/plugin-react** (MIT), **@types/react**, **@types/react-dom**, **@types/three** (MIT, DefinitelyTyped).
  - *Note:* `assets/studio/package.json` currently declares `@types/three: ^0.169.0` against vendored Three.js r187.
- **Optional Python / CLI tools:** **numpy** & **scipy** (BSD), **Pillow** (MIT-CMU), **soundfile** (BSD), **faster-whisper** (MIT), and **ffmpeg** / **ffprobe** (LGPL/GPL, installed separately).

## Downloaded Automatically by Software Above (not bundled)
- **Chrome Headless Shell:** downloaded once by Remotion on first render (~125 MB on Windows) from Google's Chrome for Testing server (`storage.googleapis.com/chrome-for-testing-public`) into `node_modules/.remotion/` (Chromium BSD-style licence).
- **Whisper speech model:** if using `faster-whisper` without supplying word timings, downloads on first use from Hugging Face (Systran faster-whisper conversions of OpenAI Whisper, MIT).

## Fonts (not bundled)
- **Inter** (SIL Open Font Licence, Google Fonts) — linked in `assets/studio/index.html`; falls back to system UI sans offline.
- **Montserrat ExtraBold** (SIL Open Font Licence, Google Fonts) — optional for bold captions/subtitles; system fonts work without it.

## Incorporated Code & Methodologies
- **`cartoon-shorts-kit` (MIT)** — complete verbatim character renderer (`kit/character/`), painted 3D set/object toolkit (`kit/`), `examples/pirate_ship/`, `checkers/`, `audio/`, `docs/example_still.jpg`, and 9 measured reference docs (`references/styles/cartoon-shorts-kit/`) bundled under `assets/cartoon-shorts-kit/`. Copyright (c) 2026 the `cartoon-shorts-kit` authors; originated from **`claude-animated-shorts`** (`cartoon-3d-short`) by **Mr omi** (Copyright (c) 2026 Mr omi). Full MIT licence texts preserved verbatim at `assets/cartoon-shorts-kit/LICENSE` and `assets/cartoon-shorts-kit/LICENSE-mr-omi`.
- **Scene Realism** (free skill by Magg) — absorbed into `references/scene_realism.md` and generalized into zero-dependency helpers in `assets/scene/realismHelpers.ts` (`technique → where → job` matrix, isolated `FX` flags, Poisson disc scatter, contact-AO baker, 3-spot zoomed giveaway audit, and single-switch ablation ranking).
