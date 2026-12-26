import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CatalogIndexPayload,
  CatalogProgramEntry,
  ChecklistKey,
  DesignId,
  Language,
  ResearchedProgram,
  StudyFieldId,
  ThemePreference,
  UniversitySummary,
  UserWorkspaceState,
} from '../types/catalog';
import { fetchCatalogIndex, fetchProgramSearchIndex } from '../lib/catalogClient';
import {
  clearWorkspaceStorage,
  DEFAULT_WORKSPACE,
  loadWorkspaceState,
  saveWorkspaceState,
} from '../lib/storage';
import { parseHashRoute, type ParsedRoute } from '../lib/router';

interface AppContextValue {
  route: ParsedRoute;
  catalog: CatalogIndexPayload | null;
  catalogStatus: 'loading' | 'ready' | 'error';
  reloadCatalog: () => void;
  universityMap: Map<string, UniversitySummary>;
  programMap: Map<string, ResearchedProgram>;
  catalogPrograms: CatalogProgramEntry[] | null;
  catalogProgramsStatus: 'idle' | 'loading' | 'ready' | 'error';
  ensureCatalogPrograms: () => Promise<CatalogProgramEntry[]>;
  workspace: UserWorkspaceState;
  storageOk: boolean;
  resolvedTheme: 'light' | 'dark';
  lang: Language;
  t: (ar: string, en: string) => string;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  setTheme: (next: ThemePreference) => void;
  design: DesignId;
  setDesign: (next: DesignId) => void;
  toggleSaveUniversity: (id: string) => void;
  toggleSaveProgram: (id: string) => void;
  toggleSaveCatalogEntry: (uid: string) => void;
  toggleCompareUniversity: (id: string) => void;
  toggleCompareProgram: (id: string) => void;
  setNote: (key: string, value: string) => void;
  toggleChecklist: (uniId: string, item: ChecklistKey) => void;
  setUsdToEgpRate: (rate: number) => void;
  importWorkspace: (partial: Partial<UserWorkspaceState>) => void;
  clearAllLocalData: () => void;
  toastMessage: string;
  showToast: (msg: string) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  activeFieldModal: StudyFieldId | null;
  setActiveFieldModal: (field: StudyFieldId | null) => void;
  activeProgramModal: string | null;
  setActiveProgramModal: (programId: string | null) => void;
  activeCatalogEntryModal: CatalogProgramEntry | null;
  setActiveCatalogEntryModal: (entry: CatalogProgramEntry | null) => void;
  shortlistCount: number;
  compareCount: number;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<ParsedRoute>(() => parseHashRoute(window.location.hash));
  const [catalog, setCatalog] = useState<CatalogIndexPayload | null>(null);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [catalogPrograms, setCatalogPrograms] = useState<CatalogProgramEntry[] | null>(null);
  const [catalogProgramsStatus, setCatalogProgramsStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');

  const initialStorage = useMemo(() => loadWorkspaceState(), []);
  const [workspace, setWorkspace] = useState<UserWorkspaceState>(initialStorage.state);
  const workspaceRef = useRef<UserWorkspaceState>(initialStorage.state);
  workspaceRef.current = workspace;

  const [storageOk, setStorageOk] = useState<boolean>(initialStorage.storageOk);
  const hasMountedRef = useRef(false);

  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );

  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  const [commandOpen, setCommandOpen] = useState(false);
  const [activeFieldModal, setActiveFieldModal] = useState<StudyFieldId | null>(null);
  const [activeProgramModal, setActiveProgramModal] = useState<string | null>(null);
  const [activeCatalogEntryModal, setActiveCatalogEntryModal] = useState<CatalogProgramEntry | null>(null);

  const lang = workspace.lang;
  const t = useCallback((ar: string, en: string) => (lang === 'ar' ? ar : en), [lang]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(''), 3000);
  }, []);

  // Persist workspace safely outside React state updaters (pure updaters for React 19 StrictMode)
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const ok = saveWorkspaceState(workspace);
    if (!ok) setStorageOk(false);
  }, [workspace]);

  // Sync system theme listener
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    workspace.theme === 'system' ? (systemDark ? 'dark' : 'light') : workspace.theme;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.dataset.design = workspace.design;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      const darkColors: Record<DesignId, string> = {
        'al-masar': '#0b1120',
        alexandria: '#081826',
        daftar: '#121418',
        bawsala: '#0a0b0d',
      };
      const lightColors: Record<DesignId, string> = {
        'al-masar': '#1d4ed8',
        alexandria: '#0c2d48',
        daftar: '#146c43',
        bawsala: '#0f766e',
      };
      themeColor.setAttribute(
        'content',
        resolvedTheme === 'dark' ? darkColors[workspace.design] : lightColors[workspace.design],
      );
    }
  }, [lang, resolvedTheme, workspace.design]);

  // Hash routing listener — closes all open dialogs/command search cleanly
  useEffect(() => {
    const onHash = () => {
      setRoute(parseHashRoute(window.location.hash));
      setCommandOpen(false);
      setActiveFieldModal(null);
      setActiveProgramModal(null);
      setActiveCatalogEntryModal(null);
      window.scrollTo({ top: 0 });
      const mainEl = document.getElementById('main');
      mainEl?.focus({ preventScroll: true });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Global Ctrl+K / Cmd+K and '/' command search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
        return;
      }
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(document.activeElement instanceof HTMLInputElement) &&
        !(document.activeElement instanceof HTMLTextAreaElement) &&
        !(document.activeElement instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadIndex = useCallback(() => {
    setCatalogStatus('loading');
    fetchCatalogIndex()
      .then((data) => {
        setCatalog(data);
        setCatalogStatus('ready');
        const uniIds = new Set(data.universities.map((u) => u.id));
        const progIds = new Set(data.researchedPrograms.map((p) => p.id));
        setWorkspace((prev) => {
          const nextUnis = prev.savedUniversities.filter((id) => uniIds.has(id));
          const nextProgs = prev.savedPrograms.filter((id) => progIds.has(id));
          const nextCmpUnis = prev.comparedUniversities.filter((id) => uniIds.has(id));
          const nextCmpProgs = prev.comparedPrograms.filter((id) => id.startsWith('cat:') || progIds.has(id));
          if (
            nextUnis.length === prev.savedUniversities.length &&
            nextProgs.length === prev.savedPrograms.length &&
            nextCmpUnis.length === prev.comparedUniversities.length &&
            nextCmpProgs.length === prev.comparedPrograms.length
          ) {
            return prev;
          }
          return {
            ...prev,
            savedUniversities: nextUnis,
            savedPrograms: nextProgs,
            comparedUniversities: nextCmpUnis,
            comparedPrograms: nextCmpProgs,
          };
        });
      })
      .catch(() => {
        setCatalogStatus('error');
      });
  }, []);

  useEffect(() => {
    loadIndex();
  }, [loadIndex]);

  const ensureCatalogPrograms = useCallback(async (): Promise<CatalogProgramEntry[]> => {
    if (catalogPrograms) return catalogPrograms;
    setCatalogProgramsStatus('loading');
    try {
      const payload = await fetchProgramSearchIndex();
      setCatalogPrograms(payload.entries);
      setCatalogProgramsStatus('ready');

      const legacyToUid = new Map<string, string>();
      const validUids = new Set<string>();
      for (const entry of payload.entries) {
        validUids.add(entry.uid);
        if (!legacyToUid.has(entry.legacyId)) {
          legacyToUid.set(entry.legacyId, entry.uid);
        }
      }

      setWorkspace((prev) => {
        let changed = false;
        const migratedSaved = prev.savedCatalog
          .map((id) => {
            if (validUids.has(id)) return id;
            const mapped = legacyToUid.get(id);
            changed = true;
            return mapped || '';
          })
          .filter(Boolean);

        const migratedCompared = prev.comparedPrograms
          .map((id) => {
            if (!id.startsWith('cat:')) return id;
            const rawUid = id.slice(4);
            if (validUids.has(rawUid)) return id;
            const mapped = legacyToUid.get(rawUid);
            changed = true;
            return mapped ? `cat:${mapped}` : '';
          })
          .filter(Boolean);

        if (!changed) return prev;
        return {
          ...prev,
          savedCatalog: [...new Set(migratedSaved)],
          comparedPrograms: [...new Set(migratedCompared)].slice(0, 4),
        };
      });
      return payload.entries;
    } catch {
      setCatalogProgramsStatus('error');
      return [];
    }
  }, [catalogPrograms]);

  const universityMap = useMemo(() => {
    const m = new Map<string, UniversitySummary>();
    for (const u of catalog?.universities || []) m.set(u.id, u);
    return m;
  }, [catalog]);

  const programMap = useMemo(() => {
    const m = new Map<string, ResearchedProgram>();
    for (const p of catalog?.researchedPrograms || []) m.set(p.id, p);
    return m;
  }, [catalog]);

  const setLang = useCallback((next: Language) => setWorkspace((prev) => ({ ...prev, lang: next })), []);
  const toggleLang = useCallback(
    () => setWorkspace((prev) => ({ ...prev, lang: prev.lang === 'ar' ? 'en' : 'ar' })),
    [],
  );
  const setTheme = useCallback((next: ThemePreference) => setWorkspace((prev) => ({ ...prev, theme: next })), []);
  const setDesign = useCallback((next: DesignId) => setWorkspace((prev) => ({ ...prev, design: next })), []);

  const toggleSaveUniversity = useCallback(
    (id: string) => {
      const has = workspaceRef.current.savedUniversities.includes(id);
      setWorkspace((prev) => ({
        ...prev,
        savedUniversities: prev.savedUniversities.includes(id)
          ? prev.savedUniversities.filter((x) => x !== id)
          : [...prev.savedUniversities, id],
      }));
      showToast(
        !has
          ? t('تم حفظ الجامعة في قائمتك', 'University saved to your shortlist')
          : t('تمت إزالة الجامعة من قائمتك', 'University removed from your shortlist'),
      );
    },
    [showToast, t],
  );

  const toggleSaveProgram = useCallback(
    (id: string) => {
      const has = workspaceRef.current.savedPrograms.includes(id);
      setWorkspace((prev) => ({
        ...prev,
        savedPrograms: prev.savedPrograms.includes(id)
          ? prev.savedPrograms.filter((x) => x !== id)
          : [...prev.savedPrograms, id],
      }));
      showToast(
        !has
          ? t('تم حفظ البرنامج في قائمتك', 'Program saved to your shortlist')
          : t('تمت إزالة البرنامج من قائمتك', 'Program removed from your shortlist'),
      );
    },
    [showToast, t],
  );

  const toggleSaveCatalogEntry = useCallback(
    (uid: string) => {
      const has = workspaceRef.current.savedCatalog.includes(uid);
      setWorkspace((prev) => ({
        ...prev,
        savedCatalog: prev.savedCatalog.includes(uid)
          ? prev.savedCatalog.filter((x) => x !== uid)
          : [...prev.savedCatalog, uid],
      }));
      showToast(
        !has
          ? t('تم حفظ سجل البرنامج في قائمتك', 'Program listing saved to your shortlist')
          : t('تمت إزالة سجل البرنامج من قائمتك', 'Program listing removed from your shortlist'),
      );
    },
    [showToast, t],
  );

  const toggleCompareUniversity = useCallback(
    (id: string) => {
      const current = workspaceRef.current.comparedUniversities;
      const has = current.includes(id);
      if (!has && current.length >= 4) {
        showToast(t('يمكنك مقارنة 4 جامعات كحد أقصى. أزل جامعة أولًا.', 'Compare up to 4 universities. Remove one first.'));
        return;
      }
      setWorkspace((prev) => {
        const exists = prev.comparedUniversities.includes(id);
        if (!exists && prev.comparedUniversities.length >= 4) return prev;
        return {
          ...prev,
          comparedUniversities: exists
            ? prev.comparedUniversities.filter((x) => x !== id)
            : [...prev.comparedUniversities, id],
        };
      });
      showToast(
        !has
          ? t('أُضيفت الجامعة للمقارنة', 'University added to comparison')
          : t('أُزيلت الجامعة من المقارنة', 'University removed from comparison'),
      );
    },
    [showToast, t],
  );

  const toggleCompareProgram = useCallback(
    (id: string) => {
      const current = workspaceRef.current.comparedPrograms;
      const has = current.includes(id);
      if (!has && current.length >= 4) {
        showToast(t('يمكنك مقارنة 4 برامج كحد أقصى. أزل برنامجًا أولًا.', 'Compare up to 4 programs. Remove one first.'));
        return;
      }
      setWorkspace((prev) => {
        const exists = prev.comparedPrograms.includes(id);
        if (!exists && prev.comparedPrograms.length >= 4) return prev;
        return {
          ...prev,
          comparedPrograms: exists
            ? prev.comparedPrograms.filter((x) => x !== id)
            : [...prev.comparedPrograms, id],
        };
      });
      showToast(
        !has
          ? t('أُضيف البرنامج للمقارنة', 'Program added to comparison')
          : t('أُزيل البرنامج من المقارنة', 'Program removed from comparison'),
      );
    },
    [showToast, t],
  );

  const setNote = useCallback((key: string, value: string) => {
    setWorkspace((prev) => ({
      ...prev,
      notes: { ...prev.notes, [key]: value },
    }));
  }, []);

  const toggleChecklist = useCallback((uniId: string, item: ChecklistKey) => {
    setWorkspace((prev) => {
      const current = prev.checklists[uniId] || {};
      return {
        ...prev,
        checklists: {
          ...prev.checklists,
          [uniId]: { ...current, [item]: !current[item] },
        },
      };
    });
  }, []);

  const setUsdToEgpRate = useCallback((rate: number) => {
    if (!Number.isFinite(rate) || rate < 1 || rate > 500) return;
    setWorkspace((prev) => ({ ...prev, usdToEgpRate: rate }));
  }, []);

  const importWorkspace = useCallback(
    (partial: Partial<UserWorkspaceState>) => {
      setWorkspace((prev) => {
        const filterUni = (ids?: string[]) =>
          (ids || []).filter((id) => universityMap.size === 0 || universityMap.has(id));
        const filterProg = (ids?: string[]) =>
          (ids || []).filter((id) => programMap.size === 0 || programMap.has(id));
        const filterCmpProg = (ids?: string[]) =>
          (ids || []).filter((id) => id.startsWith('cat:') || programMap.size === 0 || programMap.has(id));

        return {
          ...prev,
          savedUniversities: [...new Set([...prev.savedUniversities, ...filterUni(partial.savedUniversities)])],
          savedPrograms: [...new Set([...prev.savedPrograms, ...filterProg(partial.savedPrograms)])],
          savedCatalog: [...new Set([...prev.savedCatalog, ...(partial.savedCatalog || [])])],
          comparedUniversities: partial.comparedUniversities
            ? [...new Set(filterUni(partial.comparedUniversities))].slice(0, 4)
            : prev.comparedUniversities,
          comparedPrograms: partial.comparedPrograms
            ? [...new Set(filterCmpProg(partial.comparedPrograms))].slice(0, 4)
            : prev.comparedPrograms,
          notes: partial.notes ? { ...prev.notes, ...partial.notes } : prev.notes,
          checklists: partial.checklists ? { ...prev.checklists, ...partial.checklists } : prev.checklists,
          usdToEgpRate: partial.usdToEgpRate ?? prev.usdToEgpRate,
        };
      });
      showToast(t('تم استيراد قائمتك وملاحظاتك بنجاح', 'Your shortlist and notes were imported'));
    },
    [programMap, showToast, t, universityMap],
  );

  const clearAllLocalData = useCallback(() => {
    const ok = clearWorkspaceStorage();
    setWorkspace(DEFAULT_WORKSPACE);
    setStorageOk(ok);
    showToast(
      ok
        ? t('تم مسح جميع بيانات مدار المحلية', 'All local Madar data cleared')
        : t('تعذر مسح التخزين المحلي في هذا المتصفح', 'Could not clear browser storage'),
    );
  }, [showToast, t]);

  const shortlistCount =
    workspace.savedUniversities.length + workspace.savedPrograms.length + workspace.savedCatalog.length;
  const compareCount = workspace.comparedUniversities.length + workspace.comparedPrograms.length;

  const value: AppContextValue = {
    route,
    catalog,
    catalogStatus,
    reloadCatalog: loadIndex,
    universityMap,
    programMap,
    catalogPrograms,
    catalogProgramsStatus,
    ensureCatalogPrograms,
    workspace,
    storageOk,
    resolvedTheme,
    lang,
    t,
    setLang,
    toggleLang,
    setTheme,
    design: workspace.design,
    setDesign,
    toggleSaveUniversity,
    toggleSaveProgram,
    toggleSaveCatalogEntry,
    toggleCompareUniversity,
    toggleCompareProgram,
    setNote,
    toggleChecklist,
    setUsdToEgpRate,
    importWorkspace,
    clearAllLocalData,
    toastMessage,
    showToast,
    commandOpen,
    setCommandOpen,
    activeFieldModal,
    setActiveFieldModal,
    activeProgramModal,
    setActiveProgramModal,
    activeCatalogEntryModal,
    setActiveCatalogEntryModal,
    shortlistCount,
    compareCount,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
