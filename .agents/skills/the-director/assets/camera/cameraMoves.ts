/**
 * Shared deterministic camera move library for `the-director`.
 *
 * RULE: Reuse these parameterized moves instead of hand-coding curve math per shot.
 * Every function is a pure function of `frame` (zero Math.random(), zero wall-clock).
 * Zero external dependencies — works in Three.js, Object Studio, and Remotion alike.
 */

export type Vec3 = [number, number, number];

export type EasingName =
  | 'linear'
  | 'snappy'
  | 'bouncy-overshoot'
  | 'smooth-cinematic'
  | 'stepped';

export interface CameraPose {
  pos: Vec3;
  target: Vec3;
  fov: number;
  roll?: number; // radians, default 0
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Matches `StyleProfile.animation.easing` exactly. */
export function applyEasing(rawT: number, easing: EasingName = 'smooth-cinematic'): number {
  const t = clamp01(rawT);
  switch (easing) {
    case 'linear':
      return t;
    case 'snappy':
      return 1 - Math.pow(1 - t, 3);
    case 'bouncy-overshoot': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }
    case 'stepped':
      return Math.floor(t * 4) / 4;
    case 'smooth-cinematic':
    default:
      return t * t * (3 - 2 * t);
  }
}

export function progressAt(frame: number, startFrame: number, endFrame: number): number {
  if (endFrame <= startFrame) return frame >= startFrame ? 1 : 0;
  return clamp01((frame - startFrame) / (endFrame - startFrame));
}

/** Holds an exact pose (e.g., reaction beat while characters change expressions). */
export function hold(pose: CameraPose): CameraPose {
  return { pos: [...pose.pos], target: [...pose.target], fov: pose.fov, roll: pose.roll ?? 0 };
}

/** Smoothly blends any two camera poses over `[startFrame, endFrame]`. */
export function lerpPose(
  from: CameraPose,
  to: CameraPose,
  frame: number,
  startFrame: number,
  endFrame: number,
  easing: EasingName = 'smooth-cinematic',
): CameraPose {
  const t = applyEasing(progressAt(frame, startFrame, endFrame), easing);
  return {
    pos: lerpVec3(from.pos, to.pos, t),
    target: lerpVec3(from.target, to.target, t),
    fov: lerp(from.fov, to.fov, t),
    roll: lerp(from.roll ?? 0, to.roll ?? 0, t),
  };
}

/** Moves camera closer to `base.target` along its sightline (`amount = 0.2` moves 20% closer). */
export function pushIn(
  base: CameraPose,
  amount: number,
  frame: number,
  startFrame: number,
  endFrame: number,
  easing: EasingName = 'snappy',
): CameraPose {
  const t = applyEasing(progressAt(frame, startFrame, endFrame), easing);
  const k = Math.max(0.05, 1 - amount * t);
  return {
    pos: [
      base.target[0] + (base.pos[0] - base.target[0]) * k,
      base.target[1] + (base.pos[1] - base.target[1]) * k,
      base.target[2] + (base.pos[2] - base.target[2]) * k,
    ],
    target: [...base.target],
    fov: base.fov,
    roll: base.roll ?? 0,
  };
}

/** Pulls camera back from `base.target` (`amount = 0.4` increases distance by 40%). */
export function pullBack(
  base: CameraPose,
  amount: number,
  frame: number,
  startFrame: number,
  endFrame: number,
  easing: EasingName = 'smooth-cinematic',
): CameraPose {
  return pushIn(base, -Math.abs(amount), frame, startFrame, endFrame, easing);
}

/** Orbits around `target` at constant `radius` and `height`. */
export function orbit(
  target: Vec3,
  radius: number,
  height: number,
  startAngleRad: number,
  endAngleRad: number,
  fov: number,
  frame: number,
  startFrame: number,
  endFrame: number,
  easing: EasingName = 'smooth-cinematic',
): CameraPose {
  const t = applyEasing(progressAt(frame, startFrame, endFrame), easing);
  const ang = lerp(startAngleRad, endAngleRad, t);
  return {
    pos: [target[0] + Math.sin(ang) * radius, target[1] + height, target[2] + Math.cos(ang) * radius],
    target: [...target],
    fov,
    roll: 0,
  };
}

/** Pans / whips the look target while keeping camera position fixed. */
export function pan(
  pos: Vec3,
  startTarget: Vec3,
  endTarget: Vec3,
  fov: number,
  frame: number,
  startFrame: number,
  endFrame: number,
  easing: EasingName = 'snappy',
): CameraPose {
  const t = applyEasing(progressAt(frame, startFrame, endFrame), easing);
  return {
    pos: [...pos],
    target: lerpVec3(startTarget, endTarget, t),
    fov,
    roll: 0,
  };
}

/** Follows a moving subject with a fixed camera offset. */
export function track(
  subjectPos: Vec3,
  offset: Vec3,
  fov: number,
  lookOffset: Vec3 = [0, 0, 0],
): CameraPose {
  return {
    pos: [subjectPos[0] + offset[0], subjectPos[1] + offset[1], subjectPos[2] + offset[2]],
    target: [
      subjectPos[0] + lookOffset[0],
      subjectPos[1] + lookOffset[1],
      subjectPos[2] + lookOffset[2],
    ],
    fov,
    roll: 0,
  };
}

/** Brief FOV punch anchored to an impact frame, settling cleanly back to `base.fov`. */
export function zoomHit(
  base: CameraPose,
  fovDeltaDeg: number,
  frame: number,
  hitFrame: number,
  settleFrames = 10,
): CameraPose {
  const dt = frame - hitFrame;
  if (dt < 0 || dt > settleFrames) return hold(base);
  const decay = 1 - clamp01(dt / Math.max(1, settleFrames));
  const bump = decay * decay;
  return {
    ...base,
    pos: [...base.pos],
    target: [...base.target],
    fov: Math.max(24, Math.min(113, base.fov - fovDeltaDeg * bump)),
  };
}

/**
 * Deterministic impact camera shake (use only for physical impacts, not emotions).
 */
export function impactShake(
  base: CameraPose,
  frame: number,
  hitFrame: number,
  durationFrames = 8,
  amplitude = 0.08,
  axis: 'x' | 'y' | 'xy' = 'y',
): CameraPose {
  const dt = frame - hitFrame;
  if (dt < 0 || dt > durationFrames) return hold(base);
  const env = Math.pow(1 - dt / Math.max(1, durationFrames), 2);
  const sx = axis === 'y' ? 0 : Math.sin(dt * 3.1) * amplitude * env;
  const sy = axis === 'x' ? 0 : Math.cos(dt * 4.7) * amplitude * env;
  return {
    pos: [base.pos[0] + sx, base.pos[1] + sy, base.pos[2]],
    target: [base.target[0] + sx * 0.6, base.target[1] + sy * 0.6, base.target[2]],
    fov: base.fov,
    roll: base.roll ?? 0,
  };
}

/** Subtle continuous drift so frames feel alive without wild shaking (`amount` = 0..1). */
export function addCameraDrift(
  base: CameraPose,
  frame: number,
  fps: number,
  amount = 0.3,
): CameraPose {
  const k = Math.max(0, Math.min(1, amount));
  if (k <= 0.001) return hold(base);
  const t = frame / Math.max(1, fps);
  const dx = Math.sin(t * 0.9) * 0.08 * k;
  const dy = Math.sin(t * 0.63 + 1.3) * 0.045 * k;
  return {
    pos: [base.pos[0] + dx, base.pos[1] + dy, base.pos[2]],
    target: [...base.target],
    fov: base.fov,
    roll: base.roll ?? 0,
  };
}
