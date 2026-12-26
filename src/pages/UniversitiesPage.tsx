import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  DollarSign,
  Filter,
  GraduationCap,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { UniversityCard } from '../components/UniversityCard';
import { formatNumber, formatRegionName, normalizeSearchText, pickText } from '../lib/text';
import type { EgyptRegion, UniversitySummary } from '../types/catalog';

type SortOption = 'coverage' | 'programs' | 'alpha' | 'oldest';

const PAGE_SIZE = 24;

const KIND_ORDER: string[] = [
  'Public',
  'National',
  'Private',
  'Government technological',
  'Private technological',
  'Foreign university branch',
  'International agreement',
  'Special nature university',
];

const REGION_OPTIONS: EgyptRegion[] = [
  'greater-cairo',
  'alexandria-west',
  'delta',
  'canal-sinai',
  'upper-egypt',
  'unverified',
];

function parseEstablishedYear(raw: string): number {
  const match = raw.match(/\b(1[89]\d{2}|20\d{2})\b/);
  if (!match || !match[1]) return Number.POSITIVE_INFINITY;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
}

const UniversitiesPage: React.FC = () => {
  const { route, catalog, catalogStatus, reloadCatalog, lang, t } = useApp();

  const [search, setSearch] = useState<string>(() => route.query.get('q') || '');
  const [selectedKind, setSelectedKind] = useState<string>(() => route.query.get('kind') || '');
  const [selectedGov, setSelectedGov] = useState<string>(() => route.query.get('gov') || '');
  const [selectedRegion, setSelectedRegion] = useState<string>(() => route.query.get('region') || '');
  const [onlyWithPrograms, setOnlyWithPrograms] = useState(false);
  const [onlyWithFees, setOnlyWithFees] = useState(false);
  const [onlyMapped, setOnlyMapped] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('coverage');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Sync URL query params whenever hash changes cleanly
  useEffect(() => {
    const q = route.query.get('q') || '';
    const kind = route.query.get('kind') || '';
    const gov = route.query.get('gov') || '';
    const region = route.query.get('region') || '';
    setSearch(q);
    setSelectedKind(kind);
    setSelectedGov(gov);
    setSelectedRegion(region);
    setVisibleCount(PAGE_SIZE);
  }, [route.rawHash, route.query]);

  const deferredSearch = useDeferredValue(search);

  const universities = catalog?.universities || [];

  // Build exact SCU category pills with live counts
  const kindPills = useMemo(() => {
    const countMap = new Map<string, { kindEn: string; kindAr: string; count: number }>();
    for (const u of universities) {
      const existing = countMap.get(u.kindEn);
      if (existing) {
        existing.count += 1;
      } else {
        countMap.set(u.kindEn, { kindEn: u.kindEn, kindAr: u.kindAr, count: 1 });
      }
    }
    const ordered: Array<{ kindEn: string; kindAr: string; count: number }> = [];
    for (const k of KIND_ORDER) {
      const item = countMap.get(k);
      if (item) {
        ordered.push(item);
        countMap.delete(k);
      }
    }
    for (const leftover of countMap.values()) {
      ordered.push(leftover);
    }
    return ordered;
  }, [universities]);

  // Clean canonical governorates sorted in active language
  const governorateOptions = useMemo(() => {
    const govMap = new Map<string, { en: string; ar: string; count: number }>();
    for (const u of universities) {
      if (!u.governorateEn || u.region === 'unverified') continue;
      const existing = govMap.get(u.governorateEn);
      if (existing) {
        existing.count += 1;
      } else {
        govMap.set(u.governorateEn, { en: u.governorateEn, ar: u.governorateAr, count: 1 });
      }
    }
    return [...govMap.values()].sort((a, b) =>
      (lang === 'ar' ? a.ar : a.en).localeCompare(lang === 'ar' ? b.ar : b.en, lang === 'ar' ? 'ar' : 'en'),
    );
  }, [universities, lang]);

  // Resolve initial `gov` param if passed in Arabic or case-insensitive English
  const resolvedGovEn = useMemo(() => {
    if (!selectedGov) return '';
    const normGov = normalizeSearchText(selectedGov);
    const matched = governorateOptions.find(
      (g) => normalizeSearchText(g.en) === normGov || normalizeSearchText(g.ar) === normGov,
    );
    return matched ? matched.en : selectedGov;
  }, [selectedGov, governorateOptions]);

  // Resolve initial `kind` param case-insensitively
  const resolvedKindEn = useMemo(() => {
    if (!selectedKind) return '';
    const normKind = normalizeSearchText(selectedKind);
    const matched = kindPills.find(
      (k) => normalizeSearchText(k.kindEn) === normKind || normalizeSearchText(k.kindAr) === normKind,
    );
    return matched ? matched.kindEn : selectedKind;
  }, [selectedKind, kindPills]);

  const filteredUniversities = useMemo<UniversitySummary[]>(() => {
    const normQuery = normalizeSearchText(deferredSearch);

    const list = universities.filter((u) => {
      if (resolvedKindEn && u.kindEn !== resolvedKindEn) return false;
      if (resolvedGovEn && u.governorateEn !== resolvedGovEn) return false;
      if (selectedRegion && u.region !== selectedRegion) return false;
      if (onlyWithPrograms && u.catalogProgramCount + u.verifiedProgramCount === 0) return false;
      if (onlyWithFees && !u.hasPublishedFees) return false;
      if (onlyMapped && (u.latitude == null || u.longitude == null)) return false;

      if (normQuery) {
        const haystack = normalizeSearchText(
          `${u.id} ${u.nameAr} ${u.nameEn} ${u.aliases.join(' ')} ${u.cityAr} ${u.cityEn} ${u.governorateAr} ${u.governorateEn}`,
        );
        if (!haystack.includes(normQuery)) return false;
      }

      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'programs': {
          const progDiff =
            b.catalogProgramCount + b.verifiedProgramCount - (a.catalogProgramCount + a.verifiedProgramCount);
          if (progDiff !== 0) return progDiff;
          if (b.facultyCount !== a.facultyCount) return b.facultyCount - a.facultyCount;
          return pickText(lang, a.nameAr, a.nameEn).localeCompare(
            pickText(lang, b.nameAr, b.nameEn),
            lang === 'ar' ? 'ar' : 'en',
          );
        }
        case 'alpha':
          return pickText(lang, a.nameAr, a.nameEn).localeCompare(
            pickText(lang, b.nameAr, b.nameEn),
            lang === 'ar' ? 'ar' : 'en',
          );
        case 'oldest': {
          const yearA = parseEstablishedYear(a.establishedYear);
          const yearB = parseEstablishedYear(b.establishedYear);
          if (yearA !== yearB) return yearA - yearB;
          return pickText(lang, a.nameAr, a.nameEn).localeCompare(
            pickText(lang, b.nameAr, b.nameEn),
            lang === 'ar' ? 'ar' : 'en',
          );
        }
        case 'coverage':
        default: {
          if (b.coverage.complete !== a.coverage.complete) {
            return b.coverage.complete - a.coverage.complete;
          }
          if (b.verifiedProgramCount !== a.verifiedProgramCount) {
            return b.verifiedProgramCount - a.verifiedProgramCount;
          }
          if (b.catalogProgramCount !== a.catalogProgramCount) {
            return b.catalogProgramCount - a.catalogProgramCount;
          }
          return pickText(lang, a.nameAr, a.nameEn).localeCompare(
            pickText(lang, b.nameAr, b.nameEn),
            lang === 'ar' ? 'ar' : 'en',
          );
        }
      }
    });

    return sorted;
  }, [
    universities,
    deferredSearch,
    resolvedKindEn,
    resolvedGovEn,
    selectedRegion,
    onlyWithPrograms,
    onlyWithFees,
    onlyMapped,
    sortBy,
    lang,
  ]);

  // Reset pagination whenever active filters or sort change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [deferredSearch, resolvedKindEn, resolvedGovEn, selectedRegion, onlyWithPrograms, onlyWithFees, onlyMapped, sortBy]);

  const hasActiveFilters = Boolean(
    search.trim() ||
      resolvedKindEn ||
      resolvedGovEn ||
      selectedRegion ||
      onlyWithPrograms ||
      onlyWithFees ||
      onlyMapped,
  );

  const resetFilters = () => {
    setSearch('');
    setSelectedKind('');
    setSelectedGov('');
    setSelectedRegion('');
    setOnlyWithPrograms(false);
    setOnlyWithFees(false);
    setOnlyMapped(false);
    setSortBy('coverage');
    setVisibleCount(PAGE_SIZE);
  };

  const visibleUniversities = filteredUniversities.slice(0, visibleCount);
  const remaining = filteredUniversities.length - visibleUniversities.length;

  return (
    <div className="wrap">
      <header className="page-header">
        <nav className="breadcrumbs" aria-label={t('مسار التنقل', 'Breadcrumb')}>
          <a href="#home">{t('الرئيسية', 'Home')}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{t('الجامعات المصرية', 'Egyptian universities')}</span>
        </nav>
        <h1>{t('دليل الجامعات المصرية المعتمدة', 'Egyptian Universities Directory')}</h1>
        <p>
          {catalog?.meta
            ? t(
                `جميع ${formatNumber(catalog.meta.institutionCount, lang)} جامعة ومؤسسة جامعية معتمدة وفق قوائم المجلس الأعلى للجامعات، مصنفة حسب النوع والمحافظة واكتمال المصادر.`,
                `All ${formatNumber(catalog.meta.institutionCount, lang)} accredited universities and higher-education institutions from official SCU lists, filterable by type, governorate, and source coverage.`,
              )
            : t(
                'تصفح الجامعات المصرية المعتمدة حسب النوع والمحافظة وتوافر البرامج والرسوم.',
                'Browse accredited Egyptian universities by institution type, governorate, program availability, and published fees.',
              )}
        </p>
      </header>

      {catalogStatus === 'loading' ? (
        <div aria-busy="true">
          <div className="pill-strip">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton" style={{ width: '120px', height: '38px', borderRadius: '999px' }} />
            ))}
          </div>
          <div className="skeleton" style={{ height: '140px', marginBottom: '20px' }} />
          <div className="card-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton" style={{ height: '340px' }} />
            ))}
          </div>
        </div>
      ) : catalogStatus === 'error' ? (
        <div className="empty-state" role="alert">
          <AlertTriangle size={34} strokeWidth={1.75} aria-hidden="true" />
          <h3>{t('تعذر تحميل دليل الجامعات', 'Could not load the universities directory')}</h3>
          <p>
            {t(
              'حدث خطأ أثناء تحميل ملف الفهرس. أعد المحاولة لإظهار الجامعات.',
              'An error occurred while loading the catalog index. Retry to load the directory.',
            )}
          </p>
          <button type="button" className="btn btn-primary" onClick={reloadCatalog}>
            <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{t('إعادة المحاولة', 'Retry')}</span>
          </button>
        </div>
      ) : (
        <>
          <div
            className="pill-strip"
            role="group"
            aria-label={t('تصفية حسب نوع المؤسسة', 'Filter by institution type')}
          >
            <button
              type="button"
              className={`filter-pill ${resolvedKindEn === '' ? 'active' : ''}`}
              aria-pressed={resolvedKindEn === ''}
              onClick={() => setSelectedKind('')}
            >
              <span>{t('الكل', 'All')}</span>
              <span className="pill-num tabular">{formatNumber(universities.length, lang)}</span>
            </button>
            {kindPills.map((pill) => {
              const active = resolvedKindEn === pill.kindEn;
              return (
                <button
                  key={pill.kindEn}
                  type="button"
                  className={`filter-pill ${active ? 'active' : ''}`}
                  aria-pressed={active}
                  onClick={() => setSelectedKind(active ? '' : pill.kindEn)}
                >
                  <span>{t(pill.kindAr, pill.kindEn)}</span>
                  <span className="pill-num tabular">{formatNumber(pill.count, lang)}</span>
                </button>
              );
            })}
          </div>

          <section className="filter-panel" aria-label={t('أدوات البحث والتصفية', 'Search and filter controls')}>
            <div className="filter-grid">
              <div className="field" style={{ gridColumn: 'span 1' }}>
                <label htmlFor="uni-search-input">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Search size={14} strokeWidth={1.75} aria-hidden="true" />
                    {t('ابحث بالاسم أو الاختصار أو المدينة', 'Search by name, alias, or city')}
                  </span>
                </label>
                <input
                  id="uni-search-input"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('مثل: BUE، عين شمس، أسيوط، العلمين…', 'e.g. BUE, Ain Shams, Assiut, Alamein…')}
                />
              </div>

              <div className="field">
                <label htmlFor="uni-gov-select">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <MapPin size={14} strokeWidth={1.75} aria-hidden="true" />
                    {t('المحافظة', 'Governorate')}
                  </span>
                </label>
                <select
                  id="uni-gov-select"
                  value={resolvedGovEn}
                  onChange={(e) => setSelectedGov(e.target.value)}
                >
                  <option value="">{t('جميع المحافظات', 'All governorates')}</option>
                  {governorateOptions.map((g) => (
                    <option key={g.en} value={g.en}>
                      {t(g.ar, g.en)} ({formatNumber(g.count, lang)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="uni-region-select">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Building2 size={14} strokeWidth={1.75} aria-hidden="true" />
                    {t('النطاق الجغرافي', 'Region')}
                  </span>
                </label>
                <select
                  id="uni-region-select"
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                >
                  <option value="">{t('كل أنحاء مصر', 'All regions')}</option>
                  {REGION_OPTIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {formatRegionName(reg, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="uni-sort-select">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />
                    {t('الترتيب حسب', 'Sort by')}
                  </span>
                </label>
                <select
                  id="uni-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                >
                  <option value="coverage">{t('اكتمال المصادر أولًا', 'Highest source coverage')}</option>
                  <option value="programs">{t('الأكثر برامج منشورة', 'Most published programs')}</option>
                  <option value="alpha">{t('الترتيب الأبجدي', 'Alphabetical')}</option>
                  <option value="oldest">{t('الأقدم تأسيسًا', 'Oldest established')}</option>
                </select>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
                marginTop: '14px',
                paddingTop: '14px',
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <div
                style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}
                role="group"
                aria-label={t('فلاتر سريعة', 'Quick filters')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '13px', fontWeight: 700, color: 'var(--ink-secondary)' }}>
                  <Filter size={14} strokeWidth={1.75} aria-hidden="true" />
                  {t('تصفية سريعة:', 'Quick filters:')}
                </span>
                <button
                  type="button"
                  className={`filter-pill ${onlyWithPrograms ? 'active' : ''}`}
                  aria-pressed={onlyWithPrograms}
                  onClick={() => setOnlyWithPrograms((v) => !v)}
                >
                  <GraduationCap size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t('تحتوي قائمة برامج', 'Has program list')}</span>
                </button>
                <button
                  type="button"
                  className={`filter-pill ${onlyWithFees ? 'active' : ''}`}
                  aria-pressed={onlyWithFees}
                  onClick={() => setOnlyWithFees((v) => !v)}
                >
                  <DollarSign size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t('بها رسوم منشورة', 'Has published fees')}</span>
                </button>
                <button
                  type="button"
                  className={`filter-pill ${onlyMapped ? 'active' : ''}`}
                  aria-pressed={onlyMapped}
                  onClick={() => setOnlyMapped((v) => !v)}
                >
                  <MapPin size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t('محددة على الخريطة', 'Mapped on GPS')}</span>
                </button>
              </div>

              {hasActiveFilters && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
                  <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t('مسح كل الفلاتر', 'Reset filters')}</span>
                </button>
              )}
            </div>
          </section>

          <div className="results-bar" role="status" aria-live="polite">
            <span className="tabular">
              {t(
                `عرض ${formatNumber(visibleUniversities.length, lang)} من أصل ${formatNumber(filteredUniversities.length, lang)} جامعة مطابقة (إجمالي الدليل: ${formatNumber(universities.length, lang)})`,
                `Showing ${formatNumber(visibleUniversities.length, lang)} of ${formatNumber(filteredUniversities.length, lang)} matching universities (${formatNumber(universities.length, lang)} total)`,
              )}
            </span>
            <a href="#map" className="inline-link">
              <MapPin size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{t('شاهد الجامعات على خريطة مصر', 'View universities on Egypt map')}</span>
            </a>
          </div>

          {filteredUniversities.length === 0 ? (
            <div className="empty-state">
              <GraduationCap size={34} strokeWidth={1.75} aria-hidden="true" />
              <h3>{t('لا توجد جامعات مطابقة للفلاتر الحالية', 'No universities match your current filters')}</h3>
              <p>
                {t(
                  'جرّب إزالة أحد الفلاتر السريعة أو توسيع البحث ليشمل جميع المحافظات.',
                  'Try removing a quick filter, clearing the search term, or broadening to all governorates.',
                )}
              </p>
              <button type="button" className="btn btn-primary" onClick={resetFilters}>
                <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>{t('إعادة ضبط الفلاتر', 'Reset all filters')}</span>
              </button>
            </div>
          ) : (
            <>
              <div className="card-grid">
                {visibleUniversities.map((u) => (
                  <UniversityCard key={u.id} university={u} />
                ))}
              </div>

              {remaining > 0 && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: '28px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  >
                    <span>
                      {t(
                        `اعرض ${formatNumber(Math.min(PAGE_SIZE, remaining), lang)} جامعة إضافية (المتبقي ${formatNumber(remaining, lang)})`,
                        `Show ${formatNumber(Math.min(PAGE_SIZE, remaining), lang)} more (${formatNumber(remaining, lang)} remaining)`,
                      )}
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};

export default UniversitiesPage;
