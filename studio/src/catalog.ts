import * as THREE from 'three';
import type { StyleProfile } from './styleProfile';
import { createCartoonIslandSeaWorld } from '../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonIslandSea';
import { createCartoonOpenSeaWorld } from '../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonOpenSea';
import { buildCartoonIsland } from '../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonIsland';
import { buildCartoonPalm } from '../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonPalm';
import { buildCartoonRowboat } from '../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonRowboat';
import { buildCartoonCharacter } from './editor/cartoonCharacter';
import { CHARACTER_PRESETS } from './editor/projectSchema';
export { LIGHT_MOODS, type LightMood } from './styleProfile';

export type CollectionKey = string;
export type TabKey = 'editor' | 'objects' | 'worlds' | 'characters' | 'audio';

export interface CameraViewSpec {
  pos?: [number, number, number];
  target?: [number, number, number];
  fov?: number;
  near?: number;
  far?: number;
}

export interface WorldController {
  group: THREE.Object3D;
  update?: (t: number, dt?: number, camera?: THREE.Camera, styleProfile?: StyleProfile) => void;
  dispose?: () => void;
  cam?: CameraViewSpec;
  anchors?: { defaultCam?: CameraViewSpec; [key: string]: unknown };
  mood?: string;
}

export interface WorldItem {
  id: string;
  label: string;
  collection: string;
  file?: string;
  mood: string;
  desc: string;
  cam?: CameraViewSpec;
  create: (opts?: Record<string, any>) => WorldController;
  snippet: string;
}

/**
 * Matches `CharacterRigHandle` in `assets/character/characterTemplate.ts` structurally
 * so Object Studio stays self-contained when copied to a project.
 */
export interface CharacterRigHandle {
  group: THREE.Object3D;
  setMove?: (move: string) => void;
  setExpression?: (expression: string) => void;
  setViseme?: (viseme: string) => void;
  setHandProps?: (rightProp: string, leftProp?: string) => void;
  setEmotionTint?: (amount: number) => void;
  setOutlineScale?: (scale: number) => void;
  update?: (t: number, dt?: number, camPos?: THREE.Vector3) => void;
  dispose?: () => void;
  cam?: CameraViewSpec;
}

/** Minimal structural subset of `CharacterSpec` used for live duplicate-NPC diagnostics. */
export interface CharacterLookSpec {
  id: string;
  baseTemplateId?: string;
  palette?: {
    primary?: string;
    secondary?: string;
    accent?: string;
    skin?: string;
    hair?: string;
  };
  head?: { hairStyle?: string; headgear?: string; eyewear?: string };
  outfit?: { top?: string; outerwear?: string };
  accessories?: string[];
}

export interface CharacterItem {
  id: string;
  label: string;
  collection: string;
  file?: string;
  desc: string;
  /** Optional remix data (`CharacterSpec`) enabling live duplicate-look & contrast diagnostics. */
  spec?: CharacterLookSpec;
  create: (opts?: Record<string, any>) => CharacterRigHandle;
  move?: string;
  expression?: string;
  prop?: string;
  leftProp?: string;
  cam?: CameraViewSpec;
  snippet: string;
}

export interface ObjectController {
  group: THREE.Object3D;
  setState?: (state: Record<string, any>) => void;
  update?: (t: number, dt?: number, styleProfile?: StyleProfile) => void;
  dispose?: () => void;
  cam?: CameraViewSpec;
}

export interface ObjectItem {
  id: string;
  label: string;
  collection: string;
  file?: string;
  category: string;
  desc: string;
  creator: (opts?: Record<string, any>) => ObjectController;
  setStyleMode?: (root: THREE.Object3D, mode: 'clean' | 'match') => void;
  statePresets: Array<{ id?: string; label: string; state: Record<string, any> }>;
  cam?: CameraViewSpec;
  snippet: string;
}

export interface SfxItem {
  id: string;
  label: string;
  file: string;
  url: string;
  origin: string;
  desc: string;
  durationSec?: number;
}

export interface CatalogDiagnostic {
  level: 'error' | 'warn';
  tab: TabKey;
  id: string;
  message: string;
}

const PREFIX_BY_TAB: Record<TabKey, string[]> = {
  editor: ['shot_'],
  objects: ['prop_'],
  worlds: ['loc_'],
  characters: ['char_', 'npc_'],
  audio: ['sfx_'],
};

function hexApprox(hex?: string): string {
  const clean = (hex || '').trim().toLowerCase().replace(/^#/, '');
  if (clean.length === 3) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`;
  }
  return clean ? `#${clean}` : '';
}

/** Validates catalog hygiene (duplicate IDs, naming prefixes, missing files/snippets, clone NPCs). */
export function auditCatalog(): CatalogDiagnostic[] {
  const issues: CatalogDiagnostic[] = [];
  const checkList = (
    tab: TabKey,
    items: Array<{ id: string; file?: string; snippet?: string; spec?: CharacterLookSpec }>,
  ) => {
    const seenIds = new Set<string>();
    const prefixes = PREFIX_BY_TAB[tab];
    for (const item of items) {
      if (seenIds.has(item.id)) {
        issues.push({ level: 'error', tab, id: item.id, message: `Duplicate ID "${item.id}" in ${tab}` });
      }
      seenIds.add(item.id);
      if (item.id !== 'calibration_sphere' && !prefixes.some((p) => item.id.startsWith(p))) {
        issues.push({
          level: 'warn',
          tab,
          id: item.id,
          message: `ID should start with ${prefixes.join(' or ')} (matches PRODUCTION.md)`,
        });
      }
      if (tab !== 'audio' && !item.snippet?.trim()) {
        issues.push({ level: 'warn', tab, id: item.id, message: 'Missing import snippet' });
      }
      if (item.id !== 'calibration_sphere' && !item.file?.trim()) {
        issues.push({ level: 'warn', tab, id: item.id, message: 'Missing source file path' });
      }
    }
  };

  checkList('objects', OBJECT_ITEMS);
  checkList('worlds', WORLD_ITEMS);
  checkList('characters', CHARACTER_ITEMS);
  checkList('audio', SFX_ITEMS);

  // Duplicate NPC look detection when entries carry `spec` metadata
  const lookMap = new Map<string, string>();
  for (const ch of CHARACTER_ITEMS) {
    if (!ch.spec) continue;
    const s = ch.spec;
    const sig = [
      s.baseTemplateId ?? 'biped-default',
      hexApprox(s.palette?.primary),
      hexApprox(s.palette?.secondary),
      hexApprox(s.palette?.accent),
      s.head?.hairStyle ?? '',
      s.head?.headgear ?? 'none',
      s.head?.eyewear ?? 'none',
      s.outfit?.top ?? '',
      s.outfit?.outerwear ?? 'none',
      [...(s.accessories ?? [])].sort().join(','),
    ].join('|');
    const prev = lookMap.get(sig);
    if (prev) {
      issues.push({
        level: 'error',
        tab: 'characters',
        id: ch.id,
        message: `Duplicate visual look matches "${prev}" — remix palette, silhouette, or headgear`,
      });
    } else {
      lookMap.set(sig, ch.id);
    }
  }

  return issues;
}

/** Neutral calibration primitive so the previewer boots with a testable PBR + ground reference. */
function createCalibrationRig(opts?: Record<string, any>): ObjectController {
  const group = new THREE.Group();
  group.name = 'CalibrationRig';

  const plinthGeo = new THREE.CylinderGeometry(1.1, 1.2, 0.14, 32);
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#2b303a', roughness: 0.72, metalness: 0.15 });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.name = 'Plinth';
  plinth.position.y = 0.07;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const sphereGeo = new THREE.SphereGeometry(0.42, 48, 32);
  const sphereMat = new THREE.MeshStandardMaterial({
    color: opts?.tint || '#cbd5e1',
    roughness: typeof opts?.roughness === 'number' ? opts.roughness : 0.28,
    metalness: typeof opts?.metalness === 'number' ? opts.metalness : 0.35,
  });
  const sphere = new THREE.Mesh(sphereGeo, sphereMat);
  sphere.name = 'CalibrationSphere';
  sphere.position.y = 0.56;
  sphere.castShadow = true;
  sphere.receiveShadow = true;
  group.add(sphere);

  const grid = new THREE.GridHelper(6, 12, '#475569', '#27303d');
  grid.name = 'ReferenceGrid';
  grid.userData.isStudioHelper = true;
  grid.position.y = 0.002;
  group.add(grid);

  return {
    group,
    setState: (state: Record<string, any>) => {
      if (state.tint) sphereMat.color.set(state.tint);
      if (typeof state.roughness === 'number') sphereMat.roughness = state.roughness;
      if (typeof state.metalness === 'number') sphereMat.metalness = state.metalness;
    },
    update: (t: number) => {
      sphere.position.y = 0.56 + Math.sin(t * 1.4) * 0.05;
      sphere.rotation.y = t * 0.5;
    },
    dispose: () => {
      plinthGeo.dispose();
      plinthMat.dispose();
      sphereGeo.dispose();
      sphereMat.dispose();
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
    },
    cam: { pos: [2.8, 1.9, 3.2], target: [0, 0.55, 0], fov: 36 },
  };
}

/** Register every new world/set/shader preview here (`loc_*`). */
export const WORLD_ITEMS: WorldItem[] = [
  {
    id: 'loc_cartoon_island_sea',
    label: 'Cartoon Island & Sea',
    collection: 'worlds',
    file: '.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonIslandSea.ts',
    mood: 'GoldenHour',
    desc: 'Hero cartoon-shorts island nestled in procedural sea with reflected painted sky, clouds, sun path, turquoise shallows, dock, shack, campfire, bobbing rowboat, buoy & circling gulls.',
    cam: { pos: [4.8, 3.5, 14.5], target: [-0.6, 1.4, -1.8], fov: 87.7, near: 0.25, far: 6500 },
    create: (opts) => createCartoonIslandSeaWorld(opts),
    snippet: `import { createCartoonIslandSeaWorld } from '../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonIslandSea';`,
  },
  {
    id: 'loc_cartoon_open_sea',
    label: 'Sea & Reflected Sky',
    collection: 'shaders',
    file: '.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonOpenSea.ts',
    mood: 'GoldenHour',
    desc: 'Procedural Sea shader reflecting the exact painted cartoon sky gradient, drifting puffy clouds, sun/moon disc, stars, golden glitter lane & comma wave strokes.',
    cam: { pos: [0, 4.2, 14.5], target: [-3.5, 2.2, -32.0], fov: 87.7, near: 0.25, far: 6500 },
    create: (opts) => createCartoonOpenSeaWorld(opts),
    snippet: `import { createCartoonOpenSeaWorld } from '../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonOpenSea';`,
  },
];

/** Register every new cast/actor here (`char_*` / `npc_*`). */
export const CHARACTER_ITEMS: CharacterItem[] = CHARACTER_PRESETS.map((spec) => ({
  id: spec.id,
  label: spec.name,
  collection: 'cast',
  file: 'studio/src/editor/cartoonCharacter.ts',
  desc: `1:1 cartoon-shorts-kit 2D-card character (${spec.role}) — ${spec.head.headgear} headgear, ${spec.outfit.top} / ${spec.outfit.outerwear}, ${spec.loadout.rightHand} prop.`,
  spec,
  create: () => buildCartoonCharacter(spec),
  move: 'idle',
  expression: String(spec.face.defaultExpression),
  prop: spec.loadout.rightHand,
  leftProp: spec.loadout.leftHand,
  cam: { pos: [1.85, 1.38, 3.0], target: [0, 0.88, 0], fov: 40 },
  snippet: `import { buildCartoonCharacter } from './editor/cartoonCharacter';`,
}));

/** Register every new prop/object here (`prop_*`). */
export const OBJECT_ITEMS: ObjectItem[] = [
  {
    id: 'prop_cartoon_island',
    label: 'Little Cartoon Island',
    collection: 'island',
    file: '.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonIsland.ts',
    category: 'Environment',
    desc: 'Sculpted painted cartoon island with sandstone bluff, beach shack, COVE dock, lantern post, campfire ring, palms, boulders, ferns, starfish & shells.',
    creator: (opts) => buildCartoonIsland(opts),
    statePresets: [
      { id: 'golden', label: 'Golden Day', state: { showWaterCollar: true, nightGlow: 0.9, campfireOn: true, wind: 1.0 } },
      { id: 'night', label: 'Night Glow', state: { showWaterCollar: true, nightGlow: 2.3, campfireOn: true, wind: 0.7 } },
      { id: 'dry', label: 'No Collar', state: { showWaterCollar: false, nightGlow: 0.8, campfireOn: true, wind: 1.0 } },
      { id: 'calm', label: 'Fire Out', state: { showWaterCollar: true, nightGlow: 0.35, campfireOn: false, wind: 0.4 } },
    ],
    cam: { pos: [9.8, 6.2, 13.8], target: [-0.2, 1.5, 0.4], fov: 46 },
    snippet: `import { buildCartoonIsland } from '../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonIsland';`,
  },
  {
    id: 'prop_island_rowboat',
    label: 'Painted Rowboat',
    collection: 'island',
    file: '.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonRowboat.ts',
    category: 'Vehicle',
    desc: 'Curved painted wooden skiff with lapstrake hull, gunwales, thwart benches, brass oarlocks, resting oars & hanging bow lantern.',
    creator: (opts) => buildCartoonRowboat(opts),
    statePresets: [
      { id: 'lit', label: 'Lantern Lit', state: { lanternLit: true, hullColor: '#ffffff' } },
      { id: 'day', label: 'Daytime', state: { lanternLit: false, hullColor: '#ffffff' } },
      { id: 'mint', label: 'Seafoam Hull', state: { lanternLit: true, hullColor: '#d9f2ee' } },
    ],
    cam: { pos: [3.8, 2.3, 4.4], target: [0, 0.35, 0], fov: 40 },
    snippet: `import { buildCartoonRowboat } from '../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonRowboat';`,
  },
  {
    id: 'prop_island_palm',
    label: 'Curved Coconut Palm',
    collection: 'island',
    file: '.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonPalm.ts',
    category: 'Foliage',
    desc: 'Reusable ringed-bark curved coconut palm with coconut cluster and V-folded feathered alpha-cutout fronds swaying in the breeze.',
    creator: () => buildCartoonPalm(),
    statePresets: [
      { id: 'breeze', label: 'Breeze', state: { wind: 1.0 } },
      { id: 'gust', label: 'Trade Wind', state: { wind: 2.1 } },
      { id: 'calm', label: 'Calm', state: { wind: 0.15 } },
    ],
    cam: { pos: [4.3, 3.2, 5.6], target: [0.4, 2.7, 0.3], fov: 42 },
    snippet: `import { buildCartoonPalm } from '../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonPalm';`,
  },
  {
    id: 'calibration_sphere',
    label: 'Calibration Sphere',
    collection: 'core',
    category: 'Utility',
    desc: 'Neutral starter mesh for checking studio lighting, shadows, and camera presets. Replace or extend with your scene objects.',
    creator: (opts) => createCalibrationRig(opts),
    statePresets: [
      { id: 'default', label: 'Satin', state: { roughness: 0.28, metalness: 0.35, tint: '#cbd5e1' } },
      { id: 'matte', label: 'Matte', state: { roughness: 0.88, metalness: 0.0, tint: '#94a3b8' } },
      { id: 'chrome', label: 'Metal', state: { roughness: 0.14, metalness: 0.92, tint: '#e2e8f0' } },
    ],
    cam: { pos: [2.8, 1.9, 3.2], target: [0, 0.55, 0], fov: 36 },
    snippet: `// Push every new prop/object into OBJECT_ITEMS in src/catalog.ts`,
  },
];

/** Register audio previews stored under public/sfx/ (`sfx_*`). */
export const SFX_ITEMS: SfxItem[] = [];

/** Mirrors `SHARED_ANIMATIONS` in `assets/character/characterTemplate.ts`. */
export const MOVE_NAMES: string[] = [
  'idle',
  'walk',
  'run',
  'talk',
  'wave',
  'point',
  'shrug',
  'react',
  'crouch',
  'hold',
];

/** Mirrors `SHARED_EXPRESSIONS` in `assets/character/characterTemplate.ts`. */
export const EXPRESSIONS: string[] = [
  'neutral',
  'happy',
  'sad',
  'angry',
  'surprised',
  'focused',
  'skeptical',
  'determined',
  'scared',
  'smirk',
];

/** Mirrors `SHARED_VISEMES` in `assets/character/characterTemplate.ts` (`closed` for narrator lines). */
export const VISEMES: string[] = ['closed', 'small', 'open', 'wide', 'round', 'fv', 'mbp'];

export const HAND_PROPS: string[] = ['none'];

export const CAM_PRESETS = [
  { id: 'hero', label: 'Hero 3/4' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'back', label: 'Back' },
  { id: 'top', label: 'Top' },
  { id: 'close', label: 'Close' },
] as const;
