import type React from "react";
import {
  evaluateEasing,
  getCssGradeFilter,
  resolveStyleForBeat,
  type EasingProfile,
  type LightMood,
  type StyleProfile,
} from "../../src/style/styleProfile";

export type ShotSize = "EWS" | "WS" | "MS" | "MCU" | "CU" | "ECU";
export type TransitionType = "cut" | "crossfade" | "whip" | "match";

export interface ShotCameraSpec {
  shotSize: ShotSize;
  angle: string;
  move: string;
  motivation: string;
}

export interface ShotTransitionIn {
  type: TransitionType;
  durationMs?: number;
  /** Negative = J-cut (audio leads visual cut); positive = L-cut (previous audio trails). */
  audioOffsetMs?: number;
}

export interface CaptionCue {
  text: string;
  startMs: number;
  endMs: number;
}

export interface SfxCue {
  /** Matches Studio `SFX_ITEMS` id (resolved via `sfxMap` in `VideoTemplate`). */
  id: string;
  /** Offset in ms relative to the shot visual start (before any J/L-cut offset). */
  atMs: number;
  gainDb?: number;
  /** Direct audio path relative to `public/` when not using `sfxMap`. */
  file?: string;
}

/**
 * Shared shot manifest contract matching `PRODUCTION.md` (`<!-- shot-manifest -->`),
 * `scripts/director_check.mjs`, Studio, and Remotion.
 */
export interface ShotSpec {
  id: string;
  durationMs: number;
  locationId: string;
  assets: string[];
  camera: ShotCameraSpec;
  transitionIn: ShotTransitionIn;
  mood?: LightMood | string;
  /** `"narrator"`, `"char_*"` / `"npc_*"`, or `null` (keeps lip-sync closed during narration). */
  speaker?: string | null;
  vo?: string;
  captionCues?: CaptionCue[];
  sfxCues?: SfxCue[];
}

export interface ShotSegment extends ShotSpec {
  index: number;
  startMs: number;
  endMs: number;
  from: number;
  durationInFrames: number;
  transitionFrames: number;
  /** Extra trailing frames kept underneath the next shot for crossfade/whip/match transitions. */
  overlapOutFrames: number;
}

export function msToFrames(ms: number, fps: number): number {
  const safeFps = Math.max(1, fps);
  return Math.round((ms / 1000) * safeFps);
}

/**
 * Converts a shot list into exact frame segments using cumulative boundary rounding.
 * Guarantees `sum(durationInFrames) === Math.round((totalMs / 1000) * fps)` with zero drift.
 */
export function computeShotSegments(shots: ShotSpec[], fps: number): ShotSegment[] {
  const safeFps = Math.max(1, fps);
  let cumMs = 0;
  let prevEndFrame = 0;

  const base: ShotSegment[] = shots.map((shot, index) => {
    const startMs = cumMs;
    cumMs += Math.max(0, shot.durationMs);
    const endFrame = Math.max(prevEndFrame + 1, msToFrames(cumMs, safeFps));
    const durationInFrames = endFrame - prevEndFrame;
    const from = prevEndFrame;
    prevEndFrame = endFrame;

    const transType = index === 0 ? "cut" : shot.transitionIn.type;
    const defaultTransMs = transType === "cut" ? 0 : transType === "whip" ? 220 : 350;
    const rawTransMs = shot.transitionIn.durationMs ?? defaultTransMs;
    const transitionFrames =
      transType === "cut"
        ? 0
        : Math.max(1, Math.min(Math.floor(durationInFrames / 2), msToFrames(rawTransMs, safeFps)));

    return {
      ...shot,
      index,
      startMs,
      endMs: cumMs,
      from,
      durationInFrames,
      transitionFrames,
      overlapOutFrames: 0,
    };
  });

  for (let i = 0; i < base.length - 1; i++) {
    const next = base[i + 1];
    if (next.transitionFrames > 0) {
      base[i].overlapOutFrames = Math.min(next.transitionFrames, base[i].durationInFrames);
    }
  }

  return base;
}

export function totalDurationFrames(shots: ShotSpec[], fps: number): number {
  if (shots.length === 0) return 1;
  const totalMs = shots.reduce((sum, s) => sum + Math.max(0, s.durationMs), 0);
  return Math.max(shots.length, msToFrames(totalMs, fps));
}

export interface TimelineDurationCheck {
  ok: boolean;
  totalMs: number;
  audioDurationMs: number;
  deltaMs: number;
}

/**
 * Checks that the sum of `shots[].durationMs` matches the master audio track within `toleranceMs`.
 */
export function validateTimelineDuration(
  shots: ShotSpec[],
  audioDurationMs: number,
  toleranceMs = 50
): TimelineDurationCheck {
  const totalMs = shots.reduce((sum, s) => sum + Math.max(0, s.durationMs), 0);
  const deltaMs = totalMs - audioDurationMs;
  return {
    ok: Number.isFinite(audioDurationMs) && Math.abs(deltaMs) <= Math.max(0, toleranceMs),
    totalMs,
    audioDurationMs,
    deltaMs,
  };
}

export interface AudioCueInput {
  id: string;
  shotId: string;
  offsetFrame?: number;
  sfx: string;
  gainDb?: number;
}

export interface ResolvedAudioCue extends AudioCueInput {
  fromFrame: number;
  volume: number;
}

/**
 * Resolves shot-relative audio cues into absolute composition frames using `computeShotSegments()`
 * (respecting each shot's J/L-cut `transitionIn.audioOffsetMs`). Unknown `shotId` entries are skipped.
 */
export function resolveAudioCues(
  shots: ShotSpec[],
  cues: AudioCueInput[],
  fps: number
): ResolvedAudioCue[] {
  const byId = new Map(computeShotSegments(shots, fps).map((seg) => [seg.id, seg]));
  const resolved: ResolvedAudioCue[] = [];
  for (const cue of cues) {
    const seg = byId.get(cue.shotId);
    if (!seg) continue;
    const audioOffsetFrames = msToFrames(seg.transitionIn.audioOffsetMs ?? 0, fps);
    resolved.push({
      ...cue,
      fromFrame: Math.max(0, seg.from + (cue.offsetFrame ?? 0) + audioOffsetFrames),
      volume: gainDbToLinear(cue.gainDb),
    });
  }
  return resolved;
}

export function gainDbToLinear(gainDb = 0): number {
  return Math.max(0, Math.min(2, Math.pow(10, gainDb / 20)));
}

/**
 * Resolves the effective StyleProfile for a shot using its `mood` (or `id`) against `colorScript`.
 */
export function resolveShotStyle(base: StyleProfile, shot: Pick<ShotSpec, "id" | "mood">): StyleProfile {
  return resolveStyleForBeat(base, shot.mood ?? shot.id);
}

/**
 * Shared CSS grade filter wired to `StyleProfile.palette` + `lighting.exposureOffset`.
 * Returns `undefined` when neutral so Chromium skips allocating an unnecessary filter layer.
 */
export function gradeFilterFromStyle(style: StyleProfile): string | undefined {
  const f = getCssGradeFilter(style, { includeExposure: true });
  return !f || f === "none" ? undefined : f;
}

/**
 * Deterministic transition CSS style for an incoming shot.
 * Never combines `will-change: transform` with `filter: blur()`.
 */
export function getTransitionStyle(
  type: TransitionType,
  rawProgress: number,
  easing: EasingProfile,
  direction: 1 | -1 = 1
): React.CSSProperties {
  const p = Math.max(0, Math.min(1, rawProgress));
  if (type === "cut" || p >= 1) return {};
  const e = evaluateEasing(p, easing);

  switch (type) {
    case "crossfade":
      return { opacity: e };
    case "match":
      return {
        opacity: e,
        transform: `scale(${(1.06 - 0.06 * e).toFixed(4)})`,
      };
    case "whip": {
      const tx = (1 - e) * 100 * direction;
      return {
        transform: `translate3d(${tx.toFixed(2)}%, 0, 0)`,
      };
    }
    default:
      return {};
  }
}
