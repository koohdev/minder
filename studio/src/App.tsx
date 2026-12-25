import { useEffect, useMemo, useRef, useState } from 'react';
import {
  RiAddLine,
  RiAlertLine,
  RiArrowDownSLine,
  RiBox3Line,
  RiBrushLine,
  RiCameraLine,
  RiCheckLine,
  RiCropLine,
  RiDeleteBinLine,
  RiDownloadLine,
  RiFileCopyLine,
  RiFilmLine,
  RiGlobalLine,
  RiGridLine,
  RiLayoutLeftLine,
  RiLayoutRightLine,
  RiPaletteLine,
  RiPauseLine,
  RiPlayLine,
  RiRestartLine,
  RiRunLine,
  RiSkipBackLine,
  RiSkipForwardLine,
  RiSparklingLine,
  RiSunLine,
  RiUploadLine,
  RiUserSmileLine,
  RiVolumeUpLine,
} from '@remixicon/react';
import { cx } from '@/utils/cx';
import { Button } from '@/components/base/buttons/button';
import { SearchField } from '@/components/base/search-field/search-field';
import { Slider } from '@/components/base/slider/slider';
import { Switch } from '@/components/base/switch/switch';
import { ThreeViewport, type ViewportInspectHandle, type ViewportMetrics } from './ThreeViewport';
import { RegionAnnotatorOverlay } from './RegionAnnotatorOverlay';
import { VideoEditorViewport, type SelectionRef, type VideoEditorHandle } from './editor/VideoEditorViewport';
import { TimelineDock } from './editor/TimelineDock';
import { EditorInspector } from './editor/EditorInspector';
import { RenderModal } from './editor/RenderModal';
import {
  CHARACTER_PRESETS,
  cloneSpec,
  computeShotRanges,
  createDefaultProject,
  EDITOR_PROP_CATALOG,
  getActiveShotAtTime,
  getPresetById,
  normalizeProject,
  type EditorPropKind,
  type SceneActorInstance,
  type ScenePropInstance,
  type ShotAnnotation,
  type ShotConfig,
  type StudioProject,
} from './editor/projectSchema';
import {
  formatAiIssueReport,
  getDefaultSourceFile,
  type NormRect,
  type RegionAnnotation,
  type ReportContext,
} from './regionInspect';
import {
  auditCatalog,
  CAM_PRESETS,
  CHARACTER_ITEMS,
  EXPRESSIONS,
  HAND_PROPS,
  LIGHT_MOODS,
  MOVE_NAMES,
  OBJECT_ITEMS,
  SFX_ITEMS,
  VISEMES,
  WORLD_ITEMS,
  type TabKey,
} from './catalog';
import {
  normalizeStyleProfile,
  serializeStyleAsJson,
  serializeStyleAsTs,
  validateStyleProfile,
  type AnimationCadence,
  type AspectPreset,
  type CaptionMode,
  type CaptionStyle,
  type CharacterMedium,
  type DetailDensity,
  type EasingProfile,
  type FaceRenderMode,
  type FinishMode,
  type OutlineMode,
  type OutlineScope,
  type PropMaterialFeel,
  type ProportionPreset,
  type StyleProfile,
  type ToneMappingMode,
  type TransitionFeel,
} from './styleProfile';
import {
  duplicateStyle,
  loadStyleStore,
  resetBuiltinOrDelete,
  saveStyleStore,
} from './styleStore';

const PILL_BASE =
  'border-0 outline-none ring-0 cursor-pointer transition-all duration-150 ease-out active:scale-[0.98] rounded-lg h-7 px-2 inline-flex items-center justify-center text-[11px] font-medium';

function CollapsibleCard({
  title,
  icon: Icon,
  badge,
  defaultOpen = true,
  children,
}: {
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="flex flex-col rounded-[8px] bg-background-secondary-default p-3 gap-2.5 shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center justify-between gap-2 w-full border-0 outline-none ring-0 bg-transparent cursor-pointer text-left"
      >
        <span className="flex items-center gap-2 min-w-0">
          {Icon && <Icon className="size-4 text-text-secondary shrink-0" />}
          <span className="text-caption-1-semibold text-text-primary truncate">{title}</span>
          {badge && (
            <span className="rounded bg-background-primary-default px-1.5 py-0.5 text-[10px] font-medium text-text-secondary shrink-0">
              {badge}
            </span>
          )}
        </span>
        <RiArrowDownSLine
          className={cx(
            'size-4 text-text-secondary shrink-0 transition-transform duration-150 ease-out',
            !open && '-rotate-90',
          )}
        />
      </button>
      {open && <div className="flex flex-col gap-2.5">{children}</div>}
    </section>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-[11px] font-medium text-text-secondary">{children}</span>;
}

function PillChoice<T extends string | number>({
  label,
  value,
  options,
  cols = 2,
  onChange,
}: {
  label?: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  cols?: number;
  onChange: (next: T) => void;
}) {
  const gridCls = cols === 4 ? 'grid-cols-4' : cols === 3 ? 'grid-cols-3' : 'grid-cols-2';
  return (
    <div className="flex flex-col gap-1">
      {label && <FieldLabel>{label}</FieldLabel>}
      <div className={cx('grid gap-1', gridCls)}>
        {options.map((opt) => (
          <button
            key={String(opt.id)}
            type="button"
            onClick={() => onChange(opt.id)}
            className={cx(
              PILL_BASE,
              'truncate',
              value === opt.id
                ? 'bg-background-primary-hover text-text-primary'
                : 'bg-background-primary-default text-text-secondary hover:text-text-primary',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ColorSwatchField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 rounded-lg bg-background-primary-default px-2 h-7 cursor-pointer">
      <span className="text-[11px] text-text-secondary truncate">{label}</span>
      <span className="flex items-center gap-1.5 shrink-0">
        <span className="text-[10px] font-mono text-text-secondary uppercase">{value}</span>
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#888888'}
          onChange={(e) => onChange(e.target.value)}
          className="size-4 border-0 outline-none ring-0 p-0 bg-transparent cursor-pointer rounded-full overflow-hidden"
        />
      </span>
    </label>
  );
}

const TABS: Array<{ id: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'editor', label: 'Editor', icon: RiFilmLine },
  { id: 'objects', label: 'Objects', icon: RiBox3Line },
  { id: 'worlds', label: 'Worlds', icon: RiGlobalLine },
  { id: 'characters', label: 'Cast', icon: RiUserSmileLine },
  { id: 'audio', label: 'SFX', icon: RiVolumeUpLine },
];

const FINISH_OPTIONS: Array<{ id: FinishMode; label: string }> = [
  { id: 'as-authored', label: 'Authored' },
  { id: 'cel-banded', label: 'Cel Banded' },
  { id: 'pbr', label: 'PBR' },
  { id: 'clay-matte', label: 'Clay Matte' },
  { id: 'wireframe', label: 'Wireframe' },
];

const OUTLINE_OPTIONS: Array<{ id: OutlineMode; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'inverted-hull', label: 'Hull' },
  { id: 'crease-edge', label: 'Crease' },
  { id: 'both', label: 'Both' },
];

const OUTLINE_SCOPE_OPTIONS: Array<{ id: OutlineScope; label: string }> = [
  { id: 'characters', label: 'Cast Only' },
  { id: 'world', label: 'World' },
  { id: 'all', label: 'All' },
];

const TONE_OPTIONS: Array<{ id: ToneMappingMode; label: string }> = [
  { id: 'ACESFilmic', label: 'ACES' },
  { id: 'Neutral', label: 'Neutral' },
  { id: 'Linear', label: 'Linear' },
  { id: 'None', label: 'None' },
];

const CHAR_MEDIUM_OPTIONS: Array<{ id: CharacterMedium; label: string }> = [
  { id: '2d-card-billboard', label: '2D Card' },
  { id: '3d-stylized-mesh', label: '3D Stylized' },
  { id: '3d-realistic-rig', label: '3D Rig' },
  { id: 'voxel-blocky', label: 'Voxel' },
  { id: 'silhouette-cutout', label: 'Silhouette' },
];

const PROPORTION_OPTIONS: Array<{ id: ProportionPreset; label: string }> = [
  { id: 'realistic', label: 'Realistic' },
  { id: 'stylized', label: 'Stylized' },
  { id: 'compact', label: 'Compact' },
  { id: 'elongated', label: 'Elongated' },
];

const FACE_OPTIONS: Array<{ id: FaceRenderMode; label: string }> = [
  { id: 'canvas-painted', label: 'Painted 2D' },
  { id: 'mesh-sculpted', label: 'Sculpted' },
  { id: 'textured-atlas', label: 'Atlas' },
  { id: 'none', label: 'None' },
];

const PROP_FEEL_OPTIONS: Array<{ id: PropMaterialFeel; label: string }> = [
  { id: 'matte-painted', label: 'Matte Paint' },
  { id: 'satin-toy', label: 'Satin' },
  { id: 'pbr-weathered', label: 'Weathered' },
  { id: 'glossy-clean', label: 'Glossy' },
];

const DENSITY_OPTIONS: Array<{ id: DetailDensity; label: string }> = [
  { id: 'minimal', label: 'Minimal' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'hero-dense', label: 'Hero Dense' },
];

const FPS_OPTIONS: Array<{ id: 24 | 30 | 60; label: string }> = [
  { id: 24, label: '24 fps' },
  { id: 30, label: '30 fps' },
  { id: 60, label: '60 fps' },
];

const CADENCE_OPTIONS: Array<{ id: AnimationCadence; label: string }> = [
  { id: 'on-ones', label: 'On 1s' },
  { id: 'on-twos', label: 'On 2s' },
  { id: 'on-threes', label: 'On 3s' },
];

const EASING_OPTIONS: Array<{ id: EasingProfile; label: string }> = [
  { id: 'linear', label: 'Linear' },
  { id: 'snappy', label: 'Snappy' },
  { id: 'bouncy-overshoot', label: 'Bouncy' },
  { id: 'smooth-cinematic', label: 'Smooth' },
  { id: 'stepped', label: 'Stepped' },
];

const ASPECT_OPTIONS: Array<{ id: AspectPreset; label: string }> = [
  { id: '16:9', label: '16:9' },
  { id: '9:16', label: '9:16' },
  { id: '1:1', label: '1:1' },
];

const TRANSITION_OPTIONS: Array<{ id: TransitionFeel; label: string }> = [
  { id: 'cut', label: 'Cut' },
  { id: 'crossfade', label: 'Fade' },
  { id: 'whip', label: 'Whip' },
  { id: 'match', label: 'Match' },
];

const CAPTION_OPTIONS: Array<{ id: CaptionMode; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'clean-subtitles', label: 'Clean' },
  { id: 'word-by-word', label: 'Word Sync' },
];

const CAPTION_STYLE_OPTIONS: Array<{ id: CaptionStyle; label: string }> = [
  { id: 'bottom', label: 'Bottom' },
  { id: 'lower-third', label: 'Lower 3rd' },
  { id: 'center', label: 'Center' },
];

const SPEED_OPTIONS: Array<{ id: number; label: string }> = [
  { id: 0.5, label: '0.5x' },
  { id: 1, label: '1x' },
  { id: 2, label: '2x' },
];

const OUTLINE_SWATCHES = ['#3b2235', '#1b1d24', '#000000', '#38bdf8', '#f59e0b', '#e2e8f0'];

const REMOTION_IMPORT_PATH = '../../src/style/styleProfile';
const LOCAL_IMPORT_PATH = './styleProfile';
const SCRUB_MAX_SEC = 10;

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function App() {
  const viewportRef = useRef<ViewportInspectHandle | null>(null);
  const editorRef = useRef<VideoEditorHandle | null>(null);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initialStore = useMemo(() => loadStyleStore(), []);

  // Disk-backed Video Editor project state + Undo/Redo history
  const [project, setProject] = useState<StudioProject>(() => createDefaultProject());
  const [projectLoaded, setProjectLoaded] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const undoStackRef = useRef<StudioProject[]>([]);
  const redoStackRef = useRef<StudioProject[]>([]);
  const [historyTick, setHistoryTick] = useState(0);
  const [editorTimeSec, setEditorTimeSec] = useState(0);
  const [editorLooping, setEditorLooping] = useState(true);
  const [editorFreeCam, setEditorFreeCam] = useState(false);
  const [editorSelection, setEditorSelection] = useState<SelectionRef | null>({ type: 'actor', uid: 'actor_pip' });
  const [renderModalOpen, setRenderModalOpen] = useState(false);
  const [addPropKind, setAddPropKind] = useState<EditorPropKind>('prop_treasure_chest');
  const [editorMetrics, setEditorMetrics] = useState<{
    triangles: number;
    meshes: number;
    drawCalls?: number;
    shotTitle: string;
    mood: string;
  }>({ triangles: 0, meshes: 0, shotTitle: '', mood: 'GoldenHour' });

  // Load saved project from disk on mount (survives reloads, Vite restarts, and HMR!)
  useEffect(() => {
    let cancelled = false;
    fetch('/api/project')
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const hydrated = data?.exists ? normalizeProject(data.project) : null;
        if (hydrated) {
          setProject(hydrated);
        }
        setProjectLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setProjectLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-save project atomically to studio/project.json on every edit (debounced 250ms)
  useEffect(() => {
    if (!projectLoaded) return;
    setSaveStatus('saving');
    const timer = window.setTimeout(() => {
      fetch('/api/project', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...project, updatedAt: new Date().toISOString() }),
      })
        .then((r) => setSaveStatus(r.ok ? 'saved' : 'error'))
        .catch(() => setSaveStatus('error'));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [project, projectLoaded]);

  const mutateProject = (updater: (prev: StudioProject) => StudioProject, pushHistory = true) => {
    setProject((prev) => {
      const next = updater(prev);
      if (pushHistory && next !== prev) {
        undoStackRef.current.push(prev);
        if (undoStackRef.current.length > 40) undoStackRef.current.shift();
        redoStackRef.current = [];
        setHistoryTick((n) => n + 1);
      }
      return next;
    });
  };

  const handleUndo = () => {
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    redoStackRef.current.push(project);
    setProject(prev);
    setHistoryTick((n) => n + 1);
  };

  const handleRedo = () => {
    const next = redoStackRef.current.pop();
    if (!next) return;
    undoStackRef.current.push(project);
    setProject(next);
    setHistoryTick((n) => n + 1);
  };

  const [styles, setStyles] = useState<StyleProfile[]>(initialStore.styles);
  const [activeStyleId, setActiveStyleId] = useState<string>(initialStore.activeId);
  const [creatingStyle, setCreatingStyle] = useState(false);
  const [newStyleName, setNewStyleName] = useState('');
  const [tsImportPath, setTsImportPath] = useState<string>(REMOTION_IMPORT_PATH);
  const [copiedStyle, setCopiedStyle] = useState<'json' | 'ts' | 'err' | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const activeStyle = useMemo(
    () => styles.find((s) => s.id === activeStyleId) ?? styles[0],
    [styles, activeStyleId],
  );

  useEffect(() => {
    saveStyleStore(styles, activeStyleId);
  }, [styles, activeStyleId]);

  const updateActiveStyle = (updater: (prev: StyleProfile) => StyleProfile) => {
    setStyles((prev) => prev.map((s) => (s.id === activeStyleId ? updater(s) : s)));
  };

  const [tab, setTab] = useState<TabKey>('editor');
  const [selectedByTab, setSelectedByTab] = useState<Record<TabKey, string>>({
    editor: 'shot_hook',
    objects: OBJECT_ITEMS[0]?.id ?? '',
    worlds: WORLD_ITEMS[0]?.id ?? '',
    characters: CHARACTER_ITEMS[0]?.id ?? '',
    audio: SFX_ITEMS[0]?.id ?? '',
  });
  const [worldMoodOverride, setWorldMoodOverride] = useState<string | null>(
    WORLD_ITEMS[0]?.mood ?? null,
  );
  const [query, setQuery] = useState('');
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  const [camPreset, setCamPreset] = useState<string>('hero');
  const [camResetTick, setCamResetTick] = useState(0);
  const [playing, setPlaying] = useState<boolean>(true);
  const [animSpeed, setAnimSpeed] = useState<number>(1);
  const [animTime, setAnimTime] = useState<number>(0);
  const [showPlinth, setShowPlinth] = useState<boolean>(true);
  const [propState, setPropState] = useState<Record<string, any>>(
    OBJECT_ITEMS[0]?.statePresets[0]?.state ?? {},
  );
  const [move, setMove] = useState<string>(MOVE_NAMES[0] ?? 'idle');
  const [expression, setExpression] = useState<string>(EXPRESSIONS[0] ?? 'neutral');
  const [viseme, setViseme] = useState<string>(VISEMES[0] ?? 'closed');
  const [rightProp, setRightProp] = useState<string>(HAND_PROPS[0] ?? 'none');
  const [leftProp, setLeftProp] = useState<string>(HAND_PROPS[0] ?? 'none');
  const [emotionTint, setEmotionTint] = useState<number>(0);
  const [lineupMode, setLineupMode] = useState<boolean>(false);
  const [metrics, setMetrics] = useState<ViewportMetrics>({
    triangles: 0,
    meshes: 0,
    materials: 0,
    textures: 0,
  });

  const [annotating, setAnnotating] = useState(false);
  const [annotations, setAnnotations] = useState<RegionAnnotation[]>([]);
  const [copiedReport, setCopiedReport] = useState<'ok' | 'err' | false>(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const nextAnnIdRef = useRef(1);

  const selectedId = selectedByTab[tab] ?? '';

  const catalogIssues = useMemo(() => auditCatalog(), []);
  const styleValidation = useMemo(() => validateStyleProfile(activeStyle), [activeStyle]);
  const totalDiagIssues =
    catalogIssues.length + styleValidation.errors.length + styleValidation.warnings.length;

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const raw =
      tab === 'objects'
        ? OBJECT_ITEMS
        : tab === 'worlds'
          ? WORLD_ITEMS
          : tab === 'characters'
            ? CHARACTER_ITEMS
            : SFX_ITEMS;
    if (!q) return raw;
    return raw.filter((item) => {
      const hay = [
        item.label,
        item.id,
        'collection' in item ? item.collection : '',
        'category' in item ? item.category : '',
        item.desc,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [tab, query]);

  // Editor playback master clock (deterministic frames across all shots!)
  const activeEditorInfo = useMemo(
    () => getActiveShotAtTime(project, editorTimeSec),
    [project, editorTimeSec],
  );
  const activeShot = activeEditorInfo.range.shot;

  useEffect(() => {
    if (tab !== 'editor' || !playing || renderModalOpen) return;
    let raf = 0;
    let last = performance.now();
    let lastEmit = last;
    let acc = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      acc += dt * animSpeed;
      // Throttle React state updates (~12 Hz) so timeline stays smooth without 60fps DOM thrash
      if (now - lastEmit >= 80) {
        const step = acc;
        acc = 0;
        lastEmit = now;
        setEditorTimeSec((cur) => {
          const next = cur + step;
          const { totalSec } = computeShotRanges(project.shots, project.fps);
          if (next >= totalSec) {
            if (editorLooping) return next % Math.max(0.5, totalSec);
            setPlaying(false);
            return Math.max(0, totalSec - 0.001);
          }
          return next;
        });
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [tab, playing, animSpeed, editorLooping, project.shots, project.fps, renderModalOpen]);

  const handleStepEditorFrames = (delta: number) => {
    setPlaying(false);
    setEditorFreeCam(false);
    setEditorTimeSec((cur) => {
      const { totalSec } = computeShotRanges(project.shots, project.fps);
      return Math.max(0, Math.min(Math.max(0, totalSec - 1 / project.fps), cur + delta / project.fps));
    });
  };

  // Global Ctrl+Z / Ctrl+Shift+Z Undo/Redo inside Editor
  useEffect(() => {
    const onUndoKey = (e: KeyboardEvent) => {
      if (tab !== 'editor') return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener('keydown', onUndoKey);
    return () => window.removeEventListener('keydown', onUndoKey);
  }, [tab, project]);

  const activeItem = useMemo(() => {
    if (tab === 'editor') return null;
    if (tab === 'objects') return OBJECT_ITEMS.find((i) => i.id === selectedId) ?? OBJECT_ITEMS[0] ?? null;
    if (tab === 'worlds') return WORLD_ITEMS.find((i) => i.id === selectedId) ?? WORLD_ITEMS[0] ?? null;
    if (tab === 'characters') return CHARACTER_ITEMS.find((i) => i.id === selectedId) ?? CHARACTER_ITEMS[0] ?? null;
    return null;
  }, [tab, selectedId]);

  const selectTab = (next: TabKey) => {
    setTab(next);
    setAnnotations([]);
    if (next === 'worlds') {
      const w = WORLD_ITEMS.find((i) => i.id === selectedByTab.worlds) ?? WORLD_ITEMS[0];
      setWorldMoodOverride(w?.mood ?? null);
    } else {
      setWorldMoodOverride(null);
    }
    if (next === 'objects') {
      const obj = OBJECT_ITEMS.find((o) => o.id === selectedByTab.objects) ?? OBJECT_ITEMS[0];
      setPropState(obj?.statePresets[0]?.state ?? {});
    }
  };

  const selectItem = (id: string) => {
    setSelectedByTab((prev) => ({ ...prev, [tab]: id }));
    setAnnotations([]);
    if (tab === 'objects') {
      const obj = OBJECT_ITEMS.find((o) => o.id === id);
      setPropState(obj?.statePresets[0]?.state ?? {});
      setWorldMoodOverride(null);
    } else if (tab === 'worlds') {
      const world = WORLD_ITEMS.find((w) => w.id === id);
      setWorldMoodOverride(world?.mood ?? null);
    } else {
      setWorldMoodOverride(null);
    }
  };

  // Keyboard shortcuts (ignored while typing inside form controls)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (e.code === 'Space' && tab !== 'audio') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (key >= '1' && key <= '6' && tab !== 'audio') {
        const preset = CAM_PRESETS[Number(key) - 1];
        if (preset) setCamPreset(preset.id);
      } else if (key === 'r' && tab !== 'audio') {
        setCamResetTick((n) => n + 1);
      } else if (key === 'i' && tab !== 'audio') {
        setAnnotating((a) => !a);
      } else if (key === 'g' && tab !== 'audio') {
        setShowPlinth((v) => !v);
      } else if (key === 'l' && tab === 'characters') {
        setLineupMode((v) => !v);
      } else if (key === '/' ) {
        e.preventDefault();
        setLeftOpen(true);
        window.setTimeout(() => {
          searchWrapRef.current?.querySelector('input')?.focus();
        }, 0);
      } else if ((key === '[' || key === ']') && list.length > 0) {
        const idx = list.findIndex((i) => i.id === selectedId);
        const delta = key === ']' ? 1 : -1;
        const nextIdx = (idx + delta + list.length) % list.length;
        selectItem(list[nextIdx].id);
      } else if (e.key === 'ArrowLeft' && tab !== 'audio') {
        if (tab === 'editor') handleStepEditorFrames(-1);
        else {
          setPlaying(false);
          viewportRef.current?.stepFrames(-1);
        }
      } else if (e.key === 'ArrowRight' && tab !== 'audio') {
        if (tab === 'editor') handleStepEditorFrames(1);
        else {
          setPlaying(false);
          viewportRef.current?.stepFrames(1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tab, list, selectedId]);

  const handleCreateCustomStyle = () => {
    const trimmed = newStyleName.trim();
    if (!trimmed) return;
    const { styles: nextStyles, created } = duplicateStyle(styles, activeStyleId, trimmed);
    setStyles(nextStyles);
    setActiveStyleId(created.id);
    setNewStyleName('');
    setCreatingStyle(false);
  };

  const handleResetOrDeleteStyle = () => {
    const { styles: nextStyles, nextActiveId } = resetBuiltinOrDelete(styles, activeStyleId);
    setStyles(nextStyles);
    setActiveStyleId(nextActiveId);
  };

  const handleCopyStyle = async (fmt: 'json' | 'ts') => {
    const text =
      fmt === 'ts'
        ? serializeStyleAsTs(activeStyle, tsImportPath)
        : serializeStyleAsJson(activeStyle);
    const ok = await copyTextWithFallback(text);
    setCopiedStyle(ok ? fmt : 'err');
    setTimeout(() => setCopiedStyle(null), 1800);
  };

  const handleDownloadStyleTs = () => {
    const text = serializeStyleAsTs(activeStyle, tsImportPath);
    const blob = new Blob([text], { type: 'text/typescript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'activeStyle.ts';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportStyleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const hydrated = normalizeStyleProfile(parsed);
      if (!hydrated) {
        setImportStatus('Invalid style JSON');
        setTimeout(() => setImportStatus(null), 2400);
        return;
      }
      const exists = styles.some((s) => s.id === hydrated.id);
      const next = exists
        ? { ...hydrated, id: `${hydrated.id}-${Date.now().toString(36).slice(-4)}`, isBuiltin: false }
        : { ...hydrated, isBuiltin: false };
      setStyles((prev) => [...prev, next]);
      setActiveStyleId(next.id);
      setImportStatus(`Imported "${next.name}"`);
      setTimeout(() => setImportStatus(null), 2200);
    } catch {
      setImportStatus('Failed to parse JSON');
      setTimeout(() => setImportStatus(null), 2400);
    }
  };

  const handleInspectRegion = (rect: NormRect) =>
    tab === 'editor'
      ? editorRef.current?.inspectRegion(rect) ?? null
      : viewportRef.current?.inspectRegion(rect) ?? null;

  const handleAddAnnotation = (ann: Omit<RegionAnnotation, 'id'>): RegionAnnotation => {
    const id = nextAnnIdRef.current++;
    const created: RegionAnnotation = { ...ann, id };
    if (tab === 'editor') {
      const saved: ShotAnnotation = {
        ...created,
        shotId: activeShot.id,
        frame: activeEditorInfo.globalFrame,
        timeSec: editorTimeSec,
      };
      mutateProject((p) => ({ ...p, annotations: [...p.annotations, saved] }));
    } else {
      setAnnotations((prev) => [...prev, created]);
    }
    return created;
  };

  const handleDeleteAnnotation = (id: number) => {
    if (tab === 'editor') {
      mutateProject((p) => ({ ...p, annotations: p.annotations.filter((a) => a.id !== id) }));
    } else {
      setAnnotations((prev) => prev.filter((a) => a.id !== id));
    }
  };

  const buildReportContext = (): ReportContext | null => {
    if (tab === 'editor') {
      return {
        assetTitle: `${project.title} — ${activeShot.title}`,
        assetId: activeShot.id,
        tab: 'worlds',
        source: 'studio',
        sourceFile: 'studio/project.json',
        cameraPreset: activeShot.cameraMove,
        metrics: {
          triangles: editorMetrics.triangles,
          meshes: editorMetrics.meshes,
          drawCalls: editorMetrics.drawCalls,
          materials: 0,
          textures: 0,
        },
        stateSummary: {
          shotId: activeShot.id,
          frame: activeEditorInfo.globalFrame,
          timeSec: Number(editorTimeSec.toFixed(2)),
          mood: activeShot.mood,
          cameraMove: activeShot.cameraMove,
          vo: activeShot.vo,
          aspect: activeStyle.camera.aspect,
        },
      };
    }
    if (!activeItem) return null;
    return {
      assetTitle: activeItem.label,
      assetId: activeItem.id,
      tab,
      source: 'studio',
      sourceFile: activeItem.file ?? getDefaultSourceFile(activeItem.id, tab),
      cameraPreset: camPreset,
      metrics: {
        minY: metrics.minY,
        triangles: metrics.triangles,
        meshes: metrics.meshes,
        materials: metrics.materials,
        drawCalls: metrics.drawCalls,
        textures: metrics.textures,
      },
      stateSummary: {
        style: activeStyle.id,
        finish: activeStyle.render.finish,
        outlineMode: activeStyle.outline.mode,
        outlineScope: activeStyle.outline.scope,
        outlineScale: activeStyle.outline.scale,
        cadence: activeStyle.animation.cadence,
        mood: worldMoodOverride ?? activeStyle.lighting.mood,
        exposureOffset: activeStyle.lighting.exposureOffset,
        fogScale: activeStyle.lighting.fogScale,
        aspect: activeStyle.camera.aspect,
        playing,
        ...(tab === 'characters'
          ? { move, expression, viseme, rightProp, leftProp, emotionTint, lineupMode }
          : {}),
        ...propState,
      },
    };
  };

  const handleCopySingleAnnotation = async (ann: RegionAnnotation) => {
    const ctx = buildReportContext();
    if (!ctx) return;
    await copyTextWithFallback(formatAiIssueReport(ctx, [ann]));
  };

  const handleCopyReport = async () => {
    const ctx = buildReportContext();
    const listToCopy = tab === 'editor' ? project.annotations : annotations;
    if (!ctx || listToCopy.length === 0) return;
    const ok = await copyTextWithFallback(formatAiIssueReport(ctx, listToCopy));
    setCopiedReport(ok ? 'ok' : 'err');
    setTimeout(() => setCopiedReport(false), 1800);
  };

  // Editor project manipulation helpers
  const updateShot = (shotId: string, updater: (shot: ShotConfig) => ShotConfig) => {
    mutateProject((p) => ({
      ...p,
      shots: p.shots.map((s) => (s.id === shotId ? updater(s) : s)),
    }));
  };

  const handleAddShot = () => {
    const newId = `shot_${Date.now().toString(36)}`;
    const nextIdx = project.shots.length + 1;
    const newShot: ShotConfig = {
      ...cloneSpec(activeShot),
      id: newId,
      title: `${nextIdx}. New Scene`,
      durationMs: 3000,
      vo: 'New beat caption line.',
    };
    mutateProject((p) => ({ ...p, shots: [...p.shots, newShot] }));
  };

  const handleDuplicateShot = (shotId: string) => {
    const srcIdx = project.shots.findIndex((s) => s.id === shotId);
    if (srcIdx < 0) return;
    const copy: ShotConfig = {
      ...cloneSpec(project.shots[srcIdx]),
      id: `shot_${Date.now().toString(36)}`,
      title: `${project.shots[srcIdx].title} (Copy)`,
    };
    mutateProject((p) => {
      const next = [...p.shots];
      next.splice(srcIdx + 1, 0, copy);
      return { ...p, shots: next };
    });
  };

  const handleSplitShot = () => {
    const { range, localTimeSec } = activeEditorInfo;
    const minSplit = 0.6;
    if (range.durationSec < minSplit * 2) return;
    const splitSec = Math.max(minSplit, Math.min(range.durationSec - minSplit, localTimeSec));
    const leftMs = Math.round(splitSec * 1000);
    const rightMs = range.shot.durationMs - leftMs;
    const rightShot: ShotConfig = {
      ...cloneSpec(range.shot),
      id: `shot_${Date.now().toString(36)}`,
      title: `${range.shot.title} B`,
      durationMs: rightMs,
    };
    mutateProject((p) => {
      const idx = p.shots.findIndex((s) => s.id === range.shot.id);
      if (idx < 0) return p;
      const next = [...p.shots];
      next[idx] = { ...next[idx], durationMs: leftMs };
      next.splice(idx + 1, 0, rightShot);
      return { ...p, shots: next };
    });
  };

  const handleDeleteShot = (shotId: string) => {
    if (project.shots.length <= 1) return;
    mutateProject((p) => ({ ...p, shots: p.shots.filter((s) => s.id !== shotId) }));
    setEditorTimeSec(0);
  };

  const handleAddActor = () => {
    const preset = CHARACTER_PRESETS[project.actors.length % CHARACTER_PRESETS.length];
    const uid = `actor_${Date.now().toString(36)}`;
    const newActor: SceneActorInstance = {
      uid,
      presetId: preset.id,
      spec: cloneSpec(preset),
      pos: [Number(((project.actors.length % 3) - 1) * 1.1), 0.75, 2.5],
      rotY: 0,
      scale: 1.0,
      snapToGround: true,
      defaultMove: 'idle',
      defaultExpression: preset.face.defaultExpression as any,
      defaultViseme: 'closed',
    };
    mutateProject((p) => ({ ...p, actors: [...p.actors, newActor] }));
    setEditorSelection({ type: 'actor', uid });
  };

  const handleAddProp = () => {
    const meta = EDITOR_PROP_CATALOG.find((c) => c.kind === addPropKind) ?? EDITOR_PROP_CATALOG[0];
    const uid = `eprop_${Date.now().toString(36)}`;
    const newProp: ScenePropInstance = {
      uid,
      label: meta.label,
      kind: meta.kind,
      pos: [0.4, 0.75, 2.8],
      rotY: 0,
      scale: 1.0,
      snapToGround: true,
      state: { ...meta.defaultState },
    };
    mutateProject((p) => ({ ...p, props: [...p.props, newProp] }));
    setEditorSelection({ type: 'prop', uid });
  };

  const handleCaptureCam = (slot: 'start' | 'end') => {
    const pose = editorRef.current?.getCurrentCameraPose();
    if (!pose) return;
    updateShot(activeShot.id, (s) => (slot === 'start' ? { ...s, camStart: pose } : { ...s, camEnd: pose }));
    setEditorFreeCam(false);
  };

  const handleSwapActorPreset = (uid: string, presetId: string) => {
    const preset = getPresetById(presetId);
    mutateProject((p) => ({
      ...p,
      actors: p.actors.map((a) => (a.uid === uid ? { ...a, presetId, spec: cloneSpec(preset) } : a)),
    }));
  };

  const handleSwapPropKind = (uid: string, kind: EditorPropKind) => {
    const meta = EDITOR_PROP_CATALOG.find((c) => c.kind === kind);
    if (!meta) return;
    mutateProject((p) => ({
      ...p,
      props: p.props.map((pr) => (pr.uid === uid ? { ...pr, kind, label: meta.label, state: { ...meta.defaultState } } : pr)),
    }));
  };

  const handleDuplicateEntity = (sel: SelectionRef) => {
    const uid = `${sel.type === 'actor' ? 'actor' : 'eprop'}_${Date.now().toString(36)}`;
    if (sel.type === 'actor') {
      const src = project.actors.find((a) => a.uid === sel.uid);
      if (!src) return;
      const copy: SceneActorInstance = { ...cloneSpec(src), uid, pos: [src.pos[0] + 0.85, src.pos[1], src.pos[2] + 0.25] };
      mutateProject((p) => ({ ...p, actors: [...p.actors, copy] }));
    } else {
      const src = project.props.find((pr) => pr.uid === sel.uid);
      if (!src) return;
      const copy: ScenePropInstance = { ...cloneSpec(src), uid, pos: [src.pos[0] + 0.85, src.pos[1], src.pos[2] + 0.25] };
      mutateProject((p) => ({ ...p, props: [...p.props, copy] }));
    }
    setEditorSelection({ type: sel.type, uid });
  };

  const handleDeleteEntity = (sel: SelectionRef) => {
    if (sel.type === 'actor') {
      mutateProject((p) => ({ ...p, actors: p.actors.filter((a) => a.uid !== sel.uid) }));
    } else {
      mutateProject((p) => ({ ...p, props: p.props.filter((pr) => pr.uid !== sel.uid) }));
    }
    setEditorSelection(null);
  };

  const handleCopySnippet = async () => {
    if (!activeItem?.snippet) return;
    if (await copyTextWithFallback(activeItem.snippet)) {
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 1600);
    }
  };

  const groundingWarn =
    tab !== 'audio' &&
    tab !== 'worlds' &&
    metrics.minY !== undefined &&
    Math.abs(metrics.minY) > 0.02;

  const fpsNow = activeStyle.animation.targetFps;
  const frameNow = Math.floor(animTime * fpsNow + 1e-6);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background-full text-text-primary select-none">
      {leftOpen && (
        <aside className="flex w-[274px] shrink-0 flex-col bg-background-primary-default p-3 gap-3 overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-body-semibold text-text-primary">Studio</span>
            <Button
              size="xs"
              color="tertiary"
              aria-label="Hide catalog panel"
              onClick={() => setLeftOpen(false)}
              className="border-0 outline-none ring-0"
            >
              <RiLayoutLeftLine className="size-4" />
            </Button>
          </div>

          <div className="grid grid-cols-5 gap-1 rounded-[10px] bg-background-secondary-default p-1">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => selectTab(id)}
                className={cx(
                  PILL_BASE,
                  'h-11 px-0.5 flex-col gap-0.5 text-[10px]',
                  tab === id
                    ? 'bg-background-primary-hover text-text-primary'
                    : 'bg-transparent text-text-secondary hover:text-text-primary',
                )}
              >
                <Icon className="size-3.5 shrink-0" />
                <span className="truncate leading-none">{label}</span>
              </button>
            ))}
          </div>

          {tab === 'editor' ? (
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
              {/* Shots List */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wide">Scenes ({project.shots.length})</span>
                  <button
                    type="button"
                    onClick={handleAddShot}
                    className={cx(PILL_BASE, 'h-6 px-2 gap-0.5 bg-background-secondary-default text-text-primary hover:bg-background-primary-hover')}
                  >
                    <RiAddLine className="size-3" /> Add
                  </button>
                </div>
                {project.shots.map((s) => {
                  const isAct = s.id === activeShot.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        const hit = activeEditorInfo.ranges.find((r) => r.shot.id === s.id);
                        if (hit) {
                          setPlaying(false);
                          setEditorFreeCam(false);
                          setEditorTimeSec(hit.startSec);
                        }
                      }}
                      className={cx(
                        'flex flex-col items-start rounded-[10px] px-3 py-2 text-left border-0 outline-none ring-0 cursor-pointer transition-colors',
                        isAct
                          ? 'bg-background-primary-hover text-text-primary'
                          : 'bg-background-secondary-default text-text-secondary hover:text-text-primary',
                      )}
                    >
                      <span className="text-[12px] font-semibold truncate w-full">{s.title}</span>
                      <span className="text-[10px] text-text-tertiary truncate w-full">
                        {s.mood} · {(s.durationMs / 1000).toFixed(1)}s · {s.cameraMove}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* In-Scene Cast */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wide">Cast ({project.actors.length})</span>
                  <button
                    type="button"
                    onClick={handleAddActor}
                    className={cx(PILL_BASE, 'h-6 px-2 gap-0.5 bg-background-secondary-default text-text-primary hover:bg-background-primary-hover')}
                  >
                    <RiAddLine className="size-3" /> Actor
                  </button>
                </div>
                {project.actors.map((a) => {
                  const isSel = editorSelection?.type === 'actor' && editorSelection.uid === a.uid;
                  return (
                    <button
                      key={a.uid}
                      type="button"
                      onClick={() => setEditorSelection({ type: 'actor', uid: a.uid })}
                      className={cx(
                        'flex items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left border-0 outline-none ring-0 cursor-pointer transition-colors',
                        isSel
                          ? 'bg-background-primary-hover text-text-primary'
                          : 'bg-background-secondary-default text-text-secondary hover:text-text-primary',
                      )}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="size-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: a.spec.palette.primary }}
                        />
                        <span className="text-[12px] font-medium truncate">{a.spec.name}</span>
                      </span>
                      <span className="text-[10px] text-text-tertiary shrink-0">{a.spec.head.headgear}</span>
                    </button>
                  );
                })}
              </div>

              {/* In-Scene Props */}
              <div className="flex flex-col gap-1.5">
                <span className="px-1 text-[11px] font-semibold text-text-secondary uppercase tracking-wide">Props ({project.props.length})</span>
                <div className="flex gap-1">
                  <select
                    value={addPropKind}
                    onChange={(e) => setAddPropKind(e.target.value as EditorPropKind)}
                    className="flex-1 min-w-0 h-7 rounded-lg bg-background-secondary-default px-2 text-[11px] text-text-primary border-0 outline-none ring-0"
                  >
                    {EDITOR_PROP_CATALOG.map((p) => (
                      <option key={p.kind} value={p.kind}>{p.label}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddProp}
                    className={cx(PILL_BASE, 'h-7 px-2 gap-0.5 bg-background-primary-hover text-text-primary shrink-0')}
                  >
                    <RiAddLine className="size-3" /> Add
                  </button>
                </div>
                {project.props.map((pr) => {
                  const isSel = editorSelection?.type === 'prop' && editorSelection.uid === pr.uid;
                  return (
                    <button
                      key={pr.uid}
                      type="button"
                      onClick={() => setEditorSelection({ type: 'prop', uid: pr.uid })}
                      className={cx(
                        'flex items-center justify-between gap-2 rounded-[10px] px-3 py-1.5 text-left border-0 outline-none ring-0 cursor-pointer transition-colors',
                        isSel
                          ? 'bg-background-primary-hover text-text-primary'
                          : 'bg-background-secondary-default text-text-secondary hover:text-text-primary',
                      )}
                    >
                      <span className="text-[11px] font-medium truncate">{pr.label}</span>
                      <span className="text-[10px] text-text-tertiary shrink-0 font-mono">
                        {pr.pos[0].toFixed(1)}, {pr.pos[2].toFixed(1)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              <div ref={searchWrapRef}>
                <SearchField
                  value={query}
                  onChange={setQuery}
                  placeholder={`Filter ${tab} (/)`}
                  aria-label={`Filter ${tab}`}
                />
              </div>

              <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
                {list.length === 0 ? (
                  <div className="rounded-[8px] bg-background-secondary-default p-3 text-caption-2-regular text-text-secondary leading-relaxed">
                    {query.trim() ? (
                      <>No {tab} match &ldquo;{query.trim()}&rdquo;.</>
                    ) : (
                      <>
                        No {tab} registered yet. Add every new prop, object, world, or SFX in{' '}
                        <code className="text-text-primary">src/catalog.ts</code>.
                      </>
                    )}
                  </div>
                ) : (
                  list.map((item) => {
                    const active = item.id === (activeItem?.id ?? selectedId);
                    const meta =
                      'category' in item
                        ? `${item.collection} · ${item.category}`
                        : 'collection' in item
                          ? item.collection
                          : item.origin;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectItem(item.id)}
                        className={cx(
                          'flex flex-col items-start rounded-[8px] px-3 py-2 text-left border-0 outline-none ring-0 cursor-pointer transition-colors duration-150',
                          active
                            ? 'bg-background-primary-hover text-text-primary'
                            : 'bg-background-secondary-default text-text-secondary hover:text-text-primary',
                        )}
                      >
                        <span className="text-caption-1-semibold truncate w-full">{item.label}</span>
                        <span className="text-[11px] text-text-secondary truncate w-full">{item.id}</span>
                        {meta && <span className="text-[10px] text-text-tertiary truncate w-full">{meta}</span>}
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}
        </aside>
      )}

      <main className="relative flex flex-1 flex-col min-w-0 h-full overflow-hidden bg-background-full">
        <header className="flex items-center justify-between gap-2 px-3 py-2 bg-background-primary-default shrink-0 z-10">
          <div className="flex items-center gap-2 min-w-0">
            {!leftOpen && (
              <Button
                size="xs"
                color="tertiary"
                aria-label="Show catalog panel"
                onClick={() => setLeftOpen(true)}
                className="border-0 outline-none ring-0"
              >
                <RiLayoutLeftLine className="size-4" />
              </Button>
            )}
            <span className="text-caption-1-semibold text-text-primary truncate">
              {tab === 'editor'
                ? `${project.title} · ${activeShot.title}`
                : tab === 'audio'
                  ? 'Audio Previews'
                  : (activeItem?.label ?? 'Empty Registry')}
            </span>
            <span className="rounded-md bg-background-secondary-default px-2 py-0.5 text-[11px] font-medium text-text-secondary shrink-0">
              {tab === 'editor'
                ? `${activeShot.mood} · ${activeStyle.camera.aspect} · ${project.fps}fps`
                : `${activeStyle.name} · ${activeStyle.camera.aspect} · ${activeStyle.animation.cadence}`}
            </span>
            {tab !== 'audio' && metrics.minY !== undefined && (
              <span
                title={
                  groundingWarn
                    ? 'Asset base is off y=0 by >0.02m — check grounding'
                    : 'Grounded near y=0'
                }
                className={cx(
                  'rounded-md px-1.5 py-0.5 text-[11px] tabular-nums shrink-0',
                  groundingWarn
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-background-secondary-default text-text-secondary',
                )}
              >
                minY {metrics.minY.toFixed(3)}m
              </span>
            )}
            {tab !== 'audio' && metrics.meshes > 0 && (
              <span className="hidden xl:inline-flex rounded-md bg-background-secondary-default px-1.5 py-0.5 text-[10px] text-text-secondary tabular-nums shrink-0">
                {metrics.triangles.toLocaleString()} tris · {metrics.meshes}m
                {metrics.drawCalls !== undefined ? ` · ${metrics.drawCalls}c` : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {tab !== 'audio' && (
              <>
                <button
                  type="button"
                  title="Toggle plinth & floor (G)"
                  onClick={() => setShowPlinth((v) => !v)}
                  className={cx(
                    PILL_BASE,
                    'h-8 px-2.5 gap-1',
                    showPlinth
                      ? 'bg-background-secondary-default text-text-primary'
                      : 'bg-background-primary-default text-text-secondary hover:text-text-primary',
                  )}
                >
                  <RiGridLine className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Play / Pause (Space)"
                  onClick={() => setPlaying((p) => !p)}
                  className={cx(
                    PILL_BASE,
                    'h-8 px-3 gap-1.5',
                    playing
                      ? 'bg-background-secondary-default text-text-primary'
                      : 'bg-background-primary-hover text-text-primary',
                  )}
                >
                  {playing ? <RiPauseLine className="size-3.5" /> : <RiPlayLine className="size-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  title="Inspect Box (I)"
                  onClick={() => setAnnotating((a) => !a)}
                  className={cx(
                    PILL_BASE,
                    'h-8 px-3 gap-1.5',
                    annotating
                      ? 'bg-background-primary-hover text-text-primary'
                      : 'bg-background-secondary-default text-text-secondary hover:text-text-primary',
                  )}
                >
                  <RiCropLine className="size-3.5" />
                  Inspect Box
                </button>
                {tab === 'editor' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setRenderModalOpen(true);
                    }}
                    className={cx(PILL_BASE, 'h-8 px-3 gap-1.5 bg-button-primary text-text-white')}
                  >
                    <RiFilmLine className="size-3.5" />
                    Render Video
                  </button>
                )}
              </>
            )}
            {!rightOpen && (
              <Button
                size="xs"
                color="tertiary"
                aria-label="Show inspector panel"
                onClick={() => setRightOpen(true)}
                className="border-0 outline-none ring-0"
              >
                <RiLayoutRightLine className="size-4" />
              </Button>
            )}
          </div>
        </header>

        <div className="relative flex-1 min-h-0 w-full overflow-hidden">
          {tab === 'editor' ? (
            <div className="relative w-full h-full p-3 bg-background-full">
              <div className="relative w-full h-full">
                <VideoEditorViewport
                  ref={editorRef}
                  project={project}
                  styleProfile={activeStyle}
                  currentTimeSec={editorTimeSec}
                  animSpeed={animSpeed}
                  playing={playing}
                  freeCam={editorFreeCam}
                  selection={editorSelection}
                  annotating={annotating}
                  onSelect={setEditorSelection}
                  onEnterFreeCam={() => setEditorFreeCam(true)}
                  onMoveEntity={(sel, pos) => {
                    if (sel.type === 'actor') {
                      mutateProject((p) => ({
                        ...p,
                        actors: p.actors.map((a) => (a.uid === sel.uid ? { ...a, pos } : a)),
                      }));
                    } else {
                      mutateProject((p) => ({
                        ...p,
                        props: p.props.map((pr) => (pr.uid === sel.uid ? { ...pr, pos } : pr)),
                      }));
                    }
                  }}
                  onMetrics={setEditorMetrics}
                />
                <RegionAnnotatorOverlay
                  active={annotating}
                  annotations={project.annotations}
                  onInspect={handleInspectRegion}
                  onAddAnnotation={handleAddAnnotation}
                  onDeleteAnnotation={handleDeleteAnnotation}
                  onCopySingle={handleCopySingleAnnotation}
                />
              </div>
            </div>
          ) : tab === 'audio' ? (
            <div className="flex h-full w-full flex-col items-center justify-start gap-3 p-6 overflow-y-auto">
              {list.length === 0 ? (
                <p className="text-caption-1-regular text-text-secondary">
                  {query.trim()
                    ? `No SFX match "${query.trim()}".`
                    : 'Drop WAV/MP3 files in public/sfx/ and register them in SFX_ITEMS.'}
                </p>
              ) : (
                (list as typeof SFX_ITEMS).map((sfx) => {
                  const isSel = sfx.id === selectedId;
                  return (
                    <div
                      key={sfx.id}
                      onClick={() => selectItem(sfx.id)}
                      className={cx(
                        'flex w-full max-w-lg flex-col gap-2 rounded-[8px] p-4 cursor-pointer transition-colors',
                        isSel ? 'bg-background-primary-hover' : 'bg-background-secondary-default',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-caption-1-semibold text-text-primary">{sfx.label}</span>
                        <span className="text-[11px] text-text-secondary">{sfx.origin}</span>
                      </div>
                      <p className="text-caption-2-regular text-text-secondary">{sfx.desc}</p>
                      <audio controls src={sfx.url} className="w-full" />
                    </div>
                  );
                })
              )}
            </div>
          ) : activeItem ? (
            <>
              <ThreeViewport
                ref={viewportRef}
                tab={tab}
                selectedId={activeItem.id}
                label={activeItem.label}
                mood={worldMoodOverride ?? activeStyle.lighting.mood}
                camPreset={camPreset}
                camResetTick={camResetTick}
                playing={playing}
                animSpeed={animSpeed}
                showPlinth={showPlinth}
                move={move}
                expression={expression}
                viseme={viseme}
                rightProp={rightProp}
                leftProp={leftProp}
                emotionTint={emotionTint}
                outlineScale={activeStyle.outline.scale}
                lineupMode={tab === 'characters' && lineupMode}
                propStyle={activeStyle.render.propStyle}
                propState={propState}
                styleProfile={activeStyle}
                onTimeSample={setAnimTime}
                onMetrics={setMetrics}
              />
              <RegionAnnotatorOverlay
                active={annotating}
                annotations={annotations}
                onInspect={handleInspectRegion}
                onAddAnnotation={handleAddAnnotation}
                onDeleteAnnotation={handleDeleteAnnotation}
                onCopySingle={handleCopySingleAnnotation}
              />
              {metrics.error && (
                <div className="absolute bottom-14 left-3 right-3 rounded-[8px] bg-background-secondary-default px-3 py-2 text-caption-2-regular text-red-400">
                  {metrics.error}
                </div>
              )}
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center p-6 text-caption-1-regular text-text-secondary">
              Register an item in <code className="mx-1 text-text-primary">src/catalog.ts</code> to preview it here.
            </div>
          )}
        </div>

        {tab === 'editor' ? (
          <TimelineDock
            project={project}
            currentTimeSec={editorTimeSec}
            playing={playing}
            looping={editorLooping}
            speed={animSpeed}
            activeShotId={activeShot.id}
            onSeek={(t) => {
              setEditorFreeCam(false);
              setEditorTimeSec(t);
            }}
            onTogglePlay={() => {
              if (!playing) setEditorFreeCam(false);
              setPlaying((p) => !p);
            }}
            onStepFrames={handleStepEditorFrames}
            onToggleLoop={() => setEditorLooping((v) => !v)}
            onSpeedChange={setAnimSpeed}
            onSelectShot={(_id, _jump) => {
              const hit = activeEditorInfo.ranges.find((r) => r.shot.id === _id);
              if (hit && _jump) {
                setPlaying(false);
                setEditorFreeCam(false);
                setEditorTimeSec(hit.startSec);
              }
            }}
            onResizeShot={(shotId, nextMs) => updateShot(shotId, (s) => ({ ...s, durationMs: nextMs }))}
            onAddShot={handleAddShot}
            onDuplicateShot={handleDuplicateShot}
            onSplitShot={handleSplitShot}
            onDeleteShot={handleDeleteShot}
          />
        ) : (
          tab !== 'audio' && activeItem && (
          <footer className="flex items-center gap-2 px-3 py-1.5 bg-background-primary-default shrink-0 z-10">
            <button
              type="button"
              aria-label="Step back one frame"
              onClick={() => {
                setPlaying(false);
                viewportRef.current?.stepFrames(-1);
              }}
              className={cx(PILL_BASE, 'h-7 w-7 px-0 bg-background-secondary-default text-text-secondary hover:text-text-primary')}
            >
              <RiSkipBackLine className="size-3.5" />
            </button>
            <button
              type="button"
              aria-label="Step forward one frame"
              onClick={() => {
                setPlaying(false);
                viewportRef.current?.stepFrames(1);
              }}
              className={cx(PILL_BASE, 'h-7 w-7 px-0 bg-background-secondary-default text-text-secondary hover:text-text-primary')}
            >
              <RiSkipForwardLine className="size-3.5" />
            </button>
            <input
              type="range"
              aria-label="Scrub animation time"
              min={0}
              max={SCRUB_MAX_SEC}
              step={1 / Math.max(1, fpsNow)}
              value={animTime % SCRUB_MAX_SEC}
              onChange={(e) => {
                setPlaying(false);
                viewportRef.current?.setTime(Number(e.target.value));
              }}
              className="flex-1 min-w-0 accent-[var(--color-accent-500)] cursor-pointer"
            />
            <span className="text-[11px] font-mono text-text-secondary tabular-nums shrink-0 w-[96px] text-right">
              {animTime.toFixed(2)}s · f{frameNow}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAnimSpeed(opt.id)}
                  className={cx(
                    PILL_BASE,
                    'h-6 px-1.5 text-[10px]',
                    animSpeed === opt.id
                      ? 'bg-background-primary-hover text-text-primary'
                      : 'bg-background-secondary-default text-text-secondary hover:text-text-primary',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              title="Reset camera to preset (R)"
              onClick={() => setCamResetTick((n) => n + 1)}
              className={cx(PILL_BASE, 'h-7 px-2 bg-background-secondary-default text-text-secondary hover:text-text-primary shrink-0')}
            >
              Reset Cam
            </button>
          </footer>
          )
        )}
      </main>

      {rightOpen && (
        <aside className="flex w-[312px] shrink-0 flex-col bg-background-primary-default p-3 gap-2.5 overflow-y-auto">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-caption-1-semibold text-text-primary">Inspector &amp; Style</span>
            <Button
              size="xs"
              color="tertiary"
              aria-label="Hide inspector panel"
              onClick={() => setRightOpen(false)}
              className="border-0 outline-none ring-0"
            >
              <RiLayoutRightLine className="size-4" />
            </Button>
          </div>

          {tab === 'editor' && (
            <EditorInspector
              project={project}
              activeShot={activeShot}
              selection={editorSelection}
              saveStatus={saveStatus}
              canUndo={undoStackRef.current.length > 0 && historyTick >= 0}
              canRedo={redoStackRef.current.length > 0 && historyTick >= 0}
              freeCam={editorFreeCam}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onResetSample={() => {
                undoStackRef.current = [];
                redoStackRef.current = [];
                const fresh = createDefaultProject();
                setProject(fresh);
                setEditorTimeSec(0);
                setEditorSelection({ type: 'actor', uid: 'actor_pip' });
                setEditorFreeCam(false);
              }}
              onUpdateProjectTitle={(title) => mutateProject((p) => ({ ...p, title }))}
              onUpdateShot={updateShot}
              onCaptureCam={handleCaptureCam}
              onToggleFreeCam={() => setEditorFreeCam((v) => !v)}
              onUpdateActor={(uid, updater) =>
                mutateProject((p) => ({
                  ...p,
                  actors: p.actors.map((a) => (a.uid === uid ? updater(a) : a)),
                }))
              }
              onSwapActorPreset={handleSwapActorPreset}
              onDuplicateEntity={handleDuplicateEntity}
              onDeleteEntity={handleDeleteEntity}
              onUpdateProp={(uid, updater) =>
                mutateProject((p) => ({
                  ...p,
                  props: p.props.map((pr) => (pr.uid === uid ? updater(pr) : pr)),
                }))
              }
              onSwapPropKind={handleSwapPropKind}
              onClearSelection={() => setEditorSelection(null)}
            />
          )}

          <CollapsibleCard
            title="Diagnostics"
            icon={RiAlertLine}
            badge={totalDiagIssues > 0 ? `${totalDiagIssues} issue${totalDiagIssues === 1 ? '' : 's'}` : 'OK'}
            defaultOpen={totalDiagIssues > 0}
          >
            <div className="grid grid-cols-2 gap-1.5 text-[11px] tabular-nums">
              <div className="rounded-md bg-background-primary-default px-2 py-1 text-text-secondary">
                Tris <span className="text-text-primary font-medium">{(tab === 'editor' ? editorMetrics.triangles : metrics.triangles).toLocaleString()}</span>
              </div>
              <div className="rounded-md bg-background-primary-default px-2 py-1 text-text-secondary">
                Meshes <span className="text-text-primary font-medium">{tab === 'editor' ? editorMetrics.meshes : metrics.meshes}</span>
              </div>
              <div className="rounded-md bg-background-primary-default px-2 py-1 text-text-secondary">
                Mats <span className="text-text-primary font-medium">{tab === 'editor' ? 'live' : metrics.materials}</span>
              </div>
              <div className="rounded-md bg-background-primary-default px-2 py-1 text-text-secondary">
                Calls <span className="text-text-primary font-medium">{(tab === 'editor' ? editorMetrics.drawCalls : metrics.drawCalls) ?? '-'}</span>
              </div>
            </div>
            {groundingWarn && (
              <p className="text-[11px] text-amber-300">
                Grounding warning: minY = {metrics.minY?.toFixed(3)}m (target ~0.000m).
              </p>
            )}
            {styleValidation.errors.map((err, i) => (
              <p key={`se-${i}`} className="text-[11px] text-red-400">Style error: {err}</p>
            ))}
            {styleValidation.warnings.map((w, i) => (
              <p key={`sw-${i}`} className="text-[11px] text-amber-300">Style warn: {w}</p>
            ))}
            {catalogIssues.map((iss, i) => (
              <p
                key={`ci-${i}`}
                className={cx('text-[11px]', iss.level === 'error' ? 'text-red-400' : 'text-amber-300')}
              >
                [{iss.tab}:{iss.id}] {iss.message}
              </p>
            ))}
            {totalDiagIssues === 0 && !groundingWarn && (
              <p className="text-[11px] text-text-secondary">
                Catalog &amp; active StyleProfile clean. Shortcuts: Space, 1-6, R, I, G, L, [/], /.
              </p>
            )}
          </CollapsibleCard>

          <CollapsibleCard title="Style Pack" icon={RiPaletteLine}>
            <div className="grid grid-cols-2 gap-1.5">
              {styles.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveStyleId(s.id);
                    setWorldMoodOverride(null);
                  }}
                  className={cx(
                    PILL_BASE,
                    'justify-between px-2.5 gap-1.5',
                    activeStyleId === s.id
                      ? 'bg-background-primary-hover text-text-primary'
                      : 'bg-background-primary-default text-text-secondary hover:text-text-primary',
                  )}
                >
                  <span className="truncate">{s.name}</span>
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: s.palette.accent }}
                  />
                </button>
              ))}
            </div>
            <p className="text-[11px] leading-snug text-text-secondary">{activeStyle.description}</p>

            {creatingStyle ? (
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newStyleName}
                  onChange={(e) => setNewStyleName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateCustomStyle();
                    if (e.key === 'Escape') {
                      setNewStyleName('');
                      setCreatingStyle(false);
                    }
                  }}
                  placeholder="New style name..."
                  autoFocus
                  className="flex-1 min-w-0 rounded-lg bg-background-primary-default px-2.5 h-7 text-[11px] text-text-primary border-0 outline-none ring-0 placeholder:text-text-secondary"
                />
                <button
                  type="button"
                  onClick={handleCreateCustomStyle}
                  className={cx(PILL_BASE, 'px-2.5 bg-background-primary-hover text-text-primary')}
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewStyleName('');
                    setCreatingStyle(false);
                  }}
                  className={cx(PILL_BASE, 'px-2 bg-background-primary-default text-text-secondary hover:text-text-primary')}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setCreatingStyle(true)}
                  className={cx(PILL_BASE, 'gap-1 bg-background-primary-default text-text-primary hover:bg-background-primary-hover')}
                >
                  <RiAddLine className="size-3.5" />
                  Save As New
                </button>
                <button
                  type="button"
                  onClick={handleResetOrDeleteStyle}
                  className={cx(PILL_BASE, 'gap-1 bg-background-primary-default text-text-secondary hover:text-text-primary')}
                >
                  <RiRestartLine className="size-3.5" />
                  {activeStyle.isBuiltin ? 'Reset' : 'Delete'}
                </button>
              </div>
            )}

            <PillChoice
              label="TS Export Import Path"
              value={tsImportPath}
              options={[
                { id: REMOTION_IMPORT_PATH, label: 'Remotion' },
                { id: LOCAL_IMPORT_PATH, label: 'Local' },
              ]}
              cols={2}
              onChange={setTsImportPath}
            />

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => handleCopyStyle('ts')}
                className={cx(PILL_BASE, 'gap-1 bg-background-primary-hover text-text-primary')}
              >
                {copiedStyle === 'ts' ? <RiCheckLine className="size-3.5" /> : <RiFileCopyLine className="size-3.5" />}
                {copiedStyle === 'ts' ? 'Copied TS' : copiedStyle === 'err' ? 'Copy Failed' : 'Copy TS'}
              </button>
              <button
                type="button"
                onClick={() => handleCopyStyle('json')}
                className={cx(PILL_BASE, 'gap-1 bg-background-primary-default text-text-secondary hover:text-text-primary')}
              >
                {copiedStyle === 'json' ? <RiCheckLine className="size-3.5" /> : <RiFileCopyLine className="size-3.5" />}
                {copiedStyle === 'json' ? 'Copied JSON' : 'Copy JSON'}
              </button>
              <button
                type="button"
                onClick={handleDownloadStyleTs}
                className={cx(PILL_BASE, 'gap-1 bg-background-primary-default text-text-secondary hover:text-text-primary')}
              >
                <RiDownloadLine className="size-3.5" />
                Save .ts
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={cx(PILL_BASE, 'gap-1 bg-background-primary-default text-text-secondary hover:text-text-primary')}
              >
                <RiUploadLine className="size-3.5" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportStyleFile}
                className="hidden"
              />
            </div>
            {importStatus && <p className="text-[11px] text-text-secondary">{importStatus}</p>}
          </CollapsibleCard>

          {tab !== 'audio' && (
            <>
              <CollapsibleCard title="Camera Presets" icon={RiCameraLine} defaultOpen={false}>
                <div className="grid grid-cols-3 gap-1.5">
                  {CAM_PRESETS.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setCamPreset(p.id);
                        setCamResetTick((n) => n + 1);
                      }}
                      className={cx(
                        PILL_BASE,
                        camPreset === p.id
                          ? 'bg-background-primary-hover text-text-primary'
                          : 'bg-background-primary-default text-text-secondary hover:text-text-primary',
                      )}
                    >
                      {idx + 1}. {p.label}
                    </button>
                  ))}
                </div>
              </CollapsibleCard>

              <CollapsibleCard title="Finish & Outline" icon={RiBrushLine} badge="Live">
                <PillChoice
                  label="Surface Finish"
                  value={activeStyle.render.finish}
                  options={FINISH_OPTIONS}
                  cols={3}
                  onChange={(finish) => updateActiveStyle((s) => ({ ...s, render: { ...s.render, finish } }))}
                />
                <PillChoice
                  label="Prop Style Hook"
                  value={activeStyle.render.propStyle}
                  options={[
                    { id: 'clean', label: 'Clean' },
                    { id: 'match', label: 'Match Scene' },
                  ]}
                  onChange={(propStyle) => updateActiveStyle((s) => ({ ...s, render: { ...s.render, propStyle } }))}
                />
                <Slider
                  label="Roughness Bias"
                  minValue={-0.4}
                  maxValue={0.4}
                  step={0.05}
                  value={activeStyle.render.roughnessBias}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      render: { ...s.render, roughnessBias: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <Slider
                  label="Metalness Bias"
                  minValue={-0.4}
                  maxValue={0.4}
                  step={0.05}
                  value={activeStyle.render.metalnessBias}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      render: { ...s.render, metalnessBias: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                {activeStyle.render.finish === 'cel-banded' && (
                  <Slider
                    label="Cel Bands"
                    minValue={2}
                    maxValue={6}
                    step={1}
                    value={activeStyle.render.toonSteps}
                    onChange={(v) =>
                      updateActiveStyle((s) => ({
                        ...s,
                        render: { ...s.render, toonSteps: Array.isArray(v) ? v[0] : v },
                      }))
                    }
                  />
                )}
                <PillChoice
                  label="Outline Mode"
                  value={activeStyle.outline.mode}
                  options={OUTLINE_OPTIONS}
                  cols={4}
                  onChange={(mode) => updateActiveStyle((s) => ({ ...s, outline: { ...s.outline, mode } }))}
                />
                <PillChoice
                  label="Outline Scope"
                  value={activeStyle.outline.scope}
                  options={OUTLINE_SCOPE_OPTIONS}
                  cols={3}
                  onChange={(scope) => updateActiveStyle((s) => ({ ...s, outline: { ...s.outline, scope } }))}
                />
                <Slider
                  label="Outline Scale"
                  minValue={0}
                  maxValue={2.5}
                  step={0.1}
                  value={activeStyle.outline.scale}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      outline: { ...s.outline, scale: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <div className="flex flex-col gap-1">
                  <FieldLabel>Outline Color</FieldLabel>
                  <div className="flex items-center gap-1.5">
                    {OUTLINE_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Outline color ${hex}`}
                        onClick={() =>
                          updateActiveStyle((s) => ({ ...s, outline: { ...s.outline, color: hex } }))
                        }
                        className={cx(
                          'size-6 rounded-full border-0 outline-none ring-0 cursor-pointer transition-transform duration-150',
                          activeStyle.outline.color.toLowerCase() === hex.toLowerCase()
                            ? 'scale-110'
                            : 'opacity-70 hover:opacity-100',
                        )}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </CollapsibleCard>

              <CollapsibleCard title="Characters & Props" icon={RiUserSmileLine} badge="Spec" defaultOpen={false}>
                <PillChoice
                  label="Character Medium"
                  value={activeStyle.characters.medium}
                  options={CHAR_MEDIUM_OPTIONS}
                  cols={3}
                  onChange={(medium) =>
                    updateActiveStyle((s) => ({ ...s, characters: { ...s.characters, medium } }))
                  }
                />
                <PillChoice
                  label="Proportions"
                  value={activeStyle.characters.proportions}
                  options={PROPORTION_OPTIONS}
                  cols={2}
                  onChange={(proportions) =>
                    updateActiveStyle((s) => ({ ...s, characters: { ...s.characters, proportions } }))
                  }
                />
                <PillChoice
                  label="Face Render"
                  value={activeStyle.characters.faceRender}
                  options={FACE_OPTIONS}
                  cols={2}
                  onChange={(faceRender) =>
                    updateActiveStyle((s) => ({ ...s, characters: { ...s.characters, faceRender } }))
                  }
                />
                <div className="flex flex-col gap-2 pt-0.5">
                  <Switch
                    size="sm"
                    isSelected={activeStyle.characters.faceFollowsLight}
                    onChange={(faceFollowsLight) =>
                      updateActiveStyle((s) => ({ ...s, characters: { ...s.characters, faceFollowsLight } }))
                    }
                  >
                    <span className="text-[11px] text-text-secondary">Face shade follows light</span>
                  </Switch>
                  <Switch
                    size="sm"
                    isSelected={activeStyle.characters.castShadows}
                    onChange={(castShadows) =>
                      updateActiveStyle((s) => ({ ...s, characters: { ...s.characters, castShadows } }))
                    }
                  >
                    <span className="text-[11px] text-text-secondary">Cast shadows</span>
                  </Switch>
                </div>
                <PillChoice
                  label="Prop Material Feel"
                  value={activeStyle.props.materialFeel}
                  options={PROP_FEEL_OPTIONS}
                  cols={2}
                  onChange={(materialFeel) =>
                    updateActiveStyle((s) => ({ ...s, props: { ...s.props, materialFeel } }))
                  }
                />
                <PillChoice
                  label="Detail Density"
                  value={activeStyle.props.detailDensity}
                  options={DENSITY_OPTIONS}
                  cols={3}
                  onChange={(detailDensity) =>
                    updateActiveStyle((s) => ({ ...s, props: { ...s.props, detailDensity } }))
                  }
                />
                <Slider
                  label="Bevel Softness"
                  minValue={0}
                  maxValue={1}
                  step={0.05}
                  value={activeStyle.props.bevelSoftness}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      props: { ...s.props, bevelSoftness: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <Slider
                  label="Contact Shadow"
                  minValue={0}
                  maxValue={1}
                  step={0.05}
                  value={activeStyle.props.contactShadow}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      props: { ...s.props, contactShadow: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
              </CollapsibleCard>

              <CollapsibleCard title="Animation & Feel" icon={RiRunLine} badge="Live + Spec" defaultOpen={false}>
                <PillChoice
                  label="Target FPS"
                  value={activeStyle.animation.targetFps}
                  options={FPS_OPTIONS}
                  cols={3}
                  onChange={(targetFps) =>
                    updateActiveStyle((s) => ({ ...s, animation: { ...s.animation, targetFps } }))
                  }
                />
                <PillChoice
                  label="Cadence (live preview)"
                  value={activeStyle.animation.cadence}
                  options={CADENCE_OPTIONS}
                  cols={3}
                  onChange={(cadence) =>
                    updateActiveStyle((s) => ({ ...s, animation: { ...s.animation, cadence } }))
                  }
                />
                <PillChoice
                  label="Easing Feel"
                  value={activeStyle.animation.easing}
                  options={EASING_OPTIONS}
                  cols={3}
                  onChange={(easing) =>
                    updateActiveStyle((s) => ({ ...s, animation: { ...s.animation, easing } }))
                  }
                />
                <Slider
                  label="Squash & Stretch"
                  minValue={0}
                  maxValue={1}
                  step={0.05}
                  value={activeStyle.animation.squashStretch}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      animation: { ...s.animation, squashStretch: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <Slider
                  label="Anticipation"
                  minValue={0}
                  maxValue={1}
                  step={0.05}
                  value={activeStyle.animation.anticipation}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      animation: { ...s.animation, anticipation: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <Slider
                  label="Camera Drift"
                  minValue={0}
                  maxValue={1}
                  step={0.05}
                  value={activeStyle.animation.cameraDrift}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      animation: { ...s.animation, cameraDrift: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <Switch
                  size="sm"
                  isSelected={activeStyle.animation.idleMotion}
                  onChange={(idleMotion) =>
                    updateActiveStyle((s) => ({ ...s, animation: { ...s.animation, idleMotion } }))
                  }
                >
                  <span className="text-[11px] text-text-secondary">Idle breathing / secondary motion</span>
                </Switch>
              </CollapsibleCard>

              <CollapsibleCard title="Lighting, Color & Shaders" icon={RiSunLine} badge="Live" defaultOpen={false}>
                <PillChoice
                  label="Mood Preset"
                  value={worldMoodOverride ?? activeStyle.lighting.mood}
                  options={LIGHT_MOODS.map((m) => ({ id: m, label: m }))}
                  cols={2}
                  onChange={(mood) => {
                    setWorldMoodOverride(null);
                    updateActiveStyle((s) => ({ ...s, lighting: { ...s.lighting, mood } }));
                  }}
                />
                <PillChoice
                  label="Tone Mapping"
                  value={activeStyle.lighting.toneMapping}
                  options={TONE_OPTIONS}
                  cols={4}
                  onChange={(toneMapping) =>
                    updateActiveStyle((s) => ({ ...s, lighting: { ...s.lighting, toneMapping } }))
                  }
                />
                <Slider
                  label="Exposure Offset"
                  minValue={-0.5}
                  maxValue={0.5}
                  step={0.05}
                  value={activeStyle.lighting.exposureOffset}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      lighting: { ...s.lighting, exposureOffset: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <Slider
                  label="Fog Scale"
                  minValue={0}
                  maxValue={2.5}
                  step={0.05}
                  value={activeStyle.lighting.fogScale}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      lighting: { ...s.lighting, fogScale: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <div className="flex flex-col gap-1">
                  <FieldLabel>Palette Tokens</FieldLabel>
                  <ColorSwatchField
                    label="Accent"
                    value={activeStyle.palette.accent}
                    onChange={(accent) => updateActiveStyle((s) => ({ ...s, palette: { ...s.palette, accent } }))}
                  />
                  <ColorSwatchField
                    label="Shadow Tint"
                    value={activeStyle.palette.shadowTint}
                    onChange={(shadowTint) =>
                      updateActiveStyle((s) => ({ ...s, palette: { ...s.palette, shadowTint } }))
                    }
                  />
                  <ColorSwatchField
                    label="Highlight Tint"
                    value={activeStyle.palette.highlightTint}
                    onChange={(highlightTint) =>
                      updateActiveStyle((s) => ({ ...s, palette: { ...s.palette, highlightTint } }))
                    }
                  />
                </div>
                <Slider
                  label="Saturation"
                  minValue={0.5}
                  maxValue={1.5}
                  step={0.02}
                  value={activeStyle.palette.saturation}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      palette: { ...s.palette, saturation: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <Slider
                  label="Contrast"
                  minValue={0.7}
                  maxValue={1.4}
                  step={0.02}
                  value={activeStyle.palette.contrast}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      palette: { ...s.palette, contrast: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <Slider
                  label="Fire GLSL (0 cel · 1 vol)"
                  minValue={0}
                  maxValue={1}
                  step={0.05}
                  value={activeStyle.shaders.fireStyle}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      shaders: { ...s.shaders, fireStyle: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <Slider
                  label="Sea Wave Strokes"
                  minValue={0}
                  maxValue={1}
                  step={0.05}
                  value={activeStyle.shaders.seaStroke}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      shaders: { ...s.shaders, seaStroke: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <Slider
                  label="Sea Golden Sun Path"
                  minValue={0}
                  maxValue={1}
                  step={0.05}
                  value={activeStyle.shaders.seaWarm}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      shaders: { ...s.shaders, seaWarm: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
              </CollapsibleCard>

              <CollapsibleCard title="Frame & Post" icon={RiSparklingLine} badge="Live + Spec" defaultOpen={false}>
                <Slider
                  label="Vertical FOV (°)"
                  minValue={24}
                  maxValue={113}
                  step={0.5}
                  value={activeStyle.camera.defaultFov}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      camera: { ...s.camera, defaultFov: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <PillChoice
                  label="Aspect Ratio"
                  value={activeStyle.camera.aspect}
                  options={ASPECT_OPTIONS}
                  cols={3}
                  onChange={(aspect) => updateActiveStyle((s) => ({ ...s, camera: { ...s.camera, aspect } }))}
                />
                <Switch
                  size="sm"
                  isSelected={activeStyle.camera.showSafeFrame}
                  onChange={(showSafeFrame) =>
                    updateActiveStyle((s) => ({ ...s, camera: { ...s.camera, showSafeFrame } }))
                  }
                >
                  <span className="text-[11px] text-text-secondary">Show aspect safe-frame guide</span>
                </Switch>
                <PillChoice
                  label="Transition Feel"
                  value={activeStyle.camera.transitionFeel}
                  options={TRANSITION_OPTIONS}
                  cols={4}
                  onChange={(transitionFeel) =>
                    updateActiveStyle((s) => ({ ...s, camera: { ...s.camera, transitionFeel } }))
                  }
                />
                <PillChoice
                  label="Captions"
                  value={activeStyle.post.captions}
                  options={CAPTION_OPTIONS}
                  cols={3}
                  onChange={(captions) => updateActiveStyle((s) => ({ ...s, post: { ...s.post, captions } }))}
                />
                <PillChoice
                  label="Caption Placement"
                  value={activeStyle.post.captionStyle ?? 'lower-third'}
                  options={CAPTION_STYLE_OPTIONS}
                  cols={3}
                  onChange={(captionStyle) =>
                    updateActiveStyle((s) => ({ ...s, post: { ...s.post, captionStyle } }))
                  }
                />
                <Slider
                  label="Film Grain"
                  minValue={0}
                  maxValue={0.6}
                  step={0.02}
                  value={activeStyle.post.grain}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      post: { ...s.post, grain: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
                <Slider
                  label="Vignette"
                  minValue={0}
                  maxValue={0.5}
                  step={0.02}
                  value={activeStyle.post.vignette}
                  onChange={(v) =>
                    updateActiveStyle((s) => ({
                      ...s,
                      post: { ...s.post, vignette: Array.isArray(v) ? v[0] : v },
                    }))
                  }
                />
              </CollapsibleCard>

              {tab === 'objects' &&
                activeItem &&
                'statePresets' in activeItem &&
                activeItem.statePresets.length > 0 && (
                  <CollapsibleCard title="Object States" icon={RiBox3Line}>
                    <div className="flex flex-wrap gap-1.5">
                      {activeItem.statePresets.map((preset, idx) => (
                        <button
                          key={preset.id ?? idx}
                          type="button"
                          onClick={() => setPropState(preset.state)}
                          className={cx(
                            PILL_BASE,
                            'px-2.5 bg-background-primary-default text-text-primary hover:bg-background-primary-hover',
                          )}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </CollapsibleCard>
                )}

              {tab === 'characters' && (
                <CollapsibleCard title="Actor Rig" icon={RiUserSmileLine}>
                  <Switch size="sm" isSelected={lineupMode} onChange={setLineupMode}>
                    <span className="text-[11px] text-text-secondary">Lineup mode (compare cast, L)</span>
                  </Switch>
                  <PillChoice
                    label="Move"
                    value={move}
                    options={MOVE_NAMES.map((m) => ({ id: m, label: m }))}
                    cols={2}
                    onChange={setMove}
                  />
                  {!lineupMode && (
                    <>
                      <PillChoice
                        label="Expression"
                        value={expression}
                        options={EXPRESSIONS.map((e) => ({ id: e, label: e }))}
                        cols={2}
                        onChange={setExpression}
                      />
                      <PillChoice
                        label="Viseme (closed for narrator)"
                        value={viseme}
                        options={VISEMES.map((v) => ({ id: v, label: v }))}
                        cols={4}
                        onChange={setViseme}
                      />
                      <PillChoice
                        label="Right Hand Prop"
                        value={rightProp}
                        options={HAND_PROPS.map((hp) => ({ id: hp, label: hp }))}
                        cols={2}
                        onChange={setRightProp}
                      />
                      <PillChoice
                        label="Left Hand Prop"
                        value={leftProp}
                        options={HAND_PROPS.map((hp) => ({ id: hp, label: hp }))}
                        cols={2}
                        onChange={setLeftProp}
                      />
                      <Slider
                        label="Emotion Tint"
                        minValue={0}
                        maxValue={1}
                        step={0.05}
                        value={emotionTint}
                        onChange={(v) => setEmotionTint(Array.isArray(v) ? v[0] : v)}
                      />
                    </>
                  )}
                </CollapsibleCard>
              )}

              {(tab === 'editor' ? project.annotations : annotations).length > 0 && (
                <CollapsibleCard title={`Annotations (${(tab === 'editor' ? project.annotations : annotations).length})`} icon={RiCropLine}>
                  <button
                    type="button"
                    onClick={handleCopyReport}
                    className={cx(PILL_BASE, 'w-full gap-1.5 bg-background-primary-hover text-text-primary')}
                  >
                    {copiedReport === 'ok' ? <RiCheckLine className="size-3.5" /> : <RiFileCopyLine className="size-3.5" />}
                    {copiedReport === 'ok'
                      ? 'Report Copied'
                      : copiedReport === 'err'
                        ? 'Copy Failed'
                        : 'Copy AI Issue Report'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (tab === 'editor') mutateProject((p) => ({ ...p, annotations: [] }));
                      else setAnnotations([]);
                    }}
                    className={cx(PILL_BASE, 'w-full gap-1.5 bg-background-primary-default text-text-secondary hover:text-text-primary')}
                  >
                    <RiDeleteBinLine className="size-3.5" />
                    Clear Boxes
                  </button>
                </CollapsibleCard>
              )}

              {activeItem && (
                <CollapsibleCard title="Snippet" icon={RiFileCopyLine} defaultOpen={false}>
                  <pre className="whitespace-pre-wrap break-all rounded-[6px] bg-background-primary-default p-2 text-[11px] text-text-secondary">
                    {activeItem.snippet}
                  </pre>
                  <button
                    type="button"
                    onClick={handleCopySnippet}
                    className={cx(PILL_BASE, 'w-full gap-1.5 bg-background-primary-default text-text-primary hover:bg-background-primary-hover')}
                  >
                    {copiedSnippet ? <RiCheckLine className="size-3.5" /> : <RiFileCopyLine className="size-3.5" />}
                    {copiedSnippet ? 'Copied' : 'Copy Import'}
                  </button>
                </CollapsibleCard>
              )}
            </>
          )}
        </aside>
      )}
      <RenderModal
        open={renderModalOpen}
        onClose={() => setRenderModalOpen(false)}
        project={project}
        aspect={activeStyle.camera.aspect}
        activeShotId={activeShot.id}
        editorRef={editorRef}
      />
    </div>
  );
}

export default App;
