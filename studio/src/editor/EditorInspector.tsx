import {
  RiAddLine,
  RiCameraLine,
  RiDeleteBinLine,
  RiFileCopyLine,
  RiFilmLine,
  RiUserSmileLine,
  RiBox3Line,
  RiArrowGoBackLine,
  RiArrowGoForwardLine,
  RiRestartLine,
} from '@remixicon/react';
import { cx } from '@/utils/cx';
import { Slider } from '@/components/base/slider/slider';
import { Switch } from '@/components/base/switch/switch';
import { EXPRESSIONS, LIGHT_MOODS, MOVE_NAMES, VISEMES } from '../catalog';
import {
  ACCESSORY_OPTIONS,
  CAMERA_MOVE_OPTIONS,
  CHARACTER_PRESETS,
  EDITOR_PROP_CATALOG,
  EYEWEAR_OPTIONS,
  HAIR_STYLE_OPTIONS,
  HAND_PROP_OPTIONS,
  HEADGEAR_OPTIONS,
  MARK_OPTIONS,
  OUTERWEAR_OPTIONS,
  TOP_OPTIONS,
  type CameraMoveKind,
  type EditorPropKind,
  type SceneActorInstance,
  type ScenePropInstance,
  type ShotConfig,
  type StudioProject,
} from './projectSchema';
import type { SelectionRef } from './VideoEditorViewport';
import type { LightMood } from '../styleProfile';

const PILL =
  'border-0 outline-none ring-0 cursor-pointer transition-all duration-150 ease-out active:scale-[0.98] rounded-lg h-7 px-2 inline-flex items-center justify-center text-[11px] font-medium';

function Swatch({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) {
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

function GridChoice<T extends string>({
  label,
  value,
  options,
  cols = 3,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ readonly id: T; readonly label: string }>;
  cols?: number;
  onChange: (next: T) => void;
}) {
  const cls = cols === 4 ? 'grid-cols-4' : cols === 2 ? 'grid-cols-2' : 'grid-cols-3';
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-text-secondary">{label}</span>
      <div className={cx('grid gap-1', cls)}>
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={cx(
              PILL,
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

export interface EditorInspectorProps {
  project: StudioProject;
  activeShot: ShotConfig;
  selection: SelectionRef | null;
  saveStatus: 'saved' | 'saving' | 'error';
  canUndo: boolean;
  canRedo: boolean;
  freeCam: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onResetSample: () => void;
  onUpdateProjectTitle: (title: string) => void;
  onUpdateShot: (shotId: string, updater: (shot: ShotConfig) => ShotConfig) => void;
  onCaptureCam: (slot: 'start' | 'end') => void;
  onToggleFreeCam: () => void;
  onUpdateActor: (uid: string, updater: (a: SceneActorInstance) => SceneActorInstance) => void;
  onSwapActorPreset: (uid: string, presetId: string) => void;
  onDuplicateEntity: (sel: SelectionRef) => void;
  onDeleteEntity: (sel: SelectionRef) => void;
  onUpdateProp: (uid: string, updater: (p: ScenePropInstance) => ScenePropInstance) => void;
  onSwapPropKind: (uid: string, kind: EditorPropKind) => void;
  onClearSelection: () => void;
}

export function EditorInspector(props: EditorInspectorProps) {
  const { project, activeShot, selection } = props;
  const selActor = selection?.type === 'actor' ? project.actors.find((a) => a.uid === selection.uid) : null;
  const selProp = selection?.type === 'prop' ? project.props.find((p) => p.uid === selection.uid) : null;

  const setShotActorOv = (
    uid: string,
    patch: Partial<{ move: any; expression: any; viseme: any }>,
  ) => {
    props.onUpdateShot(activeShot.id, (s) => ({
      ...s,
      actorOverrides: {
        ...s.actorOverrides,
        [uid]: { ...(s.actorOverrides?.[uid] ?? {}), ...patch },
      },
    }));
  };

  return (
    <div className="flex flex-col gap-2.5">
      {/* Project & Persistence Card */}
      <section className="flex flex-col rounded-[12px] bg-background-secondary-default p-3 gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-caption-1-semibold text-text-primary">
            <RiFilmLine className="size-4 text-text-secondary" />
            Project
          </span>
          <span
            className={cx(
              'rounded-md px-1.5 py-0.5 text-[10px] font-medium',
              props.saveStatus === 'saved'
                ? 'bg-emerald-500/20 text-emerald-300'
                : props.saveStatus === 'saving'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-red-500/20 text-red-300',
            )}
          >
            {props.saveStatus === 'saved' ? 'Saved to disk' : props.saveStatus === 'saving' ? 'Saving...' : 'Save err'}
          </span>
        </div>
        <input
          type="text"
          value={project.title}
          onChange={(e) => props.onUpdateProjectTitle(e.target.value)}
          className="h-8 rounded-lg bg-background-primary-default px-2.5 text-[12px] text-text-primary border-0 outline-none ring-0"
        />
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            disabled={!props.canUndo}
            onClick={props.onUndo}
            className={cx(PILL, 'gap-1 bg-background-primary-default text-text-secondary hover:text-text-primary disabled:opacity-40')}
          >
            <RiArrowGoBackLine className="size-3.5" /> Undo
          </button>
          <button
            type="button"
            disabled={!props.canRedo}
            onClick={props.onRedo}
            className={cx(PILL, 'gap-1 bg-background-primary-default text-text-secondary hover:text-text-primary disabled:opacity-40')}
          >
            <RiArrowGoForwardLine className="size-3.5" /> Redo
          </button>
          <button
            type="button"
            onClick={props.onResetSample}
            title="Reset back to sample video"
            className={cx(PILL, 'gap-1 bg-background-primary-default text-text-secondary hover:text-text-primary')}
          >
            <RiRestartLine className="size-3.5" /> Reset
          </button>
        </div>
      </section>

      {/* Selected Character Editor */}
      {selActor && (
        <section className="flex flex-col rounded-[12px] bg-background-secondary-default p-3 gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-caption-1-semibold text-text-primary truncate">
              <RiUserSmileLine className="size-4 text-accent-400 shrink-0" />
              {selActor.spec.name}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="Duplicate character"
                onClick={() => props.onDuplicateEntity({ type: 'actor', uid: selActor.uid })}
                className={cx(PILL, 'size-7 px-0 bg-background-primary-default text-text-secondary hover:text-text-primary')}
              >
                <RiFileCopyLine className="size-3.5" />
              </button>
              <button
                type="button"
                title="Delete character"
                onClick={() => props.onDeleteEntity({ type: 'actor', uid: selActor.uid })}
                className={cx(PILL, 'size-7 px-0 bg-background-primary-default text-text-secondary hover:text-red-400')}
              >
                <RiDeleteBinLine className="size-3.5" />
              </button>
            </div>
          </div>

          <GridChoice
            label="Swap Character Preset"
            value={selActor.presetId}
            options={CHARACTER_PRESETS.map((c) => ({ id: c.id, label: c.name.split(' ').slice(-1)[0] }))}
            cols={3}
            onChange={(id) => props.onSwapActorPreset(selActor.uid, id)}
          />

          <div className="flex flex-col gap-1.5 rounded-lg bg-background-primary-default/50 p-2">
            <span className="text-[11px] font-semibold text-text-primary">Position &amp; Scale (or drag in 3D!)</span>
            <Slider
              label="X (Left / Right)"
              minValue={-6}
              maxValue={6}
              step={0.05}
              value={selActor.pos[0]}
              onChange={(v) =>
                props.onUpdateActor(selActor.uid, (a) => ({
                  ...a,
                  pos: [Array.isArray(v) ? v[0] : v, a.pos[1], a.pos[2]],
                }))
              }
            />
            <Slider
              label="Z (Back / Front)"
              minValue={-5}
              maxValue={7}
              step={0.05}
              value={selActor.pos[2]}
              onChange={(v) =>
                props.onUpdateActor(selActor.uid, (a) => ({
                  ...a,
                  pos: [a.pos[0], a.pos[1], Array.isArray(v) ? v[0] : v],
                }))
              }
            />
            <Switch
              size="sm"
              isSelected={selActor.snapToGround}
              onChange={(snapToGround) =>
                props.onUpdateActor(selActor.uid, (a) => ({ ...a, snapToGround }))
              }
            >
              <span className="text-[11px] text-text-secondary">Snap feet to island terrain</span>
            </Switch>
            {!selActor.snapToGround && (
              <Slider
                label="Y (Height, dock = 0.65)"
                minValue={-0.5}
                maxValue={4}
                step={0.05}
                value={selActor.pos[1]}
                onChange={(v) =>
                  props.onUpdateActor(selActor.uid, (a) => ({
                    ...a,
                    pos: [a.pos[0], Array.isArray(v) ? v[0] : v, a.pos[2]],
                  }))
                }
              />
            )}
            <Slider
              label="Rotate Y (°)"
              minValue={-180}
              maxValue={180}
              step={5}
              value={Math.round((selActor.rotY * 180) / Math.PI)}
              onChange={(v) =>
                props.onUpdateActor(selActor.uid, (a) => ({
                  ...a,
                  rotY: ((Array.isArray(v) ? v[0] : v) * Math.PI) / 180,
                }))
              }
            />
            <Slider
              label="Scale"
              minValue={0.5}
              maxValue={1.8}
              step={0.05}
              value={selActor.scale}
              onChange={(v) =>
                props.onUpdateActor(selActor.uid, (a) => ({
                  ...a,
                  scale: Array.isArray(v) ? v[0] : v,
                }))
              }
            />
          </div>

          <GridChoice
            label="Hair"
            value={selActor.spec.head.hairStyle}
            options={HAIR_STYLE_OPTIONS}
            cols={3}
            onChange={(hairStyle) =>
              props.onUpdateActor(selActor.uid, (a) => ({
                ...a,
                spec: { ...a.spec, head: { ...a.spec.head, hairStyle } },
              }))
            }
          />
          <GridChoice
            label="Headgear"
            value={selActor.spec.head.headgear}
            options={HEADGEAR_OPTIONS}
            cols={3}
            onChange={(headgear) =>
              props.onUpdateActor(selActor.uid, (a) => ({
                ...a,
                spec: { ...a.spec, head: { ...a.spec.head, headgear } },
              }))
            }
          />
          <GridChoice
            label="Eyewear"
            value={selActor.spec.head.eyewear}
            options={EYEWEAR_OPTIONS}
            cols={4}
            onChange={(eyewear) =>
              props.onUpdateActor(selActor.uid, (a) => ({
                ...a,
                spec: { ...a.spec, head: { ...a.spec.head, eyewear } },
              }))
            }
          />
          <GridChoice
            label="Face Mark"
            value={selActor.spec.head.mark}
            options={MARK_OPTIONS}
            cols={3}
            onChange={(mark) =>
              props.onUpdateActor(selActor.uid, (a) => ({
                ...a,
                spec: { ...a.spec, head: { ...a.spec.head, mark, facialHair: mark === 'mustache' ? 'mustache' : 'none' } },
              }))
            }
          />
          <GridChoice
            label="Top"
            value={selActor.spec.outfit.top}
            options={TOP_OPTIONS}
            cols={4}
            onChange={(top) =>
              props.onUpdateActor(selActor.uid, (a) => ({
                ...a,
                spec: { ...a.spec, outfit: { ...a.spec.outfit, top } },
              }))
            }
          />
          <GridChoice
            label="Outerwear"
            value={selActor.spec.outfit.outerwear}
            options={OUTERWEAR_OPTIONS}
            cols={3}
            onChange={(outerwear) =>
              props.onUpdateActor(selActor.uid, (a) => ({
                ...a,
                spec: { ...a.spec, outfit: { ...a.spec.outfit, outerwear } },
              }))
            }
          />
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-text-secondary">Accessories</span>
            <div className="grid grid-cols-3 gap-1">
              {ACCESSORY_OPTIONS.map((acc) => {
                const on = selActor.spec.accessories.includes(acc.id);
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() =>
                      props.onUpdateActor(selActor.uid, (a) => ({
                        ...a,
                        spec: {
                          ...a.spec,
                          accessories: on
                            ? a.spec.accessories.filter((x) => x !== acc.id)
                            : [...a.spec.accessories, acc.id],
                        },
                      }))
                    }
                    className={cx(
                      PILL,
                      on
                        ? 'bg-background-primary-hover text-text-primary'
                        : 'bg-background-primary-default text-text-secondary',
                    )}
                  >
                    {acc.label}
                  </button>
                );
              })}
            </div>
          </div>

          <GridChoice
            label="Right Hand Prop"
            value={selActor.spec.loadout.rightHand}
            options={HAND_PROP_OPTIONS}
            cols={3}
            onChange={(rightHand) =>
              props.onUpdateActor(selActor.uid, (a) => ({
                ...a,
                spec: { ...a.spec, loadout: { ...a.spec.loadout, rightHand } },
              }))
            }
          />
          <GridChoice
            label="Left Hand Prop"
            value={selActor.spec.loadout.leftHand}
            options={HAND_PROP_OPTIONS}
            cols={3}
            onChange={(leftHand) =>
              props.onUpdateActor(selActor.uid, (a) => ({
                ...a,
                spec: { ...a.spec, loadout: { ...a.spec.loadout, leftHand } },
              }))
            }
          />

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-text-secondary">Clothes &amp; Palette</span>
            <Swatch
              label="Shirt / Coat"
              value={selActor.spec.palette.primary}
              onChange={(primary) =>
                props.onUpdateActor(selActor.uid, (a) => ({
                  ...a,
                  spec: { ...a.spec, palette: { ...a.spec.palette, primary } },
                }))
              }
            />
            <Swatch
              label="Pants / Vest"
              value={selActor.spec.palette.secondary}
              onChange={(secondary) =>
                props.onUpdateActor(selActor.uid, (a) => ({
                  ...a,
                  spec: { ...a.spec, palette: { ...a.spec.palette, secondary } },
                }))
              }
            />
            <Swatch
              label="Accent / Hat"
              value={selActor.spec.palette.accent}
              onChange={(accent) =>
                props.onUpdateActor(selActor.uid, (a) => ({
                  ...a,
                  spec: { ...a.spec, palette: { ...a.spec.palette, accent } },
                }))
              }
            />
            <Swatch
              label="Skin"
              value={selActor.spec.palette.skin}
              onChange={(skin) =>
                props.onUpdateActor(selActor.uid, (a) => ({
                  ...a,
                  spec: { ...a.spec, palette: { ...a.spec.palette, skin } },
                }))
              }
            />
            <Swatch
              label="Hair"
              value={selActor.spec.palette.hair}
              onChange={(hair) =>
                props.onUpdateActor(selActor.uid, (a) => ({
                  ...a,
                  spec: { ...a.spec, palette: { ...a.spec.palette, hair } },
                }))
              }
            />
          </div>

          <GridChoice
            label={`Pose in "${activeShot.title}"`}
            value={activeShot.actorOverrides?.[selActor.uid]?.move ?? selActor.defaultMove}
            options={MOVE_NAMES.map((m) => ({ id: m, label: m }))}
            cols={3}
            onChange={(move) => setShotActorOv(selActor.uid, { move })}
          />
          <GridChoice
            label="Expression in Shot"
            value={activeShot.actorOverrides?.[selActor.uid]?.expression ?? selActor.defaultExpression}
            options={EXPRESSIONS.map((e) => ({ id: e, label: e }))}
            cols={2}
            onChange={(expression) => setShotActorOv(selActor.uid, { expression })}
          />
          <GridChoice
            label="Mouth Viseme (narrator locks closed)"
            value={activeShot.actorOverrides?.[selActor.uid]?.viseme ?? selActor.defaultViseme}
            options={VISEMES.map((v) => ({ id: v, label: v }))}
            cols={4}
            onChange={(viseme) => setShotActorOv(selActor.uid, { viseme })}
          />
        </section>
      )}

      {/* Selected Prop Editor */}
      {selProp && (
        <section className="flex flex-col rounded-[12px] bg-background-secondary-default p-3 gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-caption-1-semibold text-text-primary truncate">
              <RiBox3Line className="size-4 text-accent-400 shrink-0" />
              {selProp.label}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="Duplicate prop"
                onClick={() => props.onDuplicateEntity({ type: 'prop', uid: selProp.uid })}
                className={cx(PILL, 'size-7 px-0 bg-background-primary-default text-text-secondary hover:text-text-primary')}
              >
                <RiFileCopyLine className="size-3.5" />
              </button>
              <button
                type="button"
                title="Delete prop"
                onClick={() => props.onDeleteEntity({ type: 'prop', uid: selProp.uid })}
                className={cx(PILL, 'size-7 px-0 bg-background-primary-default text-text-secondary hover:text-red-400')}
              >
                <RiDeleteBinLine className="size-3.5" />
              </button>
            </div>
          </div>

          <GridChoice
            label="Swap Object With"
            value={selProp.kind}
            options={EDITOR_PROP_CATALOG.map((p) => ({ id: p.kind, label: p.label.split(' ').slice(-1)[0] }))}
            cols={3}
            onChange={(kind) => props.onSwapPropKind(selProp.uid, kind)}
          />

          {selProp.kind === 'prop_treasure_chest' && (
            <Switch
              size="sm"
              isSelected={Boolean(selProp.state.open)}
              onChange={(open) =>
                props.onUpdateProp(selProp.uid, (p) => ({ ...p, state: { ...p.state, open } }))
              }
            >
              <span className="text-[11px] text-text-secondary">Chest Open</span>
            </Switch>
          )}
          {(selProp.kind === 'prop_lantern_post' || selProp.kind === 'prop_tiki_torch' || selProp.kind === 'prop_campfire' || selProp.kind === 'prop_island_rowboat') && (
            <Switch
              size="sm"
              isSelected={Boolean(selProp.kind === 'prop_island_rowboat' ? selProp.state.lanternLit : selProp.state.lit)}
              onChange={(v) =>
                props.onUpdateProp(selProp.uid, (p) => ({
                  ...p,
                  state: p.kind === 'prop_island_rowboat' ? { ...p.state, lanternLit: v } : { ...p.state, lit: v },
                }))
              }
            >
              <span className="text-[11px] text-text-secondary">Flame / Lantern Lit</span>
            </Switch>
          )}
          {selProp.kind === 'prop_sign_board' && (
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-text-secondary">Sign Text</span>
              <input
                type="text"
                maxLength={14}
                value={String(selProp.state.signText ?? 'AHOY')}
                onChange={(e) =>
                  props.onUpdateProp(selProp.uid, (p) => ({
                    ...p,
                    state: { ...p.state, signText: e.target.value.toUpperCase() },
                  }))
                }
                className="h-7 rounded-lg bg-background-primary-default px-2 text-[11px] text-text-primary border-0 outline-none ring-0"
              />
            </div>
          )}

          <Slider
            label="X (Left / Right)"
            minValue={-6}
            maxValue={6}
            step={0.05}
            value={selProp.pos[0]}
            onChange={(v) =>
              props.onUpdateProp(selProp.uid, (p) => ({ ...p, pos: [Array.isArray(v) ? v[0] : v, p.pos[1], p.pos[2]] }))
            }
          />
          <Slider
            label="Z (Back / Front)"
            minValue={-5}
            maxValue={7}
            step={0.05}
            value={selProp.pos[2]}
            onChange={(v) =>
              props.onUpdateProp(selProp.uid, (p) => ({ ...p, pos: [p.pos[0], p.pos[1], Array.isArray(v) ? v[0] : v] }))
            }
          />
          <Switch
            size="sm"
            isSelected={selProp.snapToGround}
            onChange={(snapToGround) =>
              props.onUpdateProp(selProp.uid, (p) => ({ ...p, snapToGround }))
            }
          >
            <span className="text-[11px] text-text-secondary">Snap to island terrain</span>
          </Switch>
          {!selProp.snapToGround && (
            <Slider
              label="Y (Height)"
              minValue={-0.5}
              maxValue={4}
              step={0.05}
              value={selProp.pos[1]}
              onChange={(v) =>
                props.onUpdateProp(selProp.uid, (p) => ({ ...p, pos: [p.pos[0], Array.isArray(v) ? v[0] : v, p.pos[2]] }))
              }
            />
          )}
          <Slider
            label="Rotate Y (°)"
            minValue={-180}
            maxValue={180}
            step={5}
            value={Math.round((selProp.rotY * 180) / Math.PI)}
            onChange={(v) =>
              props.onUpdateProp(selProp.uid, (p) => ({
                ...p,
                rotY: ((Array.isArray(v) ? v[0] : v) * Math.PI) / 180,
              }))
            }
          />
          <Slider
            label="Scale"
            minValue={0.4}
            maxValue={2.2}
            step={0.05}
            value={selProp.scale}
            onChange={(v) =>
              props.onUpdateProp(selProp.uid, (p) => ({ ...p, scale: Array.isArray(v) ? v[0] : v }))
            }
          />
        </section>
      )}

      {!selection && (
        <section className="rounded-[12px] bg-background-secondary-default p-3 text-[11px] text-text-secondary leading-relaxed">
          Tap any character or prop inside the 3D card (or pick from the left panel) to drag its position, swap it, or edit clothes, hats, eyewear, props, and colors.
        </section>
      )}

      {/* Active Shot Inspector */}
      <section className="flex flex-col rounded-[12px] bg-background-secondary-default p-3 gap-2.5">
        <span className="flex items-center gap-1.5 text-caption-1-semibold text-text-primary">
          <RiCameraLine className="size-4 text-text-secondary" />
          Active Shot
        </span>
        <input
          type="text"
          value={activeShot.title}
          onChange={(e) => props.onUpdateShot(activeShot.id, (s) => ({ ...s, title: e.target.value }))}
          className="h-7 rounded-lg bg-background-primary-default px-2 text-[11px] text-text-primary border-0 outline-none ring-0"
        />
        <GridChoice
          label="Location"
          value={activeShot.locationId}
          options={[
            { id: 'loc_cartoon_island_sea', label: 'Island & Sea' },
            { id: 'loc_cartoon_open_sea', label: 'Open Sea' },
          ]}
          cols={2}
          onChange={(locationId) => props.onUpdateShot(activeShot.id, (s) => ({ ...s, locationId }))}
        />
        <GridChoice
          label="Mood"
          value={activeShot.mood}
          options={LIGHT_MOODS.map((m) => ({ id: m, label: m }))}
          cols={2}
          onChange={(mood) => props.onUpdateShot(activeShot.id, (s) => ({ ...s, mood: mood as LightMood }))}
        />
        <Slider
          label={`Duration (${(activeShot.durationMs / 1000).toFixed(1)}s)`}
          minValue={0.6}
          maxValue={12}
          step={0.1}
          value={activeShot.durationMs / 1000}
          onChange={(v) =>
            props.onUpdateShot(activeShot.id, (s) => ({
              ...s,
              durationMs: Math.round((Array.isArray(v) ? v[0] : v) * 1000),
            }))
          }
        />
        <GridChoice
          label="Camera Move"
          value={activeShot.cameraMove}
          options={CAMERA_MOVE_OPTIONS}
          cols={3}
          onChange={(cameraMove) =>
            props.onUpdateShot(activeShot.id, (s) => ({ ...s, cameraMove: cameraMove as CameraMoveKind }))
          }
        />
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={props.onToggleFreeCam}
            className={cx(
              PILL,
              props.freeCam
                ? 'bg-background-primary-hover text-amber-200'
                : 'bg-background-primary-default text-text-secondary hover:text-text-primary',
            )}
          >
            {props.freeCam ? 'Shot Cam' : 'Free Cam'}
          </button>
          <button
            type="button"
            onClick={() => props.onCaptureCam('start')}
            className={cx(PILL, 'bg-background-primary-default text-text-primary hover:bg-background-primary-hover')}
          >
            Set Start
          </button>
          <button
            type="button"
            onClick={() => props.onCaptureCam('end')}
            className={cx(PILL, 'bg-background-primary-default text-text-primary hover:bg-background-primary-hover')}
          >
            Set End
          </button>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-text-secondary">VO / Caption Line</span>
          <textarea
            rows={2}
            value={activeShot.vo}
            onChange={(e) => props.onUpdateShot(activeShot.id, (s) => ({ ...s, vo: e.target.value }))}
            className="rounded-lg bg-background-primary-default p-2 text-[11px] text-text-primary border-0 outline-none ring-0 resize-none"
          />
        </div>
        <GridChoice
          label="Speaker (narrator locks mouths closed)"
          value={activeShot.speaker ?? 'none'}
          options={[
            { id: 'narrator', label: 'Narrator' },
            ...project.actors.slice(0, 3).map((a) => ({ id: a.uid, label: a.spec.name.split(' ').slice(-1)[0] })),
          ]}
          cols={2}
          onChange={(sp) => props.onUpdateShot(activeShot.id, (s) => ({ ...s, speaker: sp === 'none' ? null : sp }))}
        />
        <Switch
          size="sm"
          isSelected={activeShot.showCaptions}
          onChange={(showCaptions) => props.onUpdateShot(activeShot.id, (s) => ({ ...s, showCaptions }))}
        >
          <span className="text-[11px] text-text-secondary">Show captions in shot</span>
        </Switch>
      </section>

      {selection && (
        <button
          type="button"
          onClick={props.onClearSelection}
          className={cx(PILL, 'bg-background-secondary-default text-text-secondary hover:text-text-primary')}
        >
          <RiAddLine className="size-3.5 rotate-45 mr-1" /> Deselect
        </button>
      )}
    </div>
  );
}
