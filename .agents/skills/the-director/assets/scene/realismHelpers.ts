/**
 * Zero-dependency 3D scene-realism utilities for `the-director`:
 *   1. Typed 20-flag `FX` isolation switches + `?off=a,b` parser + optional `H`-toggle panel
 *   2. Per-subsystem seeded PRNG (`createSubsystemRng`) so toggling one flag alters only that system
 *   3. Deterministic 2D/3D value noise, FBM, ridged noise, `smoothstep`, `smax`, `segDist2D`
 *   4. Bridson's Poisson disc scatter (`poissonDisc2D` / `scatter2D`) with grid fallback
 *   5. Terrain contact-ring AO baker (`bakeContactAO`)
 *
 * Pure TypeScript — safe in Three.js, Object Studio, Remotion, and Node.
 */

// ---------------------------------------------------------------------------
// 1. Realism FX Switch Contract
// ---------------------------------------------------------------------------
export const REALISM_TECHNIQUE_KEYS = [
  'displacement',
  'proceduralTex',
  'splatting',
  'poisson',
  'alphaMask',
  'fractalTrees',
  'ao',
  'edgeWear',
  'softShadows',
  'planarReflection',
  'ripples',
  'fresnel',
  'flowFoam',
  'particles',
  'turbulence',
  'volumetric',
  'sss',
  'gi',
  'atmosphere',
  'toneMapping',
] as const;

export type RealismFlag = (typeof REALISM_TECHNIQUE_KEYS)[number];
export type RealismFlags = Record<RealismFlag, boolean>;

export const DEFAULT_REALISM_FLAGS: Readonly<RealismFlags> = {
  displacement: true,
  proceduralTex: true,
  splatting: true,
  poisson: true,
  alphaMask: true,
  fractalTrees: true,
  ao: true,
  edgeWear: true,
  softShadows: true,
  planarReflection: true,
  ripples: true,
  fresnel: true,
  flowFoam: true,
  particles: true,
  turbulence: true,
  volumetric: true,
  sss: true,
  gi: true,
  atmosphere: true,
  toneMapping: true,
};

/** Parses `?off=poisson,splatting` (with or without leading `?`) into disabled keys. */
export function parseRealismOffParam(search: string): RealismFlag[] {
  const qs = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const raw = qs.get('off') ?? '';
  const valid = new Set<string>(REALISM_TECHNIQUE_KEYS);
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((k): k is RealismFlag => valid.has(k));
}

/** Builds a mutable `FX` flags object, optionally disabling keys from a query string or list. */
export function createRealismFlags(
  offOrSearch?: string | Iterable<RealismFlag>,
  base: Partial<RealismFlags> = {},
): RealismFlags {
  const flags: RealismFlags = { ...DEFAULT_REALISM_FLAGS, ...base };
  if (!offOrSearch) return flags;
  const offList =
    typeof offOrSearch === 'string' ? parseRealismOffParam(offOrSearch) : Array.from(offOrSearch);
  for (const key of offList) {
    if (key in flags) flags[key] = false;
  }
  return flags;
}

export interface RealismPanelOptions {
  /** Override toggle keys displayed in the panel (defaults to all 20). */
  keys?: readonly RealismFlag[];
  /** Title rendered at top of panel. */
  title?: string;
  /** Start hidden; user presses `hideKey` to reveal. */
  initialHidden?: boolean;
  /** Keyboard key (case-insensitive) that toggles panel visibility. */
  hideKey?: string;
  /** Optional callback instead of updating URL & reloading the page. */
  onToggle?: (key: RealismFlag, enabled: boolean, next: RealismFlags) => void;
}

/**
 * Mounts a minimal borderless on/off debug panel (`H` hides) in browser preview builds.
 * Returns a cleanup function. Safe no-op outside a DOM environment.
 */
export function mountRealismPanel(
  flags: RealismFlags,
  options: RealismPanelOptions = {},
): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }
  const keys = options.keys ?? REALISM_TECHNIQUE_KEYS;
  const hideKey = (options.hideKey ?? 'h').toLowerCase();
  const title = options.title ?? `Techniques (${hideKey.toUpperCase()} hides)`;

  const panel = document.createElement('div');
  panel.setAttribute('data-realism-panel', 'true');
  panel.style.cssText = [
    'position:fixed',
    'top:10px',
    'left:10px',
    'z-index:20',
    'background:rgba(16,18,24,0.82)',
    'color:#e5e7eb',
    'font:11px/1.45 system-ui,sans-serif',
    'padding:10px 12px',
    'border-radius:8px',
    'max-height:92vh',
    'overflow:auto',
    'backdrop-filter:blur(8px)',
    'box-shadow:0 8px 24px rgba(0,0,0,0.35)',
  ].join(';');
  if (options.initialHidden) panel.style.display = 'none';

  const heading = document.createElement('strong');
  heading.textContent = title;
  heading.style.cssText = 'display:block;color:#ffffff;margin-bottom:6px;font-weight:600';
  panel.appendChild(heading);

  const onChange = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const key = target.dataset.k as RealismFlag | undefined;
    if (!key || !(key in flags)) return;
    flags[key] = target.checked;
    if (options.onToggle) {
      options.onToggle(key, flags[key], { ...flags });
      return;
    }
    const off = keys.filter((k) => !flags[k]);
    const url = new URL(window.location.href);
    if (off.length) url.searchParams.set('off', off.join(','));
    else url.searchParams.delete('off');
    window.location.href = url.toString().replace(/%2C/g, ',');
  };

  for (const key of keys) {
    const label = document.createElement('label');
    label.style.cssText = 'display:flex;align-items:center;gap:6px;white-space:nowrap;cursor:pointer;padding:1px 0';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.k = key;
    input.checked = Boolean(flags[key]);
    input.style.margin = '0';
    label.appendChild(input);
    label.appendChild(document.createTextNode(key));
    panel.appendChild(label);
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key.toLowerCase() === hideKey) {
      panel.style.display = panel.style.display === 'none' ? '' : 'none';
    }
  };

  panel.addEventListener('change', onChange);
  window.addEventListener('keydown', onKeyDown);
  document.body.appendChild(panel);

  return () => {
    panel.removeEventListener('change', onChange);
    window.removeEventListener('keydown', onKeyDown);
    panel.remove();
  };
}

// ---------------------------------------------------------------------------
// 2. Per-Subsystem Seeded PRNG (FNV-1a + Mulberry32)
// ---------------------------------------------------------------------------
function hashStringFNV1a(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Returns a deterministic PRNG stream in `[0, 1)` keyed by `(seed, streamName)`.
 * Give every subsystem its own stream (e.g. `'grass'`, `'boulders'`, `'fence'`)
 * so turning one FX flag off changes only that subsystem.
 */
export function createSubsystemRng(seed: number, streamName: string): () => number {
  let a = (hashStringFNV1a(streamName) ^ (seed | 0)) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// 3. Deterministic Noise & Geometry Math Helpers
// ---------------------------------------------------------------------------
export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-9) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

/** Smooth polynomial maximum for blending terrain masks without sharp creases. */
export function smax(a: number, b: number, k: number): number {
  if (k <= 0) return Math.max(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

/** Shortest 2D distance from point `(px, pz)` to line segment `(ax, az)-(bx, bz)`. */
export function segDist2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-9) return Math.hypot(px - ax, pz - az);
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / lenSq, 0, 1);
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

export function hash2D(x: number, y: number, seed = 1337): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ (seed | 0);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export function hash3D(x: number, y: number, z: number, seed = 1337): number {
  return hash2D(x ^ Math.imul(z | 0, 0x6c8e9cf5), y + Math.imul(z | 0, 0x1b873593), seed);
}

export function valueNoise2D(x: number, y: number, seed = 1337): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

export function valueNoise3D(x: number, y: number, z: number, seed = 1337): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  let fx = x - ix;
  let fy = y - iy;
  let fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const lerp = (u: number, v: number, t: number) => u + (v - u) * t;
  const c00 = lerp(hash3D(ix, iy, iz, seed), hash3D(ix + 1, iy, iz, seed), fx);
  const c10 = lerp(hash3D(ix, iy + 1, iz, seed), hash3D(ix + 1, iy + 1, iz, seed), fx);
  const c01 = lerp(hash3D(ix, iy, iz + 1, seed), hash3D(ix + 1, iy, iz + 1, seed), fx);
  const c11 = lerp(hash3D(ix, iy + 1, iz + 1, seed), hash3D(ix + 1, iy + 1, iz + 1, seed), fx);
  return lerp(lerp(c00, c10, fy), lerp(c01, c11, fy), fz);
}

export function fbm2D(x: number, y: number, octaves = 4, seed = 1337): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = x;
  let py = y;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(px, py, seed);
    norm += amp;
    px = px * 2.03 + 17.1;
    py = py * 2.03 + 3.7;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

export function fbm3D(x: number, y: number, z: number, octaves = 4, seed = 1337): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = x;
  let py = y;
  let pz = z;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise3D(px, py, pz, seed);
    norm += amp;
    px = px * 2.01 + 1.7;
    py = py * 2.01 + 9.2;
    pz = pz * 2.01 + 3.1;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

export function ridged2D(x: number, y: number, octaves = 4, seed = 1337): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = x;
  let py = y;
  for (let i = 0; i < octaves; i++) {
    const v = 1 - Math.abs(2 * valueNoise2D(px, py, seed) - 1);
    sum += amp * v * v;
    norm += amp;
    px = px * 2.1 + 5.3;
    py = py * 2.1 + 1.1;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

// ---------------------------------------------------------------------------
// 4. Bridson's Poisson Disc Scatter (with deterministic grid fallback)
// ---------------------------------------------------------------------------
export type Point2D = [number, number];

export function poissonDisc2D(
  rng: () => number,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  minRadius: number,
  k = 22,
): Point2D[] {
  if (minRadius <= 0 || x1 <= x0 || z1 <= z0) return [];
  const cell = minRadius / Math.SQRT2;
  const gw = Math.max(1, Math.ceil((x1 - x0) / cell));
  const gh = Math.max(1, Math.ceil((z1 - z0) / cell));
  const grid = new Int32Array(gw * gh).fill(-1);
  const pts: Point2D[] = [];
  const active: number[] = [];
  const rSq = minRadius * minRadius;

  const add = (x: number, z: number) => {
    const idx = pts.length;
    pts.push([x, z]);
    active.push(idx);
    const gx = clamp(Math.floor((x - x0) / cell), 0, gw - 1);
    const gz = clamp(Math.floor((z - z0) / cell), 0, gh - 1);
    grid[gz * gw + gx] = idx;
  };

  add(x0 + rng() * (x1 - x0), z0 + rng() * (z1 - z0));

  while (active.length) {
    const ai = Math.floor(rng() * active.length);
    const [px, pz] = pts[active[ai]];
    let found = false;
    for (let t = 0; t < k; t++) {
      const a = rng() * Math.PI * 2;
      const d = minRadius * (1 + rng());
      const x = px + Math.cos(a) * d;
      const z = pz + Math.sin(a) * d;
      if (x < x0 || x >= x1 || z < z0 || z >= z1) continue;
      const gx = Math.floor((x - x0) / cell);
      const gz = Math.floor((z - z0) / cell);
      let ok = true;
      for (let yy = Math.max(0, gz - 2); yy <= Math.min(gh - 1, gz + 2) && ok; yy++) {
        for (let xx = Math.max(0, gx - 2); xx <= Math.min(gw - 1, gx + 2); xx++) {
          const id = grid[yy * gw + xx];
          if (id >= 0) {
            const q = pts[id];
            const dx = q[0] - x;
            const dz = q[1] - z;
            if (dx * dx + dz * dz < rSq) {
              ok = false;
              break;
            }
          }
        }
      }
      if (ok) {
        add(x, z);
        found = true;
        break;
      }
    }
    if (!found) {
      active[ai] = active[active.length - 1];
      active.pop();
    }
  }
  return pts;
}

/**
 * Returns Poisson disc samples when `enabled` is `true`, or a plain grid when `false`
 * (used for `FX.poisson` ablation without perturbing other RNG streams).
 */
export function scatter2D(
  enabled: boolean,
  rng: () => number,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  minRadius: number,
  k = 22,
): Point2D[] {
  if (enabled) return poissonDisc2D(rng, x0, z0, x1, z1, minRadius, k);
  const pts: Point2D[] = [];
  const step = minRadius * 1.25;
  if (step <= 0) return pts;
  for (let z = z0 + step * 0.5; z < z1; z += step) {
    for (let x = x0 + step * 0.5; x < x1; x += step) {
      pts.push([x, z]);
    }
  }
  return pts;
}

// ---------------------------------------------------------------------------
// 5. Contact AO Baker (Terrain Vertex AO)
// ---------------------------------------------------------------------------
export interface ContactAOStamp {
  x: number;
  z: number;
  /** Footprint radius in world units (darkening fades from `0.55 * r` to `1.7 * r`). */
  r: number;
  /** Strength `0..1` (typical: `0.4` bush, `0.55` boulder/wall, `0.65` tower/post). */
  s: number;
}

export interface BakeContactAOOptions {
  /** Minimum AO floor so shaded contact rings never turn pure black (default `0.12`). */
  minAO?: number;
  /** Optional XZ bounding clip matching the dense center of a terrain grid. */
  bounds?: { cx: number; cz: number; halfExtent: number };
}

/**
 * Multiplies contact-shadow rings into an existing vertex AO array (`aoOut`, values `0..1`).
 * `positionsXYZ` is a packed `[x, y, z, ...]` vertex buffer with length `aoOut.length * 3`.
 */
export function bakeContactAO(
  positionsXYZ: ArrayLike<number>,
  aoOut: Float32Array,
  contacts: readonly ContactAOStamp[],
  options: BakeContactAOOptions = {},
): Float32Array {
  const minAO = options.minAO ?? 0.12;
  const bounds = options.bounds;
  for (let idx = 0; idx < aoOut.length; idx++) {
    const x = positionsXYZ[idx * 3];
    const z = positionsXYZ[idx * 3 + 2];
    if (bounds) {
      if (
        Math.abs(x - bounds.cx) > bounds.halfExtent ||
        Math.abs(z - bounds.cz) > bounds.halfExtent
      ) {
        continue;
      }
    }
    let ao = aoOut[idx];
    for (let cIdx = 0; cIdx < contacts.length; cIdx++) {
      const c = contacts[cIdx];
      const outer = c.r * 1.7;
      const dx = x - c.x;
      if (dx > outer || dx < -outer) continue;
      const dz = z - c.z;
      if (dz > outer || dz < -outer) continue;
      const d = Math.hypot(dx, dz);
      ao *= 1 - c.s * smoothstep(outer, c.r * 0.55, d);
    }
    aoOut[idx] = Math.max(ao, minAO);
  }
  return aoOut;
}
