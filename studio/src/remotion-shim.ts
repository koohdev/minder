import React from 'react';

export interface ShimVideoConfig {
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  id: string;
}

let shimConfig: ShimVideoConfig = {
  fps: 30,
  width: 1080,
  height: 1920,
  durationInFrames: 300,
  id: 'studio-preview',
};

let shimFrame = 0;

/** Lets Object Studio keep `useVideoConfig()` aligned with the active StyleProfile. */
export function setShimVideoConfig(next: Partial<ShimVideoConfig>): void {
  shimConfig = { ...shimConfig, ...next };
}

/** Lets Object Studio drive `useCurrentFrame()` during live playback or scrubbing. */
export function setShimFrame(frame: number): void {
  shimFrame = Number.isFinite(frame) ? frame : 0;
}

export function staticFile(relPath: string): string {
  const clean = String(relPath || '').replace(/^\/+/, '');
  return `/${clean}`;
}

export function useCurrentFrame(): number {
  return shimFrame;
}

export function useVideoConfig(): ShimVideoConfig {
  return shimConfig;
}

export const AbsoluteFill: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  style,
  children,
  ...rest
}) =>
  React.createElement(
    'div',
    {
      ...rest,
      style: {
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        ...style,
      },
    },
    children,
  );

export const Sequence: React.FC<{
  from?: number;
  durationInFrames?: number;
  layout?: 'absolute-fill' | 'none';
  children?: React.ReactNode;
}> = ({ layout = 'absolute-fill', children }) =>
  layout === 'none'
    ? React.createElement(React.Fragment, null, children)
    : React.createElement(AbsoluteFill, null, children);

export const Img: React.FC<React.ImgHTMLAttributes<HTMLImageElement>> = (props) =>
  React.createElement('img', props);

export const Audio: React.FC<React.AudioHTMLAttributes<HTMLAudioElement>> = () => null;

export const Easing = {
  linear: (t: number) => t,
  ease: (t: number) => t * t * (3 - 2 * t),
  in: (fn: (t: number) => number) => (t: number) => fn(t),
  out: (fn: (t: number) => number) => (t: number) => 1 - fn(1 - t),
  inOut: (fn: (t: number) => number) => (t: number) =>
    t < 0.5 ? fn(t * 2) * 0.5 : 1 - fn((1 - t) * 2) * 0.5,
  quad: (t: number) => t * t,
  cubic: (t: number) => t * t * t,
  sin: (t: number) => 1 - Math.cos((t * Math.PI) / 2),
  exp: (t: number) => (t === 0 ? 0 : Math.pow(2, 10 * t - 10)),
  back:
    (s = 1.70158) =>
    (t: number) =>
      t * t * ((s + 1) * t - s),
};

export function interpolate(
  input: number,
  inputRange: readonly number[],
  outputRange: readonly number[],
  options?: {
    extrapolateLeft?: 'identity' | 'clamp' | 'extend';
    extrapolateRight?: 'identity' | 'clamp' | 'extend';
    easing?: (t: number) => number;
  },
): number {
  const n = Math.min(inputRange.length, outputRange.length);
  if (n === 0) return 0;
  if (n === 1) return outputRange[0];

  const left = options?.extrapolateLeft ?? 'extend';
  const right = options?.extrapolateRight ?? 'extend';

  if (input <= inputRange[0]) {
    if (left === 'clamp') return outputRange[0];
    if (left === 'identity') return input;
  }
  if (input >= inputRange[n - 1]) {
    if (right === 'clamp') return outputRange[n - 1];
    if (right === 'identity') return input;
  }

  let idx = n - 2;
  for (let i = 0; i < n - 1; i++) {
    if (input <= inputRange[i + 1]) {
      idx = i;
      break;
    }
  }
  const x0 = inputRange[idx];
  const x1 = inputRange[idx + 1];
  const y0 = outputRange[idx];
  const y1 = outputRange[idx + 1];
  const span = x1 - x0;
  if (Math.abs(span) < 1e-12) return y1;
  let t = (input - x0) / span;
  if (options?.easing) {
    t = options.easing(Math.max(0, Math.min(1, t)));
  }
  return y0 + (y1 - y0) * t;
}

export function spring(args: {
  frame: number;
  fps: number;
  config?: { damping?: number; stiffness?: number; mass?: number; overshootClamping?: boolean };
  from?: number;
  to?: number;
  delay?: number;
}): number {
  const from = args.from ?? 0;
  const to = args.to ?? 1;
  const delay = args.delay ?? 0;
  const t = Math.max(0, args.frame - delay) / Math.max(1, args.fps);
  if (t <= 0) return from;
  const damping = args.config?.damping ?? 10;
  const stiffness = args.config?.stiffness ?? 100;
  const mass = Math.max(0.01, args.config?.mass ?? 1);
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  let val = 1;
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    val = 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  } else {
    val = 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  }
  if (args.config?.overshootClamping) val = Math.max(0, Math.min(1, val));
  return from + (to - from) * val;
}

/** Deterministic seeded PRNG matching Remotion's `random(seed)` signature. */
export function random(seed: string | number): number {
  const str = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h += 0x6d2b79f5;
  h = Math.imul(h ^ (h >>> 15), h | 1);
  h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
  return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
}

export function delayRender(): number {
  return 0;
}

export function continueRender(): void {}

export function cancelRender(err: unknown): void {
  throw err instanceof Error ? err : new Error(String(err));
}
