import { useRef, useState } from 'react';
import {
  RiAddLine,
  RiDeleteBinLine,
  RiFileCopyLine,
  RiLoopLeftLine,
  RiPauseLine,
  RiPlayLine,
  RiScissorsLine,
  RiSkipBackLine,
  RiSkipForwardLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
} from '@remixicon/react';
import { cx } from '@/utils/cx';
import { computeShotRanges, type ShotConfig, type StudioProject } from './projectSchema';

const PILL =
  'border-0 outline-none cursor-pointer transition-all duration-150 ease-out active:scale-[0.98] rounded-lg inline-flex items-center justify-center text-[11px] font-medium whitespace-nowrap shrink-0 focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-1 focus-visible:ring-offset-background-primary-default';

const MOOD_COLORS: Record<string, string> = {
  GoldenHour: 'bg-amber-500/25 text-amber-100',
  StudioDay: 'bg-sky-500/25 text-sky-100',
  BrightPop: 'bg-cyan-500/25 text-cyan-100',
  Dawn: 'bg-rose-400/25 text-rose-100',
  MoonlitNight: 'bg-indigo-500/30 text-indigo-100',
  FoggyNight: 'bg-slate-500/30 text-slate-100',
  TorchNight: 'bg-orange-500/25 text-orange-100',
  OvercastStorm: 'bg-slate-400/25 text-slate-100',
  HookPunch: 'bg-amber-600/30 text-amber-100',
  WarmFlight: 'bg-yellow-500/25 text-yellow-100',
  WarmInterior: 'bg-orange-400/25 text-orange-100',
  MacroArchive: 'bg-emerald-500/25 text-emerald-100',
};

function fmtTime(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

export interface TimelineDockProps {
  project: StudioProject;
  currentTimeSec: number;
  playing: boolean;
  looping: boolean;
  speed: number;
  activeShotId: string;
  onSeek: (timeSec: number) => void;
  onTogglePlay: () => void;
  onStepFrames: (delta: number) => void;
  onToggleLoop: () => void;
  onSpeedChange: (speed: number) => void;
  onSelectShot: (shotId: string, jumpToStart: boolean) => void;
  onResizeShot: (shotId: string, nextDurationMs: number) => void;
  onAddShot: () => void;
  onDuplicateShot: (shotId: string) => void;
  onSplitShot: () => void;
  onDeleteShot: (shotId: string) => void;
}

export function TimelineDock(props: TimelineDockProps) {
  const { project, currentTimeSec, playing, looping, speed, activeShotId } = props;
  const { ranges, totalSec, totalFrames } = computeShotRanges(project.shots, project.fps);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);

  const safeTotal = Math.max(0.5, totalSec);
  const curFrame = Math.min(totalFrames - 1, Math.max(0, Math.floor(currentTimeSec * project.fps + 1e-6)));
  const playheadPct = Math.max(0, Math.min(100, (currentTimeSec / safeTotal) * 100));

  const scrubFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
    props.onSeek(u * safeTotal);
  };

  const handleRulerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubFromClientX(e.clientX);
  };

  const handleRulerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    scrubFromClientX(e.clientX);
  };

  const startResizeEdge = (e: React.PointerEvent<HTMLDivElement>, shot: ShotConfig) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startMs = shot.durationMs;
    const trackW = Math.max(200, trackRef.current?.clientWidth || 600);
    const msPerPx = (safeTotal * 1000) / trackW;

    const onMove = (me: PointerEvent) => {
      const next = Math.max(600, Math.min(15000, Math.round((startMs + (me.clientX - startX) * msPerPx) / 100) * 100));
      props.onResizeShot(shot.id, next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const activeIdx = ranges.findIndex((r) => r.shot.id === activeShotId);
  const jumpPrevShot = () => {
    if (activeIdx > 0) props.onSeek(ranges[activeIdx - 1].startSec);
    else props.onSeek(0);
  };
  const jumpNextShot = () => {
    if (activeIdx >= 0 && activeIdx < ranges.length - 1) props.onSeek(ranges[activeIdx + 1].startSec);
  };

  const tickCount = Math.max(4, Math.round(safeTotal));

  return (
    <div className="mx-2 mb-2 sm:mx-3 sm:mb-3 flex flex-col rounded-[14px] sm:rounded-[16px] bg-background-primary-default p-2 sm:p-2.5 gap-2 shadow-sm shrink-0">
      {/* Transport & Edit Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
        <div className="flex items-center justify-between lg:justify-start gap-2 min-w-0">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              title="Previous shot"
              aria-label="Previous shot"
              onClick={jumpPrevShot}
              className={cx(PILL, 'h-9 w-9 sm:h-8 sm:w-8 lg:h-7 lg:w-7 bg-background-secondary-default text-text-secondary hover:text-text-primary')}
            >
              <RiSkipBackLine className="size-4 lg:size-3.5" />
            </button>
            <button
              type="button"
              title="Step back one frame (Left arrow)"
              aria-label="Step back one frame"
              onClick={() => props.onStepFrames(-1)}
              className={cx(PILL, 'h-9 w-9 sm:h-8 sm:w-8 lg:h-7 lg:w-7 bg-background-secondary-default text-text-secondary hover:text-text-primary')}
            >
              <RiArrowLeftSLine className="size-4" />
            </button>
            <button
              type="button"
              title="Play or Pause (Space)"
              aria-label={playing ? 'Pause playback' : 'Start playback'}
              onClick={props.onTogglePlay}
              className={cx(PILL, 'h-9 px-3.5 sm:h-8 lg:h-7 lg:px-3 gap-1.5 bg-button-primary text-text-white')}
            >
              {playing ? <RiPauseLine className="size-4 lg:size-3.5" /> : <RiPlayLine className="size-4 lg:size-3.5" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              title="Step forward one frame (Right arrow)"
              aria-label="Step forward one frame"
              onClick={() => props.onStepFrames(1)}
              className={cx(PILL, 'h-9 w-9 sm:h-8 sm:w-8 lg:h-7 lg:w-7 bg-background-secondary-default text-text-secondary hover:text-text-primary')}
            >
              <RiArrowRightSLine className="size-4" />
            </button>
            <button
              type="button"
              title="Next shot"
              aria-label="Next shot"
              onClick={jumpNextShot}
              className={cx(PILL, 'h-9 w-9 sm:h-8 sm:w-8 lg:h-7 lg:w-7 bg-background-secondary-default text-text-secondary hover:text-text-primary')}
            >
              <RiSkipForwardLine className="size-4 lg:size-3.5" />
            </button>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-text-secondary whitespace-nowrap shrink-0 lg:ml-1.5">
            <span className="text-text-primary font-medium">{fmtTime(currentTimeSec)}</span>
            <span className="mx-1 text-text-tertiary">/</span>
            {fmtTime(totalSec)}
            <span className="hidden sm:inline text-text-tertiary"> · f{curFrame}/{totalFrames}</span>
          </span>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
          {[0.5, 1, 2].map((sp) => (
            <button
              key={sp}
              type="button"
              aria-pressed={speed === sp}
              onClick={() => props.onSpeedChange(sp)}
              className={cx(
                PILL,
                'h-8 px-2.5 lg:h-7 lg:px-2 text-[11px] lg:text-[10px]',
                speed === sp
                  ? 'bg-background-primary-hover text-text-primary'
                  : 'bg-background-secondary-default text-text-secondary hover:text-text-primary',
              )}
            >
              {sp}×
            </button>
          ))}
          <button
            type="button"
            title="Toggle loop playback"
            aria-label="Toggle loop playback"
            aria-pressed={looping}
            onClick={props.onToggleLoop}
            className={cx(
              PILL,
              'h-8 w-8 lg:h-7 lg:w-7',
              looping
                ? 'bg-background-primary-hover text-text-primary'
                : 'bg-background-secondary-default text-text-secondary hover:text-text-primary',
            )}
          >
            <RiLoopLeftLine className="size-3.5" />
          </button>
          <div className="mx-1 h-4 w-px bg-separator-border shrink-0" />
          <button
            type="button"
            title="Add new shot"
            onClick={props.onAddShot}
            className={cx(PILL, 'h-8 px-2.5 lg:h-7 lg:px-2 gap-1 bg-background-secondary-default text-text-primary hover:bg-background-primary-hover')}
          >
            <RiAddLine className="size-3.5" />
            Shot
          </button>
          <button
            type="button"
            title="Split active shot at playhead"
            onClick={props.onSplitShot}
            className={cx(PILL, 'h-8 px-2.5 lg:h-7 lg:px-2 gap-1 bg-background-secondary-default text-text-secondary hover:text-text-primary')}
          >
            <RiScissorsLine className="size-3.5" />
            Split
          </button>
          <button
            type="button"
            title="Duplicate active shot"
            aria-label="Duplicate active shot"
            onClick={() => props.onDuplicateShot(activeShotId)}
            className={cx(PILL, 'h-8 w-8 lg:h-7 lg:w-7 bg-background-secondary-default text-text-secondary hover:text-text-primary')}
          >
            <RiFileCopyLine className="size-3.5" />
          </button>
          <button
            type="button"
            title="Delete active shot"
            aria-label="Delete active shot"
            disabled={project.shots.length <= 1}
            onClick={() => props.onDeleteShot(activeShotId)}
            className={cx(
              PILL,
              'h-8 w-8 lg:h-7 lg:w-7 bg-background-secondary-default text-text-secondary hover:text-red-400 disabled:opacity-40 disabled:cursor-not-allowed',
            )}
          >
            <RiDeleteBinLine className="size-3.5" />
          </button>
          <div className="mx-1 h-4 w-px bg-separator-border shrink-0 hidden sm:block" />
          {[1, 1.6].map((z) => (
            <button
              key={z}
              type="button"
              aria-pressed={zoom === z}
              onClick={() => setZoom(z)}
              className={cx(
                PILL,
                'hidden sm:inline-flex h-8 px-2 lg:h-7 lg:px-1.5 text-[11px] lg:text-[10px]',
                zoom === z
                  ? 'bg-background-primary-hover text-text-primary'
                  : 'bg-background-secondary-default text-text-secondary hover:text-text-primary',
              )}
            >
              {z === 1 ? 'Fit' : '1.6×'}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Multi-Track Timeline */}
      <div className={cx('w-full overflow-x-auto overflow-y-hidden', zoom === 1 && 'sm:overflow-hidden')}>
        <div
          className="flex flex-col gap-1 min-w-[520px] sm:min-w-0"
          style={zoom > 1 ? { width: `${Math.round(zoom * 100)}%` } : undefined}
        >
          <div className="flex gap-2 min-w-0 pr-1.5">
            {/* Track Labels */}
            <div className="hidden sm:flex w-14 shrink-0 flex-col gap-1 text-[10px] font-medium text-text-tertiary">
              <div className="h-5 flex items-center">Time</div>
              <div className="h-11 sm:h-10 flex items-center">Shots</div>
              <div className="h-6 flex items-center">Captions</div>
              <div className="h-5 flex items-center">Notes</div>
            </div>

            {/* Interactive Track Canvas */}
            <div ref={trackRef} className="relative flex-1 min-w-0 flex flex-col gap-1 overflow-hidden">
              {/* Time Ruler */}
              <div
                role="slider"
                tabIndex={0}
                aria-label="Timeline scrubber"
                aria-valuemin={0}
                aria-valuemax={Number(totalSec.toFixed(2))}
                aria-valuenow={Number(currentTimeSec.toFixed(2))}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') { e.preventDefault(); props.onStepFrames(-1); }
                  if (e.key === 'ArrowRight') { e.preventDefault(); props.onStepFrames(1); }
                }}
                onPointerDown={handleRulerDown}
                onPointerMove={handleRulerMove}
                className="relative h-5 rounded-md bg-background-secondary-default cursor-ew-resize select-none touch-none outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
              >
                {Array.from({ length: tickCount + 1 }).map((_, i) => {
                  const pct = (i / tickCount) * 100;
                  return (
                    <div
                      key={i}
                      style={{ left: `${pct}%` }}
                      className="pointer-events-none absolute top-0 bottom-0 flex flex-col justify-between"
                    >
                      <span className="h-1.5 w-px bg-text-tertiary/60" />
                      {i % 2 === 0 && i < tickCount && (
                        <span className="text-[9px] font-mono tabular-nums text-text-tertiary pl-0.5 -mt-0.5">
                          {Math.round((i / tickCount) * safeTotal)}s
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Shots Lane */}
              <div className="relative h-11 sm:h-10 flex gap-0.5">
                {ranges.map((r) => {
                  const wPct = (r.durationSec / safeTotal) * 100;
                  const active = r.shot.id === activeShotId;
                  const moodCls = MOOD_COLORS[r.shot.mood] ?? 'bg-background-secondary-default text-text-primary';
                  return (
                    <div
                      key={r.shot.id}
                      style={{ width: `${wPct}%` }}
                      onClick={() => props.onSelectShot(r.shot.id, true)}
                      className={cx(
                        'relative h-full rounded-lg px-2 py-1 flex flex-col justify-between cursor-pointer overflow-hidden transition-opacity select-none',
                        moodCls,
                        active ? 'opacity-100 ring-1 ring-inset ring-white/30' : 'opacity-70 hover:opacity-95',
                      )}
                    >
                      <div className="flex items-center justify-between gap-1 min-w-0 pr-1.5">
                        <span className="text-[11px] font-semibold truncate">{r.shot.title}</span>
                        <span className="text-[9px] font-mono tabular-nums opacity-80 shrink-0">{r.durationSec.toFixed(1)}s</span>
                      </div>
                      <span className="text-[9px] opacity-80 truncate pr-1.5">
                        {r.shot.mood} · {r.shot.cameraMove}
                      </span>
                      <div
                        title="Drag to resize shot duration"
                        onPointerDown={(e) => startResizeEdge(e, r.shot)}
                        className="absolute right-0 top-0 bottom-0 w-3 sm:w-2.5 cursor-ew-resize bg-white/10 hover:bg-white/35 touch-none"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Captions Lane */}
              <div className="relative h-6 flex gap-0.5">
                {ranges.map((r) => {
                  const wPct = (r.durationSec / safeTotal) * 100;
                  return (
                    <div
                      key={r.shot.id}
                      style={{ width: `${wPct}%` }}
                      onClick={() => props.onSelectShot(r.shot.id, true)}
                      className="h-full rounded-md bg-background-secondary-default px-2 flex items-center cursor-pointer overflow-hidden hover:bg-background-primary-hover transition-colors"
                    >
                      <span className="text-[10px] text-text-secondary truncate">
                        {r.shot.showCaptions ? r.shot.vo || 'No caption' : 'Captions off'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Annotations Lane */}
              <div
                onPointerDown={handleRulerDown}
                className="relative h-5 rounded-md bg-background-secondary-default cursor-pointer"
              >
                {project.annotations.map((ann, idx) => {
                  const pct = Math.max(1, Math.min(99, (ann.timeSec / safeTotal) * 100));
                  return (
                    <button
                      key={ann.id}
                      type="button"
                      title={`#${idx + 1}: ${ann.comment || 'Annotation'} (${ann.timeSec.toFixed(2)}s)`}
                      aria-label={`Jump to note ${idx + 1}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        props.onSeek(ann.timeSec);
                      }}
                      style={{ left: `${pct}%` }}
                      className="border-0 outline-none absolute top-0.5 -translate-x-1/2 size-4 rounded-full bg-amber-400 text-[9px] font-bold text-black flex items-center justify-center cursor-pointer focus-visible:ring-2 focus-visible:ring-white"
                    >
                      {idx + 1}
                    </button>
                  );
                })}
                {project.annotations.length === 0 && (
                  <span className="px-2 text-[9px] text-text-tertiary leading-5 truncate block">
                    Use Inspect Box (I) to pin notes on the timeline
                  </span>
                )}
              </div>

              {/* Live Playhead */}
              <div
                style={{ left: `clamp(5px, ${playheadPct}%, calc(100% - 5px))` }}
                className="pointer-events-none absolute top-0 bottom-0 w-[2px] -translate-x-1/2 bg-accent-500 shadow-[0_0_8px_rgba(51,146,255,0.75)] z-10"
              >
                <div className="size-2.5 -ml-[4px] rounded-full bg-accent-500" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
