import * as THREE from 'three';
import type { StyleProfile } from './styleProfile';
import { createCartoonIslandSeaWorld } from '../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonIslandSea';
import { createCartoonOpenSeaWorld } from '../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonOpenSea';
import { buildCartoonIsland } from '../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonIsland';
import { buildCartoonPalm } from '../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonPalm';
import { buildCartoonRowboat } from '../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonRowboat';
import { buildCartoonCharacter } from './editor/cartoonCharacter';
import { buildEditorProp } from './editor/editorProps';
import { CHARACTER_PRESETS, EDITOR_PROP_CATALOG, type EditorPropKind } from './editor/projectSchema';
export { LIGHT_MOODS, type LightMood } from './styleProfile';

export type CollectionKey = string;
export type TabKey = 'editor' | 'objects' | 'worlds' | 'characters' | 'audio';
export type AssetStyleId = 'cartoon-shorts' | 'universal';

export const ASSET_STYLES: Record<AssetStyleId, { id: AssetStyleId; label: string; color: string; desc: string }> = {
  'cartoon-shorts': {
    id: 'cartoon-shorts',
    label: 'Cartoon Shorts',
    color: '#f59e0b',
    desc: 'Painted 3D world with 2D-card characters & plum ink outlines',
  },
  universal: {
    id: 'universal',
    label: 'Universal',
    color: '#94a3b8',
    desc: 'Style-neutral utility primitive for any style pack',
  },
};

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
  styleId: AssetStyleId;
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
  styleId: AssetStyleId;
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
  styleId: AssetStyleId;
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
    styleId: 'cartoon-shorts',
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
    styleId: 'cartoon-shorts',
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
  styleId: 'cartoon-shorts',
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

function editorPropCreator(kind: EditorPropKind, defaultState: Record<string, any> = {}, cam?: CameraViewSpec) {
  return (opts?: Record<string, any>): ObjectController => {
    const handle = buildEditorProp(kind, { ...defaultState, ...(opts ?? {}) });
    return {
      group: handle.group,
      setState: handle.setState,
      update: (t) => handle.update(t),
      dispose: handle.dispose,
      cam,
    };
  };
}

/** Register every new prop/object here (`prop_*`). */
export const OBJECT_ITEMS: ObjectItem[] = [
  {
    id: 'prop_cartoon_island',
    label: 'Little Cartoon Island',
    collection: 'island',
    styleId: 'cartoon-shorts',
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
    id: 'prop_wooden_dock',
    label: 'Wooden Dock',
    collection: 'dock',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Dock',
    desc: 'Weathered timber jetty with stringers, 15 jittered planks, rope-wrapped pilings, coiled rope, optional harbor lantern post & COVE sign.',
    creator: editorPropCreator(
      'prop_wooden_dock',
      { withLantern: true, withSign: true, signText: 'COVE', lit: true },
      { pos: [4.6, 2.9, 5.2], target: [0, 1.05, 0.2], fov: 44 },
    ),
    statePresets: [
      { id: 'full', label: 'Full Dock', state: { withLantern: true, withSign: true, lit: true, signText: 'COVE' } },
      { id: 'bare', label: 'Jetty Only', state: { withLantern: false, withSign: false } },
      { id: 'night', label: 'Lights Out', state: { withLantern: true, withSign: true, lit: false } },
      { id: 'ahoy', label: 'AHOY Sign', state: { withLantern: true, withSign: true, lit: true, signText: 'AHOY' } },
    ],
    cam: { pos: [4.6, 2.9, 5.2], target: [0, 1.05, 0.2], fov: 44 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst dock = buildEditorProp('prop_wooden_dock', { withLantern: true, withSign: true, signText: 'COVE' });`,
  },
  {
    id: 'prop_beach_shack',
    label: 'Beach Shack',
    collection: 'island',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Building',
    desc: 'Fisherman’s painted blue plank cabin on timber stilts with porch deck, glowing paned windows, striped awning roof & hanging life ring.',
    creator: editorPropCreator(
      'prop_beach_shack',
      { nightGlow: 1.0 },
      { pos: [3.9, 2.5, 4.4], target: [0, 1.35, 0], fov: 42 },
    ),
    statePresets: [
      { id: 'day', label: 'Warm Day', state: { nightGlow: 0.9 } },
      { id: 'night', label: 'Cozy Night', state: { nightGlow: 2.3 } },
      { id: 'off', label: 'Windows Off', state: { nightGlow: 0.08 } },
    ],
    cam: { pos: [3.9, 2.5, 4.4], target: [0, 1.35, 0], fov: 42 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst shack = buildEditorProp('prop_beach_shack', { nightGlow: 1.0 });`,
  },
  {
    id: 'prop_island_rowboat',
    label: 'Painted Rowboat',
    collection: 'island',
    styleId: 'cartoon-shorts',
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
    styleId: 'cartoon-shorts',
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
    id: 'prop_channel_buoy',
    label: 'Channel Buoy',
    collection: 'sea',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Sea',
    desc: 'Red and cream striped floating coastal marker buoy with iron cone mast and blinking amber beacon light.',
    creator: editorPropCreator(
      'prop_channel_buoy',
      { lit: true, bob: true },
      { pos: [2.8, 1.9, 3.2], target: [0, 0.95, 0], fov: 40 },
    ),
    statePresets: [
      { id: 'active', label: 'Blinking', state: { lit: true, bob: true } },
      { id: 'still', label: 'Static', state: { lit: true, bob: false } },
      { id: 'off', label: 'Beacon Off', state: { lit: false, bob: true } },
    ],
    cam: { pos: [2.8, 1.9, 3.2], target: [0, 0.95, 0], fov: 40 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst buoy = buildEditorProp('prop_channel_buoy', { lit: true, bob: true });`,
  },
  {
    id: 'prop_seagull',
    label: 'Cartoon Seagull',
    collection: 'sea',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Sea',
    desc: 'Articulated coastal seagull with orange beak, dark-tipped flapping wings, and toggleable perched feet.',
    creator: editorPropCreator(
      'prop_seagull',
      { flying: true },
      { pos: [1.45, 0.92, 1.65], target: [0, 0.42, 0], fov: 40 },
    ),
    statePresets: [
      { id: 'flying', label: 'Soaring', state: { flying: true } },
      { id: 'perched', label: 'Perched', state: { flying: false } },
    ],
    cam: { pos: [1.45, 0.92, 1.65], target: [0, 0.42, 0], fov: 40 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst gull = buildEditorProp('prop_seagull', { flying: true });`,
  },
  {
    id: 'prop_lantern_post',
    label: 'Harbor Lantern Post',
    collection: 'dock',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Light',
    desc: 'Timber dock lamp post with wrought-iron bracket arm and gently swaying warm glowing glass lantern.',
    creator: editorPropCreator(
      'prop_lantern_post',
      { lit: true },
      { pos: [2.4, 1.85, 2.8], target: [0.15, 1.15, 0], fov: 42 },
    ),
    statePresets: [
      { id: 'lit', label: 'Lit', state: { lit: true } },
      { id: 'off', label: 'Off', state: { lit: false } },
    ],
    cam: { pos: [2.4, 1.85, 2.8], target: [0.15, 1.15, 0], fov: 42 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst lamp = buildEditorProp('prop_lantern_post', { lit: true });`,
  },
  {
    id: 'prop_sign_board',
    label: 'Harbor Sign Post',
    collection: 'dock',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Story',
    desc: 'Painted wooden signpost with customizable bold harbor lettering and coral border.',
    creator: editorPropCreator(
      'prop_sign_board',
      { signText: 'COVE' },
      { pos: [1.85, 1.45, 2.3], target: [0, 0.9, 0], fov: 40 },
    ),
    statePresets: [
      { id: 'cove', label: 'COVE', state: { signText: 'COVE' } },
      { id: 'ahoy', label: 'AHOY', state: { signText: 'AHOY' } },
      { id: 'pier', label: 'PIER 1', state: { signText: 'PIER 1' } },
    ],
    cam: { pos: [1.85, 1.45, 2.3], target: [0, 0.9, 0], fov: 40 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst sign = buildEditorProp('prop_sign_board', { signText: 'COVE' });`,
  },
  {
    id: 'prop_campfire',
    label: 'Beach Campfire',
    collection: 'island',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Light',
    desc: 'Eight-stone coastal fire ring with charred logs, glowing ember mound, and crossed cel-shaded flame cards.',
    creator: editorPropCreator(
      'prop_campfire',
      { lit: true },
      { pos: [1.65, 1.15, 1.85], target: [0, 0.35, 0], fov: 40 },
    ),
    statePresets: [
      { id: 'lit', label: 'Burning', state: { lit: true } },
      { id: 'out', label: 'Out', state: { lit: false } },
    ],
    cam: { pos: [1.65, 1.15, 1.85], target: [0, 0.35, 0], fov: 40 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst fire = buildEditorProp('prop_campfire', { lit: true });`,
  },
  {
    id: 'prop_tiki_torch',
    label: 'Tiki Torch',
    collection: 'island',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Light',
    desc: 'Tall beach torch pole with carved timber cup and flickering cartoon flame.',
    creator: editorPropCreator(
      'prop_tiki_torch',
      { lit: true },
      { pos: [1.9, 1.5, 2.2], target: [0, 0.95, 0], fov: 42 },
    ),
    statePresets: [
      { id: 'lit', label: 'Lit', state: { lit: true } },
      { id: 'off', label: 'Off', state: { lit: false } },
    ],
    cam: { pos: [1.9, 1.5, 2.2], target: [0, 0.95, 0], fov: 42 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst torch = buildEditorProp('prop_tiki_torch', { lit: true });`,
  },
  {
    id: 'prop_treasure_chest',
    label: 'Treasure Chest',
    collection: 'island',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Story',
    desc: 'Banded wooden treasure chest with brass clasp, hinged rounded lid, and mound of gold coins.',
    creator: editorPropCreator(
      'prop_treasure_chest',
      { open: false },
      { pos: [1.5, 1.0, 1.65], target: [0, 0.32, 0], fov: 38 },
    ),
    statePresets: [
      { id: 'closed', label: 'Closed', state: { open: false } },
      { id: 'open', label: 'Open', state: { open: true } },
    ],
    cam: { pos: [1.5, 1.0, 1.65], target: [0, 0.32, 0], fov: 38 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst chest = buildEditorProp('prop_treasure_chest', { open: true });`,
  },
  {
    id: 'prop_supply_crate',
    label: 'Supply Crate',
    collection: 'dock',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Dock',
    desc: 'Painted harbor cargo crate with dark timber top and bottom bracing strips.',
    creator: editorPropCreator(
      'prop_supply_crate',
      {},
      { pos: [1.55, 1.05, 1.65], target: [0, 0.35, 0], fov: 38 },
    ),
    statePresets: [],
    cam: { pos: [1.55, 1.05, 1.65], target: [0, 0.35, 0], fov: 38 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst crate = buildEditorProp('prop_supply_crate');`,
  },
  {
    id: 'prop_cargo_barrel',
    label: 'Cargo Barrel',
    collection: 'dock',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Dock',
    desc: 'Sturdy weathered dock barrel bound with two forged iron hoops.',
    creator: editorPropCreator(
      'prop_cargo_barrel',
      {},
      { pos: [1.5, 1.0, 1.6], target: [0, 0.42, 0], fov: 38 },
    ),
    statePresets: [],
    cam: { pos: [1.5, 1.0, 1.6], target: [0, 0.42, 0], fov: 38 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst barrel = buildEditorProp('prop_cargo_barrel');`,
  },
  {
    id: 'prop_life_ring',
    label: 'Life Ring Stand',
    collection: 'dock',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Dock',
    desc: 'Red-and-cream striped rescue ring mounted on a weathered wooden harbor post.',
    creator: editorPropCreator(
      'prop_life_ring',
      {},
      { pos: [1.65, 1.15, 2.05], target: [0, 0.72, 0], fov: 40 },
    ),
    statePresets: [],
    cam: { pos: [1.65, 1.15, 2.05], target: [0, 0.72, 0], fov: 40 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst ring = buildEditorProp('prop_life_ring');`,
  },
  {
    id: 'prop_rope_coil',
    label: 'Rope Coil',
    collection: 'dock',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Dock',
    desc: 'Three-tier stacked hemp mooring rope coil for dressing docks and skiff decks.',
    creator: editorPropCreator(
      'prop_rope_coil',
      {},
      { pos: [0.95, 0.65, 1.05], target: [0, 0.08, 0], fov: 38 },
    ),
    statePresets: [],
    cam: { pos: [0.95, 0.65, 1.05], target: [0, 0.08, 0], fov: 38 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst coil = buildEditorProp('prop_rope_coil');`,
  },
  {
    id: 'prop_mooring_bollard',
    label: 'Mooring Bollard',
    collection: 'dock',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Dock',
    desc: 'Heavy iron-capped dock piling wrapped with three turns of hemp mooring line.',
    creator: editorPropCreator(
      'prop_mooring_bollard',
      {},
      { pos: [1.45, 1.05, 1.6], target: [0, 0.54, 0], fov: 38 },
    ),
    statePresets: [],
    cam: { pos: [1.45, 1.05, 1.6], target: [0, 0.54, 0], fov: 38 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst bollard = buildEditorProp('prop_mooring_bollard');`,
  },
  {
    id: 'prop_coastal_boulder',
    label: 'Coastal Boulder',
    collection: 'island',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Nature',
    desc: 'Flat-bottomed sculpted cartoon shoreline boulder matching the island bluff strata.',
    creator: editorPropCreator(
      'prop_coastal_boulder',
      {},
      { pos: [2.1, 1.3, 2.3], target: [0, 0.42, 0], fov: 38 },
    ),
    statePresets: [],
    cam: { pos: [2.1, 1.3, 2.3], target: [0, 0.42, 0], fov: 38 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst rock = buildEditorProp('prop_coastal_boulder');`,
  },
  {
    id: 'prop_island_fern',
    label: 'Tropical Fern Cluster',
    collection: 'island',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Foliage',
    desc: 'Seven radiating stylized tropical fern fronds with gentle animated wind sway.',
    creator: editorPropCreator(
      'prop_island_fern',
      { wind: 1.0 },
      { pos: [1.65, 1.1, 1.85], target: [0, 0.28, 0], fov: 38 },
    ),
    statePresets: [
      { id: 'breeze', label: 'Breeze', state: { wind: 1.0 } },
      { id: 'gust', label: 'Gusty', state: { wind: 2.2 } },
      { id: 'calm', label: 'Calm', state: { wind: 0.1 } },
    ],
    cam: { pos: [1.65, 1.1, 1.85], target: [0, 0.28, 0], fov: 38 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst fern = buildEditorProp('prop_island_fern', { wind: 1.0 });`,
  },
  {
    id: 'prop_driftwood',
    label: 'Driftwood Log',
    collection: 'island',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Nature',
    desc: 'Weathered tapered beach driftwood log with small stub branch.',
    creator: editorPropCreator(
      'prop_driftwood',
      {},
      { pos: [2.1, 1.1, 2.2], target: [0, 0.18, 0], fov: 38 },
    ),
    statePresets: [],
    cam: { pos: [2.1, 1.1, 2.2], target: [0, 0.18, 0], fov: 38 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst log = buildEditorProp('prop_driftwood');`,
  },
  {
    id: 'prop_starfish',
    label: 'Coral Starfish',
    collection: 'island',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Beach',
    desc: 'Five-armed painted beach starfish in coral or tangerine coastal palettes.',
    creator: editorPropCreator(
      'prop_starfish',
      { color: '#f06348' },
      { pos: [0.55, 0.55, 0.65], target: [0, 0.03, 0], fov: 38 },
    ),
    statePresets: [
      { id: 'coral', label: 'Coral', state: { color: '#f06348' } },
      { id: 'tangerine', label: 'Tangerine', state: { color: '#ff8e53' } },
      { id: 'berry', label: 'Berry', state: { color: '#d84b7a' } },
    ],
    cam: { pos: [0.55, 0.55, 0.65], target: [0, 0.03, 0], fov: 38 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst star = buildEditorProp('prop_starfish', { color: '#f06348' });`,
  },
  {
    id: 'prop_seashell',
    label: 'Beach Seashell',
    collection: 'island',
    styleId: 'cartoon-shorts',
    file: 'studio/src/editor/editorProps.ts',
    category: 'Beach',
    desc: 'Smooth cream sculpted seashell with raised dorsal ridge for shoreline dressing.',
    creator: editorPropCreator(
      'prop_seashell',
      {},
      { pos: [0.42, 0.36, 0.48], target: [0, 0.05, 0], fov: 38 },
    ),
    statePresets: [],
    cam: { pos: [0.42, 0.36, 0.48], target: [0, 0.05, 0], fov: 38 },
    snippet: `import { buildEditorProp } from './editor/editorProps';\nconst shell = buildEditorProp('prop_seashell');`,
  },
  {
    id: 'calibration_sphere',
    label: 'Calibration Sphere',
    collection: 'core',
    styleId: 'universal',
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

/**
 * Single source of truth joining `OBJECT_ITEMS` metadata (label, category, styleId)
 * onto the Editor's prop kinds so updating `catalog.ts` reflects immediately in the Editor.
 */
export function getSyncedEditorProps() {
  const byId = new Map(OBJECT_ITEMS.map((item) => [item.id, item]));
  return EDITOR_PROP_CATALOG.map((entry) => {
    const cat = byId.get(entry.kind);
    return {
      ...entry,
      label: cat?.label ?? entry.label,
      category: cat?.category ?? entry.category,
      styleId: cat?.styleId ?? entry.styleId,
    };
  });
}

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
