/**
 * Canonical StyleProfile schema, built-in starter preset (`cartoon-shorts`),
 * and pure helper utilities shared across Object Studio, Three.js scenes,
 * and Remotion compositions.
 *
 * SINGLE SOURCE OF TRUTH: edit this file (`assets/style/styleProfile.ts`) and keep
 * `assets/studio/src/styleProfile.ts` byte-identical via:
 *   node scripts/director_check.mjs --sync-mirrors
 *
 * Zero framework imports so it stays portable and copy-safe in any project.
 * For knob runtime status and usage, see `references/style_system.md`.
 */

export const LIGHT_MOODS = [
  'GoldenHour',
  'StudioDay',
  'Dawn',
  'MoonlitNight',
  'OvercastStorm',
  'WarmInterior',
  'WarmFlight',
  'BrightPop',
  'MacroArchive',
  'FoggyNight',
  'TorchNight',
  'HookPunch',
] as const;

export type LightMood = (typeof LIGHT_MOODS)[number];
export type AspectPreset = '16:9' | '9:16' | '1:1';
export type FinishMode = 'as-authored' | 'cel-banded' | 'pbr' | 'clay-matte' | 'wireframe';
export type OutlineMode = 'none' | 'inverted-hull' | 'crease-edge' | 'both';
export type OutlineScope = 'characters' | 'world' | 'all';
export type ToneMappingMode = 'ACESFilmic' | 'Neutral' | 'Linear' | 'None';
export type CharacterMedium =
  | '2d-card-billboard'
  | '3d-stylized-mesh'
  | '3d-realistic-rig'
  | 'voxel-blocky'
  | 'silhouette-cutout';
export type ProportionPreset = 'realistic' | 'stylized' | 'compact' | 'elongated' | 'custom';
export type FaceRenderMode = 'canvas-painted' | 'mesh-sculpted' | 'textured-atlas' | 'none';
export type PropMaterialFeel = 'matte-painted' | 'satin-toy' | 'pbr-weathered' | 'glossy-clean';
export type DetailDensity = 'minimal' | 'balanced' | 'hero-dense';
export type AnimationCadence = 'on-ones' | 'on-twos' | 'on-threes';
export type EasingProfile = 'linear' | 'snappy' | 'bouncy-overshoot' | 'smooth-cinematic' | 'stepped';
export type TransitionFeel = 'cut' | 'crossfade' | 'whip' | 'match';
export type CaptionMode = 'none' | 'clean-subtitles' | 'word-by-word';
export type CaptionStyle = 'bottom' | 'lower-third' | 'center';

/** Per-act or per-beat mood & grading override used by `colorScript` and `resolveStyleForBeat`. */
export interface StyleBeatOverride {
  mood?: LightMood;
  exposureOffset?: number; // -0.5..+0.5
  fogScale?: number; // 0..2.5
  accent?: string;
  shadowTint?: string;
  highlightTint?: string;
  saturation?: number; // 0..1.6
  contrast?: number; // 0.6..1.5
  vignette?: number; // 0..0.5
  grain?: number; // 0..0.6
}

export interface StyleProfile {
  id: string;
  name: string;
  description: string;
  isBuiltin?: boolean;
  /** Surface / material finish across objects, props, and world. */
  render: {
    finish: FinishMode;
    propStyle: 'clean' | 'match';
    roughnessBias: number; // -0.4 to +0.4 offset
    metalnessBias: number; // -0.4 to +0.4 offset
    toonSteps: number; // 2..6 bands for cel-banded mode
  };
  /** Linework / ink outline parameters. */
  outline: {
    mode: OutlineMode;
    scope: OutlineScope; // controls whether outlines target characters, world, or all meshes
    color: string;
    scale: number; // 0..2.5 multiplier
  };
  /** Lighting mood, tone mapping, and atmosphere. */
  lighting: {
    mood: LightMood;
    toneMapping: ToneMappingMode;
    exposureOffset: number; // -0.5..+0.5
    fogScale: number; // 0..2.5
  };
  /** Shared color grading tokens (override per project or beat as needed). */
  palette: {
    accent: string;
    shadowTint: string;
    highlightTint: string;
    saturation: number; // 0..1.6 CSS preview / post grade
    contrast: number; // 0.6..1.5
  };
  /** Shader response knobs consumed directly by bundled GLSL & Sea modules. */
  shaders: {
    fireStyle: number; // 0 = banded cel-glow, 1 = smooth volumetric
    seaStroke: number; // 0 = smooth water, 1 = stylized comma strokes
    seaWarm: number; // 0 = neutral, 1 = golden low-sun path
  };
  /** Structural medium for characters (NOT a specific character design). */
  characters: {
    medium: CharacterMedium;
    proportions: ProportionPreset;
    faceRender: FaceRenderMode;
    faceFollowsLight: boolean;
    castShadows: boolean;
  };
  /** Structural finish & density guidance for props and world objects. */
  props: {
    materialFeel: PropMaterialFeel;
    detailDensity: DetailDensity;
    bevelSoftness: number; // 0..1
    contactShadow: number; // 0..1
  };
  /** Animation cadence, timing feel, and secondary motion knobs. */
  animation: {
    targetFps: 24 | 30 | 60;
    cadence: AnimationCadence;
    easing: EasingProfile;
    squashStretch: number; // 0..1
    anticipation: number; // 0..1
    cameraDrift: number; // 0..1
    idleMotion: boolean;
  };
  /** Camera framing and composition defaults. */
  camera: {
    aspect: AspectPreset;
    defaultFov: number; // vertical FOV in degrees
    lensKit?: {
      wideFov: number; // wide/establishing vertical FOV
      tightFov: number; // tight/close-up vertical FOV
    };
    showSafeFrame: boolean;
    transitionFeel: TransitionFeel;
  };
  /** Post-processing & caption overlay defaults. */
  post: {
    grain: number; // 0..0.6
    vignette: number; // 0..0.5
    captions: CaptionMode;
    captionStyle?: CaptionStyle;
  };
  /** Optional keyed per-act or per-beat overrides resolved via `resolveStyleForBeat()`. */
  colorScript?: Record<string, StyleBeatOverride>;
}

/**
 * Default built-in starter preset: flat 2D card characters inside a painted 3D world.
 */
export const BUILTIN_STYLES: StyleProfile[] = [
  {
    id: 'cartoon-shorts',
    name: 'Cartoon Shorts',
    description:
      'Flat 2D card characters in a detailed painted 3D world — 9:16 vertical, 30 fps, wide 87.7° FOV, plum ink outlines on characters only, neutral tone mapping, sharp output, word-by-word captions.',
    isBuiltin: true,
    render: {
      finish: 'as-authored',
      propStyle: 'match',
      roughnessBias: 0.0,
      metalnessBias: -0.1,
      toonSteps: 3,
    },
    outline: {
      mode: 'inverted-hull',
      scope: 'characters',
      color: '#3b2235',
      scale: 1.5,
    },
    lighting: {
      mood: 'GoldenHour',
      toneMapping: 'Neutral',
      exposureOffset: 0.0,
      fogScale: 1.0,
    },
    palette: {
      accent: '#f59e0b',
      shadowTint: '#2c2d3e',
      highlightTint: '#fff7e8',
      saturation: 1.12,
      contrast: 1.06,
    },
    shaders: {
      fireStyle: 0.1,
      seaStroke: 1.0,
      seaWarm: 0.75,
    },
    characters: {
      medium: '2d-card-billboard',
      proportions: 'stylized',
      faceRender: 'canvas-painted',
      faceFollowsLight: true,
      castShadows: true,
    },
    props: {
      materialFeel: 'matte-painted',
      detailDensity: 'hero-dense',
      bevelSoftness: 0.45,
      contactShadow: 0.8,
    },
    animation: {
      targetFps: 30,
      cadence: 'on-ones',
      easing: 'snappy',
      squashStretch: 0.0,
      anticipation: 0.65,
      cameraDrift: 0.4,
      idleMotion: false,
    },
    camera: {
      aspect: '9:16',
      defaultFov: 87.7,
      lensKit: { wideFov: 100, tightFov: 74 },
      showSafeFrame: true,
      transitionFeel: 'cut',
    },
    post: {
      grain: 0.0,
      vignette: 0.05,
      captions: 'word-by-word',
      captionStyle: 'lower-third',
    },
  },
];

const FINISH_MODES: readonly FinishMode[] = ['as-authored', 'cel-banded', 'pbr', 'clay-matte', 'wireframe'];
const OUTLINE_MODES: readonly OutlineMode[] = ['none', 'inverted-hull', 'crease-edge', 'both'];
const OUTLINE_SCOPES: readonly OutlineScope[] = ['characters', 'world', 'all'];
const TONE_MAPPINGS: readonly ToneMappingMode[] = ['ACESFilmic', 'Neutral', 'Linear', 'None'];
const CHARACTER_MEDIUMS: readonly CharacterMedium[] = [
  '2d-card-billboard',
  '3d-stylized-mesh',
  '3d-realistic-rig',
  'voxel-blocky',
  'silhouette-cutout',
];
const PROPORTION_PRESETS: readonly ProportionPreset[] = ['realistic', 'stylized', 'compact', 'elongated', 'custom'];
const FACE_RENDER_MODES: readonly FaceRenderMode[] = ['canvas-painted', 'mesh-sculpted', 'textured-atlas', 'none'];
const PROP_FEELS: readonly PropMaterialFeel[] = ['matte-painted', 'satin-toy', 'pbr-weathered', 'glossy-clean'];
const DETAIL_DENSITIES: readonly DetailDensity[] = ['minimal', 'balanced', 'hero-dense'];
const TARGET_FPS_VALUES: readonly (24 | 30 | 60)[] = [24, 30, 60];
const CADENCE_VALUES: readonly AnimationCadence[] = ['on-ones', 'on-twos', 'on-threes'];
const EASING_VALUES: readonly EasingProfile[] = ['linear', 'snappy', 'bouncy-overshoot', 'smooth-cinematic', 'stepped'];
const ASPECT_VALUES: readonly AspectPreset[] = ['16:9', '9:16', '1:1'];
const TRANSITION_VALUES: readonly TransitionFeel[] = ['cut', 'crossfade', 'whip', 'match'];
const CAPTION_MODES: readonly CaptionMode[] = ['none', 'clean-subtitles', 'word-by-word'];
const CAPTION_STYLES: readonly CaptionStyle[] = ['bottom', 'lower-third', 'center'];

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function clamp(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.max(min, Math.min(max, n));
}

function pickEnum<T extends string | number>(val: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(val as T) ? (val as T) : fallback;
}

function pickHex(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_COLOR_RE.test(val.trim()) ? val.trim() : fallback;
}

function isLightMood(value: unknown): value is LightMood {
  return typeof value === 'string' && (LIGHT_MOODS as readonly string[]).includes(value);
}

export function cloneStyleProfile(profile: StyleProfile): StyleProfile {
  return JSON.parse(JSON.stringify(profile)) as StyleProfile;
}

export function createCustomStyleFrom(base: StyleProfile, name: string, id?: string): StyleProfile {
  const copy = cloneStyleProfile(base);
  const slug =
    id ??
    `${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'custom'}-${Date.now().toString(36).slice(-4)}`;
  return {
    ...copy,
    id: slug,
    name: name.trim() || 'Custom Style',
    description: `Customized from ${base.name}.`,
    isBuiltin: false,
  };
}

/**
 * Safely hydrates partial or older persisted StyleProfile JSON onto a valid baseline,
 * clamping numeric knobs and dropping invalid enum values so schema updates never crash.
 */
export function normalizeStyleProfile(raw: unknown, fallback?: StyleProfile): StyleProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, any>;
  if (typeof obj.id !== 'string' || !obj.id.trim()) return null;

  const base = cloneStyleProfile(
    fallback ?? BUILTIN_STYLES.find((b) => b.id === obj.id) ?? BUILTIN_STYLES[0],
  );
  const render = obj.render ?? {};
  const outline = obj.outline ?? {};
  const lighting = obj.lighting ?? {};
  const palette = obj.palette ?? {};
  const shaders = obj.shaders ?? {};
  const characters = obj.characters ?? {};
  const props = obj.props ?? {};
  const animation = obj.animation ?? {};
  const camera = obj.camera ?? {};
  const post = obj.post ?? {};

  const lensKit =
    camera.lensKit && typeof camera.lensKit === 'object'
      ? {
          wideFov: clamp(camera.lensKit.wideFov, 15, 130, base.camera.lensKit?.wideFov ?? 100),
          tightFov: clamp(camera.lensKit.tightFov, 10, 120, base.camera.lensKit?.tightFov ?? 74),
        }
      : base.camera.lensKit;

  let colorScript: Record<string, StyleBeatOverride> | undefined = base.colorScript;
  if (obj.colorScript && typeof obj.colorScript === 'object') {
    colorScript = {};
    for (const [key, entry] of Object.entries(obj.colorScript)) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, any>;
      const clean: StyleBeatOverride = {};
      if (isLightMood(e.mood)) clean.mood = e.mood;
      if (typeof e.exposureOffset === 'number') clean.exposureOffset = clamp(e.exposureOffset, -0.5, 0.5, 0);
      if (typeof e.fogScale === 'number') clean.fogScale = clamp(e.fogScale, 0, 2.5, 1);
      if (typeof e.accent === 'string' && HEX_COLOR_RE.test(e.accent.trim())) clean.accent = e.accent.trim();
      if (typeof e.shadowTint === 'string' && HEX_COLOR_RE.test(e.shadowTint.trim())) {
        clean.shadowTint = e.shadowTint.trim();
      }
      if (typeof e.highlightTint === 'string' && HEX_COLOR_RE.test(e.highlightTint.trim())) {
        clean.highlightTint = e.highlightTint.trim();
      }
      if (typeof e.saturation === 'number') clean.saturation = clamp(e.saturation, 0, 1.6, base.palette.saturation);
      if (typeof e.contrast === 'number') clean.contrast = clamp(e.contrast, 0.6, 1.5, base.palette.contrast);
      if (typeof e.vignette === 'number') clean.vignette = clamp(e.vignette, 0, 0.5, base.post.vignette);
      if (typeof e.grain === 'number') clean.grain = clamp(e.grain, 0, 0.6, base.post.grain);
      colorScript[key] = clean;
    }
  }

  return {
    id: obj.id.trim(),
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : base.name,
    description: typeof obj.description === 'string' ? obj.description : base.description,
    isBuiltin: typeof obj.isBuiltin === 'boolean' ? obj.isBuiltin : base.isBuiltin,
    render: {
      finish: pickEnum(render.finish, FINISH_MODES, base.render.finish),
      propStyle: pickEnum(render.propStyle, ['clean', 'match'] as const, base.render.propStyle),
      roughnessBias: clamp(render.roughnessBias, -0.4, 0.4, base.render.roughnessBias),
      metalnessBias: clamp(render.metalnessBias, -0.4, 0.4, base.render.metalnessBias),
      toonSteps: Math.round(clamp(render.toonSteps, 2, 6, base.render.toonSteps)),
    },
    outline: {
      mode: pickEnum(outline.mode, OUTLINE_MODES, base.outline.mode),
      scope: pickEnum(outline.scope, OUTLINE_SCOPES, base.outline.scope),
      color: pickHex(outline.color, base.outline.color),
      scale: clamp(outline.scale, 0, 2.5, base.outline.scale),
    },
    lighting: {
      mood: pickEnum(lighting.mood, LIGHT_MOODS, base.lighting.mood),
      toneMapping: pickEnum(lighting.toneMapping, TONE_MAPPINGS, base.lighting.toneMapping),
      exposureOffset: clamp(lighting.exposureOffset, -0.5, 0.5, base.lighting.exposureOffset),
      fogScale: clamp(lighting.fogScale, 0, 2.5, base.lighting.fogScale),
    },
    palette: {
      accent: pickHex(palette.accent, base.palette.accent),
      shadowTint: pickHex(palette.shadowTint, base.palette.shadowTint),
      highlightTint: pickHex(palette.highlightTint, base.palette.highlightTint),
      saturation: clamp(palette.saturation, 0, 1.6, base.palette.saturation),
      contrast: clamp(palette.contrast, 0.6, 1.5, base.palette.contrast),
    },
    shaders: {
      fireStyle: clamp(shaders.fireStyle, 0, 1, base.shaders.fireStyle),
      seaStroke: clamp(shaders.seaStroke, 0, 1, base.shaders.seaStroke),
      seaWarm: clamp(shaders.seaWarm, 0, 1, base.shaders.seaWarm),
    },
    characters: {
      medium: pickEnum(characters.medium, CHARACTER_MEDIUMS, base.characters.medium),
      proportions: pickEnum(characters.proportions, PROPORTION_PRESETS, base.characters.proportions),
      faceRender: pickEnum(characters.faceRender, FACE_RENDER_MODES, base.characters.faceRender),
      faceFollowsLight:
        typeof characters.faceFollowsLight === 'boolean'
          ? characters.faceFollowsLight
          : base.characters.faceFollowsLight,
      castShadows: typeof characters.castShadows === 'boolean' ? characters.castShadows : base.characters.castShadows,
    },
    props: {
      materialFeel: pickEnum(props.materialFeel, PROP_FEELS, base.props.materialFeel),
      detailDensity: pickEnum(props.detailDensity, DETAIL_DENSITIES, base.props.detailDensity),
      bevelSoftness: clamp(props.bevelSoftness, 0, 1, base.props.bevelSoftness),
      contactShadow: clamp(props.contactShadow, 0, 1, base.props.contactShadow),
    },
    animation: {
      targetFps: pickEnum(animation.targetFps, TARGET_FPS_VALUES, base.animation.targetFps),
      cadence: pickEnum(animation.cadence, CADENCE_VALUES, base.animation.cadence),
      easing: pickEnum(animation.easing, EASING_VALUES, base.animation.easing),
      squashStretch: clamp(animation.squashStretch, 0, 1, base.animation.squashStretch),
      anticipation: clamp(animation.anticipation, 0, 1, base.animation.anticipation),
      cameraDrift: clamp(animation.cameraDrift, 0, 1, base.animation.cameraDrift),
      idleMotion: typeof animation.idleMotion === 'boolean' ? animation.idleMotion : base.animation.idleMotion,
    },
    camera: {
      aspect: pickEnum(camera.aspect, ASPECT_VALUES, base.camera.aspect),
      defaultFov: clamp(camera.defaultFov, 10, 130, base.camera.defaultFov),
      ...(lensKit ? { lensKit } : {}),
      showSafeFrame: typeof camera.showSafeFrame === 'boolean' ? camera.showSafeFrame : base.camera.showSafeFrame,
      transitionFeel: pickEnum(camera.transitionFeel, TRANSITION_VALUES, base.camera.transitionFeel),
    },
    post: {
      grain: clamp(post.grain, 0, 0.6, base.post.grain),
      vignette: clamp(post.vignette, 0, 0.5, base.post.vignette),
      captions: pickEnum(post.captions, CAPTION_MODES, base.post.captions),
      captionStyle: pickEnum(post.captionStyle, CAPTION_STYLES, base.post.captionStyle ?? 'lower-third'),
    },
    ...(colorScript ? { colorScript } : {}),
  };
}

/** Validates a StyleProfile and returns structured errors and warnings. */
export function validateStyleProfile(profile: StyleProfile): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!profile.id?.trim()) errors.push('StyleProfile.id must be a non-empty string.');
  if (!profile.name?.trim()) errors.push('StyleProfile.name must be a non-empty string.');
  if (!isLightMood(profile.lighting.mood)) {
    errors.push(`Invalid lighting.mood "${profile.lighting.mood}". Expected one of: ${LIGHT_MOODS.join(', ')}.`);
  }
  if (!OUTLINE_SCOPES.includes(profile.outline.scope)) {
    errors.push(`Invalid outline.scope "${profile.outline.scope}".`);
  }
  for (const [label, hex] of [
    ['outline.color', profile.outline.color],
    ['palette.accent', profile.palette.accent],
    ['palette.shadowTint', profile.palette.shadowTint],
    ['palette.highlightTint', profile.palette.highlightTint],
  ] as const) {
    if (!HEX_COLOR_RE.test(hex)) errors.push(`Invalid hex color for ${label}: "${hex}".`);
  }
  if (profile.camera.defaultFov < 10 || profile.camera.defaultFov > 130) {
    warnings.push(`camera.defaultFov (${profile.camera.defaultFov}) is outside typical 10°–130° range.`);
  }
  if (profile.camera.lensKit && profile.camera.lensKit.tightFov >= profile.camera.lensKit.wideFov) {
    warnings.push('camera.lensKit.tightFov should be smaller than wideFov.');
  }
  if (profile.colorScript) {
    for (const [key, ov] of Object.entries(profile.colorScript)) {
      if (ov.mood !== undefined && !isLightMood(ov.mood)) {
        errors.push(`colorScript.${key}.mood "${ov.mood}" is not a valid LightMood.`);
      }
      for (const field of ['accent', 'shadowTint', 'highlightTint'] as const) {
        if (ov[field] !== undefined && !HEX_COLOR_RE.test(ov[field]!)) {
          errors.push(`colorScript.${key}.${field} "${ov[field]}" is not a valid hex color.`);
        }
      }
    }
  }
  return { errors, warnings };
}

/**
 * Resolves a per-beat or per-act StyleProfile by applying `base.colorScript[beatIdOrMood]`
 * when present, or directly overriding `lighting.mood` when passed a valid `LightMood`.
 */
export function resolveStyleForBeat(base: StyleProfile, beatIdOrMood?: string | null): StyleProfile {
  const next = cloneStyleProfile(base);
  if (!beatIdOrMood) return next;

  const ov = base.colorScript?.[beatIdOrMood];
  if (ov) {
    if (ov.mood && isLightMood(ov.mood)) next.lighting.mood = ov.mood;
    if (ov.exposureOffset !== undefined) {
      next.lighting.exposureOffset = clamp(ov.exposureOffset, -0.5, 0.5, next.lighting.exposureOffset);
    }
    if (ov.fogScale !== undefined) {
      next.lighting.fogScale = clamp(ov.fogScale, 0, 2.5, next.lighting.fogScale);
    }
    if (ov.accent) next.palette.accent = pickHex(ov.accent, next.palette.accent);
    if (ov.shadowTint) next.palette.shadowTint = pickHex(ov.shadowTint, next.palette.shadowTint);
    if (ov.highlightTint) next.palette.highlightTint = pickHex(ov.highlightTint, next.palette.highlightTint);
    if (ov.saturation !== undefined) {
      next.palette.saturation = clamp(ov.saturation, 0, 1.6, next.palette.saturation);
    }
    if (ov.contrast !== undefined) {
      next.palette.contrast = clamp(ov.contrast, 0.6, 1.5, next.palette.contrast);
    }
    if (ov.vignette !== undefined) next.post.vignette = clamp(ov.vignette, 0, 0.5, next.post.vignette);
    if (ov.grain !== undefined) next.post.grain = clamp(ov.grain, 0, 0.6, next.post.grain);
    return next;
  }

  if (isLightMood(beatIdOrMood)) {
    next.lighting.mood = beatIdOrMood;
  }
  return next;
}

/**
 * Evaluates a normalized progress value `t` (clamped to `[0, 1]`) using the active `EasingProfile`.
 * Zero-dependency deterministic helper usable in Three.js scenes, Studio, and Remotion.
 */
export function evaluateEasing(t: number, easing: EasingProfile): number {
  const x = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  if (x === 0 || x === 1) return x;
  switch (easing) {
    case 'snappy':
      return 1 - Math.pow(1 - x, 3);
    case 'bouncy-overshoot': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case 'smooth-cinematic':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'stepped':
      return Math.floor(x * 4) / 4;
    case 'linear':
    default:
      return x;
  }
}

/**
 * Builds a CSS `filter` string for grading previews and DOM compositing.
 * Leave `includeExposure` false when Three.js `renderer.toneMappingExposure` already applies `exposureOffset`.
 */
export function getCssGradeFilter(
  style: Pick<StyleProfile, 'palette' | 'lighting'>,
  options?: { includeExposure?: boolean },
): string {
  const parts = [
    `saturate(${style.palette.saturation})`,
    `contrast(${style.palette.contrast})`,
  ];
  if (options?.includeExposure && Math.abs(style.lighting.exposureOffset) > 0.001) {
    const brightness = Math.max(0.5, Math.min(2.0, Math.pow(2, style.lighting.exposureOffset)));
    parts.push(`brightness(${brightness.toFixed(3)})`);
  }
  return parts.join(' ');
}

/**
 * Quantizes continuous time `t` (seconds) to match animation cadence
 * (`on-ones` = every frame, `on-twos` = half rate, `on-threes` = third rate).
 * Uses a `+1e-6` epsilon so floating-point values like `28.999999999999996` never drop a frame.
 */
export function stepTimeByCadence(t: number, fps: number, cadence: AnimationCadence): number {
  const stepFrames = cadence === 'on-twos' ? 2 : cadence === 'on-threes' ? 3 : 1;
  if (stepFrames <= 1) return t;
  const safeFps = Math.max(1, fps);
  const frameIndex = Math.floor(t * safeFps + 1e-6);
  const heldFrame = Math.floor(frameIndex / stepFrames) * stepFrames;
  return heldFrame / safeFps;
}

export function getAspectDimensions(aspect: AspectPreset): { width: number; height: number } {
  switch (aspect) {
    case '9:16':
      return { width: 1080, height: 1920 };
    case '1:1':
      return { width: 1080, height: 1080 };
    default:
      return { width: 1920, height: 1080 };
  }
}

export function serializeStyleAsJson(profile: StyleProfile): string {
  const { isBuiltin: _omit, ...clean } = profile;
  return JSON.stringify(clean, null, 2);
}

/**
 * Serializes a StyleProfile as an `activeStyle.ts` module ready for Remotion.
 * Defaults `importPath` to `'../../src/style/styleProfile'` to match `assets/remotion/Root.tsx`.
 */
export function serializeStyleAsTs(
  profile: StyleProfile,
  importPath = '../../src/style/styleProfile',
): string {
  return `import type { StyleProfile } from '${importPath}';\n\nexport const ACTIVE_STYLE: StyleProfile = ${serializeStyleAsJson(profile)};\n`;
}
