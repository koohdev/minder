import { useEffect, useRef, useState } from 'react';
import { RiCheckLine, RiCloseLine, RiFileCopyLine } from '@remixicon/react';
import { cx } from '@/utils/cx';
import {
  type NormRect,
  type RegionAnnotation,
  type RegionInspection,
} from './regionInspect';

interface RegionAnnotatorOverlayProps {
  active: boolean;
  annotations: RegionAnnotation[];
  onInspect: (rect: NormRect) => RegionInspection | null;
  onAddAnnotation: (ann: Omit<RegionAnnotation, 'id'>) => RegionAnnotation;
  onDeleteAnnotation: (id: number) => void;
  onCopySingle: (ann: RegionAnnotation) => void;
}

export function RegionAnnotatorOverlay({
  active,
  annotations,
  onInspect,
  onAddAnnotation,
  onDeleteAnnotation,
  onCopySingle,
}: RegionAnnotatorOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const [dragRect, setDragRect] = useState<NormRect | null>(null);
  const [draftRect, setDraftRect] = useState<NormRect | null>(null);
  const [draftInspection, setDraftInspection] = useState<RegionInspection | null>(null);
  const [comment, setComment] = useState('');
  const [copiedId, setCopiedId] = useState<'draft' | number | null>(null);
  const [selectedAnnId, setSelectedAnnId] = useState<number | null>(null);

  useEffect(() => {
    if (draftRect) {
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [draftRect]);

  useEffect(() => {
    if (!active) {
      dragStartRef.current = null;
      setDragRect(null);
      setDraftRect(null);
      setDraftInspection(null);
      setComment('');
      setSelectedAnnId(null);
    }
  }, [active]);

  const toNorm = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (clientX - r.left) / Math.max(1, r.width)));
    const y = Math.min(1, Math.max(0, (clientY - r.top) / Math.max(1, r.height)));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active || e.button !== 0) return;
    // Don't start a new drag when clicking inside the popover or a pin
    if ((e.target as HTMLElement).closest('[data-annotator-ui="true"]')) return;
    e.preventDefault();
    e.stopPropagation();
    setSelectedAnnId(null);
    setDraftRect(null);
    setDraftInspection(null);
    setComment('');
    const pt = toNorm(e.clientX, e.clientY);
    dragStartRef.current = pt;
    setDragRect({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    e.preventDefault();
    const pt = toNorm(e.clientX, e.clientY);
    setDragRect({
      x0: Math.min(dragStartRef.current.x, pt.x),
      y0: Math.min(dragStartRef.current.y, pt.y),
      x1: Math.max(dragStartRef.current.x, pt.x),
      y1: Math.max(dragStartRef.current.y, pt.y),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    e.preventDefault();
    const el = containerRef.current;
    const pt = toNorm(e.clientX, e.clientY);
    const rect: NormRect = {
      x0: Math.min(dragStartRef.current.x, pt.x),
      y0: Math.min(dragStartRef.current.y, pt.y),
      x1: Math.max(dragStartRef.current.x, pt.x),
      y1: Math.max(dragStartRef.current.y, pt.y),
    };
    dragStartRef.current = null;
    setDragRect(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    const wPx = el ? (rect.x1 - rect.x0) * el.clientWidth : 0;
    const hPx = el ? (rect.y1 - rect.y0) * el.clientHeight : 0;
    if (wPx < 10 || hPx < 10) return;

    const inspection = onInspect(rect);
    setDraftRect(rect);
    setDraftInspection(inspection);
    setComment('');
  };

  const cancelDraft = () => {
    setDraftRect(null);
    setDraftInspection(null);
    setComment('');
  };

  const commitDraft = (copyAfter: boolean) => {
    if (!draftRect) return;
    const created = onAddAnnotation({
      rect: draftRect,
      comment: comment.trim(),
      inspection: draftInspection,
    });
    if (copyAfter) {
      onCopySingle(created);
      setCopiedId(created.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === created.id ? null : cur)), 1400);
    }
    setDraftRect(null);
    setDraftInspection(null);
    setComment('');
  };

  const copyDraftDirect = () => {
    if (!draftRect) return;
    const temp: RegionAnnotation = {
      id: annotations.length + 1,
      rect: draftRect,
      comment: comment.trim(),
      inspection: draftInspection,
    };
    onCopySingle(temp);
    setCopiedId('draft');
    window.setTimeout(() => setCopiedId((cur) => (cur === 'draft' ? null : cur)), 1400);
  };

  const boxStyle = (r: NormRect): React.CSSProperties => ({
    left: `${r.x0 * 100}%`,
    top: `${r.y0 * 100}%`,
    width: `${(r.x1 - r.x0) * 100}%`,
    height: `${(r.y1 - r.y0) * 100}%`,
  });

  // Compute popover anchor inside viewport so it never clips off edges
  const getPopoverStyle = (r: NormRect): React.CSSProperties => {
    const placeAbove = r.y1 > 0.72;
    const leftPct = Math.min(Math.max(r.x0 * 100, 2), 54);
    if (placeAbove) {
      return {
        left: `${leftPct}%`,
        bottom: `${Math.max(2, (1 - r.y0) * 100 + 2)}%`,
      };
    }
    return {
      left: `${leftPct}%`,
      top: `${Math.min(72, r.y1 * 100 + 2)}%`,
    };
  };

  const primaryPart = draftInspection?.parts[0];

  if (!active && annotations.length === 0) return null;

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={cx(
        'absolute inset-0 z-20 select-none overflow-hidden',
        active ? 'pointer-events-auto cursor-crosshair touch-none' : 'pointer-events-none',
      )}
    >
      {/* Existing pinned annotation boxes */}
      {annotations.map((ann, idx) => {
        const isSel = selectedAnnId === ann.id;
        return (
          <div
            key={ann.id}
            style={boxStyle(ann.rect)}
            data-annotator-ui="true"
            onClick={(e) => {
              if (!active) return;
              e.stopPropagation();
              setSelectedAnnId((cur) => (cur === ann.id ? null : ann.id));
            }}
            className={cx(
              'absolute rounded-[4px] transition-colors duration-150',
              active ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none',
              isSel
                ? 'bg-accent-500/25 border-2 border-accent-400'
                : 'bg-accent-500/14 border border-accent-500/80',
            )}
          >
            <span className="absolute -top-2.5 -left-2.5 flex size-5 items-center justify-center rounded-full bg-button-primary text-caption-2-medium text-text-white shadow-sm">
              {idx + 1}
            </span>

            {active && isSel && (
              <div
                data-annotator-ui="true"
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 top-[calc(100%+8px)] z-30 flex flex-col gap-2 w-64 rounded-[12px] bg-background-primary-default p-3 shadow-lg"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-caption-1-semibold text-text-primary truncate">
                    #{idx + 1} · {ann.inspection?.parts[0]?.name || 'Gap / Empty Space'}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove annotation"
                    onClick={() => {
                      onDeleteAnnotation(ann.id);
                      setSelectedAnnId(null);
                    }}
                    className="border-0 outline-none ring-0 bg-transparent text-text-tertiary hover:text-text-primary cursor-pointer p-0.5 rounded"
                  >
                    <RiCloseLine className="size-4" />
                  </button>
                </div>
                {ann.comment && (
                  <p className="text-caption-2-medium text-text-secondary break-words">{ann.comment}</p>
                )}
                {ann.inspection?.parts[0] && (
                  <span className="text-caption-2-medium text-text-tertiary font-mono">
                    [{ann.inspection.parts[0].hitPoint.x.toFixed(2)}, {ann.inspection.parts[0].hitPoint.y.toFixed(2)}, {ann.inspection.parts[0].hitPoint.z.toFixed(2)}]
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onCopySingle(ann);
                    setCopiedId(ann.id);
                    window.setTimeout(() => setCopiedId((cur) => (cur === ann.id ? null : cur)), 1400);
                  }}
                  className="border-0 outline-none ring-0 cursor-pointer h-7 px-2.5 rounded-[8px] bg-button-primary text-text-white text-caption-2-medium inline-flex items-center justify-center gap-1.5"
                >
                  {copiedId === ann.id ? <RiCheckLine className="size-3.5" /> : <RiFileCopyLine className="size-3.5" />}
                  {copiedId === ann.id ? 'Copied' : 'Copy for AI'}
                </button>
              </div>
            )}
          </div>
        );
      })}

      {/* Live drag marquee */}
      {dragRect && (
        <div
          style={boxStyle(dragRect)}
          className="pointer-events-none absolute rounded-[4px] bg-accent-500/22 border-2 border-accent-500 shadow-[0_0_0_1px_rgba(255,255,255,0.2)]"
        />
      )}

      {/* Draft selection box */}
      {draftRect && (
        <>
          <div
            style={boxStyle(draftRect)}
            className="pointer-events-none absolute rounded-[4px] bg-accent-500/24 border-2 border-accent-400 shadow-[0_0_0_1px_rgba(255,255,255,0.25)]"
          />

          {/* Comment popover (responsive on mobile and desktop) */}
          <div
            data-annotator-ui="true"
            style={getPopoverStyle(draftRect)}
            className="pointer-events-auto absolute z-30 w-[calc(100%-16px)] sm:w-[340px] max-w-[340px] rounded-[14px] bg-background-primary-default/95 backdrop-blur-md p-3 shadow-xl flex flex-col gap-2.5 cursor-default"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {/* Detected 3D part badge row */}
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="text-caption-2-medium text-text-secondary truncate">
                {primaryPart
                  ? `Part: ${primaryPart.name}`
                  : draftInspection?.nearbyParts[0]
                    ? `Gap near: ${draftInspection.nearbyParts[0]}`
                    : 'Empty space / Gap'}
              </span>
              {primaryPart && (
                <span className="text-caption-2-medium text-text-tertiary font-mono shrink-0">
                  [{primaryPart.hitPoint.x.toFixed(2)}, {primaryPart.hitPoint.y.toFixed(2)}, {primaryPart.hitPoint.z.toFixed(2)}]
                </span>
              )}
            </div>

            <input
              ref={inputRef}
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') cancelDraft();
                else if (e.key === 'Enter') {
                  e.preventDefault();
                  commitDraft(true);
                }
              }}
              placeholder="Leave a comment"
              className="w-full h-10 sm:h-9 rounded-[8px] bg-background-secondary-default px-3 text-body-regular text-text-primary placeholder:text-text-tertiary border-0 outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
            />

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={cancelDraft}
                className="border-0 outline-none cursor-pointer h-10 sm:h-8 px-3 rounded-[8px] bg-transparent hover:bg-background-secondary-default text-caption-1-semibold text-text-secondary transition-colors focus-visible:ring-2 focus-visible:ring-accent-500"
              >
                Cancel
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={copyDraftDirect}
                  title="Copy markdown report without pinning"
                  className="border-0 outline-none cursor-pointer h-10 sm:h-8 px-3 sm:px-2.5 rounded-[8px] bg-background-secondary-default hover:bg-background-tertiary-hover text-caption-1-semibold text-text-primary inline-flex items-center gap-1.5 transition-colors focus-visible:ring-2 focus-visible:ring-accent-500"
                >
                  {copiedId === 'draft' ? <RiCheckLine className="size-3.5" /> : <RiFileCopyLine className="size-3.5" />}
                  {copiedId === 'draft' ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => commitDraft(true)}
                  className="border-0 outline-none cursor-pointer h-10 sm:h-8 px-3 rounded-[8px] bg-button-primary hover:opacity-95 text-caption-1-semibold text-text-white transition-opacity focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-1"
                >
                  Add Comment
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
