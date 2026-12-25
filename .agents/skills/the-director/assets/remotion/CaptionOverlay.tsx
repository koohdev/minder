import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { CaptionMode, StyleProfile } from "../../src/style/styleProfile";

export interface WordTiming {
  text: string;
  startSec: number;
  endSec: number;
}

export interface CaptionOverlayProps {
  words: WordTiming[];
  mode?: CaptionMode;
  accentColor?: string;
  textColor?: string;
  /** Words shown per caption phrase chunk (default 4). */
  wordsPerGroup?: number;
  /** Vertical placement from bottom as CSS percentage (overrides `styleProfile.post.captionStyle`). */
  bottomOffset?: string;
  fontSize?: number;
  /** Convenience helper to pull defaults directly from an active `StyleProfile`. */
  styleProfile?: StyleProfile;
}

/**
 * Decoupled, deterministic caption overlay for Remotion.
 * Keep a clean master render (`showCaptions: false`) and mount this overlay in
 * `MainVideoCaptions` so caption edits or extra languages never require re-rendering 3D/GLSL.
 * Uses inline styles only (safe without Vite's Tailwind v4 plugin inside Remotion webpack).
 */
export const CaptionOverlay: React.FC<CaptionOverlayProps> = ({
  words,
  mode,
  accentColor,
  textColor,
  wordsPerGroup = 4,
  bottomOffset,
  fontSize,
  styleProfile,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const resolvedMode = mode ?? styleProfile?.post.captions ?? "word-by-word";
  if (resolvedMode === "none" || words.length === 0) return null;

  const t = frame / Math.max(1, fps);
  const activeIdx = words.findIndex((w) => t >= w.startSec && t < w.endSec);
  if (activeIdx === -1) return null;

  const safeGroupSize = Math.max(1, Math.floor(wordsPerGroup));
  const groupStart = Math.floor(activeIdx / safeGroupSize) * safeGroupSize;
  const visible = words.slice(groupStart, groupStart + safeGroupSize);

  const isVertical = height > width;
  const resolvedFontSize = fontSize ?? (isVertical ? 54 : 42);
  const resolvedAccent = accentColor ?? styleProfile?.palette.accent ?? "#f59e0b";
  const resolvedText = textColor ?? "#ffffff";
  const placement = styleProfile?.post.captionStyle ?? "lower-third";
  const placementStyle: React.CSSProperties = bottomOffset
    ? { bottom: bottomOffset }
    : placement === "center"
      ? { top: "50%", transform: "translateY(-50%)" }
      : placement === "bottom"
        ? { bottom: "6%" }
        : { bottom: "16%" };

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        ...placementStyle,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        paddingLeft: "8%",
        paddingRight: "8%",
        pointerEvents: "none",
        zIndex: 40,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "0.28em",
          textAlign: "center",
          fontFamily: '"Montserrat", "Arial Black", Arial, sans-serif',
          fontWeight: 800,
          fontSize: resolvedFontSize,
          lineHeight: 1.15,
          letterSpacing: "-0.01em",
          textTransform: resolvedMode === "word-by-word" ? "uppercase" : "none",
          textShadow: "0 4px 16px rgba(0, 0, 0, 0.78), 0 2px 3px rgba(0, 0, 0, 0.92)",
        }}
      >
        {visible.map((w, i) => {
          const globalIdx = groupStart + i;
          const isCurrent = resolvedMode === "word-by-word" && globalIdx === activeIdx;
          return (
            <span
              key={`${globalIdx}-${w.text}`}
              style={{
                color: isCurrent ? resolvedAccent : resolvedText,
                transform: isCurrent ? "scale(1.06)" : "scale(1)",
                display: "inline-block",
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
