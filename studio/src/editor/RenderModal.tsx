import { useEffect, useRef, useState } from 'react';
import {
  RiCloseLine,
  RiDownloadLine,
  RiFilmLine,
  RiStopLine,
} from '@remixicon/react';
import { cx } from '@/utils/cx';
import type { AspectPreset } from '../styleProfile';
import { computeShotRanges, type StudioProject } from './projectSchema';
import type { VideoEditorHandle } from './VideoEditorViewport';

const PILL =
  'border-0 outline-none ring-0 cursor-pointer transition-all duration-150 ease-out active:scale-[0.98] rounded-lg inline-flex items-center justify-center text-[12px] font-medium';

interface SavedRender {
  file: string;
  url: string;
  sizeBytes: number;
  createdAt: string;
}

export interface RenderModalProps {
  open: boolean;
  onClose: () => void;
  project: StudioProject;
  aspect: AspectPreset;
  activeShotId: string;
  editorRef: React.RefObject<VideoEditorHandle | null>;
}

function getResPresets(aspect: AspectPreset): Array<{ id: string; label: string; w: number; h: number }> {
  if (aspect === '16:9') {
    return [
      { id: 'draft', label: '960×540 Draft', w: 960, h: 540 },
      { id: 'hd', label: '1280×720 HD', w: 1280, h: 720 },
      { id: 'fhd', label: '1920×1080 Full', w: 1920, h: 1080 },
    ];
  }
  if (aspect === '1:1') {
    return [
      { id: 'draft', label: '540×540 Draft', w: 540, h: 540 },
      { id: 'hd', label: '720×720 HD', w: 720, h: 720 },
      { id: 'fhd', label: '1080×1080 Full', w: 1080, h: 1080 },
    ];
  }
  return [
    { id: 'draft', label: '540×960 Draft', w: 540, h: 960 },
    { id: 'hd', label: '720×1280 HD', w: 720, h: 1280 },
    { id: 'fhd', label: '1080×1920 Full', w: 1080, h: 1920 },
  ];
}

export function RenderModal({ open, onClose, project, aspect, activeShotId, editorRef }: RenderModalProps) {
  const presets = getResPresets(aspect);
  const [resId, setResId] = useState('draft');
  const [fps, setFps] = useState<24 | 30>(project.fps);
  const [scope, setScope] = useState<'full' | 'shot'>('full');
  const [withCaptions, setWithCaptions] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [latestUrl, setLatestUrl] = useState<string | null>(null);
  const [savedRenders, setSavedRenders] = useState<SavedRender[]>([]);
  const cancelRef = useRef(false);
  const jobIdRef = useRef<string | null>(null);

  const loadRenders = async () => {
    try {
      const r = await fetch('/api/renders');
      const data = await r.json();
      setSavedRenders(Array.isArray(data.renders) ? data.renders : []);
    } catch {}
  };

  useEffect(() => {
    if (open) {
      setError(null);
      loadRenders();
    }
  }, [open]);

  if (!open) return null;

  const chosen = presets.find((p) => p.id === resId) ?? presets[0];
  const { ranges, totalSec } = computeShotRanges(project.shots, fps);
  const activeRange = ranges.find((r) => r.shot.id === activeShotId) ?? ranges[0];
  const startSec = scope === 'shot' ? activeRange.startSec : 0;
  const durationSec = scope === 'shot' ? activeRange.durationSec : totalSec;
  const totalFrames = Math.max(1, Math.round(durationSec * fps));

  const startRender = async () => {
    const editor = editorRef.current;
    if (!editor) {
      setError('Editor viewport is not mounted.');
      return;
    }
    cancelRef.current = false;
    setRendering(true);
    setError(null);
    setProgress(0);
    setStatusText('Starting ffmpeg render job...');

    try {
      const startRes = await fetch('/api/render/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: scope === 'shot' ? `${project.title}-${activeRange.shot.id}` : project.title,
          width: chosen.w,
          height: chosen.h,
          fps,
        }),
      });
      const startData = await startRes.json();
      if (!startRes.ok || !startData.jobId) {
        throw new Error(startData.error || 'Could not start render job');
      }
      const jobId: string = startData.jobId;
      jobIdRef.current = jobId;
      const t0 = performance.now();

      for (let i = 0; i < totalFrames; i++) {
        if (cancelRef.current) {
          await fetch('/api/render/cancel', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jobId }),
          });
          setStatusText('Render cancelled.');
          return;
        }
        const timeSec = startSec + i / fps;
        const blob = await editor.captureFrameBlob({
          timeSec,
          width: chosen.w,
          height: chosen.h,
          withCaptions,
        });
        const fRes = await fetch(`/api/render/frame?jobId=${encodeURIComponent(jobId)}&index=${i}`, {
          method: 'POST',
          headers: { 'Content-Type': 'image/jpeg' },
          body: blob,
        });
        if (!fRes.ok) {
          throw new Error(`Frame ${i} upload failed`);
        }
        const frac = (i + 1) / totalFrames;
        setProgress(frac);
        const elapsed = (performance.now() - t0) / 1000;
        const eta = frac > 0.02 ? Math.max(0, elapsed * (1 - frac) / frac) : 0;
        setStatusText(`Frame ${i + 1} / ${totalFrames} · ${Math.round(frac * 100)}%${eta > 0 ? ` · ~${Math.ceil(eta)}s left` : ''}`);
      }

      setStatusText('Encoding MP4 (H.264 yuv420p) with ffmpeg...');
      const finishRes = await fetch('/api/render/finish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId }),
      });
      const finishData = await finishRes.json();
      if (!finishRes.ok || !finishData.ok) {
        throw new Error(finishData.error || 'ffmpeg encoding failed');
      }
      setLatestUrl(finishData.url);
      setStatusText(`Saved ${finishData.file} (${(finishData.sizeBytes / (1024 * 1024)).toFixed(2)} MB)`);
      loadRenders();
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      editorRef.current?.restoreViewportSize();
      jobIdRef.current = null;
      setRendering(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={() => !rendering && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-[20px] bg-background-primary-default p-5 shadow-xl flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RiFilmLine className="size-5 text-accent-400" />
            <span className="text-body-semibold text-text-primary">Render Video (MP4)</span>
          </div>
          <button
            type="button"
            disabled={rendering}
            onClick={onClose}
            className={cx(PILL, 'size-8 bg-background-secondary-default text-text-secondary hover:text-text-primary disabled:opacity-40')}
          >
            <RiCloseLine className="size-4" />
          </button>
        </div>

        <p className="text-[12px] text-text-secondary leading-relaxed">
          Deterministically captures every WebGL frame from your saved project state (actors, clothes, positions, camera moves, moods &amp; captions) and encodes H.264 <code className="text-text-primary">.mp4</code> via local <code className="text-text-primary">ffmpeg</code> into <code className="text-text-primary">studio/public/renders/</code>.
        </p>

        <div className="grid grid-cols-3 gap-1.5">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={rendering}
              onClick={() => setResId(p.id)}
              className={cx(
                PILL,
                'h-9 px-2',
                resId === p.id
                  ? 'bg-background-primary-hover text-text-primary'
                  : 'bg-background-secondary-default text-text-secondary hover:text-text-primary',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={rendering}
            onClick={() => setScope('full')}
            className={cx(
              PILL,
              'h-8 px-2',
              scope === 'full' ? 'bg-background-primary-hover text-text-primary' : 'bg-background-secondary-default text-text-secondary',
            )}
          >
            Full ({totalSec.toFixed(1)}s)
          </button>
          <button
            type="button"
            disabled={rendering}
            onClick={() => setScope('shot')}
            className={cx(
              PILL,
              'h-8 px-2',
              scope === 'shot' ? 'bg-background-primary-hover text-text-primary' : 'bg-background-secondary-default text-text-secondary',
            )}
          >
            Shot ({activeRange.durationSec.toFixed(1)}s)
          </button>
          <button
            type="button"
            disabled={rendering}
            onClick={() => setFps((f) => (f === 30 ? 24 : 30))}
            className={cx(PILL, 'h-8 px-2 bg-background-secondary-default text-text-primary')}
          >
            {fps} fps
          </button>
        </div>

        <button
          type="button"
          disabled={rendering}
          onClick={() => setWithCaptions((v) => !v)}
          className={cx(
            PILL,
            'h-8 px-3 self-start',
            withCaptions ? 'bg-background-primary-hover text-text-primary' : 'bg-background-secondary-default text-text-secondary',
          )}
        >
          Burn-in Captions: {withCaptions ? 'ON' : 'OFF'}
        </button>

        {rendering && (
          <div className="flex flex-col gap-1.5">
            <div className="h-2.5 w-full rounded-full bg-background-secondary-default overflow-hidden">
              <div
                className="h-full rounded-full bg-accent-500 transition-all duration-150"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
            <span className="text-[11px] font-mono text-text-secondary">{statusText}</span>
          </div>
        )}
        {!rendering && statusText && !error && (
          <p className="text-[11px] text-lime-300 font-mono">{statusText}</p>
        )}
        {error && <p className="text-[11px] text-red-400">{error}</p>}

        <div className="flex items-center justify-end gap-2">
          {rendering ? (
            <button
              type="button"
              onClick={() => { cancelRef.current = true; }}
              className={cx(PILL, 'h-9 px-4 gap-1.5 bg-red-500/20 text-red-300 hover:bg-red-500/30')}
            >
              <RiStopLine className="size-4" />
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={startRender}
              className={cx(PILL, 'h-9 px-4 gap-1.5 bg-button-primary text-text-white')}
            >
              <RiFilmLine className="size-4" />
              Render {totalFrames} Frames
            </button>
          )}
        </div>

        {latestUrl && (
          <div className="flex flex-col gap-2 rounded-[14px] bg-background-secondary-default p-3">
            <video src={latestUrl} controls className="w-full max-h-64 rounded-xl bg-black" />
            <a
              href={latestUrl}
              download
              className={cx(PILL, 'h-8 px-3 gap-1.5 bg-background-primary-hover text-text-primary no-underline self-start')}
            >
              <RiDownloadLine className="size-3.5" />
              Download Latest MP4
            </a>
          </div>
        )}

        {savedRenders.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-text-secondary">Previous Renders</span>
            {savedRenders.slice(0, 5).map((r) => (
              <div
                key={r.file}
                className="flex items-center justify-between gap-2 rounded-lg bg-background-secondary-default px-3 py-1.5 text-[11px]"
              >
                <button
                  type="button"
                  onClick={() => setLatestUrl(r.url)}
                  className="border-0 outline-none ring-0 bg-transparent text-text-primary hover:underline truncate cursor-pointer text-left"
                >
                  {r.file}
                </button>
                <span className="text-text-tertiary shrink-0 font-mono">
                  {(r.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
