/**
 * Disk-persisted Studio Video Editor Project Schema & Sample Short ("The Cove Lantern").
 *
 * Single source of truth consumed identically by:
 *   - Interactive live preview viewport (`VideoEditorViewport.tsx`)
 *   - Timeline dock (`TimelineDock.tsx`)
 *   - Right Inspector & Character/Prop customizer (`App.tsx`)
 *   - Server-side deterministic MP4 renderer (`/api/render/*` + ffmpeg)
 *   - Disk persistence (`studio/projects/<id>.json` via `/api/projects`)
 */
import type { CharacterSpec, SharedAnimationId, SharedExpressionId, VisemeId } from '../../../.agents/skills/the-director/assets/character/characterTemplate';
import type { CameraPose, EasingName } from '../../../.agents/skills/the-director/assets/camera/cameraMoves';
import type { LightMood } from '../styleProfile';
import type { RegionAnnotation } from '../regionInspect';

export type Vec3 = [number, number, number];
export type CameraMoveKind = 'hold' | 'pushIn' | 'pullBack' | 'orbit' | 'pan' | 'zoomHit';

export interface SceneActorInstance {
  uid: string;
  presetId: string; // matches CHARACTER_PRESETS[].id
  spec: CharacterSpec; // full customizable remix (clothes, hair, hat, eyewear, palette, props!)
  pos: Vec3;
  rotY: number; // radians
  scale: number;
  snapToGround: boolean;
  /** Default acting beat if current shot has no override. */
  defaultMove: SharedAnimationId;
  defaultExpression: SharedExpressionId;
  defaultViseme: VisemeId;
}

export type EditorPropKind =
  | 'prop_supply_crate'
  | 'prop_cargo_barrel'
  | 'prop_treasure_chest'
  | 'prop_lantern_post'
  | 'prop_tiki_torch'
  | 'prop_sign_board'
  | 'prop_island_palm'
  | 'prop_island_rowboat'
  | 'prop_life_ring'
  | 'prop_campfire'
  | 'prop_coastal_boulder'
  | 'prop_wooden_dock'
  | 'prop_beach_shack'
  | 'prop_channel_buoy'
  | 'prop_seagull'
  | 'prop_rope_coil'
  | 'prop_mooring_bollard'
  | 'prop_island_fern'
  | 'prop_driftwood'
  | 'prop_starfish'
  | 'prop_seashell';

export interface ScenePropInstance {
  uid: string;
  label: string;
  kind: EditorPropKind;
  pos: Vec3;
  rotY: number;
  scale: number;
  snapToGround: boolean;
  state: Record<string, any>;
}

export interface ShotActorOverride {
  move?: SharedAnimationId;
  expression?: SharedExpressionId;
  viseme?: VisemeId;
  pos?: Vec3;
  rotY?: number;
}

export interface ShotAnnotation extends RegionAnnotation {
  shotId: string;
  frame: number;
  timeSec: number;
}

export interface ShotConfig {
  id: string;
  act: string;
  title: string;
  locationId: 'loc_cartoon_island_sea' | 'loc_cartoon_open_sea';
  mood: LightMood;
  durationMs: number;
  cameraMove: CameraMoveKind;
  easing: EasingName;
  camStart: CameraPose;
  camEnd: CameraPose;
  driftAmount: number;
  vo: string;
  speaker: 'narrator' | string | null; // 'narrator' keeps all mouths closed!
  showCaptions: boolean;
  actorOverrides: Record<string, ShotActorOverride>; // keyed by SceneActorInstance.uid
}

export interface StudioProject {
  version: 1;
  id: string;
  title: string;
  updatedAt: string;
  fps: 24 | 30;
  actors: SceneActorInstance[];
  props: ScenePropInstance[];
  shots: ShotConfig[];
  annotations: ShotAnnotation[];
}

export interface ProjectSummary {
  id: string;
  title: string;
  updatedAt: string;
  fps: 24 | 30;
  shotCount: number;
  totalDurationSec: number;
  actorCount: number;
  propCount: number;
}

export interface ShotRange {
  shot: ShotConfig;
  index: number;
  startSec: number;
  endSec: number;
  startFrame: number;
  endFrame: number;
  durationSec: number;
  durationFrames: number;
}

// ---------------------------------------------------------------------------
// Customization Option Pools (consumed by Character Editor & Prop Swapper)
// ---------------------------------------------------------------------------
export const HAIR_STYLE_OPTIONS = [
  { id: 'short', label: 'Short' },
  { id: 'swept_back', label: 'Swept' },
  { id: 'bun', label: 'Bun' },
  { id: 'curly', label: 'Curly' },
  { id: 'bob', label: 'Bob' },
  { id: 'buzz', label: 'Buzz' },
] as const;

export const HEADGEAR_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'captain_hat', label: 'Captain' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'straw_hat', label: 'Straw' },
  { id: 'bandana', label: 'Bandana' },
  { id: 'sun_cap', label: 'Cap' },
] as const;

export const EYEWEAR_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'round_glasses', label: 'Glasses' },
  { id: 'sunglasses', label: 'Shades' },
  { id: 'eyepatch', label: 'Patch' },
] as const;

export const MARK_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'mustache', label: 'Mustache' },
  { id: 'scar', label: 'Scar' },
] as const;

export const TOP_OPTIONS = [
  { id: 'tunic', label: 'Tunic' },
  { id: 'striped_tee', label: 'Striped' },
  { id: 'shirt', label: 'Shirt' },
  { id: 'sweater', label: 'Sweater' },
] as const;

export const OUTERWEAR_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'vest', label: 'Vest' },
  { id: 'field_coat', label: 'Coat' },
  { id: 'apron', label: 'Apron' },
  { id: 'cape', label: 'Cape' },
] as const;

export const ACCESSORY_OPTIONS = [
  { id: 'scarf', label: 'Scarf' },
  { id: 'satchel', label: 'Satchel' },
  { id: 'badge', label: 'Badge' },
] as const;

export const HAND_PROP_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'lantern', label: 'Lantern' },
  { id: 'spyglass', label: 'Spyglass' },
  { id: 'oar', label: 'Oar' },
  { id: 'map', label: 'Map' },
  { id: 'bucket', label: 'Bucket' },
] as const;

export const EDITOR_PROP_CATALOG: Array<{
  kind: EditorPropKind;
  label: string;
  category: string;
  styleId: 'cartoon-shorts' | 'universal';
  defaultState: Record<string, any>;
}> = [
  { kind: 'prop_wooden_dock', label: 'Wooden Dock', category: 'Dock', styleId: 'cartoon-shorts', defaultState: { withLantern: true, withSign: true, signText: 'COVE', lit: true } },
  { kind: 'prop_beach_shack', label: 'Beach Shack', category: 'Building', styleId: 'cartoon-shorts', defaultState: { nightGlow: 1.0 } },
  { kind: 'prop_channel_buoy', label: 'Channel Buoy', category: 'Sea', styleId: 'cartoon-shorts', defaultState: { lit: true, bob: true } },
  { kind: 'prop_seagull', label: 'Seagull', category: 'Sea', styleId: 'cartoon-shorts', defaultState: { flying: true } },
  { kind: 'prop_treasure_chest', label: 'Treasure Chest', category: 'Story', styleId: 'cartoon-shorts', defaultState: { open: false } },
  { kind: 'prop_supply_crate', label: 'Supply Crate', category: 'Dock', styleId: 'cartoon-shorts', defaultState: {} },
  { kind: 'prop_cargo_barrel', label: 'Cargo Barrel', category: 'Dock', styleId: 'cartoon-shorts', defaultState: {} },
  { kind: 'prop_lantern_post', label: 'Lantern Post', category: 'Light', styleId: 'cartoon-shorts', defaultState: { lit: true } },
  { kind: 'prop_tiki_torch', label: 'Tiki Torch', category: 'Light', styleId: 'cartoon-shorts', defaultState: { lit: true } },
  { kind: 'prop_sign_board', label: 'Sign Post', category: 'Story', styleId: 'cartoon-shorts', defaultState: { signText: 'AHOY' } },
  { kind: 'prop_campfire', label: 'Beach Campfire', category: 'Light', styleId: 'cartoon-shorts', defaultState: { lit: true } },
  { kind: 'prop_life_ring', label: 'Life Ring Stand', category: 'Dock', styleId: 'cartoon-shorts', defaultState: {} },
  { kind: 'prop_rope_coil', label: 'Rope Coil', category: 'Dock', styleId: 'cartoon-shorts', defaultState: {} },
  { kind: 'prop_mooring_bollard', label: 'Mooring Bollard', category: 'Dock', styleId: 'cartoon-shorts', defaultState: {} },
  { kind: 'prop_island_palm', label: 'Coconut Palm', category: 'Foliage', styleId: 'cartoon-shorts', defaultState: { wind: 1.0 } },
  { kind: 'prop_island_fern', label: 'Fern Cluster', category: 'Foliage', styleId: 'cartoon-shorts', defaultState: { wind: 1.0 } },
  { kind: 'prop_island_rowboat', label: 'Rowboat', category: 'Vehicle', styleId: 'cartoon-shorts', defaultState: { lanternLit: true, hullColor: '#fff0d4' } },
  { kind: 'prop_coastal_boulder', label: 'Coastal Boulder', category: 'Nature', styleId: 'cartoon-shorts', defaultState: {} },
  { kind: 'prop_driftwood', label: 'Driftwood Log', category: 'Nature', styleId: 'cartoon-shorts', defaultState: {} },
  { kind: 'prop_starfish', label: 'Starfish', category: 'Beach', styleId: 'cartoon-shorts', defaultState: { color: '#f06348' } },
  { kind: 'prop_seashell', label: 'Seashell', category: 'Beach', styleId: 'cartoon-shorts', defaultState: {} },
];

export const CAMERA_MOVE_OPTIONS: Array<{ id: CameraMoveKind; label: string }> = [
  { id: 'pushIn', label: 'Push In' },
  { id: 'pullBack', label: 'Pull Back' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'pan', label: 'Pan' },
  { id: 'hold', label: 'Hold' },
  { id: 'zoomHit', label: 'Zoom Hit' },
];

// ---------------------------------------------------------------------------
// 5 Distinct 1:1 `cartoon-shorts-kit` Cast Presets (character_sheet.md §7–§8)
// Near-white skin tinted by light + 2–4 big saturated shapes + clean marks
// ---------------------------------------------------------------------------
export const CHARACTER_PRESETS: CharacterSpec[] = [
  {
    id: 'char_pip',
    name: 'Captain Pip',
    role: 'lead',
    baseTemplateId: 'biped-default',
    proportions: { heightScale: 1.04, buildScale: 1.14, headScale: 1.0, shoulderWidth: 1.0, legRatio: 1.0 },
    palette: {
      skin: '#FFF3E3',
      primary: '#27409A',
      secondary: '#22306B',
      accent: '#F2B92E',
      trim: '#F8EEDF',
      hair: '#3B2A26',
      footwear: '#321D26',
    },
    head: { hairStyle: 'short', headgear: 'captain_hat', facialHair: 'mustache', eyewear: 'none', mark: 'mustache' },
    outfit: { top: 'tunic', bottom: 'trousers', outerwear: 'field_coat', footwear: 'boots', beltGear: 'belt' },
    accessories: [],
    face: { eyeStyle: 'moon', browStyle: 'bold', mouthStyle: 'teeth', defaultExpression: 'determined', defaultViseme: 'closed' },
    loadout: { rightHand: 'lantern', leftHand: 'none' },
    seed: 101,
  },
  {
    id: 'char_mara',
    name: 'First Mate Mara',
    role: 'supporting',
    baseTemplateId: 'biped-default',
    proportions: { heightScale: 0.98, buildScale: 0.98, headScale: 1.0, shoulderWidth: 1.0, legRatio: 1.0 },
    palette: {
      skin: '#FEF9F6',
      primary: '#E54826',
      secondary: '#2F62C9',
      accent: '#F9F0E7',
      trim: '#F5B72A',
      hair: '#221719',
      footwear: '#321D26',
    },
    head: { hairStyle: 'bun', headgear: 'bandana', facialHair: 'none', eyewear: 'round_glasses', mark: 'none' },
    outfit: { top: 'striped_tee', bottom: 'trousers', outerwear: 'none', footwear: 'boots', beltGear: 'belt' },
    accessories: ['satchel'],
    face: { eyeStyle: 'O', browStyle: 'standard', mouthStyle: 'smile', defaultExpression: 'happy', defaultViseme: 'closed' },
    loadout: { rightHand: 'map', leftHand: 'none' },
    seed: 202,
  },
  {
    id: 'npc_sol',
    name: 'Lookout Sol',
    role: 'npc',
    baseTemplateId: 'biped-default',
    proportions: { heightScale: 1.06, buildScale: 0.94, headScale: 1.0, shoulderWidth: 1.0, legRatio: 1.0 },
    palette: {
      skin: '#FBF6F1',
      primary: '#0A97A3',
      secondary: '#22306B',
      accent: '#F5B72A',
      trim: '#FFFDFC',
      hair: '#1E1A22',
      footwear: '#321D26',
    },
    head: { hairStyle: 'curly', headgear: 'beanie', facialHair: 'none', eyewear: 'none', mark: 'none' },
    outfit: { top: 'sweater', bottom: 'trousers', outerwear: 'none', footwear: 'boots', beltGear: 'none' },
    accessories: ['scarf'],
    face: { eyeStyle: 'O', browStyle: 'expressive', mouthStyle: 'o', defaultExpression: 'surprised', defaultViseme: 'closed' },
    loadout: { rightHand: 'spyglass', leftHand: 'none' },
    seed: 303,
  },
  {
    id: 'npc_gus',
    name: 'Dockhand Gus',
    role: 'npc',
    baseTemplateId: 'biped-default',
    proportions: { heightScale: 0.96, buildScale: 1.16, headScale: 1.0, shoulderWidth: 1.0, legRatio: 1.0 },
    palette: {
      skin: '#FDF8F5',
      primary: '#1B6B4F',
      secondary: '#A56941',
      accent: '#F5ECE8',
      trim: '#E13525',
      hair: '#6B4428',
      footwear: '#321D26',
    },
    head: { hairStyle: 'buzz', headgear: 'straw_hat', facialHair: 'none', eyewear: 'eyepatch', mark: 'none' },
    outfit: { top: 'striped_tee', bottom: 'trousers', outerwear: 'apron', footwear: 'boots', beltGear: 'belt' },
    accessories: ['satchel'],
    face: { eyeStyle: 'moon', browStyle: 'thick', mouthStyle: 'smirk', defaultExpression: 'smirk', defaultViseme: 'closed' },
    loadout: { rightHand: 'oar', leftHand: 'bucket' },
    seed: 404,
  },
  {
    id: 'npc_tiki',
    name: 'Scout Tiki',
    role: 'npc',
    baseTemplateId: 'biped-default',
    proportions: { heightScale: 0.93, buildScale: 0.96, headScale: 1.0, shoulderWidth: 1.0, legRatio: 1.0 },
    palette: {
      skin: '#FFF9F8',
      primary: '#8B2338',
      secondary: '#2B3248',
      accent: '#F2B92E',
      trim: '#FFFDFC',
      hair: '#2A1D28',
      footwear: '#321D26',
    },
    head: { hairStyle: 'bob', headgear: 'sun_cap', facialHair: 'none', eyewear: 'sunglasses', mark: 'none' },
    outfit: { top: 'tunic', bottom: 'trousers', outerwear: 'cape', footwear: 'boots', beltGear: 'none' },
    accessories: ['badge'],
    face: { eyeStyle: 'moon', browStyle: 'standard', mouthStyle: 'smile', defaultExpression: 'determined', defaultViseme: 'closed' },
    loadout: { rightHand: 'lantern', leftHand: 'map' },
    seed: 505,
  },
];

export function cloneSpec<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export function getPresetById(id: string): CharacterSpec {
  return CHARACTER_PRESETS.find((p) => p.id === id) ?? CHARACTER_PRESETS[0];
}

export function createDefaultProject(): StudioProject {
  const now = new Date().toISOString();
  return {
    version: 1,
    id: 'cove-lantern-short',
    title: 'The Cove Lantern',
    updatedAt: now,
    fps: 30,
    actors: [
      {
        uid: 'actor_pip',
        presetId: 'char_pip',
        spec: cloneSpec(CHARACTER_PRESETS[0]),
        pos: [1.58, 0.65, 5.15],
        rotY: 0.25,
        scale: 1.0,
        snapToGround: false, // stands directly on the raised wooden dock deck (y=0.65)
        defaultMove: 'wave',
        defaultExpression: 'happy',
        defaultViseme: 'closed',
      },
      {
        uid: 'actor_mara',
        presetId: 'char_mara',
        spec: cloneSpec(CHARACTER_PRESETS[1]),
        pos: [-0.85, 0.72, 2.35],
        rotY: 0.55,
        scale: 1.0,
        snapToGround: true,
        defaultMove: 'talk',
        defaultExpression: 'focused',
        defaultViseme: 'closed',
      },
      {
        uid: 'actor_sol',
        presetId: 'npc_sol',
        spec: cloneSpec(CHARACTER_PRESETS[2]),
        pos: [-2.1, 1.35, 0.6],
        rotY: 0.15,
        scale: 1.0,
        snapToGround: true,
        defaultMove: 'point',
        defaultExpression: 'surprised',
        defaultViseme: 'closed',
      },
    ],
    props: [
      {
        uid: 'eprop_chest',
        label: 'Treasure Chest',
        kind: 'prop_treasure_chest',
        pos: [0.85, 0.75, 2.15],
        rotY: -0.45,
        scale: 1.0,
        snapToGround: true,
        state: { open: true },
      },
      {
        uid: 'eprop_torch',
        label: 'Beach Torch',
        kind: 'prop_tiki_torch',
        pos: [-1.45, 0.7, 2.75],
        rotY: 0,
        scale: 1.0,
        snapToGround: true,
        state: { lit: true },
      },
    ],
    shots: [
      {
        id: 'shot_hook',
        act: 'hook',
        title: '1. Hook — Dock Wave',
        locationId: 'loc_cartoon_island_sea',
        mood: 'GoldenHour',
        durationMs: 3500,
        cameraMove: 'pushIn',
        easing: 'snappy',
        camStart: { pos: [4.8, 3.6, 13.8], target: [0.6, 1.5, 2.2], fov: 87.7 },
        camEnd: { pos: [3.2, 2.5, 9.6], target: [1.3, 1.5, 4.4], fov: 84 },
        driftAmount: 0.35,
        vo: 'He lit one tiny lantern on the smallest island.',
        speaker: 'narrator',
        showCaptions: true,
        actorOverrides: {
          actor_pip: { move: 'wave', expression: 'happy', viseme: 'closed' },
          actor_mara: { move: 'idle', expression: 'neutral', viseme: 'closed' },
          actor_sol: { move: 'idle', expression: 'focused', viseme: 'closed' },
        },
      },
      {
        id: 'shot_setup',
        act: 'setup',
        title: '2. Setup — The Cove',
        locationId: 'loc_cartoon_island_sea',
        mood: 'StudioDay',
        durationMs: 4000,
        cameraMove: 'orbit',
        easing: 'smooth-cinematic',
        camStart: { pos: [-3.4, 2.6, 8.6], target: [-0.2, 1.4, 1.9], fov: 82 },
        camEnd: { pos: [2.8, 2.7, 8.8], target: [-0.2, 1.4, 1.9], fov: 82 },
        driftAmount: 0.25,
        vo: 'You see, no boat ever found this hidden cove.',
        speaker: 'narrator',
        showCaptions: true,
        actorOverrides: {
          actor_pip: { move: 'hold', expression: 'smirk', viseme: 'closed' },
          actor_mara: { move: 'talk', expression: 'focused', viseme: 'closed' },
          actor_sol: { move: 'shrug', expression: 'skeptical', viseme: 'closed' },
        },
      },
      {
        id: 'shot_turn',
        act: 'turn',
        title: '3. Turn — Storm Rolls In',
        locationId: 'loc_cartoon_island_sea',
        mood: 'OvercastStorm',
        durationMs: 4300,
        cameraMove: 'zoomHit',
        easing: 'snappy',
        camStart: { pos: [-6.8, 3.1, 8.2], target: [-1.4, 1.9, 0.8], fov: 86 },
        camEnd: { pos: [-4.6, 2.5, 6.4], target: [-1.4, 1.9, 0.8], fov: 74 },
        driftAmount: 0.45,
        vo: 'Then the dark storm rolled right across the sea.',
        speaker: 'narrator',
        showCaptions: true,
        actorOverrides: {
          actor_pip: { move: 'react', expression: 'scared', viseme: 'closed' },
          actor_mara: { move: 'crouch', expression: 'surprised', viseme: 'closed' },
          actor_sol: { move: 'point', expression: 'surprised', viseme: 'closed' },
        },
      },
      {
        id: 'shot_payoff',
        act: 'payoff',
        title: '4. Payoff — Lit Sea',
        locationId: 'loc_cartoon_island_sea',
        mood: 'MoonlitNight',
        durationMs: 4200,
        cameraMove: 'pullBack',
        easing: 'smooth-cinematic',
        camStart: { pos: [3.2, 2.6, 9.8], target: [0.4, 1.5, 2.4], fov: 84 },
        camEnd: { pos: [4.8, 3.6, 13.8], target: [0.2, 1.5, 1.2], fov: 87.7 },
        driftAmount: 0.3,
        vo: 'And that one lantern lit the entire dark sea.',
        speaker: 'narrator',
        showCaptions: true,
        actorOverrides: {
          actor_pip: { move: 'wave', expression: 'happy', viseme: 'closed' },
          actor_mara: { move: 'wave', expression: 'happy', viseme: 'closed' },
          actor_sol: { move: 'wave', expression: 'happy', viseme: 'closed' },
        },
      },
    ],
    annotations: [],
  };
}

export function slugifyProjectId(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'movie';
  return `${base}-${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 4)}`;
}

export function createNewProject(
  title: string,
  template: 'blank' | 'sample' = 'blank',
): StudioProject {
  const cleanTitle = title.trim() || 'Untitled Movie';
  const now = new Date().toISOString();
  const id = slugifyProjectId(cleanTitle);

  if (template === 'sample') {
    const sample = createDefaultProject();
    return {
      ...sample,
      id,
      title: cleanTitle,
      updatedAt: now,
      annotations: [],
    };
  }

  return {
    version: 1,
    id,
    title: cleanTitle,
    updatedAt: now,
    fps: 30,
    actors: [
      {
        uid: `actor_${Date.now().toString(36)}`,
        presetId: CHARACTER_PRESETS[0].id,
        spec: cloneSpec(CHARACTER_PRESETS[0]),
        pos: [0.0, 0.72, 2.2],
        rotY: 0.15,
        scale: 1.0,
        snapToGround: true,
        defaultMove: 'idle',
        defaultExpression: 'happy',
        defaultViseme: 'closed',
      },
    ],
    props: [],
    shots: [
      {
        id: `shot_${Date.now().toString(36)}`,
        act: 'hook',
        title: '1. Opening Scene',
        locationId: 'loc_cartoon_island_sea',
        mood: 'GoldenHour',
        durationMs: 3500,
        cameraMove: 'pushIn',
        easing: 'smooth-cinematic',
        camStart: { pos: [4.2, 3.2, 11.8], target: [0, 1.4, 1.8], fov: 85 },
        camEnd: { pos: [2.4, 2.3, 8.2], target: [0, 1.4, 2.0], fov: 80 },
        driftAmount: 0.3,
        vo: '',
        speaker: 'narrator',
        showCaptions: true,
        actorOverrides: {},
      },
    ],
    annotations: [],
  };
}

export function summarizeProject(project: StudioProject): ProjectSummary {
  const { totalSec } = computeShotRanges(project.shots, project.fps);
  return {
    id: project.id,
    title: project.title,
    updatedAt: project.updatedAt,
    fps: project.fps,
    shotCount: project.shots.length,
    totalDurationSec: Number(totalSec.toFixed(1)),
    actorCount: project.actors.length,
    propCount: project.props.length,
  };
}

export function computeShotRanges(shots: ShotConfig[], fps: number): {
  ranges: ShotRange[];
  totalMs: number;
  totalSec: number;
  totalFrames: number;
} {
  let cursorMs = 0;
  let cursorFrame = 0;
  const safeFps = Math.max(1, fps);
  const ranges: ShotRange[] = shots.map((shot, index) => {
    const durMs = Math.max(500, Math.round(shot.durationMs || 2000));
    const startSec = cursorMs / 1000;
    const endSec = (cursorMs + durMs) / 1000;
    const durFrames = Math.max(1, Math.round((durMs / 1000) * safeFps));
    const range: ShotRange = {
      shot,
      index,
      startSec,
      endSec,
      startFrame: cursorFrame,
      endFrame: cursorFrame + durFrames,
      durationSec: durMs / 1000,
      durationFrames: durFrames,
    };
    cursorMs += durMs;
    cursorFrame += durFrames;
    return range;
  });
  return {
    ranges,
    totalMs: cursorMs,
    totalSec: cursorMs / 1000,
    totalFrames: Math.max(1, cursorFrame),
  };
}

export function getActiveShotAtTime(project: StudioProject, timeSec: number): {
  range: ShotRange;
  localTimeSec: number;
  localFrame: number;
  globalFrame: number;
  progress01: number;
  totalSec: number;
  totalFrames: number;
  ranges: ShotRange[];
} {
  const { ranges, totalSec, totalFrames } = computeShotRanges(project.shots, project.fps);
  const clampedSec = Math.max(0, Math.min(totalSec - 1e-4, Number.isFinite(timeSec) ? timeSec : 0));
  const globalFrame = Math.min(totalFrames - 1, Math.max(0, Math.floor(clampedSec * project.fps + 1e-6)));
  let hit = ranges[ranges.length - 1];
  for (const r of ranges) {
    if (globalFrame >= r.startFrame && globalFrame < r.endFrame) {
      hit = r;
      break;
    }
  }
  const localFrame = Math.max(0, globalFrame - hit.startFrame);
  const localTimeSec = localFrame / Math.max(1, project.fps);
  const progress01 = hit.durationFrames > 1 ? localFrame / (hit.durationFrames - 1) : 0;
  return { range: hit, localTimeSec, localFrame, globalFrame, progress01, totalSec, totalFrames, ranges };
}

export function normalizeProject(raw: unknown): StudioProject | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, any>;
  if (!Array.isArray(obj.shots) || obj.shots.length === 0) return null;
  const fallback = createDefaultProject();
  return {
    version: 1,
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : fallback.id,
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : fallback.title,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : fallback.updatedAt,
    fps: obj.fps === 24 ? 24 : 30,
    actors: Array.isArray(obj.actors) ? obj.actors : fallback.actors,
    props: Array.isArray(obj.props) ? obj.props : fallback.props,
    shots: obj.shots,
    annotations: Array.isArray(obj.annotations) ? obj.annotations : [],
  };
}
