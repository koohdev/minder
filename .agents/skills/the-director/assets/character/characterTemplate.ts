/**
 * Modular "Game Character Creator" template contract for `the-director`.
 *
 * RULE: Build ONE rig/skeleton factory (`buildFromTemplate(spec)`) and ONE shared
 * animation library per topology (e.g. `biped-default`). Every new lead character
 * or NPC is a pure DATA remix (`CharacterSpec`) overriding slots, palette, and
 * proportions — never a duplicated rig or bespoke animation module.
 *
 * Pure TypeScript (zero framework imports) so Three.js, Object Studio, and Remotion
 * all consume the exact same character specs, joint conventions, visemes, and validation.
 */

export type CharacterRole = 'lead' | 'supporting' | 'npc';

/** Shared rig topology ID; extend with custom strings only when body topology truly differs. */
export type RigTemplateId = 'biped-default' | (string & {});

export type SharedAnimationId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'talk'
  | 'wave'
  | 'point'
  | 'shrug'
  | 'react'
  | 'crouch'
  | 'hold';

/** Core joint names shared across all rigs of the same topology. */
export const SHARED_RIG_JOINTS = [
  'root',
  'hips',
  'spine',
  'neck',
  'head',
  'shoulderL',
  'armL',
  'handL',
  'shoulderR',
  'armR',
  'handR',
  'legL',
  'footL',
  'legR',
  'footR',
] as const;

/** Optional secondary articulation joints for expressive limb bends and torso twist. */
export const EXTENDED_RIG_JOINTS = ['chest', 'elbowL', 'elbowR', 'kneeL', 'kneeR'] as const;

export const ALL_RIG_JOINTS = [...SHARED_RIG_JOINTS, ...EXTENDED_RIG_JOINTS] as const;

/** Non-deforming attachment / gaze sockets used by props and look-at controllers. */
export const RIG_SOCKETS = ['propR', 'propL', 'eyeTarget'] as const;

export type RigJointName = (typeof SHARED_RIG_JOINTS)[number];
export type ExtendedRigJointName = (typeof EXTENDED_RIG_JOINTS)[number];
export type AnyRigJointName = (typeof ALL_RIG_JOINTS)[number];
export type RigSocketName = (typeof RIG_SOCKETS)[number];

/** Canonical facial expression set shared by every character remix. */
export const SHARED_EXPRESSIONS = [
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
] as const;

export type SharedExpressionId = (typeof SHARED_EXPRESSIONS)[number];

/**
 * Shared lip-sync visemes. Keep `'closed'` during silence and narrator/off-screen lines;
 * only open mouth shapes when that specific character is speaking on-screen dialogue.
 */
export const SHARED_VISEMES = ['closed', 'small', 'open', 'wide', 'round', 'fv', 'mbp'] as const;

export type VisemeId = (typeof SHARED_VISEMES)[number];

export interface JointTransform {
  pos: [number, number, number];
  rot: [number, number, number]; // Euler radians (XYZ)
  scale?: [number, number, number];
}

export interface CharacterProportions {
  heightScale: number; // neutral = 1.0
  buildScale: number; // torso/limb width multiplier, neutral = 1.0
  headScale: number; // neutral = 1.0
  shoulderWidth: number; // neutral = 1.0
  legRatio: number; // neutral = 1.0
}

export interface CharacterPalette {
  skin: string;
  primary: string; // main garment / torso
  secondary: string; // lower garment / contrast layer
  accent: string; // trim / insignia / scarf
  trim: string; // straps / buttons / metallic accents
  hair: string;
  footwear: string;
}

export interface CharacterSpec {
  /** Must match `char_<id>` or `npc_<id>` in `PRODUCTION.md` and `studio/src/catalog.ts`. */
  id: string;
  name: string;
  role: CharacterRole;
  /** Shared rig topology ID (e.g. 'biped-default'). Animations bind to this, never to a character ID. */
  baseTemplateId: RigTemplateId;
  proportions: CharacterProportions;
  palette: CharacterPalette;
  head: {
    hairStyle: string;
    headgear: string; // 'none' or slot name
    facialHair: string; // 'none' or slot name
    eyewear: string; // 'none' or slot name
    mark: string; // optional scar, freckle, band, tattoo, or 'none'
  };
  outfit: {
    top: string;
    bottom: string;
    outerwear: string; // 'none' or coat/vest/cloak/armor slot
    footwear: string;
    beltGear: string; // 'none' or belt/holster/pouch slot
  };
  accessories: string[]; // badges, satchel, sash, shoulder pad, backpack, etc.
  face: {
    eyeStyle: string;
    browStyle: string;
    mouthStyle: string;
    defaultExpression: SharedExpressionId | (string & {});
    defaultViseme?: VisemeId; // defaults to 'closed'
  };
  loadout: {
    rightHand: string; // 'none' or prop ID
    leftHand: string; // 'none' or prop ID
  };
  /** Deterministic seed for subtle variation (never Math.random()). */
  seed: number;
  notes?: string;
}

/**
 * Runtime contract returned by `buildFromTemplate(spec, style)` and consumed by Object Studio
 * and Remotion scenes. Parameterized over `TObj` (defaults to `unknown`) to stay zero-dependency.
 */
export interface CharacterRigHandle<TObj = unknown> {
  group: TObj;
  setMove?: (move: SharedAnimationId | string) => void;
  setExpression?: (expression: SharedExpressionId | string) => void;
  setViseme?: (viseme: VisemeId) => void;
  setHandProps?: (rightHand?: string, leftHand?: string) => void;
  setEmotionTint?: (amount: number) => void;
  setOutlineScale?: (scale: number) => void;
  update?: (t: number, dt?: number, cameraOrTarget?: unknown) => void;
  dispose?: () => void;
  cam?: { pos?: [number, number, number]; target?: [number, number, number]; fov?: number };
}

export interface SharedAnimationDef {
  id: SharedAnimationId;
  label: string;
  /** Rig topology this animation drives (every remix on this template gets it automatically). */
  templateId: RigTemplateId;
  loop: boolean;
  /** Default clip cycle duration in seconds (scaled deterministically via `frame / fps`). */
  durationSec: number;
  /** Joint names touched by this animation clip. */
  joints: AnyRigJointName[];
}

export const SHARED_ANIMATIONS: SharedAnimationDef[] = [
  { id: 'idle', label: 'Idle', templateId: 'biped-default', loop: true, durationSec: 2.8, joints: ['hips', 'spine', 'chest', 'head', 'armL', 'armR'] },
  { id: 'walk', label: 'Walk', templateId: 'biped-default', loop: true, durationSec: 0.9, joints: ['hips', 'spine', 'armL', 'elbowL', 'armR', 'elbowR', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR'] },
  { id: 'run', label: 'Run', templateId: 'biped-default', loop: true, durationSec: 0.55, joints: ['hips', 'spine', 'chest', 'head', 'armL', 'elbowL', 'armR', 'elbowR', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR'] },
  { id: 'talk', label: 'Talk', templateId: 'biped-default', loop: true, durationSec: 1.6, joints: ['spine', 'chest', 'neck', 'head', 'armL', 'elbowL', 'armR', 'elbowR'] },
  { id: 'wave', label: 'Wave', templateId: 'biped-default', loop: true, durationSec: 1.2, joints: ['spine', 'head', 'shoulderR', 'armR', 'elbowR', 'handR'] },
  { id: 'point', label: 'Point', templateId: 'biped-default', loop: false, durationSec: 0.65, joints: ['spine', 'head', 'shoulderR', 'armR', 'elbowR', 'handR'] },
  { id: 'shrug', label: 'Shrug', templateId: 'biped-default', loop: false, durationSec: 0.9, joints: ['neck', 'head', 'shoulderL', 'armL', 'elbowL', 'shoulderR', 'armR', 'elbowR'] },
  { id: 'react', label: 'React', templateId: 'biped-default', loop: false, durationSec: 0.75, joints: ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'elbowL', 'armR', 'elbowR'] },
  { id: 'crouch', label: 'Crouch', templateId: 'biped-default', loop: false, durationSec: 0.6, joints: ['hips', 'spine', 'legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR', 'armL', 'armR'] },
  { id: 'hold', label: 'Hold Prop', templateId: 'biped-default', loop: true, durationSec: 2.0, joints: ['spine', 'shoulderR', 'armR', 'elbowR', 'handR', 'shoulderL', 'armL', 'elbowL', 'handL'] },
];

export interface ActingPreset {
  id: string;
  label: string;
  move: SharedAnimationId;
  expression: SharedExpressionId;
  viseme: VisemeId;
  eyeGaze: [number, number]; // normalized [x, y] in -1..1
  rightHand?: string;
  leftHand?: string;
}

/** Ready-made storytelling acting beats combining move + expression + silent/spoken mouth + gaze. */
export const SHARED_ACTING_PRESETS: ActingPreset[] = [
  { id: 'neutral_idle', label: 'Neutral Idle', move: 'idle', expression: 'neutral', viseme: 'closed', eyeGaze: [0, 0] },
  { id: 'explain', label: 'Explain', move: 'talk', expression: 'focused', viseme: 'small', eyeGaze: [0.1, 0] },
  { id: 'alarmed', label: 'Alarmed', move: 'react', expression: 'surprised', viseme: 'open', eyeGaze: [0, 0.25] },
  { id: 'suspicious', label: 'Suspicious', move: 'idle', expression: 'skeptical', viseme: 'closed', eyeGaze: [-0.45, 0.05] },
  { id: 'triumphant', label: 'Triumphant', move: 'wave', expression: 'happy', viseme: 'wide', eyeGaze: [0, 0.15] },
  { id: 'weary', label: 'Weary', move: 'idle', expression: 'sad', viseme: 'closed', eyeGaze: [0, -0.35] },
  { id: 'command', label: 'Command', move: 'point', expression: 'determined', viseme: 'open', eyeGaze: [0.35, 0.05] },
  { id: 'sneak', label: 'Sneak', move: 'crouch', expression: 'scared', viseme: 'closed', eyeGaze: [0.5, -0.1] },
];

/** Neutral standing rest pose in meters (`+Y` up, `+Z` forward, feet grounded at `y = 0`). */
export function createDefaultRigPose(): Record<AnyRigJointName, JointTransform> {
  return {
    root: { pos: [0, 0, 0], rot: [0, 0, 0] },
    hips: { pos: [0, 0.9, 0], rot: [0, 0, 0] },
    spine: { pos: [0, 0.22, 0], rot: [0, 0, 0] },
    chest: { pos: [0, 0.22, 0], rot: [0, 0, 0] },
    neck: { pos: [0, 0.14, 0], rot: [0, 0, 0] },
    head: { pos: [0, 0.12, 0], rot: [0, 0, 0] },
    shoulderL: { pos: [0.18, 0.1, 0], rot: [0, 0, 0] },
    armL: { pos: [0.06, -0.02, 0], rot: [0, 0, -0.08] },
    elbowL: { pos: [0, -0.26, 0], rot: [0, 0, 0] },
    handL: { pos: [0, -0.24, 0], rot: [0, 0, 0] },
    shoulderR: { pos: [-0.18, 0.1, 0], rot: [0, 0, 0] },
    armR: { pos: [-0.06, -0.02, 0], rot: [0, 0, 0.08] },
    elbowR: { pos: [0, -0.26, 0], rot: [0, 0, 0] },
    handR: { pos: [0, -0.24, 0], rot: [0, 0, 0] },
    legL: { pos: [0.1, -0.06, 0], rot: [0, 0, 0] },
    kneeL: { pos: [0, -0.4, 0], rot: [0, 0, 0] },
    footL: { pos: [0, -0.44, 0.06], rot: [0, 0, 0] },
    legR: { pos: [-0.1, -0.06, 0], rot: [0, 0, 0] },
    kneeR: { pos: [0, -0.4, 0], rot: [0, 0, 0] },
    footR: { pos: [0, -0.44, 0.06], rot: [0, 0, 0] },
  };
}

/** Neutral blank starting template — remix this in code for every character and NPC. */
export const BASE_CHARACTER_TEMPLATE: CharacterSpec = {
  id: 'template_base',
  name: 'Base Template',
  role: 'npc',
  baseTemplateId: 'biped-default',
  proportions: {
    heightScale: 1.0,
    buildScale: 1.0,
    headScale: 1.0,
    shoulderWidth: 1.0,
    legRatio: 1.0,
  },
  palette: {
    skin: '#d8b094',
    primary: '#475569',
    secondary: '#334155',
    accent: '#94a3b8',
    trim: '#1e293b',
    hair: '#2f241f',
    footwear: '#1f242c',
  },
  head: {
    hairStyle: 'short',
    headgear: 'none',
    facialHair: 'none',
    eyewear: 'none',
    mark: 'none',
  },
  outfit: {
    top: 'tunic',
    bottom: 'trousers',
    outerwear: 'none',
    footwear: 'boots',
    beltGear: 'none',
  },
  accessories: [],
  face: {
    eyeStyle: 'standard',
    browStyle: 'standard',
    mouthStyle: 'neutral',
    defaultExpression: 'neutral',
    defaultViseme: 'closed',
  },
  loadout: {
    rightHand: 'none',
    leftHand: 'none',
  },
  seed: 1,
};

export type CharacterRemixOverrides = Partial<
  Omit<CharacterSpec, 'proportions' | 'palette' | 'head' | 'outfit' | 'face' | 'loadout'>
> & {
  id: string;
  name: string;
  proportions?: Partial<CharacterProportions>;
  palette?: Partial<CharacterPalette>;
  head?: Partial<CharacterSpec['head']>;
  outfit?: Partial<CharacterSpec['outfit']>;
  face?: Partial<CharacterSpec['face']>;
  loadout?: Partial<CharacterSpec['loadout']>;
};

/** Creates a new character/NPC purely as a data remix of the shared template. */
export function createCharacterRemix(
  overrides: CharacterRemixOverrides,
  base: CharacterSpec = BASE_CHARACTER_TEMPLATE,
): CharacterSpec {
  return {
    ...base,
    ...overrides,
    baseTemplateId: overrides.baseTemplateId ?? base.baseTemplateId,
    proportions: { ...base.proportions, ...(overrides.proportions ?? {}) },
    palette: { ...base.palette, ...(overrides.palette ?? {}) },
    head: { ...base.head, ...(overrides.head ?? {}) },
    outfit: { ...base.outfit, ...(overrides.outfit ?? {}) },
    face: { ...base.face, ...(overrides.face ?? {}) },
    loadout: { ...base.loadout, ...(overrides.loadout ?? {}) },
    accessories: overrides.accessories ? [...overrides.accessories] : [...base.accessories],
  };
}

/** Deterministic PRNG (Mulberry32) — use everywhere instead of `Math.random()`. */
export function createSeededRng(seed: number): () => number {
  let s = (Math.trunc(Number.isFinite(seed) ? seed : 1) >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface CrowdVariantOptions {
  idPrefix?: string;
  namePrefix?: string;
  startSeed?: number;
  base?: CharacterSpec;
  palettePool?: Array<Partial<CharacterPalette>>;
  hairStyles?: string[];
  headgearPool?: string[];
  topPool?: string[];
  outerwearPool?: string[];
  accessoryPool?: string[];
  rightHandPool?: string[];
  heightRange?: [number, number];
  buildRange?: [number, number];
}

const DEFAULT_CROWD_PALETTES: Array<Partial<CharacterPalette>> = [
  { skin: '#e2bfa3', primary: '#5b4b3e', secondary: '#2f2c2a', accent: '#c0844d', hair: '#2c1f18' },
  { skin: '#c48f6e', primary: '#3d5a6c', secondary: '#25323c', accent: '#d9a441', hair: '#1d1917' },
  { skin: '#8d5b3e', primary: '#5f6b4e', secondary: '#363a2e', accent: '#e5a468', hair: '#161312' },
  { skin: '#f0ccb0', primary: '#6c4957', secondary: '#352730', accent: '#e0b36a', hair: '#6b4428' },
  { skin: '#d0a07c', primary: '#7a5c47', secondary: '#3c322b', accent: '#6e9a9c', hair: '#3a2b20' },
  { skin: '#6e432b', primary: '#494e6b', secondary: '#242736', accent: '#c47b59', hair: '#141110' },
  { skin: '#e8c4a6', primary: '#53615c', secondary: '#2d3331', accent: '#e0a96f', hair: '#564538' },
  { skin: '#b98360', primary: '#6e5239', secondary: '#3a3028', accent: '#8ca07a', hair: '#241b16' },
];

const DEFAULT_HAIR = ['short', 'swept_back', 'bun', 'curly', 'braid', 'buzz', 'bob', 'parted'];
const DEFAULT_HEADGEAR = ['none', 'cap', 'hood', 'beanie', 'hat', 'headband'];
const DEFAULT_TOPS = ['tunic', 'shirt', 'sweater', 'vest_shirt', 'jacket_top'];
const DEFAULT_OUTERWEAR = ['none', 'field_coat', 'padded_vest', 'cloak', 'apron', 'shawl'];
const DEFAULT_ACCESSORIES = ['satchel', 'scarf', 'badge', 'pouch', 'sash'];

function pickFrom<T>(pool: readonly T[], index: number): T {
  return pool[((index % pool.length) + pool.length) % pool.length];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Generates `count` deterministic, visually distinct NPC remixes from pools.
 * Uses round-robin offset sampling + seeded proportion variance so small crowds never clone.
 */
export function createCrowdVariants(count: number, options: CrowdVariantOptions = {}): CharacterSpec[] {
  const safeCount = Math.max(0, Math.floor(count));
  if (safeCount === 0) return [];

  const idPrefix = options.idPrefix ?? 'npc_crowd';
  const namePrefix = options.namePrefix ?? 'Crowd NPC';
  const startSeed = options.startSeed ?? 100;
  const base = options.base ?? BASE_CHARACTER_TEMPLATE;
  const palettes = options.palettePool?.length ? options.palettePool : DEFAULT_CROWD_PALETTES;
  const hairStyles = options.hairStyles?.length ? options.hairStyles : DEFAULT_HAIR;
  const headgear = options.headgearPool?.length ? options.headgearPool : DEFAULT_HEADGEAR;
  const tops = options.topPool?.length ? options.topPool : DEFAULT_TOPS;
  const outerwear = options.outerwearPool?.length ? options.outerwearPool : DEFAULT_OUTERWEAR;
  const accessories = options.accessoryPool?.length ? options.accessoryPool : DEFAULT_ACCESSORIES;
  const rightHands = options.rightHandPool?.length ? options.rightHandPool : ['none'];
  const [hMin, hMax] = options.heightRange ?? [0.93, 1.08];
  const [bMin, bMax] = options.buildRange ?? [0.9, 1.15];

  const rng = createSeededRng(startSeed);
  const used = new Set<string>();
  const specs: CharacterSpec[] = [];

  for (let i = 0; i < safeCount; i++) {
    const seed = startSeed + i * 17 + 1;
    const palOffset = Math.floor(rng() * palettes.length);
    let spec!: CharacterSpec;

    for (let attempt = 0; attempt < 8; attempt++) {
      const idx = i + attempt;
      const palette = pickFrom(palettes, i + (attempt > 0 ? palOffset + attempt : 0));
      const acc = rng() > 0.35 || attempt > 0 ? [pickFrom(accessories, idx * 3 + attempt)] : [];
      spec = createCharacterRemix(
        {
          id: `${idPrefix}_${String(i + 1).padStart(2, '0')}`,
          name: `${namePrefix} ${i + 1}`,
          role: 'npc',
          proportions: {
            heightScale: round2(hMin + rng() * (hMax - hMin)),
            buildScale: round2(bMin + rng() * (bMax - bMin)),
            headScale: round2(0.95 + rng() * 0.1),
            shoulderWidth: round2(0.94 + rng() * 0.14),
            legRatio: round2(0.95 + rng() * 0.1),
          },
          palette,
          head: {
            hairStyle: pickFrom(hairStyles, idx * 3 + Math.floor(rng() * hairStyles.length)),
            headgear: pickFrom(headgear, idx * 5 + attempt),
          },
          outfit: {
            top: pickFrom(tops, idx * 2 + attempt),
            outerwear: pickFrom(outerwear, idx + Math.floor(attempt / 2)),
          },
          accessories: acc,
          loadout: {
            rightHand: pickFrom(rightHands, idx),
          },
          seed,
        },
        base,
      );
      const sig = getVisualSignature(spec);
      if (!used.has(sig)) {
        used.add(sig);
        break;
      }
    }
    specs.push(spec);
  }
  return specs;
}

/** Normalizes `#rgb` or `#rrggbb` hex strings to lowercase `#rrggbb`, returning `null` if invalid. */
export function normalizeHex(hex: string): string | null {
  const s = hex.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  return null;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const norm = normalizeHex(hex);
  if (!norm) return null;
  return [
    parseInt(norm.slice(1, 3), 16),
    parseInt(norm.slice(3, 5), 16),
    parseInt(norm.slice(5, 7), 16),
  ];
}

function relativeLuminance(hex: string): number | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const lin = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

export function contrastRatio(hexA: string, hexB: string): number | null {
  const la = relativeLuminance(hexA);
  const lb = relativeLuminance(hexB);
  if (la === null || lb === null) return null;
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

export function colorDistanceRgb(hexA: string, hexB: string): number | null {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return null;
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** Normalized full-look signature used to detect accidental copy-paste NPC clones. */
export function getVisualSignature(spec: CharacterSpec): string {
  const norm = (h: string) => normalizeHex(h) ?? h.trim().toLowerCase();
  return [
    spec.baseTemplateId,
    norm(spec.palette.skin),
    norm(spec.palette.primary),
    norm(spec.palette.secondary),
    norm(spec.palette.accent),
    norm(spec.palette.hair),
    spec.head.hairStyle,
    spec.head.headgear,
    spec.head.facialHair,
    spec.head.eyewear,
    spec.head.mark,
    spec.outfit.top,
    spec.outfit.bottom,
    spec.outfit.outerwear,
    spec.outfit.beltGear,
    [...spec.accessories].sort().join(','),
  ].join('|');
}

/**
 * Verifies every character/NPC in a roster is visually distinct.
 * Returns pairs of IDs that accidentally share the exact same normalized visual signature.
 */
export function findDuplicateCharacterLooks(specs: CharacterSpec[]): Array<[string, string]> {
  const seen = new Map<string, string>();
  const duplicates: Array<[string, string]> = [];
  for (const spec of specs) {
    const sig = getVisualSignature(spec);
    const existing = seen.get(sig);
    if (existing) {
      duplicates.push([existing, spec.id]);
    } else {
      seen.set(sig, spec.id);
    }
  }
  return duplicates;
}

export interface RosterValidationResult {
  errors: string[];
  warnings: string[];
  duplicates: Array<[string, string]>;
}

/**
 * Comprehensive pre-registration gate for a cast roster.
 * Flags hard errors (duplicate IDs, exact visual dupes, bad hex/proportions) and
 * visual warnings (near-hex garment clones, silhouette collisions, low contrast, lead-vs-NPC blend).
 */
export function validateCharacterRoster(specs: CharacterSpec[]): RosterValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const seenIds = new Set<string>();
  const validExpressions = new Set<string>(SHARED_EXPRESSIONS);
  const validVisemes = new Set<string>(SHARED_VISEMES);

  for (const spec of specs) {
    if (!spec.id?.trim()) {
      errors.push('CharacterSpec is missing a non-empty id.');
      continue;
    }
    if (seenIds.has(spec.id)) {
      errors.push(`Duplicate character id "${spec.id}".`);
    }
    seenIds.add(spec.id);

    if (!/^(char|npc)_/.test(spec.id)) {
      warnings.push(`"${spec.id}" should start with "char_" or "npc_" to match PRODUCTION.md & catalog.ts.`);
    }
    for (const [k, v] of Object.entries(spec.palette)) {
      if (!normalizeHex(v)) {
        errors.push(`"${spec.id}" has invalid hex color palette.${k}: "${v}".`);
      }
    }
    for (const [k, v] of Object.entries(spec.proportions)) {
      if (!Number.isFinite(v) || v <= 0) {
        errors.push(`"${spec.id}" has invalid proportions.${k}: ${v}.`);
      }
    }
    const priAcc = contrastRatio(spec.palette.primary, spec.palette.accent);
    if (priAcc !== null && priAcc < 1.8) {
      warnings.push(`"${spec.id}" has low primary-vs-accent contrast (${priAcc.toFixed(2)}:1).`);
    }
    const skinHair = contrastRatio(spec.palette.skin, spec.palette.hair);
    if (skinHair !== null && skinHair < 1.4) {
      warnings.push(`"${spec.id}" has low skin-vs-hair contrast (${skinHair.toFixed(2)}:1).`);
    }
    if (!validExpressions.has(spec.face.defaultExpression)) {
      warnings.push(`"${spec.id}" uses custom defaultExpression "${spec.face.defaultExpression}".`);
    }
    if (spec.face.defaultViseme && !validVisemes.has(spec.face.defaultViseme)) {
      errors.push(`"${spec.id}" has invalid defaultViseme "${spec.face.defaultViseme}".`);
    } else if (spec.face.defaultViseme && spec.face.defaultViseme !== 'closed') {
      warnings.push(`"${spec.id}" defaultViseme is "${spec.face.defaultViseme}" (prefer "closed" at rest).`);
    }
  }

  const duplicates = findDuplicateCharacterLooks(specs);
  for (const [a, b] of duplicates) {
    errors.push(`Exact duplicate visual look: "${a}" and "${b}".`);
  }

  for (let i = 0; i < specs.length; i++) {
    for (let j = i + 1; j < specs.length; j++) {
      const a = specs[i];
      const b = specs[j];
      if (a.baseTemplateId !== b.baseTemplateId) continue;

      const dPri = colorDistanceRgb(a.palette.primary, b.palette.primary);
      const dSec = colorDistanceRgb(a.palette.secondary, b.palette.secondary);
      const sameSilhouette =
        Math.abs(a.proportions.heightScale - b.proportions.heightScale) <= 0.03 &&
        Math.abs(a.proportions.buildScale - b.proportions.buildScale) <= 0.03 &&
        a.head.headgear === b.head.headgear &&
        a.head.hairStyle === b.head.hairStyle &&
        a.outfit.outerwear === b.outfit.outerwear;

      if (sameSilhouette) {
        warnings.push(`Similar silhouette between "${a.id}" and "${b.id}" (vary height/build, hair, headgear, or outerwear).`);
      }
      if (dPri !== null && dSec !== null && dPri < 28 && dSec < 28 && a.outfit.outerwear === b.outfit.outerwear) {
        warnings.push(`Near-identical garment colors between "${a.id}" and "${b.id}" (RGB Δ primary=${dPri.toFixed(0)}, secondary=${dSec.toFixed(0)}).`);
      }
      const leadVsNpc = (a.role === 'lead' && b.role === 'npc') || (a.role === 'npc' && b.role === 'lead');
      if (leadVsNpc && dPri !== null && dPri < 30) {
        warnings.push(`Lead "${a.role === 'lead' ? a.id : b.id}" shares a near-identical primary color with NPC "${a.role === 'npc' ? a.id : b.id}".`);
      }
    }
  }

  return { errors, warnings, duplicates };
}
