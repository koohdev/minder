/**
 * 1:1 `cartoon-shorts-kit` 2D-Card Character Rig Factory (`kit/character/`).
 *
 * Wraps the verbatim `assets/cartoon-shorts-kit/kit/character/` renderer directly:
 *   - Exact measured proportions in D (head width = 1, D_SCALE = 0.5 m per D)
 *   - Irregular white head ball with NO neck, thick #321D26 plum ink shell
 *   - Narrow bean torso with cylinder-wrapped clothes layers (`clothesTex` / `stripesTex`)
 *   - Curved ink stick limbs + two-bone IK skeleton + planted feet (`stepWalk`)
 *   - Dark ball hands (#2E1415), hook feet, contact shadow blobs & `applySiteLight`
 *   - Exact `hats` (tricorn, straw, polka-dot bandana), `hair`, `ponytail`, `earring`,
 *     `coatTail`, `mustache`, `patch`, `scar`, `slash`, `stitched`, `hangings`, `props3.spyglass`
 *   - Extra Studio Editor options (`beanie`, `sun_cap`, `round_glasses`, `sunglasses`,
 *     `lantern`, `map`, `oar`, `bucket`, `satchel`) crafted with the exact same `paintMat` + `inkMat` shell.
 *   - Feet grounded cleanly at local `y = 0.000 m`.
 */
import * as THREE from 'three';
import type {
  CharacterRigHandle,
  CharacterSpec,
  SharedAnimationId,
  SharedExpressionId,
  VisemeId,
} from '../../../.agents/skills/the-director/assets/character/characterTemplate';
import {
  buildCharacter,
  disposeCharacter,
  type Env,
  type Style3,
} from '../../../.agents/skills/the-director/assets/cartoon-shorts-kit/kit/character/build';
import {
  applySiteLight,
  INK,
  inkMat,
  paintMat,
  type Layer,
  type Mark,
} from '../../../.agents/skills/the-director/assets/cartoon-shorts-kit/kit/character/paint';
import {
  DIM,
  local,
  type Eyes,
  type Face,
  type Joints,
  type Mouth,
  type Pose3,
  type V3,
} from '../../../.agents/skills/the-director/assets/cartoon-shorts-kit/kit/character/skeleton';
import {
  blinkAt,
  MOUTHS,
  ramp,
  stepWalk,
  type StepPlan,
} from '../../../.agents/skills/the-director/assets/cartoon-shorts-kit/kit/character/motion';
import type { Hair, Hat } from '../../../.agents/skills/the-director/assets/cartoon-shorts-kit/kit/character/hats';
import { spyglass as kitSpyglass } from '../../../.agents/skills/the-director/assets/cartoon-shorts-kit/kit/character/props3';
import { addSkeletonOverlay } from '../../../.agents/skills/the-director/assets/cartoon-shorts-kit/kit/character/debug';

export interface EditableCharacterHandle extends CharacterRigHandle<THREE.Group> {
  setSpec: (spec: CharacterSpec) => void;
  getSpec: () => CharacterSpec;
}

/** Exact scale from `examples/pirate_ship/layout.ts`: 1 D (head width) = 0.5 m. */
export const D_SCALE = 0.5;
const ANKLE = 0.034;
const FREE_TOE = 0.45;
const FREE_TOE_LIFT = DIM.foot * Math.sin(FREE_TOE);
const DEFAULT_LIGHT: V3 = [0.35, 0.72, 0.65];
const SKIN_SHADE: [number, number, number] = [0.916, 0.89, 0.946]; // exact daylight lilac shadow from build.ts RED_PIRATE

function dl(turn: number, right: number, up: number, front: number): V3 {
  return local([0, 0, 0], turn, right, up, front);
}

function makeStance(o: {
  at?: [number, number];
  turn: number;
  weight?: 1 | -1;
  open?: number;
  hipsY?: number;
  lean?: [number, number];
  bend?: [number, number];
  head?: Pose3['head'];
  handR: V3;
  handL: V3;
  elbowR?: V3;
  elbowL?: V3;
  coat?: number;
  face: Face;
}): Pose3 {
  const at = o.at ?? [0, 0];
  const g = o.turn;
  const w = o.weight ?? 1;
  const c = local([at[0], o.hipsY ?? 1.21, at[1]], g, 0.09 * w, 0, 0);
  const floor: V3 = [at[0], ANKLE, at[1]];
  const support = { p: local(floor, g, 0.28 * w, 0, 0), heading: g - 0.52 * w };
  const free = {
    p: local(floor, g, -(0.34 + (o.open ?? 0.08)) * w, FREE_TOE_LIFT, 0.22),
    heading: g + 0.5 * w,
    toe: FREE_TOE,
  };
  const kneeA = dl(g, 0.85 * w, 0, 0.45);
  const kneeB = dl(g, -0.25 * w, 0, 1);
  return {
    hips: c,
    turn: g,
    lean: o.lean,
    bend: o.bend,
    head: o.head,
    footR: w > 0 ? support : free,
    footL: w > 0 ? free : support,
    kneePoleR: w > 0 ? kneeA : kneeB,
    kneePoleL: w > 0 ? kneeB : kneeA,
    handR: local(c, g, ...o.handR),
    handL: local(c, g, ...o.handL),
    elbowPoleR: o.elbowR ?? dl(g, 1, -0.25, -0.35),
    elbowPoleL: o.elbowL ?? dl(g, -1, -0.25, -0.35),
    coat: o.coat,
    face: o.face,
  };
}

// ---------------------------------------------------------------------------
// CharacterSpec -> 1:1 `cartoon-shorts-kit` Style3
// ---------------------------------------------------------------------------
function mapHair(spec: CharacterSpec): Hair | undefined {
  const hg = spec.head.headgear;
  if (hg === 'bandana' || hg === 'beanie') return undefined; // bandana/beanie cover the crown cleanly with zero clipping
  const color = spec.palette.hair || '#2F241F';
  if (hg === 'sun_cap') {
    return { color, theta: 0.94 }; // flat underside cap so zero tufts/fall poke through the visor cap
  }
  switch (spec.head.hairStyle) {
    case 'swept_back':
      return { color, theta: 0.68, spikes: 5, amp: 0.06, tufts: 4, vol: 0.03 };
    case 'bun':
      return { color, theta: 0.78, amp: 0.02 };
    case 'curly':
      return { color, theta: 0.72, spikes: 10, amp: 0.075, tufts: 6, vol: 0.045 };
    case 'bob':
      return {
        color,
        theta: 0.82,
        spikes: 4,
        amp: 0.03,
        vol: 0.03,
        fall: { phi: -0.62, width: 0.55, length: 0.42 },
      };
    case 'buzz':
      return { color, theta: 0.92 };
    case 'short':
    default:
      return { color, theta: 0.76, spikes: 6, amp: 0.035 };
  }
}

function mapHat(spec: CharacterSpec): Hat | null | undefined {
  const hg = spec.head.headgear;
  if (hg === 'captain_hat') {
    return { t: 'tricorn', color: spec.palette.secondary || '#22306B', trim: spec.palette.accent || '#F2B92E' };
  }
  if (hg === 'straw_hat') {
    return { t: 'straw', color: '#E8BE6A', band: spec.palette.trim || spec.palette.accent || '#E13525' };
  }
  if (hg === 'bandana') {
    return undefined; // undefined triggers the exact 1:1 kit polka-dot bandana with back knot!
  }
  return null; // none, beanie, sun_cap (beanie & sun_cap add custom kit-styled shells below)
}

function mapMark(spec: CharacterSpec): Mark | undefined {
  if (spec.head.eyewear === 'eyepatch') return { t: 'patch', side: 1 };
  const m = spec.head.mark;
  if (m === 'mustache' || spec.head.facialHair === 'mustache') return { t: 'mustache' };
  if (m === 'scar') return { t: 'scar', side: 1 };
  if (m === 'slash') return { t: 'slash', side: 1 };
  if (m === 'slashV') return { t: 'slashV', side: 1 };
  if (m === 'stitched') return { t: 'stitched' };
  return undefined;
}

function specToStyle3(spec: CharacterSpec): Style3 {
  const p = spec.palette;
  const top = spec.outfit.top;
  const outer = spec.outfit.outerwear;
  const hasBelt = spec.outfit.beltGear === 'belt';
  const hasScarf = spec.accessories.includes('scarf');
  const hasBadge = spec.accessories.includes('badge');

  const clothes: Layer[] = [];
  if (top === 'striped_tee') {
    clothes.push({ t: 'stripes', a: p.primary, b: p.accent || '#F9F0E7' });
  } else {
    clothes.push({ t: 'plain', color: p.primary });
  }

  let coatTail: Style3['coatTail'] = undefined;
  let hangings: Style3['hangings'] = undefined;

  if (outer === 'field_coat') {
    clothes.push({ t: 'open', s0: 0.44, s1: 1.28, a0: 0.11, a1: 0.30, inner: p.trim || '#F8EEDF' });
    clothes.push({ t: 'buttons', ang: 0.5, s0: 0.62, s1: 0.94, n: 3, r: 0.04, color: p.accent || '#F2B92E' });
    clothes.push({ t: 'buttons', ang: -0.5, s0: 0.62, s1: 0.94, n: 3, r: 0.04, color: p.accent || '#F2B92E' });
    coatTail = { color: p.primary, lining: p.secondary, length: 0.72 };
  } else if (outer === 'vest') {
    if (top === 'striped_tee') {
      // Keep curved sailor stripes readable; add open navy lapels at sides via hem band + sash tail
      clothes.push({ t: 'band', s0: 0.24, s1: 0.40, color: p.secondary });
      clothes.push({ t: 'tail', ang: -0.55, s0: 0.0, s1: 0.32, width: 0.14, color: p.secondary });
    } else {
      clothes.push({ t: 'open', s0: 0.42, s1: 1.28, a0: 0.14, a1: 0.32, inner: p.trim || '#F8EEDF' });
      clothes.push({ t: 'buttons', ang: 0.46, s0: 0.56, s1: 0.92, n: 3, r: 0.036, color: p.accent || '#F2B92E' });
    }
  } else if (outer === 'apron') {
    clothes.push({ t: 'panel', s0: 0.02, s1: 0.94, a: 0.88, color: p.secondary });
  } else if (outer === 'cape') {
    clothes.push({ t: 'band', s0: 0.96, s1: 1.22, color: p.secondary });
    coatTail = { color: p.secondary, lining: p.accent, length: 0.82 };
  }

  if (hasBelt) {
    clothes.push({
      t: 'band',
      s0: 0.28,
      s1: 0.45,
      color: outer === 'field_coat' ? '#E3352B' : p.secondary,
    });
  } else if (outer === 'none' && top !== 'striped_tee') {
    clothes.push({ t: 'band', s0: 0.26, s1: 0.42, color: p.secondary });
  }

  if (hasScarf && outer !== 'cape') {
    clothes.push({ t: 'band', s0: 0.96, s1: 1.12, color: p.accent });
    clothes.push({ t: 'tail', ang: 0.32, s0: 0.56, s1: 1.0, width: 0.13, color: p.accent });
  }

  if (hasBadge && outer !== 'field_coat') {
    clothes.push({ t: 'buttons', ang: 0.46, s0: 0.86, s1: 0.86, n: 1, r: 0.056, color: '#F2B92E' });
  } else if (hasBadge && outer === 'field_coat') {
    clothes.push({ t: 'buttons', ang: 0.74, s0: 0.82, s1: 0.82, n: 1, r: 0.048, color: '#F2B92E' });
  }

  if (spec.id === 'char_pip' || spec.head.headgear === 'captain_hat') {
    hangings = [{ t: 'sword', sheath: '#3B2822', grip: '#6E4526', s: 0.34, ang: -1.42, out: 0.04, el: -0.35, az: 0.25 }];
  }

  const skin = /^#[0-9a-fA-F]{6}$/.test(p.skin) ? p.skin : '#FEF9F6';

  const style: Style3 = {
    stripeA: p.primary || '#E54826',
    stripeB: top === 'striped_tee' ? (p.accent || '#F9F0E7') : '#F9F0E7',
    bandana: p.primary || '#E13525',
    dots: p.accent || '#FBEDE6',
    skin,
    skinShade: SKIN_SHADE,
    width: Math.max(0.88, Math.min(1.22, spec.proportions.buildScale || 1)),
    size: Math.max(0.75, Math.min(1.3, spec.proportions.heightScale || 1)),
    seed: spec.seed || 1,
    clothes,
    hat: mapHat(spec),
    hair: mapHair(spec),
    mark: mapMark(spec),
    coatTail,
    hangings,
    earring: spec.id === 'char_pip' || spec.head.headgear === 'captain_hat' ? { side: -1, color: '#F2B92E' } : undefined,
    ponytail:
      spec.head.hairStyle === 'bun'
        ? { color: p.hair || '#221719', band: p.accent || '#F5B72A', az: -2.25, length: 0.42 }
        : undefined,
  };

  return style;
}

// ---------------------------------------------------------------------------
// Expression + Viseme -> 1:1 `kit/character/skeleton.ts` Face
// ---------------------------------------------------------------------------
function makeFace(expression: string, viseme: string, blink: number, eyesY = 0.025): Face {
  let eyes: Eyes = 'moon';
  let lid = 0.65;
  let mouth: Mouth = 'smile';
  let mouthOpen = 1;
  let mouthTilt = 0;
  let brows: { ang: number; height: number } | null = { ang: 0, height: 0 };

  switch (expression) {
    case 'happy':
      eyes = 'arc';
      mouth = 'laugh';
      mouthOpen = 0.85;
      brows = { ang: 0.14, height: 0.045 };
      break;
    case 'sad':
      eyes = 'moon';
      lid = 0.52;
      mouth = 'wavy';
      brows = { ang: 0.28, height: -0.02 };
      eyesY = 0.04;
      break;
    case 'angry':
      eyes = 'ring';
      mouth = 'teeth';
      mouthTilt = -0.1;
      brows = { ang: -0.34, height: -0.03 };
      eyesY = 0.03;
      break;
    case 'surprised':
      eyes = 'O';
      mouth = 'o';
      mouthOpen = 1;
      brows = { ang: 0.18, height: 0.065 };
      break;
    case 'focused':
      eyes = 'moon';
      lid = 0.46;
      mouth = 'line';
      brows = { ang: -0.14, height: 0 };
      eyesY = 0.032;
      break;
    case 'skeptical':
      eyes = 'moon';
      lid = 0.4;
      mouth = 'smirk';
      mouthTilt = 0.08;
      brows = { ang: -0.18, height: 0.015 };
      eyesY = 0.03;
      break;
    case 'determined':
      eyes = 'moon';
      lid = 0.42;
      mouth = 'teeth';
      mouthTilt = -0.08;
      brows = { ang: -0.22, height: -0.01 };
      eyesY = 0.035;
      break;
    case 'scared':
      eyes = 'O';
      mouth = 'wavy';
      brows = { ang: 0.34, height: 0.05 };
      break;
    case 'smirk':
      eyes = 'moon';
      lid = 0.44;
      mouth = 'smirk';
      mouthTilt = -0.1;
      brows = { ang: -0.12, height: 0.018 };
      eyesY = 0.03;
      break;
    case 'neutral':
    default:
      eyes = 'moon';
      lid = 0.62;
      mouth = 'smile';
      brows = { ang: 0, height: 0 };
      break;
  }

  const face: Face = { eyes, lid, mouth, mouthOpen, mouthTilt, brows, eyesY, blink };

  if (viseme && viseme !== 'closed') {
    const map: Record<string, keyof typeof MOUTHS> = {
      small: 'I',
      open: 'A',
      wide: 'E',
      round: 'O',
      fv: 'F',
      mbp: 'M',
    };
    const key = map[viseme] ?? 'A';
    face.mouth = 'talk';
    face.talk = MOUTHS[key];
  }

  return face;
}

// ---------------------------------------------------------------------------
// All 10 SHARED_ANIMATIONS -> Pure `Pose3` functions (grounded, curved limbs)
// ---------------------------------------------------------------------------
function evalPose(move: string, expression: string, viseme: string, t: number, seed: number, camAz: number): Pose3 {
  const f = Math.max(0, t * 30);
  const bOff = (Math.abs(seed) % 37) * 3;
  const blink = blinkAt((f + bOff) % 120, [24, 92]);
  const face = makeFace(expression, viseme, blink);
  // Keep face looking cleanly toward the camera (character_sheet.md §1: subtle 3/4 only, never sliding mouth onto the cheek)
  const clampedTurn = camAz;

  if (move === 'walk' || move === 'run') {
    const isRun = move === 'run';
    const cycle = (f * (isRun ? 1.55 : 1.0)) % (4 * 10.6);
    const plan: StepPlan = {
      f0: 0,
      origin: [0, -0.15],
      heading: 0,
      L: isRun ? 0.95 : 0.72,
      width: 0.17,
      steps: 4,
      height: isRun ? 1.12 : 1.2,
      drop: isRun ? 0.18 : 0.12,
    };
    const w = stepWalk(plan, cycle);
    // Keep walk-in-place centered at origin so editor placement doesn't drift off dock/terrain
    const hips: V3 = [0, w.hips[1], 0];
    const footR = { ...w.footR, p: [w.footR.p[0] - w.hips[0], w.footR.p[1], w.footR.p[2] - w.hips[2]] as V3 };
    const footL = { ...w.footL, p: [w.footL.p[0] - w.hips[0], w.footL.p[1], w.footL.p[2] - w.hips[2]] as V3 };
    const sw = (isRun ? 0.48 : 0.3) * Math.sin(w.phi * 2);
    return {
      hips,
      turn: 0,
      lean: [0, isRun ? 0.22 : 0.08],
      footR,
      footL,
      handR: local(hips, 0, 0.52, isRun ? 0.46 : 0.3, 0.16 - sw),
      handL: local(hips, 0, -0.52, isRun ? 0.46 : 0.3, 0.16 + sw),
      elbowPoleR: dl(0, 1, -0.3, -0.4),
      elbowPoleL: dl(0, -1, -0.3, -0.4),
      kneePoleR: dl(0, 0.22, 0, 1),
      kneePoleL: dl(0, -0.22, 0, 1),
      coat: isRun ? -0.65 : -0.25 * Math.sin(w.phi),
      head: { turn: clampedTurn, dy: isRun ? -0.02 : 0 },
      face,
    };
  }

  switch (move) {
    case 'wave': {
      const waveSwing = Math.sin(t * 7.2) * 0.24;
      return makeStance({
        turn: 0.12,
        weight: 1,
        lean: [-0.03, 0.02],
        head: { turn: clampedTurn - 0.08, tilt: -0.05 + Math.sin(t * 3.6) * 0.03 },
        handR: [0.68 + waveSwing, 1.56 + Math.cos(t * 7.2) * 0.07, 0.36],
        handL: [-0.5, 0.34, 0.14],
        elbowR: dl(0.12, 1.0, -0.25, -0.2),
        coat: waveSwing * 0.4,
        face,
      });
    }
    case 'point': {
      const k = Math.min(1, ramp(f % 90, 0, 10));
      return makeStance({
        turn: -0.18,
        weight: 1,
        lean: [-0.04, 0.05],
        head: { turn: clampedTurn - 0.12, tilt: 0.04 },
        handR: [0.85, 1.24 + 0.05 * Math.sin(t * 2.5) * k, 0.62],
        handL: [-0.52, 0.36, 0.12],
        elbowR: dl(-0.18, 0.8, -0.35, -0.2),
        coat: -0.12,
        face,
      });
    }
    case 'talk': {
      const g1 = Math.sin(t * 4.4) * 0.14;
      const g2 = Math.cos(t * 3.2) * 0.1;
      return makeStance({
        turn: 0.14,
        weight: -1,
        lean: [0.02, 0.02],
        head: { turn: clampedTurn + 0.06, dy: 0.018 * Math.sin(t * 6.5), tilt: 0.04 * Math.sin(t * 2.6) },
        handR: [0.58 + g2, 0.78 + Math.abs(g1), 0.36],
        handL: [-0.52 - g2 * 0.7, 0.62 + g1 * 0.5, 0.28],
        face,
      });
    }
    case 'shrug': {
      const lift = 0.06 * Math.sin(t * 2.8);
      return makeStance({
        turn: 0,
        weight: 1,
        head: { turn: clampedTurn, tilt: 0.08, dy: -0.02 },
        handR: [0.76, 0.76 + lift, 0.28],
        handL: [-0.76, 0.76 + lift, 0.28],
        elbowR: dl(0, 0.7, -0.8, -0.25),
        elbowL: dl(0, -0.7, -0.8, -0.25),
        face,
      });
    }
    case 'react': {
      const jolt = Math.sin(t * 9.0) * 0.04;
      return makeStance({
        turn: 0,
        weight: -1,
        open: 0.18,
        hipsY: 1.15,
        lean: [0, -0.14],
        head: { turn: clampedTurn, tilt: -0.06 + jolt, dy: 0.04 },
        handR: [0.72, 1.32 + jolt, 0.28],
        handL: [-0.72, 1.32 - jolt, 0.28],
        coat: 0.35,
        face,
      });
    }
    case 'crouch': {
      return makeStance({
        turn: 0.08,
        weight: 1,
        open: 0.22,
        hipsY: 0.84,
        lean: [0, 0.22],
        head: { turn: clampedTurn, tilt: -0.04 },
        handR: [0.54, 0.32, 0.42],
        handL: [-0.54, 0.32, 0.42],
        coat: -0.25,
        face,
      });
    }
    case 'hold': {
      return makeStance({
        turn: 0.12,
        weight: 1,
        head: { turn: clampedTurn, tilt: -0.03 },
        handR: [0.46, 0.88, 0.44],
        handL: [-0.46, 0.52, 0.28],
        face,
      });
    }
    case 'idle':
    default: {
      const sway = Math.sin(t * 1.4 + seed) * 0.025;
      return makeStance({
        turn: 0.16,
        weight: seed % 2 === 0 ? 1 : -1,
        lean: [sway * 0.4, -0.02],
        head: { turn: clampedTurn + (seed % 2 === 0 ? 0.08 : -0.06), tilt: -0.04 + sway * 0.6 },
        handR: [0.54, 0.42, 0.18],
        handL: [-0.5, 0.38, 0.14],
        coat: sway * 1.8,
        face,
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Kit-styled painted + plum-ink accessory & hand-prop attachments (units in D)
// ---------------------------------------------------------------------------
function addInkPair(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  ink: THREE.Material,
  inkScale: number,
  trash: Array<{ dispose: () => void }>,
  pos?: [number, number, number],
  rot?: [number, number, number],
  extra = 0.032,
) {
  const m = new THREE.Mesh(geo, mat);
  const h = new THREE.Mesh(geo, ink);
  if (pos) { m.position.set(...pos); h.position.set(...pos); }
  if (rot) { m.rotation.set(...rot); h.rotation.set(...rot); }
  h.scale.multiplyScalar(1 + extra * 3.0 * Math.max(0.4, inkScale));
  trash.push(geo);
  parent.add(h, m);
  return { m, h };
}

function attachEditorHandProp(
  charGroup: THREE.Group,
  handPos: THREE.Vector3,
  propKind: string,
  light: V3,
  inkScale: number,
  trash: Array<{ dispose: () => void }>,
) {
  if (!propKind || propKind === 'none') return;
  const ink = inkMat(INK, THREE.BackSide);
  const line = inkMat(INK);
  trash.push(ink, line);

  if (propKind === 'spyglass') {
    const o = kitSpyglass(light);
    o.position.copy(handPos);
    o.rotation.set(-0.75, 0.25, 0.15);
    charGroup.add(o);
    return;
  }

  const propGrp = new THREE.Group();
  propGrp.position.copy(handPos);

  if (propKind === 'lantern') {
    const brass = paintMat({ color: '#4A4E5A', shade: [0.68, 0.64, 0.72], bright: 0.06, rim: 0.12, sheen: 0.35, light });
    const glow = new THREE.MeshBasicMaterial({ color: '#FFE394', toneMapped: false });
    trash.push(brass, glow);
    // Hanging ring at exact ball hand
    const ringGeo = new THREE.TorusGeometry(0.065, 0.016, 8, 18);
    const ring = new THREE.Mesh(ringGeo, line);
    ring.position.y = -0.05;
    trash.push(ringGeo);
    propGrp.add(ring);
    // Cap, glowing glass, base
    const capGeo = new THREE.ConeGeometry(0.16, 0.12, 8);
    addInkPair(propGrp, capGeo, brass, ink, inkScale, trash, [0, -0.14, 0], undefined, 0.05);
    const glassGeo = new THREE.CylinderGeometry(0.11, 0.095, 0.24, 8);
    const glass = new THREE.Mesh(glassGeo, glow);
    glass.position.y = -0.3;
    trash.push(glassGeo);
    propGrp.add(glass);
    const baseGeo = new THREE.CylinderGeometry(0.13, 0.145, 0.07, 8);
    addInkPair(propGrp, baseGeo, brass, ink, inkScale, trash, [0, -0.45, 0], undefined, 0.05);
    // Vertical cage bars
    const barGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.26, 6);
    trash.push(barGeo);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const bar = new THREE.Mesh(barGeo, line);
      bar.position.set(Math.cos(a) * 0.115, -0.3, Math.sin(a) * 0.115);
      propGrp.add(bar);
    }
  } else if (propKind === 'map') {
    const paper = paintMat({ color: '#F6E8C8', shade: [0.8, 0.7, 0.65], bright: 0.04, rim: 0.06, light });
    const band = paintMat({ color: '#C84B31', shade: [0.7, 0.56, 0.6], light });
    trash.push(paper, band);
    const rollGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.54, 16);
    rollGeo.rotateZ(Math.PI / 2 - 0.3);
    addInkPair(propGrp, rollGeo, paper, ink, inkScale, trash, [0.06, 0.02, 0.06], undefined, 0.06);
    const tieGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.08, 16);
    tieGeo.rotateZ(Math.PI / 2 - 0.3);
    addInkPair(propGrp, tieGeo, band, ink, inkScale, trash, [0.06, 0.02, 0.06], undefined, 0.04);
  } else if (propKind === 'oar') {
    const wood = paintMat({ color: '#C98B4E', shade: [0.72, 0.62, 0.64], bright: 0.05, rim: 0.08, light });
    trash.push(wood);
    propGrp.rotation.set(0.18, 0, -0.25);
    const shaftGeo = new THREE.CylinderGeometry(0.026, 0.03, 1.55, 10);
    addInkPair(propGrp, shaftGeo, wood, ink, inkScale, trash, [0, 0.35, 0], undefined, 0.07);
    const bladeGeo = new THREE.BoxGeometry(0.19, 0.56, 0.035);
    addInkPair(propGrp, bladeGeo, wood, ink, inkScale, trash, [0, 1.15, 0], undefined, 0.05);
  } else if (propKind === 'bucket') {
    const wood = paintMat({ color: '#8A5730', shade: [0.72, 0.64, 0.68], light });
    const iron = paintMat({ color: '#4B4A5E', shade: [0.66, 0.62, 0.72], light });
    trash.push(wood, iron);
    const archGeo = new THREE.TorusGeometry(0.16, 0.015, 6, 18, Math.PI);
    const arch = new THREE.Mesh(archGeo, line);
    arch.position.y = -0.16;
    trash.push(archGeo);
    propGrp.add(arch);
    const bodyGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.32, 16);
    addInkPair(propGrp, bodyGeo, wood, ink, inkScale, trash, [0, -0.32, 0], undefined, 0.05);
    const rimGeo = new THREE.TorusGeometry(0.17, 0.018, 6, 18);
    rimGeo.rotateX(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, iron);
    rim.position.y = -0.21;
    trash.push(rimGeo);
    propGrp.add(rim);
  }

  charGroup.add(propGrp);
}

function attachExtraHeadgearAndEyewear(
  charGroup: THREE.Group,
  jt: Joints,
  spec: CharacterSpec,
  pose: Pose3,
  camDir: THREE.Vector3,
  light: V3,
  inkScale: number,
  trash: Array<{ dispose: () => void }>,
) {
  const toCam = camDir.clone().sub(jt.head);
  const dist = toCam.length();
  toCam.normalize();
  const BIAS = 0.42;
  const kc = 1 - BIAS / Math.max(dist, 0.8);
  const headPos = jt.head.clone().addScaledVector(toCam, BIAS);
  const yf = jt.headAxis.clone().addScaledVector(toCam, -jt.headAxis.dot(toCam)).normalize();
  const xf = new THREE.Vector3().crossVectors(yf, toCam);
  const basis = new THREE.Matrix4().makeBasis(xf, yf, toCam);

  const ink = inkMat(INK, THREE.BackSide);
  const line = inkMat(INK);
  trash.push(ink, line);

  const hg = spec.head.headgear;
  if (hg === 'beanie' || hg === 'sun_cap') {
    const hatGrp = new THREE.Group();
    hatGrp.position.copy(headPos);
    hatGrp.scale.setScalar(kc);
    hatGrp.quaternion.setFromRotationMatrix(basis);

    const mat = paintMat({
      color: spec.palette.accent || spec.palette.secondary || '#2C7E8C',
      shade: [0.7, 0.62, 0.72],
      bright: 0.04,
      rim: 0.1,
      sheen: 0.42,
      paint: 1,
      light,
    });
    const trimMat = paintMat({
      color: spec.palette.secondary || '#2B3248',
      shade: [0.66, 0.6, 0.72],
      light,
    });
    trash.push(mat, trimMat);

    if (hg === 'beanie') {
      const domeGeo = new THREE.SphereGeometry(0.555, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.48);
      domeGeo.scale(1, 0.92, 0.96);
      addInkPair(hatGrp, domeGeo, mat, ink, inkScale, trash, [0, 0.07, 0], undefined, 0.032);
      const cuffGeo = new THREE.TorusGeometry(0.515, 0.082, 12, 36);
      cuffGeo.rotateX(Math.PI / 2);
      addInkPair(hatGrp, cuffGeo, trimMat, ink, inkScale, trash, [0, 0.16, 0.01], undefined, 0.038);
      const pomGeo = new THREE.SphereGeometry(0.115, 16, 12);
      addInkPair(hatGrp, pomGeo, trimMat, ink, inkScale, trash, [0, 0.59, -0.02], undefined, 0.048);
    } else {
      const crownGeo = new THREE.SphereGeometry(0.548, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.49);
      crownGeo.scale(1, 0.88, 0.98);
      addInkPair(hatGrp, crownGeo, mat, ink, inkScale, trash, [0, 0.09, 0], undefined, 0.032);
      const bandGeo = new THREE.TorusGeometry(0.51, 0.042, 8, 32);
      bandGeo.rotateX(Math.PI / 2);
      addInkPair(hatGrp, bandGeo, trimMat, ink, inkScale, trash, [0, 0.145, 0.0], undefined, 0.035);
      const visorGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.032, 24, 1, false, -Math.PI * 0.34, Math.PI * 0.68);
      addInkPair(hatGrp, visorGeo, trimMat, ink, inkScale, trash, [0, 0.135, 0.25], [0.15, 0, 0], 0.038);
    }
    charGroup.add(hatGrp);
  }

  // Exact same feature slide/compression math as kit/character/build.ts so glasses lock onto both eyes
  const eye = spec.head.eyewear;
  const headTurn = pose.head?.turn ?? pose.turn;
  const camAz = Math.atan2(toCam.x, toCam.z);
  const rel = Math.atan2(Math.sin(headTurn - camAz), Math.cos(headTurn - camAz));
  const a = Math.abs(rel);
  const sg = Math.sign(rel);
  if ((eye === 'round_glasses' || eye === 'sunglasses') && a < 2.2) {
    const K = 0.5;
    const G60 = Math.PI / 3;
    const G90 = Math.PI / 2;
    const slide =
      a <= G60
        ? K * Math.sin(a)
        : a <= G90
          ? 0.433 + 0.42 * ((a - G60) / (G90 - G60))
          : 0.853 + 0.17 * ((a - G90) / (Math.PI / 4));
    const comp = Math.max(0.3, 1 - K * Math.min(1, a <= Math.PI / 2 ? Math.sin(a) : 1 + (a - Math.PI / 2)));
    const dx = (sg * slide) / 2;
    const ey = -((pose.face.eyesY ?? 0.025) + (pose.head?.faceY ?? 0));

    const gGrp = new THREE.Group();
    const dCam = Math.max(dist - (BIAS + 0.585), Math.min(0.2, 0.6 * kc * (dist - 0.52)));
    const kf = dCam / Math.max(dist, 0.5);
    gGrp.position.copy(jt.head).addScaledVector(toCam, dist - dCam);
    gGrp.scale.setScalar(kf);
    gGrp.quaternion.setFromRotationMatrix(basis);
    gGrp.renderOrder = 6;

    const glassMat = new THREE.MeshBasicMaterial({
      color: eye === 'sunglasses' ? '#1E1A2A' : '#E3F6FF',
      transparent: true,
      opacity: eye === 'sunglasses' ? 0.92 : 0.24,
      depthWrite: false,
      toneMapped: false,
    });
    trash.push(glassMat);

    const rimR = eye === 'sunglasses' ? 0.094 : 0.096;
    const lensR = rimR - 0.01;
    const rimGeo = new THREE.TorusGeometry(rimR, 0.015, 8, 24);
    const lensGeo = new THREE.CircleGeometry(lensR, 24);
    trash.push(rimGeo, lensGeo);

    const sep = 0.285 * comp;
    for (const side of [-1, 1]) {
      const ex = dx + (side * sep) / 2;
      const lens = new THREE.Mesh(lensGeo, glassMat);
      lens.position.set(ex, ey, 0.002);
      lens.scale.set(comp, 1, 1);
      lens.renderOrder = 6;
      const rim = new THREE.Mesh(rimGeo, line);
      rim.position.set(ex, ey, 0.004);
      rim.scale.set(comp, 1, 1);
      rim.renderOrder = 7;
      gGrp.add(lens, rim);
    }
    const bridgeW = Math.max(0.03, sep - rimR * 2 * comp + 0.015);
    const bridgeGeo = new THREE.BoxGeometry(bridgeW, 0.015, 0.014);
    const bridge = new THREE.Mesh(bridgeGeo, line);
    bridge.position.set(dx, ey + 0.008, 0.004);
    bridge.renderOrder = 7;
    trash.push(bridgeGeo);
    gGrp.add(bridge);

    charGroup.add(gGrp);
  }
}

function attachSatchel(
  charGroup: THREE.Group,
  jt: Joints,
  spec: CharacterSpec,
  light: V3,
  inkScale: number,
  trash: Array<{ dispose: () => void }>,
) {
  if (!spec.accessories.includes('satchel')) return;
  const ink = inkMat(INK, THREE.BackSide);
  const leather = paintMat({ color: '#7A482A', shade: [0.7, 0.6, 0.68], light });
  const buckle = paintMat({ color: '#F2B92E', shade: [0.8, 0.62, 0.45], light });
  trash.push(ink, leather, buckle);
  const mid = jt.spine(0.28).p;
  const pos: [number, number, number] = [mid.x + jt.right.x * -0.44, mid.y, mid.z + jt.right.z * -0.44];
  const bagGeo = new THREE.BoxGeometry(0.18, 0.24, 0.28);
  addInkPair(charGroup, bagGeo, leather, ink, inkScale, trash, pos, [0, 0.25, 0], 0.05);
  const btnGeo = new THREE.SphereGeometry(0.032, 10, 8);
  const btn = new THREE.Mesh(btnGeo, buckle);
  btn.position.set(pos[0] - jt.right.x * 0.1, pos[1] + 0.02, pos[2] - jt.right.z * 0.1);
  trash.push(btnGeo);
  charGroup.add(btn);
}

// ---------------------------------------------------------------------------
// Public Factory matching `EditableCharacterHandle`
// ---------------------------------------------------------------------------
export function buildCartoonCharacter(initialSpec: CharacterSpec): EditableCharacterHandle {
  const group = new THREE.Group();
  group.name = `CartoonChar_${initialSpec.id}`;

  const rigRoot = new THREE.Group();
  rigRoot.scale.setScalar(D_SCALE);
  group.add(rigRoot);

  let spec: CharacterSpec = JSON.parse(JSON.stringify(initialSpec));
  let style3: Style3 = specToStyle3(spec);
  let move: SharedAnimationId | string = 'idle';
  let expression: SharedExpressionId | string = spec.face.defaultExpression || 'neutral';
  let viseme: VisemeId | string = spec.face.defaultViseme || 'closed';
  let rightProp = spec.loadout.rightHand || 'none';
  let leftProp = spec.loadout.leftHand || 'none';
  let outlineScale = 1.0;
  let showSkeleton = false;
  let emotionTint = 0;

  let currentChar: THREE.Group | null = null;
  let extraTrash: Array<{ dispose: () => void }> = [];
  let lastKey = '';
  let lastTime = 0;
  let lastCamPos: THREE.Vector3 | undefined = undefined;

  const disposeCurrent = () => {
    if (currentChar) {
      rigRoot.remove(currentChar);
      disposeCharacter(currentChar);
      currentChar = null;
    }
    for (const d of extraTrash) d.dispose();
    extraTrash = [];
  };

  const rebuild = (t: number, camWorldPos?: THREE.Vector3, force = false) => {
    lastTime = t;
    if (camWorldPos) lastCamPos = camWorldPos.clone();
    const activeCamWorld = camWorldPos ?? lastCamPos;
    const f = Math.floor(Math.max(0, t) * 30);

    // Transform camera into rig's local D-space so head/face ALWAYS look at camera cleanly
    let camD: THREE.Vector3;
    if (activeCamWorld) {
      rigRoot.updateMatrixWorld(true);
      camD = rigRoot.worldToLocal(activeCamWorld.clone());
    } else {
      camD = new THREE.Vector3(0, 2.2, 6.0);
    }
    // Quantize camera azimuth slightly so micro-drift doesn't spam canvas texture uploads when idle
    const qCamX = Math.round(camD.x * 2) / 2;
    const qCamY = Math.round(camD.y * 2) / 2;
    const qCamZ = Math.round(camD.z * 2) / 2;

    const key = `${f}|${move}|${expression}|${viseme}|${rightProp}|${leftProp}|${outlineScale}|${emotionTint}|${qCamX},${qCamY},${qCamZ}|${spec.seed}`;
    if (!force && currentChar && key === lastKey) return;
    lastKey = key;

    disposeCurrent();

    const camAz = Math.atan2(camD.x, camD.z);
    const pose = evalPose(move, expression, viseme, t, spec.seed || 1, camAz);
    const env: Env = {
      cam: [camD.x, camD.y, camD.z],
      light: DEFAULT_LIGHT,
      ground: 0,
      shadow: '#2e3a78',
      shadowStrength: 0.44,
      shadowLength: 1.25,
    };

    const g = buildCharacter(pose, style3, env);

    // Respect Studio `outlineScale === 0` by hiding plum ink outlines cleanly
    if (outlineScale <= 0.01) {
      g.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        const m = mesh.material as THREE.MeshBasicMaterial | undefined;
        if (mesh.isMesh && m?.isMeshBasicMaterial && m.side === THREE.BackSide) {
          mesh.visible = false;
        }
      });
    }

    const jt = g.userData.joints as Joints | undefined;
    if (jt) {
      attachExtraHeadgearAndEyewear(g, jt, spec, pose, camD, DEFAULT_LIGHT, outlineScale, extraTrash);
      attachSatchel(g, jt, spec, DEFAULT_LIGHT, outlineScale, extraTrash);
      attachEditorHandProp(g, jt.handR, rightProp, DEFAULT_LIGHT, outlineScale, extraTrash);
      attachEditorHandProp(g, jt.handL, leftProp, DEFAULT_LIGHT, outlineScale, extraTrash);
    }

    // Mark contact shadow blobs as Studio helpers so bounding box / style passes ignore them
    g.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        const m = mesh.material as THREE.MeshBasicMaterial | undefined;
        if (m?.isMeshBasicMaterial && m.transparent && !m.depthWrite && mesh.renderOrder <= 2) {
          mesh.userData.isStudioHelper = true;
        }
      }
    });

    if (showSkeleton) addSkeletonOverlay(g);
    rigRoot.add(g);
    currentChar = g;

    applySiteLight(rigRoot, {
      color: emotionTint > 0.1 ? '#ffd8d0' : '#fff0e0',
      ambient: emotionTint > 0.1 ? '#a8a2cc' : '#b4c2e2',
    });
  };

  rebuild(0, undefined, true);

  return {
    group,
    cam: { pos: [1.85, 1.38, 3.0], target: [0, 0.88, 0], fov: 40 },
    setSpec(nextSpec: CharacterSpec) {
      spec = JSON.parse(JSON.stringify(nextSpec));
      style3 = specToStyle3(spec);
      rightProp = spec.loadout.rightHand || 'none';
      leftProp = spec.loadout.leftHand || 'none';
      group.name = `CartoonChar_${spec.id}`;
      lastKey = '';
      rebuild(lastTime, undefined, true);
    },
    getSpec() {
      return spec;
    },
    setMove(m: string) {
      if (move !== m) {
        move = m;
        lastKey = '';
      }
    },
    setExpression(e: string) {
      if (expression !== e) {
        expression = e;
        lastKey = '';
      }
    },
    setViseme(v: string) {
      if (viseme !== v) {
        viseme = v;
        lastKey = '';
      }
    },
    setHandProps(r?: string, l?: string) {
      const nr = r ?? 'none';
      const nl = l ?? 'none';
      if (rightProp !== nr || leftProp !== nl) {
        rightProp = nr;
        leftProp = nl;
        lastKey = '';
      }
    },
    setEmotionTint(amount: number) {
      if (emotionTint !== amount) {
        emotionTint = amount;
        lastKey = '';
      }
    },
    setOutlineScale(scale: number) {
      const clamped = Math.max(0, Math.min(2.5, scale));
      if (outlineScale !== clamped) {
        outlineScale = clamped;
        lastKey = '';
      }
    },
    update(t: number, _dt?: number, camPos?: THREE.Vector3) {
      rebuild(t, camPos);
    },
    dispose() {
      disposeCurrent();
    },
  };
}
