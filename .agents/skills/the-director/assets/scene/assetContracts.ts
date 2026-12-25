/**
 * Shared modular asset contracts for `the-director`:
 *   1. Material & Palette Tokens (no hardcoded hex strings scattered across prop files)
 *   2. Parameterized Prop Templates + Deterministic Seeded Jitter (1 factory -> N remixes)
 *   3. Stateful Asset Contract (`setState()` instead of duplicate `*_on` / `*_off` files)
 *   4. Named Anchors / Contact Points (`getAnchor()` instead of magic world coordinates)
 *   5. Location Spec (1 `loc_<id>` layout + swappable mood, weather & active state)
 *
 * Zero external dependencies — works in Three.js, Object Studio, and Remotion alike.
 */

export type Vec3 = [number, number, number];

// ---------------------------------------------------------------------------
// 1. Shared Material & Palette Tokens
// ---------------------------------------------------------------------------
export interface MaterialToken {
  color: string;
  roughness: number;
  metalness: number;
  emissive?: string;
  emissiveIntensity?: number;
}

export interface MaterialTokenSet {
  wood: MaterialToken;
  stone: MaterialToken;
  metal: MaterialToken;
  fabric: MaterialToken;
  foliage: MaterialToken;
  glass: MaterialToken;
  accent: MaterialToken;
  emissiveWarm: MaterialToken;
  emissiveCool: MaterialToken;
}

/** Neutral baseline tokens — override per project or sync with your active `StyleProfile`. */
export const DEFAULT_MATERIAL_TOKENS: MaterialTokenSet = {
  wood: { color: '#6b4f3a', roughness: 0.78, metalness: 0.02 },
  stone: { color: '#6e737b', roughness: 0.88, metalness: 0.04 },
  metal: { color: '#5c6470', roughness: 0.34, metalness: 0.86 },
  fabric: { color: '#4d5d73', roughness: 0.9, metalness: 0.0 },
  foliage: { color: '#486e44', roughness: 0.82, metalness: 0.0 },
  glass: { color: '#cfe4f2', roughness: 0.08, metalness: 0.1 },
  accent: { color: '#f59e0b', roughness: 0.45, metalness: 0.15 },
  emissiveWarm: { color: '#ffd08a', roughness: 0.2, metalness: 0.0, emissive: '#ffaa44', emissiveIntensity: 1.4 },
  emissiveCool: { color: '#9ed8ff', roughness: 0.2, metalness: 0.0, emissive: '#4db8ff', emissiveIntensity: 1.2 },
};

export function createMaterialTokens(
  overrides: Partial<{ [K in keyof MaterialTokenSet]: Partial<MaterialToken> }>,
  base: MaterialTokenSet = DEFAULT_MATERIAL_TOKENS,
): MaterialTokenSet {
  const out = {} as MaterialTokenSet;
  (Object.keys(base) as Array<keyof MaterialTokenSet>).forEach((k) => {
    out[k] = { ...base[k], ...(overrides[k] ?? {}) };
  });
  return out;
}

// ---------------------------------------------------------------------------
// 2. Deterministic Jitter & Parameterized Prop Templates
// ---------------------------------------------------------------------------
/** Deterministic hash returning `[0, 1)` for a numeric seed and salt. */
export function seededUnit(seed: number, salt = 0): number {
  const x = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Deterministic variation around `base` within `±range`. */
export function jitterValue(seed: number, base: number, range: number, salt = 0): number {
  return base + (seededUnit(seed, salt) * 2 - 1) * range;
}

export interface PropSpec<TState extends Record<string, unknown> = Record<string, unknown>> {
  /** Must match `prop_<id>` in `PRODUCTION.md` and `studio/src/catalog.ts`. */
  id: string;
  label: string;
  templateId: string;
  category: string;
  size: Vec3;
  materialKey: keyof MaterialTokenSet;
  tintOverride?: string;
  wear: number; // 0 = pristine, 1 = heavily weathered
  seed: number;
  initialState: TState;
}

/** Creates a new prop variant strictly as a data remix of a shared prop template. */
export function createPropRemix<TState extends Record<string, unknown>>(
  base: PropSpec<TState>,
  overrides: Partial<Omit<PropSpec<TState>, 'initialState'>> & {
    id: string;
    label: string;
    initialState?: Partial<TState>;
  },
): PropSpec<TState> {
  return {
    ...base,
    ...overrides,
    size: overrides.size ? [...overrides.size] : [...base.size],
    initialState: { ...base.initialState, ...(overrides.initialState ?? {}) },
  };
}

// ---------------------------------------------------------------------------
// 3. Named Anchors / Contact Points
// ---------------------------------------------------------------------------
export type AnchorMap = Record<string, Vec3>;

export interface AnchorProvider {
  anchors: AnchorMap;
  /** Returns local/world anchor point by semantic name (e.g. 'tableTop', 'seatTop', 'flameTip'). */
  getAnchor: (name: string) => Vec3;
}

export function createAnchorProvider(anchors: AnchorMap): AnchorProvider {
  return {
    anchors,
    getAnchor: (name: string): Vec3 => {
      const found = anchors[name];
      if (!found) {
        throw new Error(
          `Unknown anchor "${name}". Available anchors: ${Object.keys(anchors).join(', ') || '(none)'}`,
        );
      }
      return [...found];
    },
  };
}

// ---------------------------------------------------------------------------
// 4. Stateful Asset Contract (1 Asset, Multiple States — Never Duplicate Files)
// ---------------------------------------------------------------------------
export interface StatefulAsset<
  TGroup,
  TState extends Record<string, unknown> = Record<string, unknown>,
> {
  id: string;
  group: TGroup;
  anchors?: AnchorMap;
  getAnchor?: (name: string) => Vec3;
  /** Update visual state on the same asset (e.g. `{ lit: true }`, `{ open: 0.8 }`, `{ damaged: true }`). */
  setState?: (partial: Partial<TState>) => void;
  update?: (t: number, dt?: number) => void;
  dispose?: () => void;
}

// ---------------------------------------------------------------------------
// 5. Location Layout + Mood/State Override Contract
// ---------------------------------------------------------------------------
export interface LocationSpec {
  /** Must match `loc_<id>` in `PRODUCTION.md` and `studio/src/catalog.ts`. */
  id: string;
  name: string;
  /** Named lighting mood from `studio/src/stage.js` (swap without rebuilding geometry). */
  mood: string;
  /** Optional HDRI sky filename inside `public/sky/`. */
  skyHdri?: string;
  /** Persistent prop IDs anchored inside this location. */
  propIds: string[];
  /** Distinct NPC IDs assigned to this location (verify via `findDuplicateCharacterLooks`). */
  npcIds: string[];
  /** Per-beat state overrides (e.g. `{ prop_lantern_01: { lit: false } }`). */
  propStates?: Record<string, Record<string, unknown>>;
  /** Optional named shader overlays active in this mood (e.g. `'sea'`, `'fire'`, `'snow'`). */
  activeShaders?: string[];
}
