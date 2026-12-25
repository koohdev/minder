import type { RefObject } from 'react';
import { RiAddLine, RiDeleteBinLine, RiFileCopyLine } from '@remixicon/react';
import { cx } from '@/utils/cx';
import type { ProjectSummary } from './projectSchema';

const PILL_BASE =
  'border-0 outline-none cursor-pointer transition-all duration-150 ease-out active:scale-[0.98] rounded-lg inline-flex items-center justify-center text-[11px] font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-1 focus-visible:ring-offset-background-primary-default';

export interface MoviesSidebarSectionProps {
  projects: ProjectSummary[];
  activeProjectId: string;
  creatingMovie: boolean;
  newMovieTitle: string;
  newMovieTemplate: 'blank' | 'sample';
  confirmDeleteMovieId: string | null;
  movieBusy: boolean;
  newMovieInputRef: RefObject<HTMLInputElement | null>;
  onToggleCreate: () => void;
  onTitleChange: (title: string) => void;
  onTemplateChange: (tpl: 'blank' | 'sample') => void;
  onCreate: () => void;
  onCancelCreate: () => void;
  onSelect: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRequestDelete: (id: string | null) => void;
  onConfirmDelete: (id: string) => void;
}

export function MoviesSidebarSection({
  projects,
  activeProjectId,
  creatingMovie,
  newMovieTitle,
  newMovieTemplate,
  confirmDeleteMovieId,
  movieBusy,
  newMovieInputRef,
  onToggleCreate,
  onTitleChange,
  onTemplateChange,
  onCreate,
  onCancelCreate,
  onSelect,
  onDuplicate,
  onRequestDelete,
  onConfirmDelete,
}: MoviesSidebarSectionProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold text-text-secondary">
          Movies <span className="font-normal text-text-tertiary tabular-nums">· {projects.length}</span>
        </span>
        <button
          type="button"
          onClick={onToggleCreate}
          className={cx(
            PILL_BASE,
            'h-8 lg:h-6 px-2.5 lg:px-2 gap-0.5 bg-background-secondary-default text-text-primary hover:bg-background-primary-hover',
          )}
        >
          <RiAddLine className="size-3.5 lg:size-3" /> New
        </button>
      </div>

      {creatingMovie && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCreate();
          }}
          className="flex flex-col gap-2 rounded-[10px] bg-background-secondary-default p-2.5"
        >
          <input
            ref={newMovieInputRef}
            type="text"
            aria-label="New movie title"
            placeholder="Movie title…"
            value={newMovieTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onCancelCreate();
            }}
            className="h-9 lg:h-8 rounded-lg bg-background-primary-default px-2.5 text-xs text-text-primary border-0 outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
          />
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              aria-pressed={newMovieTemplate === 'blank'}
              onClick={() => onTemplateChange('blank')}
              className={cx(
                PILL_BASE,
                'h-8 lg:h-7 px-2',
                newMovieTemplate === 'blank'
                  ? 'bg-background-primary-hover text-text-primary'
                  : 'bg-background-primary-default text-text-secondary hover:text-text-primary',
              )}
            >
              Blank
            </button>
            <button
              type="button"
              aria-pressed={newMovieTemplate === 'sample'}
              onClick={() => onTemplateChange('sample')}
              className={cx(
                PILL_BASE,
                'h-8 lg:h-7 px-2',
                newMovieTemplate === 'sample'
                  ? 'bg-background-primary-hover text-text-primary'
                  : 'bg-background-primary-default text-text-secondary hover:text-text-primary',
              )}
            >
              Sample
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1">
            <button
              type="submit"
              disabled={movieBusy}
              className={cx(
                PILL_BASE,
                'h-8 lg:h-7 px-2 bg-accent-500 text-white hover:bg-accent-600 disabled:opacity-50',
              )}
            >
              Create
            </button>
            <button
              type="button"
              onClick={onCancelCreate}
              className={cx(
                PILL_BASE,
                'h-8 lg:h-7 px-2 bg-background-primary-default text-text-secondary hover:text-text-primary',
              )}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-1">
        {projects.map((m) => {
          const isAct = m.id === activeProjectId;
          const confirming = confirmDeleteMovieId === m.id;
          return (
            <div
              key={m.id}
              className={cx(
                'flex items-center gap-1 rounded-[10px] px-2.5 py-2 lg:py-1.5 transition-colors',
                isAct
                  ? 'bg-background-primary-hover text-text-primary'
                  : 'bg-background-secondary-default text-text-secondary hover:text-text-primary',
              )}
            >
              <button
                type="button"
                disabled={movieBusy}
                onClick={() => onSelect(m.id)}
                className="flex min-w-0 flex-1 flex-col items-start text-left bg-transparent border-0 outline-none cursor-pointer p-0 focus-visible:ring-2 focus-visible:ring-accent-500 rounded-md"
              >
                <span className="text-[12px] font-semibold truncate w-full text-inherit">
                  {m.title}
                </span>
                <span className="text-[10px] text-text-tertiary truncate w-full tabular-nums">
                  {m.shotCount} {m.shotCount === 1 ? 'shot' : 'shots'} · {m.totalDurationSec.toFixed(1)}s · {m.fps}fps
                </span>
              </button>
              {confirming ? (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={movieBusy}
                    onClick={() => onConfirmDelete(m.id)}
                    className={cx(PILL_BASE, 'h-7 lg:h-6 px-2 bg-red-500/20 text-red-300 hover:bg-red-500/30')}
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(null)}
                    className={cx(
                      PILL_BASE,
                      'h-7 lg:h-6 px-2 bg-background-primary-default text-text-secondary hover:text-text-primary',
                    )}
                  >
                    No
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={movieBusy}
                    title={`Duplicate ${m.title}`}
                    aria-label={`Duplicate ${m.title}`}
                    onClick={() => onDuplicate(m.id)}
                    className={cx(
                      PILL_BASE,
                      'size-8 lg:size-6 px-0 bg-transparent text-text-tertiary hover:bg-background-primary-default hover:text-text-primary disabled:opacity-40',
                    )}
                  >
                    <RiFileCopyLine className="size-3.5 lg:size-3" />
                  </button>
                  <button
                    type="button"
                    disabled={movieBusy || projects.length <= 1}
                    title={projects.length <= 1 ? 'Keep at least one movie' : `Delete ${m.title}`}
                    aria-label={`Delete ${m.title}`}
                    onClick={() => onRequestDelete(m.id)}
                    className={cx(
                      PILL_BASE,
                      'size-8 lg:size-6 px-0 bg-transparent text-text-tertiary hover:bg-background-primary-default hover:text-red-400 disabled:opacity-30',
                    )}
                  >
                    <RiDeleteBinLine className="size-3.5 lg:size-3" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
