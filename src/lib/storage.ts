import type { DesignId, Language, ThemePreference, UserWorkspaceState } from '../types/catalog';
import { DEFAULT_DESIGN, isDesignId } from '../designs/registry';

const KEYS = {
  lang: 'madar-lang',
  theme: 'madar-theme',
  design: 'madar-design',
  savedPrograms: 'madar-saved',
  savedUniversities: 'madar-saved-universities',
  savedCatalog: 'madar-saved-catalog',
  comparedPrograms: 'madar-compare',
  comparedUniversities: 'madar-compare-universities',
  notes: 'madar-notes',
  checklists: 'madar-checklists',
  usdRate: 'madar-usd-rate',
} as const;

export const DEFAULT_WORKSPACE: UserWorkspaceState = {
  lang: 'ar',
  theme: 'system',
  design: DEFAULT_DESIGN,
  savedUniversities: [],
  savedPrograms: [],
  savedCatalog: [],
  comparedUniversities: [],
  comparedPrograms: [],
  notes: {},
  checklists: {},
  usdToEgpRate: 50,
};

function readKey<T>(key: string, fallback: T, onError: () => void): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    onError();
    return fallback;
  }
}

export function loadWorkspaceState(): { state: UserWorkspaceState; storageOk: boolean } {
  let storageOk = true;
  const markFail = () => {
    storageOk = false;
  };

  const rawLang = readKey<unknown>(KEYS.lang, 'ar', markFail);
  const lang: Language = rawLang === 'en' ? 'en' : 'ar';

  const rawTheme = readKey<unknown>(KEYS.theme, 'system', markFail);
  const theme: ThemePreference =
    rawTheme === 'dark' || rawTheme === 'light' || rawTheme === 'system' ? rawTheme : 'system';

  const rawDesign = readKey<unknown>(KEYS.design, DEFAULT_DESIGN, markFail);
  const design: DesignId = isDesignId(rawDesign) ? rawDesign : DEFAULT_DESIGN;

  const strArray = (k: string, max = 500): string[] => {
    const v = readKey<unknown>(k, [], markFail);
    return Array.isArray(v)
      ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0))].slice(0, max)
      : [];
  };

  const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);
  const VALID_CHECKLIST = new Set(['fees', 'requirements', 'deadlines', 'campus', 'contacted']);

  const rawNotes = readKey<unknown>(KEYS.notes, {}, markFail);
  const notes: Record<string, string> = {};
  if (rawNotes && typeof rawNotes === 'object' && !Array.isArray(rawNotes)) {
    for (const [k, v] of Object.entries(rawNotes as Record<string, unknown>)) {
      if (!FORBIDDEN.has(k) && typeof v === 'string') {
        notes[k] = v.slice(0, 4000);
      }
    }
  }

  const rawChecklists = readKey<unknown>(KEYS.checklists, {}, markFail);
  const checklists: UserWorkspaceState['checklists'] = {};
  if (rawChecklists && typeof rawChecklists === 'object' && !Array.isArray(rawChecklists)) {
    for (const [k, v] of Object.entries(rawChecklists as Record<string, unknown>)) {
      if (FORBIDDEN.has(k) || !v || typeof v !== 'object' || Array.isArray(v)) continue;
      const clean: UserWorkspaceState['checklists'][string] = {};
      for (const [ck, cv] of Object.entries(v as Record<string, unknown>)) {
        if (VALID_CHECKLIST.has(ck) && typeof cv === 'boolean') {
          clean[ck as keyof typeof clean] = cv;
        }
      }
      checklists[k] = clean;
    }
  }

  const rawRate = readKey<unknown>(KEYS.usdRate, 50, markFail);
  const usdToEgpRate =
    typeof rawRate === 'number' && Number.isFinite(rawRate) && rawRate > 1 && rawRate < 500 ? rawRate : 50;

  return {
    storageOk,
    state: {
      lang,
      theme,
      design,
      savedUniversities: strArray(KEYS.savedUniversities),
      savedPrograms: strArray(KEYS.savedPrograms),
      savedCatalog: strArray(KEYS.savedCatalog),
      comparedUniversities: strArray(KEYS.comparedUniversities, 4),
      comparedPrograms: strArray(KEYS.comparedPrograms, 4),
      notes,
      checklists,
      usdToEgpRate,
    },
  };
}

export function saveWorkspaceState(state: UserWorkspaceState): boolean {
  try {
    window.localStorage.setItem(KEYS.lang, JSON.stringify(state.lang));
    window.localStorage.setItem(KEYS.theme, JSON.stringify(state.theme));
    window.localStorage.setItem(KEYS.design, JSON.stringify(state.design));
    window.localStorage.setItem(KEYS.savedUniversities, JSON.stringify(state.savedUniversities));
    window.localStorage.setItem(KEYS.savedPrograms, JSON.stringify(state.savedPrograms));
    window.localStorage.setItem(KEYS.savedCatalog, JSON.stringify(state.savedCatalog));
    window.localStorage.setItem(KEYS.comparedUniversities, JSON.stringify(state.comparedUniversities));
    window.localStorage.setItem(KEYS.comparedPrograms, JSON.stringify(state.comparedPrograms));
    window.localStorage.setItem(KEYS.notes, JSON.stringify(state.notes));
    window.localStorage.setItem(KEYS.checklists, JSON.stringify(state.checklists));
    window.localStorage.setItem(KEYS.usdRate, JSON.stringify(state.usdToEgpRate));
    return true;
  } catch {
    return false;
  }
}

export function clearWorkspaceStorage(): boolean {
  try {
    Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k));
    return true;
  } catch {
    return false;
  }
}
