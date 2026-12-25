import { useEffect, useRef, useState } from 'react';
import {
  createDefaultProject,
  createNewProject,
  normalizeProject,
  slugifyProjectId,
  summarizeProject,
  type ProjectSummary,
  type StudioProject,
} from './projectSchema';

const ACTIVE_PROJECT_KEY = 'director-studio-active-project-id';

export interface UseMovieLibraryOptions {
  onActivate: (movie: StudioProject, closeMobileDrawer?: boolean) => void;
  onOpenCreator?: () => void;
}

export function useMovieLibrary(opts: UseMovieLibraryOptions) {
  const onActivateRef = useRef(opts.onActivate);
  onActivateRef.current = opts.onActivate;
  const onOpenCreatorRef = useRef(opts.onOpenCreator);
  onOpenCreatorRef.current = opts.onOpenCreator;

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [project, setProject] = useState<StudioProject>(() => createDefaultProject());
  const [projectLoaded, setProjectLoaded] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [creatingMovie, setCreatingMovie] = useState(false);
  const [newMovieTitle, setNewMovieTitle] = useState('');
  const [newMovieTemplate, setNewMovieTemplate] = useState<'blank' | 'sample'>('blank');
  const [confirmDeleteMovieId, setConfirmDeleteMovieId] = useState<string | null>(null);
  const [movieBusy, setMovieBusy] = useState(false);
  const [historyTick, setHistoryTick] = useState(0);

  const loadedProjectIdRef = useRef<string | null>(null);
  const skipNextSaveRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<{ id: string; doc: StudioProject } | null>(null);
  const newMovieInputRef = useRef<HTMLInputElement | null>(null);
  const undoStackRef = useRef<StudioProject[]>([]);
  const redoStackRef = useRef<StudioProject[]>([]);

  const applyActiveMovie = (next: StudioProject, closeMobileDrawer = false) => {
    skipNextSaveRef.current = true;
    loadedProjectIdRef.current = next.id;
    undoStackRef.current = [];
    redoStackRef.current = [];
    setHistoryTick((n) => n + 1);
    setProject(next);
    setSaveStatus('saved');
    try {
      window.localStorage.setItem(ACTIVE_PROJECT_KEY, next.id);
    } catch {
      // ignore storage errors
    }
    onActivateRef.current(next, closeMobileDrawer);
  };

  // Load saved movie library from disk on mount (auto-migrates legacy studio/project.json)
  useEffect(() => {
    let cancelled = false;
    const bootstrap = async () => {
      try {
        const listRes = await fetch('/api/projects');
        const listData = listRes.ok ? await listRes.json() : null;
        const listed: ProjectSummary[] = Array.isArray(listData?.projects) ? listData.projects : [];
        if (cancelled) return;

        if (listed.length > 0) {
          setProjects(listed);
          let preferredId = listed[0].id;
          try {
            const storedId = window.localStorage.getItem(ACTIVE_PROJECT_KEY);
            if (storedId && listed.some((m) => m.id === storedId)) preferredId = storedId;
          } catch {
            // ignore storage errors
          }
          const docRes = await fetch(`/api/projects/${encodeURIComponent(preferredId)}`);
          const docData = docRes.ok ? await docRes.json() : null;
          const hydrated = docData?.exists ? normalizeProject(docData.project) : null;
          if (!cancelled && hydrated) {
            applyActiveMovie(hydrated);
          } else if (!cancelled) {
            loadedProjectIdRef.current = preferredId;
          }
          if (!cancelled) setProjectLoaded(true);
          return;
        }

        // Empty library: seed from legacy /api/project or default sample movie and save it
        let seed: StudioProject | null = null;
        try {
          const legacyRes = await fetch('/api/project');
          const legacyData = legacyRes.ok ? await legacyRes.json() : null;
          seed = legacyData?.exists ? normalizeProject(legacyData.project) : null;
        } catch {
          seed = null;
        }
        const initial = seed ?? createDefaultProject();
        const saveRes = await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(initial),
        });
        const saveData = saveRes.ok ? await saveRes.json() : null;
        const persisted = normalizeProject(saveData?.project) ?? initial;
        const summary: ProjectSummary = saveData?.summary ?? summarizeProject(persisted);
        if (!cancelled) {
          setProjects([summary]);
          applyActiveMovie(persisted);
          setProjectLoaded(true);
        }
      } catch {
        if (!cancelled) {
          setProjects((prev) => (prev.length > 0 ? prev : [summarizeProject(project)]));
          loadedProjectIdRef.current = project.id;
          setProjectLoaded(true);
        }
      }
    };
    void bootstrap();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save active movie to studio/projects/<id>.json on every edit (debounced 250ms)
  useEffect(() => {
    if (!projectLoaded) return;
    if (loadedProjectIdRef.current !== project.id) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    const liveSummary = summarizeProject(project);
    setProjects((prev) => {
      const idx = prev.findIndex((m) => m.id === project.id);
      if (idx === -1) return [liveSummary, ...prev];
      const next = [...prev];
      next[idx] = { ...next[idx], ...liveSummary, updatedAt: next[idx].updatedAt };
      return next;
    });

    setSaveStatus('saving');
    const savingId = project.id;
    pendingSaveRef.current = { id: savingId, doc: project };
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const timer = window.setTimeout(() => {
      saveTimerRef.current = null;
      const pending = pendingSaveRef.current;
      if (!pending || pending.id !== savingId) return;
      pendingSaveRef.current = null;
      fetch(`/api/projects/${encodeURIComponent(savingId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...pending.doc, updatedAt: new Date().toISOString() }),
      })
        .then(async (r) => {
          if (!r.ok) {
            setSaveStatus('error');
            return;
          }
          const data = await r.json().catch(() => null);
          if (data?.summary) {
            setProjects((prev) => prev.map((m) => (m.id === savingId ? data.summary : m)));
          }
          setSaveStatus('saved');
        })
        .catch(() => setSaveStatus('error'));
    }, 250);
    saveTimerRef.current = timer;
    return () => {
      if (saveTimerRef.current === timer) {
        window.clearTimeout(timer);
        saveTimerRef.current = null;
      }
    };
  }, [project, projectLoaded]);

  const flushPendingSave = async () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;
    try {
      const r = await fetch(`/api/projects/${encodeURIComponent(pending.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...pending.doc, updatedAt: new Date().toISOString() }),
      });
      if (r.ok) {
        const data = await r.json().catch(() => null);
        if (data?.summary) {
          setProjects((prev) => prev.map((m) => (m.id === pending.id ? data.summary : m)));
        }
        setSaveStatus('saved');
      }
    } catch {
      setSaveStatus('error');
    }
  };

  const openNewMovieForm = () => {
    setCreatingMovie(true);
    setConfirmDeleteMovieId(null);
    setNewMovieTitle('');
    setNewMovieTemplate('blank');
    onOpenCreatorRef.current?.();
    window.setTimeout(() => newMovieInputRef.current?.focus(), 40);
  };

  const handleSelectMovie = async (id: string, force = false) => {
    if (!force && id === project.id) {
      onActivateRef.current(project, true);
      return;
    }
    setConfirmDeleteMovieId(null);
    setMovieBusy(true);
    try {
      await flushPendingSave();
      const r = await fetch(`/api/projects/${encodeURIComponent(id)}`);
      const data = r.ok ? await r.json() : null;
      const hydrated = data?.exists ? normalizeProject(data.project) : null;
      if (hydrated) {
        applyActiveMovie(hydrated, true);
      } else {
        setSaveStatus('error');
      }
    } catch {
      setSaveStatus('error');
    } finally {
      setMovieBusy(false);
    }
  };

  const handleCreateMovie = async () => {
    if (movieBusy) return;
    const fresh = createNewProject(newMovieTitle, newMovieTemplate);
    setMovieBusy(true);
    try {
      await flushPendingSave();
      const r = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fresh),
      });
      const data = r.ok ? await r.json() : null;
      const saved = normalizeProject(data?.project) ?? fresh;
      const summary: ProjectSummary = data?.summary ?? summarizeProject(saved);
      setProjects((prev) => [summary, ...prev.filter((m) => m.id !== summary.id)]);
      applyActiveMovie(saved);
      setCreatingMovie(false);
      setNewMovieTitle('');
    } catch {
      setSaveStatus('error');
    } finally {
      setMovieBusy(false);
    }
  };

  const handleDuplicateMovie = async (sourceId: string) => {
    if (movieBusy) return;
    setConfirmDeleteMovieId(null);
    setMovieBusy(true);
    try {
      await flushPendingSave();
      let src: StudioProject | null = sourceId === project.id ? project : null;
      if (!src) {
        const r = await fetch(`/api/projects/${encodeURIComponent(sourceId)}`);
        const data = r.ok ? await r.json() : null;
        src = data?.exists ? normalizeProject(data.project) : null;
      }
      if (!src) return;
      const cloneTitle = `${src.title} (Copy)`;
      const clonedData: StudioProject =
        typeof structuredClone === 'function'
          ? structuredClone(src)
          : JSON.parse(JSON.stringify(src));
      const clone: StudioProject = {
        ...clonedData,
        id: slugifyProjectId(cloneTitle),
        title: cloneTitle,
        updatedAt: new Date().toISOString(),
        annotations: [],
      };
      const r = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clone),
      });
      const data = r.ok ? await r.json() : null;
      const saved = normalizeProject(data?.project) ?? clone;
      const summary: ProjectSummary = data?.summary ?? summarizeProject(saved);
      setProjects((prev) => [summary, ...prev.filter((m) => m.id !== summary.id)]);
      applyActiveMovie(saved);
    } catch {
      setSaveStatus('error');
    } finally {
      setMovieBusy(false);
    }
  };

  const handleDeleteMovie = async (id: string) => {
    if (movieBusy || projects.length <= 1) return;
    setConfirmDeleteMovieId(null);
    setMovieBusy(true);
    try {
      if (id !== project.id) {
        await flushPendingSave();
      } else {
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        pendingSaveRef.current = null;
      }
      const r = await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!r.ok) return;
      const remaining = projects.filter((m) => m.id !== id);
      setProjects(remaining);
      if (id === project.id && remaining.length > 0) {
        const docRes = await fetch(`/api/projects/${encodeURIComponent(remaining[0].id)}`);
        const docData = docRes.ok ? await docRes.json() : null;
        const hydrated = docData?.exists ? normalizeProject(docData.project) : null;
        if (hydrated) {
          applyActiveMovie(hydrated, true);
        }
      }
    } catch {
      setSaveStatus('error');
    } finally {
      setMovieBusy(false);
    }
  };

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

  const handleResetActiveMovie = (): StudioProject => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    const sample = createDefaultProject();
    const fresh: StudioProject = {
      ...sample,
      id: project.id,
      title: project.title,
      updatedAt: new Date().toISOString(),
    };
    setProject(fresh);
    setHistoryTick((n) => n + 1);
    return fresh;
  };

  return {
    projects,
    project,
    projectLoaded,
    saveStatus,
    creatingMovie,
    setCreatingMovie,
    newMovieTitle,
    setNewMovieTitle,
    newMovieTemplate,
    setNewMovieTemplate,
    confirmDeleteMovieId,
    setConfirmDeleteMovieId,
    movieBusy,
    newMovieInputRef,
    canUndo: undoStackRef.current.length > 0 && historyTick >= 0,
    canRedo: redoStackRef.current.length > 0 && historyTick >= 0,
    openNewMovieForm,
    handleSelectMovie,
    handleCreateMovie,
    handleDuplicateMovie,
    handleDeleteMovie,
    mutateProject,
    handleUndo,
    handleRedo,
    handleResetActiveMovie,
  };
}
