import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BUILTIN_STYLES,
  stepTimeByCadence,
  type AnimationCadence,
  type StyleProfile,
} from "../../src/style/styleProfile";
import { CaptionOverlay, type WordTiming } from "./CaptionOverlay";
import {
  computeShotSegments,
  gainDbToLinear,
  getTransitionStyle,
  gradeFilterFromStyle,
  msToFrames,
  resolveShotStyle,
  type ShotSegment,
  type ShotSpec,
} from "./timeline";

export type { ShotSpec } from "./timeline";

export type VideoTemplateProps = {
  showCaptions: boolean;
  /** Master narration/music track relative to `public/`, e.g. `"audio/voice.mp3"`. */
  audioFile?: string;
  /** Maps `SFX_ITEMS` ids used in `shot.sfxCues` to files relative to `public/`. */
  sfxMap?: Record<string, string>;
  /** Authoritative shot list (override via `--props` or edit `SHOTS` below). */
  shots?: ShotSpec[];
  /** Exported from Object Studio via "Copy TS" / "Copy JSON". */
  styleProfile?: StyleProfile;
  /** Override `styleProfile.camera.showSafeFrame` for review renders. */
  showSafeFrame?: boolean;
};

/** Single authoritative shot duration table — keep sum equal to exact audio length (ms). */
export const SHOTS: ShotSpec[] = [
  {
    id: "shot0",
    durationMs: 4000,
    locationId: "loc_stage",
    assets: ["char_host"],
    camera: {
      shotSize: "WS",
      angle: "eye-level",
      move: "slow push-in",
      motivation: "establish setting and hook viewer in first 3 seconds",
    },
    transitionIn: { type: "cut" },
    speaker: "narrator",
    vo: "Opening hook line.",
    captionCues: [{ text: "Opening hook line.", startMs: 150, endMs: 3600 }],
  },
  {
    id: "shot1",
    durationMs: 4000,
    locationId: "loc_stage",
    assets: ["char_host"],
    camera: {
      shotSize: "MCU",
      angle: "slight low-angle",
      move: "subtle drift",
      motivation: "build tension toward the payoff beat",
    },
    transitionIn: { type: "crossfade", durationMs: 350, audioOffsetMs: -150 },
    speaker: "narrator",
    vo: "Payoff line that bridges back to frame zero.",
    captionCues: [{ text: "Payoff line that bridges back to frame zero.", startMs: 120, endMs: 3800 }],
  },
];

/**
 * Pure frame-locked normalized tick mapper for deterministic Remotion rendering.
 * Quantizes time by the active StyleProfile's animation cadence (`on-ones`, `on-twos`, `on-threes`).
 */
export function useDeterministicTick(
  totalTicks: number,
  durationInFrames: number,
  cadence: AnimationCadence = "on-ones"
): number {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (totalTicks <= 0 || durationInFrames <= 1) return 0;
  const rawSeconds = frame / Math.max(1, fps);
  const steppedSeconds = stepTimeByCadence(rawSeconds, fps, cadence);
  const effectiveFrame = Math.min(durationInFrames - 1, Math.round(steppedSeconds * fps));
  const progress = Math.max(0, Math.min(1, effectiveFrame / (durationInFrames - 1)));
  return Math.min(totalTicks - 1, Math.floor(progress * totalTicks));
}

export const VideoTemplate: React.FC<VideoTemplateProps> = ({
  showCaptions,
  audioFile,
  sfxMap = {},
  shots = SHOTS,
  styleProfile = BUILTIN_STYLES[0],
  showSafeFrame,
}) => {
  const { fps } = useVideoConfig();
  const segments = computeShotSegments(shots, fps);
  const safeFrameVisible = showSafeFrame ?? false; // Enable explicitly in preview/review props if desired.

  return (
    <AbsoluteFill style={{ backgroundColor: "#0b0c18", overflow: "hidden" }}>
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      {segments.map((seg) => {
        const shotStyle = resolveShotStyle(styleProfile, seg);
        const audioOffsetFrames = msToFrames(seg.transitionIn.audioOffsetMs ?? 0, fps);
        const sequenceDuration = seg.durationInFrames + seg.overlapOutFrames;

        return (
          <React.Fragment key={seg.id}>
            <Sequence from={seg.from} durationInFrames={sequenceDuration}>
              <ShotLayer
                segment={seg}
                shotStyle={shotStyle}
                showCaptions={showCaptions}
              />
            </Sequence>

            {(seg.sfxCues ?? []).map((cue, ci) => {
              const file = cue.file ?? sfxMap[cue.id];
              if (!file) return null;
              const startFrame = Math.max(0, seg.from + msToFrames(cue.atMs, fps) + audioOffsetFrames);
              return (
                <Sequence key={`${seg.id}-sfx-${cue.id}-${ci}`} from={startFrame}>
                  <Audio src={staticFile(file)} volume={gainDbToLinear(cue.gainDb)} />
                </Sequence>
              );
            })}
          </React.Fragment>
        );
      })}

      <PostProcessOverlay
        grain={styleProfile.post.grain}
        vignette={styleProfile.post.vignette}
        shadowTint={styleProfile.palette.shadowTint}
      />

      {safeFrameVisible ? <SafeFrameOverlay aspect={styleProfile.camera.aspect} /> : null}
    </AbsoluteFill>
  );
};

function captionCuesToWords(segment: ShotSegment): WordTiming[] {
  const out: WordTiming[] = [];
  for (const cue of segment.captionCues ?? []) {
    const words = cue.text.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    const startSec = cue.startMs / 1000;
    const spanSec = Math.max(0.05, (cue.endMs - cue.startMs) / 1000);
    const step = spanSec / words.length;
    words.forEach((text, i) => {
      out.push({
        text,
        startSec: startSec + i * step,
        endSec: startSec + (i + 1) * step,
      });
    });
  }
  return out;
}

const ShotLayer: React.FC<{
  segment: ShotSegment;
  shotStyle: StyleProfile;
  showCaptions: boolean;
}> = ({ segment, shotStyle, showCaptions }) => {
  const localFrame = useCurrentFrame();
  const transType = segment.index === 0 ? "cut" : segment.transitionIn.type;
  const transProgress =
    segment.transitionFrames > 0 ? Math.min(1, localFrame / segment.transitionFrames) : 1;
  const transStyle = getTransitionStyle(
    transType,
    transProgress,
    shotStyle.animation.easing,
    segment.index % 2 === 0 ? 1 : -1
  );
  const shotFilter = gradeFilterFromStyle(shotStyle);
  const captionWords = showCaptions ? captionCuesToWords(segment) : [];
  const captionMode = shotStyle.post.captions === "none" ? "clean-subtitles" : shotStyle.post.captions;

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{ ...transStyle, filter: shotFilter, zIndex: segment.index }}
    >
      <ShotPlaceholder segment={segment} styleProfile={shotStyle} />
      {showCaptions && captionWords.length > 0 ? (
        <CaptionOverlay
          words={captionWords}
          mode={captionMode}
          textColor={shotStyle.palette.highlightTint}
          styleProfile={shotStyle}
        />
      ) : null}
    </div>
  );
};

const ShotPlaceholder: React.FC<{
  segment: ShotSegment;
  styleProfile: StyleProfile;
}> = ({ segment, styleProfile }) => {
  const tick = useDeterministicTick(300, segment.durationInFrames, styleProfile.animation.cadence);
  return (
    <div
      className="relative h-full w-full flex flex-col items-center justify-center gap-2 text-center"
      style={{
        background: `radial-gradient(circle at 50% 42%, ${styleProfile.palette.shadowTint} 0%, #0b0c18 100%)`,
      }}
    >
      <div style={{ color: styleProfile.palette.accent, fontSize: 22, letterSpacing: 2, fontWeight: 700 }}>
        {segment.id.toUpperCase()} · {segment.camera.shotSize} · {segment.mood ?? styleProfile.lighting.mood}
      </div>
      <div style={{ color: styleProfile.palette.highlightTint, fontSize: 34, fontWeight: 600 }}>
        {styleProfile.name} — tick {tick}
      </div>
      <div style={{ color: styleProfile.palette.highlightTint, opacity: 0.72, fontSize: 20 }}>
        {segment.camera.angle} · {segment.camera.move}
      </div>
    </div>
  );
};

const PostProcessOverlay: React.FC<{
  grain: number;
  vignette: number;
  shadowTint: string;
}> = ({ grain, vignette, shadowTint }) => {
  const frame = useCurrentFrame();
  const clampedGrain = Math.max(0, Math.min(0.6, grain));
  const clampedVig = Math.max(0, Math.min(0.5, vignette));
  if (clampedGrain <= 0.001 && clampedVig <= 0.001) return null;

  const jitterX = (frame * 73) % 128;
  const jitterY = (frame * 41) % 128;

  return (
    <div className="absolute inset-0 pointer-events-none z-30">
      {clampedVig > 0.001 ? (
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 56%, ${shadowTint} 135%)`,
            opacity: clampedVig * 1.4,
          }}
        />
      ) : null}
      {clampedGrain > 0.001 ? (
        <div
          className="absolute inset-0"
          style={{
            opacity: clampedGrain * 0.35,
            backgroundImage:
              "repeating-radial-gradient(circle at 0 0, rgba(255,255,255,0.08) 0, rgba(0,0,0,0.08) 1px, transparent 2px)",
            backgroundSize: "6px 6px",
            backgroundPosition: `${jitterX}px ${jitterY}px`,
            mixBlendMode: "overlay",
          }}
        />
      ) : null}
    </div>
  );
};

const SafeFrameOverlay: React.FC<{ aspect: StyleProfile["camera"]["aspect"] }> = ({ aspect }) => {
  const insets =
    aspect === "9:16"
      ? { top: "10%", bottom: "20%", left: "6%", right: "14%" }
      : { top: "6%", bottom: "8%", left: "6%", right: "6%" };
  return (
    <div
      className="absolute pointer-events-none z-40"
      style={{
        ...insets,
        boxShadow: "0 0 0 1px rgba(255, 255, 255, 0.28)",
      }}
    />
  );
};
