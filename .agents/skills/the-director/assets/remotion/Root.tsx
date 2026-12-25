import React from "react";
import { Composition, type CalculateMetadataFunction } from "remotion";
import {
  BUILTIN_STYLES,
  getAspectDimensions,
  normalizeStyleProfile,
} from "../../src/style/styleProfile";
import { totalDurationFrames } from "./timeline";
import { SHOTS, VideoTemplate, type VideoTemplateProps } from "./VideoTemplate";

// Default StyleProfile (swap with your exported `ACTIVE_STYLE` from Object Studio).
const DEFAULT_STYLE = BUILTIN_STYLES[0];
const DEFAULT_DIMS = getAspectDimensions(DEFAULT_STYLE.camera.aspect);
const DEFAULT_FPS = DEFAULT_STYLE.animation.targetFps;
const DEFAULT_TOTAL_FRAMES = totalDurationFrames(SHOTS, DEFAULT_FPS);

/**
 * Recomputes width, height, fps, and durationInFrames whenever `--props` overrides
 * `styleProfile` or `shots`, keeping Remotion metadata synced to one source of truth.
 */
const calculateMetadata: CalculateMetadataFunction<VideoTemplateProps> = ({ props }) => {
  const style = normalizeStyleProfile(props.styleProfile, DEFAULT_STYLE) ?? DEFAULT_STYLE;
  const { width, height } = getAspectDimensions(style.camera.aspect);
  const fps = style.animation.targetFps;
  const shots = props.shots && props.shots.length > 0 ? props.shots : SHOTS;
  return {
    width,
    height,
    fps,
    durationInFrames: totalDurationFrames(shots, fps),
    props: {
      ...props,
      styleProfile: style,
      shots,
    },
  };
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="MainVideo"
      component={VideoTemplate}
      durationInFrames={DEFAULT_TOTAL_FRAMES}
      fps={DEFAULT_FPS}
      width={DEFAULT_DIMS.width}
      height={DEFAULT_DIMS.height}
      calculateMetadata={calculateMetadata}
      defaultProps={{ showCaptions: false, styleProfile: DEFAULT_STYLE, shots: SHOTS }}
    />
    <Composition
      id="MainVideoCaptions"
      component={VideoTemplate}
      durationInFrames={DEFAULT_TOTAL_FRAMES}
      fps={DEFAULT_FPS}
      width={DEFAULT_DIMS.width}
      height={DEFAULT_DIMS.height}
      calculateMetadata={calculateMetadata}
      defaultProps={{ showCaptions: true, styleProfile: DEFAULT_STYLE, shots: SHOTS }}
    />
  </>
);
