import {
  BUILTIN_STYLES,
  cloneStyleProfile,
  createCustomStyleFrom,
  normalizeStyleProfile,
  type StyleProfile,
} from './styleProfile';

const STORAGE_KEY_CUSTOM = 'director_studio_custom_styles_v2';
const STORAGE_KEY_ACTIVE = 'director_studio_active_style_id_v2';

export interface StyleStoreSnapshot {
  styles: StyleProfile[];
  activeId: string;
}

export function loadStyleStore(): StyleStoreSnapshot {
  let custom: StyleProfile[] = [];
  let activeId = BUILTIN_STYLES[0].id;

  try {
    const rawCustom = localStorage.getItem(STORAGE_KEY_CUSTOM);
    if (rawCustom) {
      const parsed = JSON.parse(rawCustom);
      if (Array.isArray(parsed)) {
        custom = parsed
          .map((item) => {
            const rawId = item && typeof item === 'object' ? (item as { id?: unknown }).id : undefined;
            const baseline =
              typeof rawId === 'string'
                ? (BUILTIN_STYLES.find((b) => b.id === rawId) ?? BUILTIN_STYLES[0])
                : BUILTIN_STYLES[0];
            return normalizeStyleProfile(item, baseline);
          })
          .filter((item): item is StyleProfile => item !== null);
      }
    }
    const rawActive = localStorage.getItem(STORAGE_KEY_ACTIVE);
    if (rawActive) activeId = rawActive;
  } catch {
    // Ignore storage unavailability
  }

  const overridesById = new Map<string, StyleProfile>(custom.map((s) => [s.id, s]));
  const mergedBuiltins = BUILTIN_STYLES.map((b) =>
    overridesById.has(b.id)
      ? { ...cloneStyleProfile(overridesById.get(b.id)!), isBuiltin: true }
      : cloneStyleProfile(b),
  );
  const builtinIds = new Set(BUILTIN_STYLES.map((b) => b.id));
  const extraCustom = custom.filter((s) => !builtinIds.has(s.id));
  const styles = [...mergedBuiltins, ...extraCustom];

  if (!styles.some((s) => s.id === activeId)) {
    activeId = styles[0].id;
  }
  return { styles, activeId };
}

export function saveStyleStore(styles: StyleProfile[], activeId: string): void {
  try {
    const builtinMap = new Map(
      BUILTIN_STYLES.map((b) => [b.id, JSON.stringify({ ...b, isBuiltin: undefined })]),
    );
    const persisted = styles.filter((s) => {
      const baseline = builtinMap.get(s.id);
      if (!baseline) return true;
      return JSON.stringify({ ...s, isBuiltin: undefined }) !== baseline;
    });
    localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(persisted));
    localStorage.setItem(STORAGE_KEY_ACTIVE, activeId);
  } catch {
    // Ignore storage quota errors
  }
}

export function duplicateStyle(
  styles: StyleProfile[],
  baseId: string,
  name: string,
): { styles: StyleProfile[]; created: StyleProfile } {
  const base = styles.find((s) => s.id === baseId) ?? BUILTIN_STYLES[0];
  const created = createCustomStyleFrom(base, name);
  return { styles: [...styles, created], created };
}

export function resetBuiltinOrDelete(
  styles: StyleProfile[],
  id: string,
): { styles: StyleProfile[]; nextActiveId: string } {
  const builtin = BUILTIN_STYLES.find((b) => b.id === id);
  if (builtin) {
    return {
      styles: styles.map((s) => (s.id === id ? cloneStyleProfile(builtin) : s)),
      nextActiveId: id,
    };
  }
  const filtered = styles.filter((s) => s.id !== id);
  return {
    styles: filtered.length > 0 ? filtered : BUILTIN_STYLES.map(cloneStyleProfile),
    nextActiveId: (filtered[0] ?? BUILTIN_STYLES[0]).id,
  };
}
