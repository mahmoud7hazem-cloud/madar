import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ExternalLink,
  GitCompareArrows,
  GraduationCap,
  Info,
  Mail,
  Phone,
  Plus,
  Printer,
  Scale,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { fetchUniversityDetail } from '../lib/catalogClient';
import { formatResearchedFee } from '../lib/pricing';
import { STUDY_FIELD_MAP } from '../lib/studyFields';
import {
  formatCertificateRoute,
  formatCurrency,
  formatFeeBasis,
  formatNumber,
  formatProgramType,
  formatTeachingLanguage,
  normalizeSearchText,
  pickText,
} from '../lib/text';
import { sanitizeHttpUrl, sanitizeMailtoHref, sanitizeTelHref } from '../lib/security';
import { BidiText } from '../components/BidiText';
import type {
  CatalogProgramEntry,
  ResearchedProgram,
  UniversityDetail,
  UniversitySummary,
} from '../types/catalog';

type CompareTab = 'universities' | 'programs';

type ComparedProgramItem =
  | {
      kind: 'researched';
      compareId: string;
      program: ResearchedProgram;
      university: UniversitySummary | undefined;
    }
  | {
      kind: 'catalog';
      compareId: string;
      entry: CatalogProgramEntry;
      university: UniversitySummary | undefined;
    };

function hasDifferences(values: string[], enabled: boolean): boolean {
  if (!enabled || values.length < 2) return false;
  const normalized = values.map((v) => v.replace(/\s+/g, ' ').trim().toLowerCase());
  return new Set(normalized).size > 1;
}

const ComparePage: React.FC = () => {
  const {
    route,
    catalog,
    catalogStatus,
    universityMap,
    programMap,
    catalogPrograms,
    catalogProgramsStatus,
    ensureCatalogPrograms,
    workspace,
    lang,
    t,
    toggleSaveUniversity,
    toggleSaveProgram,
    toggleSaveCatalogEntry,
    toggleCompareUniversity,
    toggleCompareProgram,
    setActiveProgramModal,
    setActiveCatalogEntryModal,
  } = useApp();

  const [activeTab, setActiveTab] = useState<CompareTab>(() => {
    const qTab = route.query.get('tab');
    if (qTab === 'programs' || qTab === 'universities') return qTab;
    if (workspace.comparedUniversities.length === 0 && workspace.comparedPrograms.length > 0) {
      return 'programs';
    }
    return 'universities';
  });

  const [highlightDiff, setHighlightDiff] = useState(true);
  const [detailsMap, setDetailsMap] = useState<Record<string, UniversityDetail | null>>({});
  const [loadingDetails, setLoadingDetails] = useState<Record<string, boolean>>({});

  // Quick-add selector state
  const [selectedUniToAdd, setSelectedUniToAdd] = useState('');
  const [selectedVerifiedProgToAdd, setSelectedVerifiedProgToAdd] = useState('');
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');

  // Auto-select whichever tab has items when arriving on #compare or when ?tab= is set
  useEffect(() => {
    const qTab = route.query.get('tab');
    if (qTab === 'programs' || qTab === 'universities') {
      setActiveTab(qTab);
      return;
    }
    if (workspace.comparedUniversities.length === 0 && workspace.comparedPrograms.length > 0) {
      setActiveTab('programs');
    } else if (workspace.comparedPrograms.length === 0 && workspace.comparedUniversities.length > 0) {
      setActiveTab('universities');
    }
    // Intentionally scoped to route navigation so editing items on a tab never yanks the user away
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.rawHash]);

  const requestedUniIdsRef = useRef<Set<string>>(new Set());

  // Fetch UniversityDetail for each compared university without cancelling in-flight requests on resolve
  useEffect(() => {
    const missing = workspace.comparedUniversities.filter((id) => !requestedUniIdsRef.current.has(id));
    if (missing.length === 0) return;

    for (const id of missing) requestedUniIdsRef.current.add(id);

    setLoadingDetails((prev) => {
      const next = { ...prev };
      for (const id of missing) next[id] = true;
      return next;
    });

    for (const id of missing) {
      fetchUniversityDetail(id)
        .then((detail) => {
          setDetailsMap((prev) => ({ ...prev, [id]: detail }));
        })
        .catch(() => {
          setDetailsMap((prev) => ({ ...prev, [id]: null }));
        })
        .finally(() => {
          setLoadingDetails((prev) => ({ ...prev, [id]: false }));
        });
    }
  }, [workspace.comparedUniversities]);

  // Ensure catalog programs are loaded if any compared program is a catalog entry
  const hasCatalogCompared = useMemo(
    () => workspace.comparedPrograms.some((id) => id.startsWith('cat:')),
    [workspace.comparedPrograms],
  );

  useEffect(() => {
    if (hasCatalogCompared && !catalogPrograms) {
      void ensureCatalogPrograms();
    }
  }, [hasCatalogCompared, catalogPrograms, ensureCatalogPrograms]);

  const comparedUniversities = useMemo(() => {
    return workspace.comparedUniversities
      .map((id) => universityMap.get(id))
      .filter((u): u is UniversitySummary => Boolean(u));
  }, [workspace.comparedUniversities, universityMap]);

  const catalogByUid = useMemo(() => {
    const byUid = new Map<string, CatalogProgramEntry>();
    const byLegacy = new Map<string, CatalogProgramEntry>();
    for (const entry of catalogPrograms || []) {
      byUid.set(entry.uid, entry);
      if (!byLegacy.has(entry.legacyId)) byLegacy.set(entry.legacyId, entry);
    }
    return { byUid, byLegacy };
  }, [catalogPrograms]);

  const comparedPrograms = useMemo<ComparedProgramItem[]>(() => {
    const items: ComparedProgramItem[] = [];
    for (const id of workspace.comparedPrograms) {
      if (id.startsWith('cat:')) {
        const rawKey = id.slice(4);
        const entry = catalogByUid.byUid.get(rawKey) || catalogByUid.byLegacy.get(rawKey);
        if (entry) {
          items.push({
            kind: 'catalog',
            compareId: id,
            entry,
            university: universityMap.get(entry.universityId),
          });
        }
      } else {
        const program = programMap.get(id);
        if (program) {
          items.push({
            kind: 'researched',
            compareId: id,
            program,
            university: universityMap.get(program.universityId),
          });
        }
      }
    }
    return items;
  }, [workspace.comparedPrograms, catalogByUid, programMap, universityMap]);

  // Quick-add university lists
  const availableUniversities = useMemo(() => {
    const comparedSet = new Set(workspace.comparedUniversities);
    const list = (catalog?.universities || []).filter((u) => !comparedSet.has(u.id));
    return [...list].sort((a, b) =>
      pickText(lang, a.nameAr, a.nameEn).localeCompare(
        pickText(lang, b.nameAr, b.nameEn),
        lang === 'ar' ? 'ar' : 'en',
      ),
    );
  }, [catalog, workspace.comparedUniversities, lang]);

  const savedAvailableUniversities = useMemo(() => {
    const savedSet = new Set(workspace.savedUniversities);
    return availableUniversities.filter((u) => savedSet.has(u.id));
  }, [availableUniversities, workspace.savedUniversities]);

  const availableVerifiedPrograms = useMemo(() => {
    const comparedSet = new Set(workspace.comparedPrograms);
    return (catalog?.researchedPrograms || [])
      .filter((p) => !comparedSet.has(p.id))
      .sort((a, b) =>
        pickText(lang, a.nameAr, a.nameEn).localeCompare(
          pickText(lang, b.nameAr, b.nameEn),
          lang === 'ar' ? 'ar' : 'en',
        ),
      );
  }, [catalog, workspace.comparedPrograms, lang]);

  const catalogQuickMatches = useMemo(() => {
    const q = normalizeSearchText(catalogSearchQuery);
    if (!q || !catalogPrograms) return [];
    const comparedSet = new Set(workspace.comparedPrograms);
    const matches: CatalogProgramEntry[] = [];
    for (const entry of catalogPrograms) {
      if (comparedSet.has(`cat:${entry.uid}`)) continue;
      const u = universityMap.get(entry.universityId);
      const haystack = normalizeSearchText(
        `${entry.nameAr} ${entry.nameEn} ${entry.facultyAr} ${entry.facultyEn} ${u?.nameAr || ''} ${u?.nameEn || ''}`,
      );
      if (haystack.includes(q)) {
        matches.push(entry);
        if (matches.length >= 8) break;
      }
    }
    return matches;
  }, [catalogSearchQuery, catalogPrograms, workspace.comparedPrograms, universityMap]);

  // Helpers for university rows
  const getUniTuitionSummary = (u: UniversitySummary, d: UniversityDetail | null | undefined): string => {
    const explicit = pickText(lang, d?.feeAr, d?.feeEn);
    if (explicit) return explicit;
    if (d && d.feeRecords.length > 0) {
      return d.feeRecords
        .slice(0, 2)
        .map((r) => {
          const amountPart =
            r.amount != null ? `${formatCurrency(r.amount, r.currency, lang)} / ${formatFeeBasis(r.basis, lang)}` : '';
          return [r.applicant, amountPart, r.year].filter(Boolean).join(' · ');
        })
        .join(' | ');
    }
    const catNote = pickText(lang, d?.programCatalog?.feeNoteAr, d?.programCatalog?.feeNoteEn);
    if (catNote) return catNote;
    if (u.hasPublishedFees) {
      return t('تتوفر رسوم منشورة في ملف الجامعة', 'Published tuition available on university profile');
    }
    return t('غير منشورة كبيانات مقروءة — لا تفترض أنها مجانية', 'Not published as readable data — do not assume free');
  };

  const getUniAdmissionsSummary = (d: UniversityDetail | null | undefined): string => {
    const explicit = pickText(lang, d?.admitAr, d?.admitEn);
    if (explicit) return explicit;
    if (d && d.admissionRecords.length > 0) {
      return d.admissionRecords
        .slice(0, 2)
        .map((r) => {
          const minStr =
            r.minimum == null
              ? ''
              : r.unit === 'percent'
                ? `${r.minimum}%`
                : r.unit
                  ? `${r.minimum} ${r.unit}`
                  : String(r.minimum);
          return [r.certificate, minStr, r.meaning].filter(Boolean).join(': ');
        })
        .join(' | ');
    }
    const catNote = pickText(lang, d?.programCatalog?.admissionNoteAr, d?.programCatalog?.admissionNoteEn);
    if (catNote) return catNote;
    return t('غير مذكورة تفصيليًا — تحقّق من الجامعة حسب شهادتك', 'Not detailed — confirm directly with the university');
  };

  const getUniAdditionalCosts = (d: UniversityDetail | null | undefined): string => {
    const explicit = pickText(lang, d?.hiddenAr, d?.hiddenEn);
    if (explicit) return explicit;
    if (d && d.additionalCosts.length > 0) {
      return d.additionalCosts
        .map((c) => `${pickText(lang, c.titleAr, c.titleEn)}: ${pickText(lang, c.detailAr, c.detailEn)}`)
        .join(' · ');
    }
    return t('غير مذكورة في المصدر', 'Not listed in source');
  };

  // Helpers for program rows
  const getProgFeeBasisText = (item: ComparedProgramItem): string => {
    if (item.kind === 'researched') {
      const f = item.program.fee;
      if (!f) return t('غير محدد', 'Not specified');
      if (f.components.length > 0) {
        const bases = [...new Set(f.components.map((c) => formatFeeBasis(c.basis, lang)))];
        return bases.join(' + ');
      }
      return f.basis ? formatFeeBasis(f.basis, lang) : t('غير محدد', 'Not specified');
    }
    if (item.entry.feeUSD != null) {
      return t(
        'فئة الطالب وفترة السداد غير محددتين بالمصدر',
        'Applicant category & billing period not stated in source',
      );
    }
    return '—';
  };

  const getProgTuitionText = (item: ComparedProgramItem): string => {
    if (item.kind === 'researched') {
      return formatResearchedFee(item.program, lang);
    }
    if (item.entry.feeUSD != null) {
      return `USD ${formatNumber(item.entry.feeUSD, lang)}`;
    }
    return t('غير مذكورة في هذا الدليل — لا تفترض أنها مجانية', 'Not listed in this catalog — do not assume free');
  };

  const getProgExtraCostsText = (item: ComparedProgramItem): string => {
    if (item.kind === 'researched') {
      const p = item.program;
      if (p.additionalCosts.length > 0) {
        return p.additionalCosts
          .map((c) => `${pickText(lang, c.titleAr, c.titleEn)}: ${pickText(lang, c.detailAr, c.detailEn)}`)
          .join(' · ');
      }
      const fallback = pickText(lang, p.fee?.extraAr, p.fee?.extraEn);
      return fallback || t('غير مذكورة في المصدر', 'Not listed in source');
    }
    return t('غير مذكورة في سجل الدليل — راجع الجامعة', 'Not listed in catalog entry — check university');
  };

  const getProgAdmissionsText = (item: ComparedProgramItem): string => {
    if (item.kind === 'researched') {
      const p = item.program;
      const parts: string[] = [];
      if (p.certificateRoute) parts.push(formatCertificateRoute(p.certificateRoute, lang));
      if (p.admission) {
        const lbl = pickText(lang, p.admission.labelAr, p.admission.labelEn);
        if (lbl) parts.push(lbl);
      }
      if (p.admissionScores.length > 0) {
        parts.push(p.admissionScores.map((s) => `${s.name}: ${s.minimum}`).join(' · '));
      }
      return parts.join(' — ') || t('راجع المصدر الرسمي للقبول', 'Check official admissions source');
    }
    return t(
      'سجل الدليل لا يتضمن شروط القبول — تحقّق من الجامعة',
      'Catalog listing omits admission rules — verify with university',
    );
  };

  const getProgLanguageTypeText = (item: ComparedProgramItem): string => {
    if (item.kind === 'researched') {
      const langStr = formatTeachingLanguage(item.program.language, lang);
      const yearsStr = item.program.years ? ` · ${item.program.years} ${t('سنوات', 'years')}` : '';
      return `${langStr}${yearsStr}`;
    }
    const parts: string[] = [];
    if (item.entry.type) parts.push(formatProgramType(item.entry.type, lang));
    if (item.entry.creditHours) parts.push(`${item.entry.creditHours} ${t('ساعة معتمدة', 'credit hrs')}`);
    if (item.entry.minYears) {
      const range =
        item.entry.maxYears && item.entry.maxYears !== item.entry.minYears
          ? `${item.entry.minYears}–${item.entry.maxYears}`
          : item.entry.minYears;
      parts.push(`${range} ${t('سنوات', 'years')}`);
    }
    return parts.join(' · ') || t('غير محدد بالمصدر', 'Not specified in source');
  };

  const handleAddUniversity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUniToAdd) return;
    toggleCompareUniversity(selectedUniToAdd);
    setSelectedUniToAdd('');
  };

  const handleAddVerifiedProgram = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVerifiedProgToAdd) return;
    toggleCompareProgram(selectedVerifiedProgToAdd);
    setSelectedVerifiedProgToAdd('');
  };

  if (catalogStatus === 'loading' && !catalog) {
    return (
      <div className="wrap" style={{ paddingBlock: '40px' }}>
        <div className="skeleton" style={{ height: '40px', width: '40%', marginBottom: '16px' }} />
        <div className="skeleton" style={{ height: '260px' }} />
      </div>
    );
  }

  return (
    <div className="wrap">
      <header className="page-header">
        <nav className="breadcrumbs" aria-label={t('مسار التنقل', 'Breadcrumb')}>
          <a href="#home">{t('الرئيسية', 'Home')}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{t('المقارنة', 'Compare')}</span>
        </nav>
        <h1>{t('قارن الجامعات والبرامج جنبًا إلى جنب', 'Compare universities & programs side by side')}</h1>
        <p>
          {t(
            'أضف حتى 4 جامعات و4 برامج لمقارنة الرسوم المنشورة وأساس السداد والقبول والتكاليف الإضافية والمصادر الرسمية بوضوح.',
            'Add up to 4 universities and 4 programs to compare published tuition, billing basis, admissions, extra costs, and official sources clearly.',
          )}
        </p>
      </header>

      <div
        className="no-print"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          flexWrap: 'wrap',
          marginBottom: '18px',
        }}
      >
        <div className="tabs-bar" role="tablist" aria-label={t('نوع المقارنة', 'Comparison type')} style={{ marginBottom: 0 }}>
          <button
            type="button"
            role="tab"
            id="tab-universities"
            aria-selected={activeTab === 'universities'}
            aria-controls="panel-universities"
            className={`tab-btn ${activeTab === 'universities' ? 'active' : ''}`}
            onClick={() => setActiveTab('universities')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <GraduationCap size={16} strokeWidth={1.75} />
              <span>{t('مقارنة الجامعات', 'Universities')}</span>
              <span className="badge tabular">{comparedUniversities.length}/4</span>
            </span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-programs"
            aria-selected={activeTab === 'programs'}
            aria-controls="panel-programs"
            className={`tab-btn ${activeTab === 'programs' ? 'active' : ''}`}
            onClick={() => setActiveTab('programs')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <Sparkles size={16} strokeWidth={1.75} />
              <span>{t('مقارنة البرامج', 'Programs')}</span>
              <span className="badge tabular">{workspace.comparedPrograms.length}/4</span>
            </span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 13px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              fontSize: '13.5px',
              fontWeight: 600,
              cursor: 'pointer',
              minHeight: '40px',
            }}
          >
            <input
              type="checkbox"
              checked={highlightDiff}
              onChange={(e) => setHighlightDiff(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: 'var(--ink-primary)' }}
            />
            <span>{t('تمييز الفروقات', 'Highlight differences')}</span>
          </label>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => window.print()}
            disabled={
              activeTab === 'universities'
                ? comparedUniversities.length === 0
                : comparedPrograms.length === 0
            }
          >
            <Printer size={16} strokeWidth={1.75} />
            <span>{t('طباعة / PDF', 'Print / PDF')}</span>
          </button>
        </div>
      </div>

      {/* ============================================================
          TAB 1: UNIVERSITIES COMPARISON
         ============================================================ */}
      {activeTab === 'universities' && (
        <section id="panel-universities" role="tabpanel" aria-labelledby="tab-universities">
          <div className="filter-panel no-print">
            <form onSubmit={handleAddUniversity} style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className="field" style={{ flex: '1 1 280px' }}>
                <label htmlFor="compare-add-uni">
                  {t('أضف جامعة مباشرة إلى المقارنة (حتى 4 جامعات)', 'Add a university directly to compare (up to 4)')}
                </label>
                <select
                  id="compare-add-uni"
                  value={selectedUniToAdd}
                  onChange={(e) => setSelectedUniToAdd(e.target.value)}
                  disabled={comparedUniversities.length >= 4}
                >
                  <option value="">
                    {comparedUniversities.length >= 4
                      ? t('وصلت للحد الأقصى (4 جامعات) — أزل جامعة لإضافة أخرى', 'Maximum reached (4 universities) — remove one first')
                      : t('اختر جامعة…', 'Choose a university…')}
                  </option>
                  {savedAvailableUniversities.length > 0 && (
                    <optgroup label={t('من قائمتك المحفوظة', 'From your shortlist')}>
                      {savedAvailableUniversities.map((u) => (
                        <option key={`saved-${u.id}`} value={u.id}>
                          {pickText(lang, u.nameAr, u.nameEn)} — {pickText(lang, u.governorateAr, u.governorateEn)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label={t('كل الجامعات المعتمدة', 'All accredited universities')}>
                    {availableUniversities.map((u) => (
                      <option key={u.id} value={u.id}>
                        {pickText(lang, u.nameAr, u.nameEn)} ({pickText(lang, u.kindAr, u.kindEn)})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!selectedUniToAdd || comparedUniversities.length >= 4}
              >
                <Plus size={16} strokeWidth={1.75} />
                <span>{t('أضف للمقارنة', 'Add to compare')}</span>
              </button>
            </form>
          </div>

          {comparedUniversities.length === 0 ? (
            <div className="empty-state">
              <Scale size={36} strokeWidth={1.6} />
              <h3>{t('لم تختر جامعات للمقارنة بعد', 'No universities selected for comparison yet')}</h3>
              <p>
                {t(
                  'اختر جامعات من القائمة أعلاه أو اضغط على زر المقارنة من دليل الجامعات أو ملف أي جامعة.',
                  'Pick universities from the selector above or click the Compare button on any university card or profile.',
                )}
              </p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '6px' }}>
                <button
                  type="button"
                  className="btn btn-accent btn-sm"
                  onClick={() => {
                    ['bue', 'guc', 'auc'].forEach((id) => {
                      if (universityMap.has(id) && !workspace.comparedUniversities.includes(id)) {
                        toggleCompareUniversity(id);
                      }
                    });
                  }}
                >
                  {t('جرّب مقارنة جاهزة: BUE و GUC و AUC', 'Try preset: BUE vs GUC vs AUC')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    ['cairo', 'ain-shams', 'alexandria'].forEach((id) => {
                      if (universityMap.has(id) && !workspace.comparedUniversities.includes(id)) {
                        toggleCompareUniversity(id);
                      }
                    });
                  }}
                >
                  {t('جرّب: القاهرة وعين شمس والإسكندرية', 'Try preset: Cairo vs Ain Shams vs Alexandria')}
                </button>
                <a href="#universities" className="btn btn-primary btn-sm">
                  {t('تصفّح دليل الجامعات', 'Browse universities directory')}
                </a>
                <a href="#shortlist" className="btn btn-secondary btn-sm">
                  {t('افتح قائمتي', 'Open my shortlist')}
                </a>
              </div>
            </div>
          ) : (
            <div className="compare-scroll">
              <table className="compare-table">
                <caption className="sr-only">
                  {t('جدول مقارنة الجامعات المختارة', 'Comparison table of selected universities')}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{t('بند المقارنة', 'Attribute')}</th>
                    {comparedUniversities.map((u) => {
                      const isSaved = workspace.savedUniversities.includes(u.id);
                      const displayName = pickText(lang, u.nameAr, u.nameEn);
                      return (
                        <td key={u.id}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <a
                              href={`#university/${encodeURIComponent(u.id)}`}
                              style={{ fontWeight: 800, fontSize: '15.5px', color: 'var(--ink-primary)' }}
                            >
                              <BidiText text={displayName} />
                            </a>
                            <div className="no-print" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className={`btn btn-sm ${isSaved ? 'btn-primary' : 'btn-secondary'}`}
                                onClick={() => toggleSaveUniversity(u.id)}
                                aria-pressed={isSaved}
                              >
                                {isSaved ? <Check size={14} strokeWidth={2} /> : <Bookmark size={14} strokeWidth={1.75} />}
                                <span>{isSaved ? t('محفوظة', 'Saved') : t('احفظ', 'Save')}</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => toggleCompareUniversity(u.id)}
                                aria-label={t(`إزالة ${displayName} من المقارنة`, `Remove ${displayName} from comparison`)}
                              >
                                <X size={14} strokeWidth={1.75} />
                                <span>{t('إزالة', 'Remove')}</span>
                              </button>
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {/* 1. Institution Type */}
                  {(() => {
                    const vals = comparedUniversities.map((u) => pickText(lang, u.kindAr, u.kindEn));
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('نوع الجامعة', 'Institution type')}</th>
                        {vals.map((val, idx) => (
                          <td key={comparedUniversities[idx]?.id || idx}>
                            <span className="badge">{val}</span>
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 2. Governorate & City */}
                  {(() => {
                    const vals = comparedUniversities.map((u) => {
                      const gov = pickText(lang, u.governorateAr, u.governorateEn);
                      const city = pickText(lang, u.cityAr, u.cityEn);
                      return gov && city && gov !== city ? `${gov} · ${city}` : city || gov || '—';
                    });
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('المحافظة والمدينة', 'Governorate & city')}</th>
                        {comparedUniversities.map((u, idx) => (
                          <td key={u.id}>
                            <div>{vals[idx]}</div>
                            {!u.cityVerified && (
                              <small style={{ color: 'var(--status-warn-ink)', display: 'block', marginTop: '4px' }}>
                                {t('الموقع قيد التحقق', 'Location pending verification')}
                              </small>
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 3. Campus Address */}
                  {(() => {
                    const vals = comparedUniversities.map((u) => {
                      const d = detailsMap[u.id];
                      return (
                        pickText(lang, d?.addressAr || u.addressAr, d?.addressEn || u.addressEn) ||
                        t('غير مذكور في المصدر', 'Not stated in source')
                      );
                    });
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('عنوان الحرم', 'Campus address')}</th>
                        {comparedUniversities.map((u, idx) => (
                          <td key={u.id}>
                            <BidiText text={vals[idx] || '—'} />
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 4. Established Year */}
                  {(() => {
                    const vals = comparedUniversities.map(
                      (u) => u.establishedYear || t('غير مذكورة', 'Not listed'),
                    );
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('سنة التأسيس', 'Established year')}</th>
                        {comparedUniversities.map((u, idx) => (
                          <td key={u.id} className="tabular">
                            {vals[idx]}
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 5. Faculties Count */}
                  {(() => {
                    const vals = comparedUniversities.map((u) =>
                      u.facultyCount > 0 ? String(u.facultyCount) : '0',
                    );
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('عدد الكليات المفهرسة', 'Indexed faculties')}</th>
                        {comparedUniversities.map((u) => (
                          <td key={u.id} className="tabular">
                            {u.facultyCount > 0
                              ? t(`${formatNumber(u.facultyCount, lang)} كلية`, `${formatNumber(u.facultyCount, lang)} faculties`)
                              : t('قيد التحقق', 'Pending')}
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 6. Published Programs Count */}
                  {(() => {
                    const vals = comparedUniversities.map((u) =>
                      String(u.catalogProgramCount + u.verifiedProgramCount),
                    );
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('البرامج المنشورة', 'Published programs')}</th>
                        {comparedUniversities.map((u) => {
                          const total = u.catalogProgramCount + u.verifiedProgramCount;
                          return (
                            <td key={u.id} className="tabular">
                              {total > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                  <strong>
                                    {t(`${formatNumber(total, lang)} برنامج`, `${formatNumber(total, lang)} programs`)}
                                  </strong>
                                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                    {u.verifiedProgramCount > 0 && (
                                      <span className="badge badge-ok">
                                        {t(`${formatNumber(u.verifiedProgramCount, lang)} موثق`, `${u.verifiedProgramCount} verified`)}
                                      </span>
                                    )}
                                    {u.catalogProgramCount > 0 && (
                                      <span className="badge">
                                        {t(`${formatNumber(u.catalogProgramCount, lang)} دليل`, `${formatNumber(u.catalogProgramCount, lang)} catalog`)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                t('غير متاحة بعد', 'Not listed yet')
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })()}

                  {/* 7. Published Tuition Summary */}
                  {(() => {
                    const vals = comparedUniversities.map((u) => getUniTuitionSummary(u, detailsMap[u.id]));
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('ملخص الرسوم المنشورة', 'Published tuition summary')}</th>
                        {comparedUniversities.map((u, idx) => {
                          const d = detailsMap[u.id];
                          const feeSrc = sanitizeHttpUrl(d?.feeSource);
                          return (
                            <td key={u.id}>
                              {loadingDetails[u.id] && !d ? (
                                <div className="skeleton" style={{ height: '36px' }} />
                              ) : (
                                <>
                                  <div className="tabular">
                                    <BidiText text={vals[idx] || '—'} />
                                  </div>
                                  {feeSrc && (
                                    <a
                                      href={feeSrc}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-link"
                                      style={{ marginTop: '6px', fontSize: '12.5px' }}
                                    >
                                      <span>{t('مصدر الرسوم الرسمي', 'Official fee page')}</span>
                                      <ExternalLink size={13} strokeWidth={1.75} />
                                    </a>
                                  )}
                                </>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })()}

                  {/* 8. Admissions Summary */}
                  {(() => {
                    const vals = comparedUniversities.map((u) => getUniAdmissionsSummary(detailsMap[u.id]));
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('ملخص القبول والشروط', 'Admissions summary')}</th>
                        {comparedUniversities.map((u, idx) => {
                          const d = detailsMap[u.id];
                          const admSrc = sanitizeHttpUrl(d?.admSource);
                          return (
                            <td key={u.id}>
                              {loadingDetails[u.id] && !d ? (
                                <div className="skeleton" style={{ height: '36px' }} />
                              ) : (
                                <>
                                  <div>
                                    <BidiText text={vals[idx] || '—'} />
                                  </div>
                                  {admSrc && (
                                    <a
                                      href={admSrc}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-link"
                                      style={{ marginTop: '6px', fontSize: '12.5px' }}
                                    >
                                      <span>{t('مصدر القبول الرسمي', 'Official admissions page')}</span>
                                      <ExternalLink size={13} strokeWidth={1.75} />
                                    </a>
                                  )}
                                </>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })()}

                  {/* 9. Additional Costs */}
                  {(() => {
                    const vals = comparedUniversities.map((u) => getUniAdditionalCosts(detailsMap[u.id]));
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('تكاليف إضافية', 'Additional costs')}</th>
                        {comparedUniversities.map((u, idx) => {
                          const d = detailsMap[u.id];
                          return (
                            <td key={u.id}>
                              {loadingDetails[u.id] && !d ? (
                                <div className="skeleton" style={{ height: '32px' }} />
                              ) : (
                                <BidiText text={vals[idx] || '—'} />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })()}

                  {/* 10. Website & Contact */}
                  {(() => {
                    const vals = comparedUniversities.map((u) => {
                      const d = detailsMap[u.id];
                      return [u.website, d?.email || '', ...(d?.phones || [])].filter(Boolean).join(' ');
                    });
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('الموقع والتواصل', 'Website & contact')}</th>
                        {comparedUniversities.map((u) => {
                          const d = detailsMap[u.id];
                          const safeWeb = sanitizeHttpUrl(u.website);
                          const safeEmail = d?.email ? sanitizeMailtoHref(d.email) : '';
                          const phones = (d?.phones || []).filter((ph) => Boolean(sanitizeTelHref(ph)));
                          return (
                            <td key={u.id}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {safeWeb && (
                                  <a
                                    href={safeWeb}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-link"
                                  >
                                    <span>{t('الموقع الرسمي', 'Official website')}</span>
                                    <ExternalLink size={13} strokeWidth={1.75} />
                                  </a>
                                )}
                                {phones.slice(0, 2).map((ph) => (
                                  <a
                                    key={ph}
                                    href={sanitizeTelHref(ph)}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      fontSize: '13px',
                                      color: 'var(--ink-secondary)',
                                    }}
                                  >
                                    <Phone size={13} strokeWidth={1.75} />
                                    <span dir="ltr" className="tabular">
                                      {ph}
                                    </span>
                                  </a>
                                ))}
                                {safeEmail && d?.email && (
                                  <a
                                    href={safeEmail}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      fontSize: '13px',
                                      color: 'var(--ink-secondary)',
                                      overflowWrap: 'anywhere',
                                    }}
                                  >
                                    <Mail size={13} strokeWidth={1.75} />
                                    <BidiText text={d.email} />
                                  </a>
                                )}
                                {!safeWeb && phones.length === 0 && !safeEmail && (
                                  <span style={{ color: 'var(--ink-muted)' }}>
                                    {t('غير متاح في المصدر', 'Not listed in source')}
                                  </span>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })()}

                  {/* 11. Source Coverage Score */}
                  {(() => {
                    const vals = comparedUniversities.map((u) => `${u.coverage.complete}/${u.coverage.total}`);
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('اكتمال المصادر', 'Source coverage score')}</th>
                        {comparedUniversities.map((u) => {
                          const pct = Math.round((u.coverage.complete / u.coverage.total) * 100);
                          return (
                            <td key={u.id}>
                              <div className="coverage-meter" style={{ marginTop: 0, paddingTop: 0 }}>
                                <div className="coverage-meter-head">
                                  <strong className="tabular">
                                    {u.coverage.complete}/{u.coverage.total}
                                  </strong>
                                  <span className="tabular">{pct}%</span>
                                </div>
                                <div className="coverage-track" aria-hidden="true">
                                  <div className="coverage-fill" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* ============================================================
          TAB 2: PROGRAMS COMPARISON (VERIFIED + CATALOG SIDE-BY-SIDE)
         ============================================================ */}
      {activeTab === 'programs' && (
        <section id="panel-programs" role="tabpanel" aria-labelledby="tab-programs">
          <div className="filter-panel no-print">
            <div className="filter-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
              <form onSubmit={handleAddVerifiedProgram} style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="compare-add-verified">
                    {t('أضف برنامجًا موثق الرسوم', 'Add a verified-fee program')}
                  </label>
                  <select
                    id="compare-add-verified"
                    value={selectedVerifiedProgToAdd}
                    onChange={(e) => setSelectedVerifiedProgToAdd(e.target.value)}
                    disabled={workspace.comparedPrograms.length >= 4}
                  >
                    <option value="">
                      {workspace.comparedPrograms.length >= 4
                        ? t('وصلت للحد الأقصى (4 برامج)', 'Maximum 4 programs reached')
                        : t('اختر من السجلات الموثقة…', 'Choose verified program…')}
                    </option>
                    {availableVerifiedPrograms.map((p) => {
                      const u = universityMap.get(p.universityId);
                      return (
                        <option key={p.id} value={p.id}>
                          {pickText(lang, p.nameAr, p.nameEn)} —{' '}
                          {u ? pickText(lang, u.nameAr, u.nameEn) : p.universityId}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!selectedVerifiedProgToAdd || workspace.comparedPrograms.length >= 4}
                >
                  <Plus size={16} strokeWidth={1.75} />
                  <span>{t('أضف', 'Add')}</span>
                </button>
              </form>

              <div className="field">
                <label htmlFor="compare-search-catalog">
                  {t('أو ابحث في دليل البرامج الكامل لإضافته', 'Or search full program directory to add')}
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="compare-search-catalog"
                    type="search"
                    value={catalogSearchQuery}
                    onFocus={() => {
                      if (!catalogPrograms) void ensureCatalogPrograms();
                    }}
                    onChange={(e) => {
                      if (!catalogPrograms) void ensureCatalogPrograms();
                      setCatalogSearchQuery(e.target.value);
                    }}
                    disabled={workspace.comparedPrograms.length >= 4}
                    placeholder={t('ابحث باسم البرنامج أو الجامعة…', 'Search by program or university…')}
                  />
                </div>
              </div>
            </div>

            {catalogSearchQuery.trim() && (
              <div style={{ marginTop: '12px' }}>
                {catalogProgramsStatus === 'loading' ? (
                  <div className="skeleton" style={{ height: '46px' }} />
                ) : catalogQuickMatches.length === 0 ? (
                  <p style={{ fontSize: '13px', color: 'var(--ink-muted)' }}>
                    {t('لا توجد نتائج مطابقة في دليل البرامج.', 'No matching catalog programs found.')}
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {catalogQuickMatches.map((entry) => {
                      const u = universityMap.get(entry.universityId);
                      return (
                        <div
                          key={entry.uid}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            padding: '8px 12px',
                            borderRadius: 'var(--radius-sm)',
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-subtle)',
                            flexWrap: 'wrap',
                          }}
                        >
                          <div style={{ fontSize: '13.5px' }}>
                            <strong>
                              <BidiText text={pickText(lang, entry.nameAr, entry.nameEn)} />
                            </strong>
                            <span style={{ color: 'var(--ink-muted)', marginInlineStart: '8px' }}>
                              <BidiText text={u ? pickText(lang, u.nameAr, u.nameEn) : entry.universityId} />
                            </span>
                          </div>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={workspace.comparedPrograms.length >= 4}
                            onClick={() => {
                              toggleCompareProgram(`cat:${entry.uid}`);
                              setCatalogSearchQuery('');
                            }}
                          >
                            <Plus size={14} strokeWidth={1.75} />
                            <span>{t('أضف للمقارنة', 'Add')}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {hasCatalogCompared && catalogProgramsStatus === 'loading' ? (
            <div className="skeleton" style={{ height: '280px' }} />
          ) : comparedPrograms.length === 0 ? (
            <div className="empty-state">
              <GitCompareArrows size={36} strokeWidth={1.6} />
              <h3>{t('لم تختر برامج للمقارنة بعد', 'No programs selected for comparison yet')}</h3>
              <p>
                {t(
                  'أضف برامج موثقة الرسوم أو سجلات من دليل البرامج من الأعلى أو من صفحتي دليل البرامج والرسوم الموثقة.',
                  'Add verified-fee programs or catalog listings above, or click Compare from the Program Directory or Verified Fees page.',
                )}
              </p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '6px' }}>
                <a href="#programs" className="btn btn-primary">
                  {t('سجلات الرسوم الموثقة', 'Verified fee records')}
                </a>
                <a href="#majors" className="btn btn-secondary">
                  <Search size={15} strokeWidth={1.75} />
                  <span>{t('دليل البرامج الكامل', 'Full program directory')}</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="compare-scroll">
              <table className="compare-table">
                <caption className="sr-only">
                  {t('جدول مقارنة البرامج المختارة', 'Comparison table of selected programs')}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{t('بند المقارنة', 'Attribute')}</th>
                    {comparedPrograms.map((item) => {
                      const title =
                        item.kind === 'researched'
                          ? pickText(lang, item.program.nameAr, item.program.nameEn)
                          : pickText(lang, item.entry.nameAr, item.entry.nameEn);
                      const isSaved =
                        item.kind === 'researched'
                          ? workspace.savedPrograms.includes(item.program.id)
                          : workspace.savedCatalog.includes(item.entry.uid);
                      return (
                        <td key={item.compareId}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <button
                              type="button"
                              style={{
                                textAlign: 'start',
                                fontWeight: 800,
                                fontSize: '15px',
                                color: 'var(--ink-primary)',
                                padding: 0,
                              }}
                              onClick={() => {
                                if (item.kind === 'researched') {
                                  setActiveProgramModal(item.program.id);
                                } else {
                                  setActiveCatalogEntryModal(item.entry);
                                }
                              }}
                            >
                              <BidiText text={title} />
                            </button>
                            <div className="no-print" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className={`btn btn-sm ${isSaved ? 'btn-primary' : 'btn-secondary'}`}
                                onClick={() => {
                                  if (item.kind === 'researched') {
                                    toggleSaveProgram(item.program.id);
                                  } else {
                                    toggleSaveCatalogEntry(item.entry.uid);
                                  }
                                }}
                                aria-pressed={isSaved}
                              >
                                {isSaved ? <Check size={14} strokeWidth={2} /> : <Bookmark size={14} strokeWidth={1.75} />}
                                <span>{isSaved ? t('محفوظ', 'Saved') : t('احفظ', 'Save')}</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => toggleCompareProgram(item.compareId)}
                                aria-label={t(`إزالة ${title} من المقارنة`, `Remove ${title} from comparison`)}
                              >
                                <X size={14} strokeWidth={1.75} />
                                <span>{t('إزالة', 'Remove')}</span>
                              </button>
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {/* 1. University */}
                  {(() => {
                    const vals = comparedPrograms.map((item) => {
                      const u = item.university;
                      const uniId = item.kind === 'researched' ? item.program.universityId : item.entry.universityId;
                      return u ? pickText(lang, u.nameAr, u.nameEn) : uniId;
                    });
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('الجامعة', 'University')}</th>
                        {comparedPrograms.map((item, idx) => {
                          const uniId = item.kind === 'researched' ? item.program.universityId : item.entry.universityId;
                          return (
                            <td key={item.compareId}>
                              <a href={`#university/${encodeURIComponent(uniId)}`} className="inline-link">
                                <BidiText text={vals[idx] || uniId} />
                              </a>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })()}

                  {/* 2. Governorate / City */}
                  {(() => {
                    const vals = comparedPrograms.map((item) => {
                      if (item.kind === 'researched') {
                        const gov = pickText(lang, item.program.governorateAr, item.program.governorateEn);
                        const city = pickText(lang, item.program.cityAr, item.program.cityEn);
                        return gov && city && gov !== city ? `${gov} · ${city}` : city || gov || '—';
                      }
                      const u = item.university;
                      if (!u) return '—';
                      const gov = pickText(lang, u.governorateAr, u.governorateEn);
                      const city = pickText(lang, u.cityAr, u.cityEn);
                      return gov && city && gov !== city ? `${gov} · ${city}` : city || gov || '—';
                    });
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('المحافظة / المدينة', 'Governorate / city')}</th>
                        {comparedPrograms.map((item, idx) => (
                          <td key={item.compareId}>{vals[idx]}</td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 3. Study Field */}
                  {(() => {
                    const vals = comparedPrograms.map((item) => {
                      const fid = item.kind === 'researched' ? item.program.fieldId : item.entry.fieldId;
                      const f = STUDY_FIELD_MAP[fid];
                      return f ? t(f.ar, f.en) : fid;
                    });
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('المجال الدراسي', 'Study field')}</th>
                        {comparedPrograms.map((item, idx) => (
                          <td key={item.compareId}>
                            <span className="badge">{vals[idx]}</span>
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 4. Source Type */}
                  {(() => {
                    const vals = comparedPrograms.map((item) => {
                      if (item.kind === 'researched') {
                        return t(
                          `سجل رسوم موثق · ${item.program.academicYear}`,
                          `Verified fee record · ${item.program.academicYear}`,
                        );
                      }
                      return item.entry.sourceType === 'university-official'
                        ? t('قائمة الجامعة الرسمية', 'Official university list')
                        : 'Study in Egypt';
                    });
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('نوع المصدر', 'Source type')}</th>
                        {comparedPrograms.map((item, idx) => (
                          <td key={item.compareId}>
                            <span className={`badge ${item.kind === 'researched' ? 'badge-ok' : ''}`}>
                              <BidiText text={vals[idx] || '—'} />
                            </span>
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 5. Teaching Language / Program Type */}
                  {(() => {
                    const vals = comparedPrograms.map((item) => getProgLanguageTypeText(item));
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('لغة الدراسة / نوع البرنامج', 'Language / program type')}</th>
                        {comparedPrograms.map((item, idx) => (
                          <td key={item.compareId} className="tabular">
                            {vals[idx]}
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 6. Published Tuition */}
                  {(() => {
                    const vals = comparedPrograms.map((item) => getProgTuitionText(item));
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('الرسوم المنشورة', 'Published tuition')}</th>
                        {comparedPrograms.map((item, idx) => (
                          <td key={item.compareId} className="tabular">
                            <strong>
                              <BidiText text={vals[idx] || '—'} />
                            </strong>
                            {item.kind === 'researched' &&
                              Object.keys(item.program.fee?.categoryThresholds || {}).length > 0 && (
                                <div style={{ fontSize: '12px', color: 'var(--status-warn-ink)', marginTop: '4px' }}>
                                  {t('فئات الرسوم ليست حدًا للقبول.', 'Fee tiers are not admission cutoffs.')}
                                </div>
                              )}
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 7. Fee Basis (using formatFeeBasis!) */}
                  {(() => {
                    const vals = comparedPrograms.map((item) => getProgFeeBasisText(item));
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('أساس احتساب الرسوم', 'Fee basis')}</th>
                        {comparedPrograms.map((item, idx) => (
                          <td key={item.compareId}>{vals[idx]}</td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 8. Extra Costs */}
                  {(() => {
                    const vals = comparedPrograms.map((item) => getProgExtraCostsText(item));
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('تكاليف إضافية', 'Extra costs')}</th>
                        {comparedPrograms.map((item, idx) => (
                          <td key={item.compareId}>
                            <BidiText text={vals[idx] || '—'} />
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 9. Admissions & Tests */}
                  {(() => {
                    const vals = comparedPrograms.map((item) => getProgAdmissionsText(item));
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('القبول والاختبارات', 'Admissions & tests')}</th>
                        {comparedPrograms.map((item, idx) => (
                          <td key={item.compareId}>
                            <BidiText text={vals[idx] || '—'} />
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 10. Official Sources */}
                  {(() => {
                    const vals = comparedPrograms.map((item) =>
                      item.kind === 'researched'
                        ? [item.program.source, item.program.admissionsSource].filter(Boolean).join(' ')
                        : item.entry.source,
                    );
                    return (
                      <tr className={hasDifferences(vals, highlightDiff) ? 'compare-row-diff' : undefined}>
                        <th scope="row">{t('المصادر الرسمية', 'Official sources')}</th>
                        {comparedPrograms.map((item) => {
                          const links: Array<{ url: string; label: string }> = [];
                          const seen = new Set<string>();
                          const pushLink = (raw: string | undefined, label: string) => {
                            const safe = sanitizeHttpUrl(raw);
                            if (safe && !seen.has(safe)) {
                              seen.add(safe);
                              links.push({ url: safe, label });
                            }
                          };
                          if (item.kind === 'researched') {
                            pushLink(item.program.source, t('مصدر الرسوم', 'Tuition source'));
                            pushLink(item.program.fee?.source, t('جدول الرسوم', 'Fee schedule'));
                            pushLink(item.program.admissionsSource, t('مصدر القبول', 'Admissions source'));
                          } else {
                            pushLink(item.entry.source, t('المصدر الرسمي', 'Official catalog link'));
                          }
                          return (
                            <td key={item.compareId}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {links.length > 0 ? (
                                  links.map((lk) => (
                                    <a
                                      key={lk.url}
                                      href={lk.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-link"
                                    >
                                      <span>{lk.label}</span>
                                      <ExternalLink size={13} strokeWidth={1.75} />
                                    </a>
                                  ))
                                ) : (
                                  <span style={{ color: 'var(--ink-muted)' }}>
                                    {t('غير متوفر', 'Unavailable')}
                                  </span>
                                )}
                                {item.kind === 'researched' && item.program.updated && (
                                  <small style={{ color: 'var(--ink-muted)' }}>
                                    {t(`مراجعة: ${item.program.updated}`, `Checked: ${item.program.updated}`)}
                                  </small>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <div className="notice-box" style={{ marginTop: '28px' }}>
        <Info size={18} strokeWidth={1.75} />
        <span>
          {t(
            'تُعرض القيم هنا كما نُشرت في المصادر الرسمية دون توحيد إجباري بين الرسوم السنوية والفصلية أو الدولار والجنيه؛ راجع دائمًا أساس السداد قبل المقارنة النهائية.',
            'Values appear exactly as published in official sources without silently merging annual, semester, EGP, and USD figures. Always confirm the billing basis before making a final decision.',
          )}
        </span>
      </div>
    </div>
  );
};

export default ComparePage;
