import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  Compass,
  Info,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import type { StudyFieldId } from '../types/catalog';
import { STUDY_FIELDS, STUDY_FIELD_MAP } from '../lib/studyFields';
import { formatNumber, normalizeSearchText, pickText } from '../lib/text';
import { CatalogEntryCard } from '../components/CatalogEntryCard';
import { FieldArtwork } from '../components/FieldArtwork';
import { BidiText } from '../components/BidiText';

type CatalogSort = 'alpha' | 'fee-asc' | 'fee-desc' | 'university';
type SourceFilter = '' | 'study-in-egypt' | 'university-official';
type FeeFilter = '' | 'listed' | 'unlisted';

const PAGE_SIZE = 36;

function isValidFieldId(value: string | null): value is StudyFieldId {
  return Boolean(value && value in STUDY_FIELD_MAP);
}

const MajorsPage: React.FC = () => {
  const {
    route,
    catalog,
    catalogStatus,
    reloadCatalog,
    universityMap,
    catalogPrograms,
    catalogProgramsStatus,
    ensureCatalogPrograms,
    lang,
    t,
    setActiveFieldModal,
  } = useApp();

  const [search, setSearch] = useState<string>(() => route.query.get('q') || '');
  const [fieldFilter, setFieldFilter] = useState<'' | StudyFieldId>(() => {
    const raw = route.query.get('field');
    return isValidFieldId(raw) ? raw : '';
  });
  const [uniFilter, setUniFilter] = useState<string>(() => route.query.get('uni') || '');
  const [govFilter, setGovFilter] = useState<string>(() => route.query.get('gov') || '');
  const [kindFilter, setKindFilter] = useState<string>(() => route.query.get('kind') || '');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('');
  const [feeFilter, setFeeFilter] = useState<FeeFilter>('');
  const [sortBy, setSortBy] = useState<CatalogSort>('alpha');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  const deferredSearch = useDeferredValue(search);
  const prevRawHashRef = useRef<string>(route.rawHash);

  useEffect(() => {
    void ensureCatalogPrograms();
  }, [ensureCatalogPrograms]);

  // Keep query parameters in sync when navigating directly to #majors?field=...&q=...&uni=...&gov=...&kind=...
  useEffect(() => {
    if (prevRawHashRef.current === route.rawHash) return;
    prevRawHashRef.current = route.rawHash;
    setSearch(route.query.get('q') || '');
    const fieldParam = route.query.get('field');
    setFieldFilter(isValidFieldId(fieldParam) ? fieldParam : '');
    setUniFilter(route.query.get('uni') || '');
    setGovFilter(route.query.get('gov') || '');
    setKindFilter(route.query.get('kind') || '');
  }, [route.rawHash, route.query]);

  // Reset pagination whenever filters or sort change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [deferredSearch, fieldFilter, uniFilter, govFilter, kindFilter, sourceFilter, feeFilter, sortBy]);

  const universitiesWithCatalog = useMemo(() => {
    const list = (catalog?.universities || []).filter((u) => u.catalogProgramCount > 0);
    return [...list].sort((a, b) =>
      pickText(lang, a.nameAr, a.nameEn).localeCompare(
        pickText(lang, b.nameAr, b.nameEn),
        lang === 'ar' ? 'ar' : 'en',
      ),
    );
  }, [catalog, lang]);

  const universitiesWithoutCatalog = useMemo(() => {
    const list = (catalog?.universities || []).filter((u) => u.catalogProgramCount === 0);
    return [...list].sort((a, b) =>
      pickText(lang, a.nameAr, a.nameEn).localeCompare(
        pickText(lang, b.nameAr, b.nameEn),
        lang === 'ar' ? 'ar' : 'en',
      ),
    );
  }, [catalog, lang]);

  const governorateOptions = useMemo(() => {
    const map = new Map<string, { en: string; ar: string }>();
    for (const u of universitiesWithCatalog) {
      if (!u.governorateEn) continue;
      if (!map.has(u.governorateEn)) {
        map.set(u.governorateEn, { en: u.governorateEn, ar: u.governorateAr || u.governorateEn });
      }
    }
    return [...map.values()].sort((a, b) => {
      if (a.en === 'Location pending verification') return 1;
      if (b.en === 'Location pending verification') return -1;
      return pickText(lang, a.ar, a.en).localeCompare(
        pickText(lang, b.ar, b.en),
        lang === 'ar' ? 'ar' : 'en',
      );
    });
  }, [universitiesWithCatalog, lang]);

  const kindOptions = useMemo(() => {
    const map = new Map<string, { en: string; ar: string }>();
    for (const u of universitiesWithCatalog) {
      if (!u.kindEn) continue;
      if (!map.has(u.kindEn)) {
        map.set(u.kindEn, { en: u.kindEn, ar: u.kindAr || u.kindEn });
      }
    }
    return [...map.values()].sort((a, b) =>
      pickText(lang, a.ar, a.en).localeCompare(
        pickText(lang, b.ar, b.en),
        lang === 'ar' ? 'ar' : 'en',
      ),
    );
  }, [universitiesWithCatalog, lang]);

  const fieldCounts = useMemo(() => {
    const counts: Record<StudyFieldId, number> = {
      cs: 0,
      engineering: 0,
      health: 0,
      business: 0,
      design: 0,
      law: 0,
      sciences: 0,
      humanities: 0,
      agriculture: 0,
      education: 0,
    };
    for (const entry of catalogPrograms || []) {
      counts[entry.fieldId] = (counts[entry.fieldId] || 0) + 1;
    }
    return counts;
  }, [catalogPrograms]);

  const normalizedQuery = useMemo(() => normalizeSearchText(deferredSearch), [deferredSearch]);

  const filteredPrograms = useMemo(() => {
    const entries = catalogPrograms || [];
    const filtered = entries.filter((entry) => {
      if (fieldFilter && entry.fieldId !== fieldFilter) return false;
      if (uniFilter && entry.universityId !== uniFilter) return false;
      if (sourceFilter && entry.sourceType !== sourceFilter) return false;
      if (feeFilter === 'listed' && entry.feeUSD == null) return false;
      if (feeFilter === 'unlisted' && entry.feeUSD != null) return false;

      const u = universityMap.get(entry.universityId);
      if (govFilter && u?.governorateEn !== govFilter) return false;
      if (kindFilter && u?.kindEn !== kindFilter) return false;

      if (normalizedQuery) {
        const field = STUDY_FIELD_MAP[entry.fieldId];
        const haystack = normalizeSearchText(
          [
            entry.nameAr,
            entry.nameEn,
            entry.facultyAr,
            entry.facultyEn,
            entry.sourceName,
            field?.ar || '',
            field?.en || '',
            field?.shortAr || '',
            field?.shortEn || '',
            u?.id || entry.universityId,
            u?.nameAr || '',
            u?.nameEn || '',
            ...(u?.aliases || []),
            u?.cityAr || '',
            u?.cityEn || '',
            u?.governorateAr || '',
            u?.governorateEn || '',
            u?.kindAr || '',
            u?.kindEn || '',
          ].join(' '),
        );
        if (!haystack.includes(normalizedQuery)) return false;
      }

      return true;
    });

    const locale = lang === 'ar' ? 'ar' : 'en';
    return [...filtered].sort((a, b) => {
      const nameA = pickText(lang, a.nameAr, a.nameEn);
      const nameB = pickText(lang, b.nameAr, b.nameEn);

      if (sortBy === 'fee-asc') {
        if (a.feeUSD != null && b.feeUSD != null) {
          if (a.feeUSD !== b.feeUSD) return a.feeUSD - b.feeUSD;
        } else if (a.feeUSD != null) {
          return -1;
        } else if (b.feeUSD != null) {
          return 1;
        }
        return nameA.localeCompare(nameB, locale);
      }

      if (sortBy === 'fee-desc') {
        if (a.feeUSD != null && b.feeUSD != null) {
          if (a.feeUSD !== b.feeUSD) return b.feeUSD - a.feeUSD;
        } else if (a.feeUSD != null) {
          return -1;
        } else if (b.feeUSD != null) {
          return 1;
        }
        return nameA.localeCompare(nameB, locale);
      }

      if (sortBy === 'university') {
        const ua = universityMap.get(a.universityId);
        const ub = universityMap.get(b.universityId);
        const uniA = ua ? pickText(lang, ua.nameAr, ua.nameEn) : a.universityId;
        const uniB = ub ? pickText(lang, ub.nameAr, ub.nameEn) : b.universityId;
        const cmp = uniA.localeCompare(uniB, locale);
        if (cmp !== 0) return cmp;
        return nameA.localeCompare(nameB, locale);
      }

      return nameA.localeCompare(nameB, locale);
    });
  }, [
    catalogPrograms,
    fieldFilter,
    uniFilter,
    govFilter,
    kindFilter,
    sourceFilter,
    feeFilter,
    normalizedQuery,
    sortBy,
    universityMap,
    lang,
  ]);

  const hasActiveFilters = Boolean(
    search.trim() ||
      fieldFilter ||
      uniFilter ||
      govFilter ||
      kindFilter ||
      sourceFilter ||
      feeFilter ||
      sortBy !== 'alpha',
  );

  const clearFilters = () => {
    setSearch('');
    setFieldFilter('');
    setUniFilter('');
    setGovFilter('');
    setKindFilter('');
    setSourceFilter('');
    setFeeFilter('');
    setSortBy('alpha');
  };

  if (catalogStatus === 'error') {
    return (
      <div className="wrap" style={{ paddingBlock: '48px' }}>
        <div className="empty-state" role="alert">
          <AlertTriangle size={34} strokeWidth={1.75} />
          <h3>{t('تعذر تحميل بيانات الدليل', 'Could not load directory data')}</h3>
          <p>{t('حاول إعادة التحميل مرة أخرى.', 'Please try reloading the directory index.')}</p>
          <button type="button" className="btn btn-primary" onClick={reloadCatalog}>
            <RotateCcw size={16} strokeWidth={1.8} />
            <span>{t('إعادة المحاولة', 'Retry')}</span>
          </button>
        </div>
      </div>
    );
  }

  if (catalogStatus === 'loading' || !catalog) {
    return (
      <div className="wrap" style={{ paddingBlock: '40px' }}>
        <div className="skeleton" style={{ height: '42px', width: '48%', marginBottom: '16px' }} />
        <div className="skeleton" style={{ height: '140px', marginBottom: '18px' }} />
        <div className="catalog-list">
          <div className="skeleton" style={{ height: '150px' }} />
          <div className="skeleton" style={{ height: '150px' }} />
          <div className="skeleton" style={{ height: '150px' }} />
          <div className="skeleton" style={{ height: '150px' }} />
        </div>
      </div>
    );
  }

  const totalPrograms = catalogPrograms?.length ?? catalog.meta.sourcedMajorEntryCount;
  const visibleEntries = filteredPrograms.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredPrograms.length - visibleEntries.length);
  const nextBatchSize = Math.min(PAGE_SIZE, remainingCount);
  const DirectionArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="wrap">
      <header className="page-header">
        <nav className="breadcrumbs" aria-label={t('مسار الصفحة', 'Breadcrumb')}>
          <a href="#home">{t('الرئيسية', 'Home')}</a>
          <span>/</span>
          <span aria-current="page">{t('دليل البرامج والتخصصات', 'Program directory')}</span>
        </nav>
        <h1>{t('دليل البرامج والتخصصات الجامعية في مصر', 'Egyptian University Program Directory')}</h1>
        <p>
          {t(
            `ابحث وصفّي عبر ${formatNumber(totalPrograms, lang)} برنامجًا وتخصصًا منشورًا بمصدر رسمي من ${formatNumber(catalog.meta.sourcedMajorProfileCount, lang)} جامعة مصرية (منصة Study in Egypt وقوائم الجامعات الرسمية).`,
            `Search and filter ${formatNumber(totalPrograms, lang)} source-linked programs and majors across ${formatNumber(catalog.meta.sourcedMajorProfileCount, lang)} Egyptian universities (Study in Egypt & official university catalogs).`,
          )}
        </p>
      </header>

      <div className="notice-box" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: '1 1 320px' }}>
          <Sparkles size={19} strokeWidth={1.8} />
          <div>
            <strong style={{ color: 'var(--ink-primary)' }}>
              {t(
                `تبحث عن جداول المصروفات السنوية وشروط القبول الموثقة؟`,
                `Looking for verified annual tuition schedules and admissions rules?`,
              )}
            </strong>
            <div style={{ marginTop: '3px' }}>
              {t(
                `اعرض ${formatNumber(catalog.researchedPrograms.length, lang)} سجلًا بحثيًا موثقًا بالمصروفات بالجنيه والدولار واختبارات اللغة والرسوم الإضافية، أو استخدم دليل الاختيار حسب ميزانيتك.`,
                `View ${formatNumber(catalog.researchedPrograms.length, lang)} individually researched tuition and admissions records, or match programs to your budget in the Guided Finder.`,
              )}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <a href="#programs" className="btn btn-primary btn-sm">
            <span>
              {t(
                `سجلات الرسوم الموثقة (${formatNumber(catalog.researchedPrograms.length, lang)})`,
                `Verified fee records (${formatNumber(catalog.researchedPrograms.length, lang)})`,
              )}
            </span>
            <DirectionArrow size={15} strokeWidth={1.8} />
          </a>
          <a href="#finder" className="btn btn-secondary btn-sm">
            <Compass size={15} strokeWidth={1.8} />
            <span>{t('دليلك للاختيار', 'Guided finder')}</span>
          </a>
        </div>
      </div>

      <section className="filter-panel" aria-label={t('تصفية البرامج', 'Program filters')}>
        <div className="field" style={{ marginBottom: '12px' }}>
          <label htmlFor="majors-search">{t('ابحث بالبرنامج أو الكلية أو الجامعة', 'Search program, faculty, or university')}</label>
          <input
            id="majors-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'مثال: ذكاء اصطناعي، هندسة معمارية، صيدلة، جامعة القاهرة، العلمين…',
              'e.g. Artificial Intelligence, Architecture, Pharmacy, Cairo University, Alamein…',
            )}
          />
        </div>

        <div className="filter-grid">

          <div className="field">
            <label htmlFor="majors-field">{t('المجال الدراسي', 'Study field')}</label>
            <select
              id="majors-field"
              value={fieldFilter}
              onChange={(e) => setFieldFilter(e.target.value as '' | StudyFieldId)}
            >
              <option value="">{t('كل المجالات (10)', 'All study fields (10)')}</option>
              {STUDY_FIELDS.map((f) => (
                <option key={f.id} value={f.id}>
                  {t(f.ar, f.en)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="majors-uni">{t('الجامعة', 'University')}</label>
            <select id="majors-uni" value={uniFilter} onChange={(e) => setUniFilter(e.target.value)}>
              <option value="">
                {t(
                  `كل الجامعات ذات قوائم البرامج (${formatNumber(universitiesWithCatalog.length, lang)})`,
                  `All universities with catalogs (${formatNumber(universitiesWithCatalog.length, lang)})`,
                )}
              </option>
              {universitiesWithCatalog.map((u) => (
                <option key={u.id} value={u.id}>
                  {pickText(lang, u.nameAr, u.nameEn)} ({formatNumber(u.catalogProgramCount, lang)})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="majors-gov">{t('المحافظة', 'Governorate')}</label>
            <select id="majors-gov" value={govFilter} onChange={(e) => setGovFilter(e.target.value)}>
              <option value="">{t('كل المحافظات', 'All governorates')}</option>
              {governorateOptions.map((g) => (
                <option key={g.en} value={g.en}>
                  {pickText(lang, g.ar, g.en)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="majors-kind">{t('نوع الجامعة', 'Institution type')}</label>
            <select id="majors-kind" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
              <option value="">{t('كل أنواع الجامعات', 'All institution types')}</option>
              {kindOptions.map((k) => (
                <option key={k.en} value={k.en}>
                  {pickText(lang, k.ar, k.en)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="majors-source">{t('مصدر القائمة', 'Catalog source')}</label>
            <select
              id="majors-source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
            >
              <option value="">{t('كل المصادر', 'All sources')}</option>
              <option value="study-in-egypt">
                {t('منصة Study in Egypt', 'Study in Egypt portal')}
              </option>
              <option value="university-official">
                {t('قائمة الجامعة الرسمية', 'Official university catalog')}
              </option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="majors-fee">{t('حقل الرسوم بالمصدر', 'Published fee field')}</label>
            <select
              id="majors-fee"
              value={feeFilter}
              onChange={(e) => setFeeFilter(e.target.value as FeeFilter)}
            >
              <option value="">{t('الكل (برسوم أو بدون)', 'All listings')}</option>
              <option value="listed">{t('برسوم منشورة بالدولار', 'Published USD fee listed')}</option>
              <option value="unlisted">{t('رسوم غير مذكورة بالمصدر', 'Tuition not listed in source')}</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="majors-sort">{t('الترتيب', 'Sort by')}</label>
            <select
              id="majors-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CatalogSort)}
            >
              <option value="alpha">{t('أبجديًا (اسم البرنامج)', 'Alphabetical (program)')}</option>
              <option value="university">{t('حسب الجامعة', 'By university')}</option>
              <option value="fee-asc">{t('الرسوم المنشورة: الأقل أولًا', 'Published fee: lowest first')}</option>
              <option value="fee-desc">{t('الرسوم المنشورة: الأعلى أولًا', 'Published fee: highest first')}</option>
            </select>
          </div>

          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
            >
              <RotateCcw size={15} strokeWidth={1.8} />
              <span>{t('مسح التصفية', 'Clear filters')}</span>
            </button>
          </div>
        </div>
      </section>

      {catalogProgramsStatus === 'error' ? (
        <div className="empty-state" role="alert">
          <AlertTriangle size={32} strokeWidth={1.75} />
          <h3>{t('تعذر تحميل فهرس البرامج الكامل', 'Could not load full program catalog')}</h3>
          <p>{t('حاول إعادة التحميل لجلب قائمة البرامج المصدرية.', 'Retry to fetch the source-linked program directory.')}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              void ensureCatalogPrograms();
            }}
          >
            <RotateCcw size={15} strokeWidth={1.8} />
            <span>{t('إعادة التحميل', 'Retry')}</span>
          </button>
        </div>
      ) : catalogProgramsStatus === 'loading' || !catalogPrograms ? (
        <div className="catalog-list" aria-busy="true" aria-label={t('جارٍ تحميل البرامج', 'Loading programs')}>
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="skeleton" style={{ height: '148px' }} />
          ))}
        </div>
      ) : (
        <>
          <div className="results-bar">
            <span className="tabular">
              {t(
                `عرض ${formatNumber(visibleEntries.length, lang)} من أصل ${formatNumber(filteredPrograms.length, lang)} برنامج مطابق (إجمالي الدليل: ${formatNumber(totalPrograms, lang)})`,
                `Showing ${formatNumber(visibleEntries.length, lang)} of ${formatNumber(filteredPrograms.length, lang)} matching programs (${formatNumber(totalPrograms, lang)} total)`,
              )}
            </span>
            {hasActiveFilters && (
              <button type="button" className="inline-link" onClick={clearFilters}>
                {t('إعادة ضبط كل الفلاتر', 'Reset all filters')}
              </button>
            )}
          </div>

          {filteredPrograms.length === 0 ? (
            <div className="empty-state">
              <Search size={32} strokeWidth={1.75} />
              <h3>{t('لا توجد برامج مطابقة لاختياراتك الحالية', 'No programs match your current filters')}</h3>
              <p>
                {t(
                  `جرّب تخفيف كلمة البحث أو إلغاء أحد الفلاتر، وتذكر أن ${formatNumber(universitiesWithoutCatalog.length, lang)} جامعة مصرية ما زالت قوائم برامجها غير مفهرسة نصيًا بعد.`,
                  `Try broadening your search terms or clearing a filter. Remember that ${formatNumber(universitiesWithoutCatalog.length, lang)} accredited universities do not yet have a sourced program catalog indexed here.`,
                )}
              </p>
              <button type="button" className="btn btn-primary" onClick={clearFilters}>
                <RotateCcw size={15} strokeWidth={1.8} />
                <span>{t('مسح التصفية', 'Clear filters')}</span>
              </button>
            </div>
          ) : (
            <>
              <div className="catalog-list">
                {visibleEntries.map((entry) => (
                  <CatalogEntryCard key={entry.uid} entry={entry} />
                ))}
              </div>

              {remainingCount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'center', marginBlock: '26px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  >
                    <BookOpen size={16} strokeWidth={1.8} />
                    <span className="tabular">
                      {t(
                        `عرض ${formatNumber(nextBatchSize, lang)} برنامجًا إضافيًا (متبقي ${formatNumber(remainingCount, lang)})`,
                        `Show ${formatNumber(nextBatchSize, lang)} more programs (${formatNumber(remainingCount, lang)} remaining)`,
                      )}
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {universitiesWithoutCatalog.length > 0 && (
        <section className="section-block">
          <details className="tbn-details">
            <summary>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <Info size={18} strokeWidth={1.8} style={{ color: 'var(--accent-clay)' }} />
                <span>
                  {t(
                    `جامعات معتمدة ليس لها قائمة برامج مصدرية هنا بعد`,
                    `Accredited universities without a sourced program list yet`,
                  )}
                </span>
                <span className="badge tabular">{formatNumber(universitiesWithoutCatalog.length, lang)}</span>
              </span>
              <ChevronDown size={18} strokeWidth={1.8} />
            </summary>
            <div className="details-body" style={{ paddingTop: '14px' }}>
              <p style={{ fontSize: '13.5px', color: 'var(--ink-secondary)', marginBottom: '14px' }}>
                {t(
                  'غياب قائمة البرامج في هذا الدليل لا يعني إطلاقًا أن هذه الجامعات بلا تخصصات أو كليات. يعني فقط أننا لم نفهرس بعد قائمة برامج كاملة من مصدر رسمي مقروء لهذه الجامعة. افتح ملف أي جامعة للوصول إلى موقعها الرسمي وسجل الكليات إن وُجد.',
                  'A missing program list here never means a university has zero majors. It only means Madar has not yet indexed a machine-readable official catalog for that institution. Open any profile below to reach its official website and faculty registry.',
                )}
              </p>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
                  gap: '10px',
                }}
              >
                {universitiesWithoutCatalog.map((u) => (
                  <a
                    key={u.id}
                    href={`#university/${encodeURIComponent(u.id)}`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-canvas)',
                    }}
                  >
                    <strong style={{ fontSize: '14px', color: 'var(--ink-primary)' }}>
                      <BidiText text={pickText(lang, u.nameAr, u.nameEn)} />
                    </strong>
                    <span style={{ fontSize: '12.5px', color: 'var(--ink-secondary)' }}>
                      {pickText(lang, u.kindAr, u.kindEn)} · {pickText(lang, u.governorateAr, u.governorateEn)}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </details>
        </section>
      )}

      <section className="section-block" aria-labelledby="majors-fields-heading">
        <div className="section-head">
          <div>
            <h2 id="majors-fields-heading">{t('استكشف المجالات الدراسية العشرة', 'Explore all 10 study fields')}</h2>
            <p>
              {t(
                'اضغط على أي مجال لقراءة نظرة عامة عن المواد وطبيعة الدراسة والمسارات المحتملة بعد التخرج.',
                'Select any study field to view an overview of typical subjects, study demands, and possible career directions.',
              )}
            </p>
          </div>
          <a href="#interests" className="inline-link">
            <span>{t('غير متأكد من المجال؟ ابدأ من اهتماماتك', 'Unsure which field fits? Start by interest')}</span>
            <DirectionArrow size={15} strokeWidth={1.8} />
          </a>
        </div>

        <div className="fields-grid">
          {STUDY_FIELDS.map((f) => (
            <button
              key={f.id}
              type="button"
              className="field-card"
              onClick={() => setActiveFieldModal(f.id)}
            >
              <div className="field-art" data-tone={f.tone}>
                <FieldArtwork field={f.id} />
              </div>
              <div className="field-body">
                <h3>{t(f.ar, f.en)}</h3>
                <p>{t(f.descAr, f.descEn)}</p>
                <div className="field-foot">
                  <span className="tabular">
                    {catalogPrograms
                      ? t(
                          `${formatNumber(fieldCounts[f.id], lang)} برنامج`,
                          `${formatNumber(fieldCounts[f.id], lang)} programs`,
                        )
                      : t('نظرة عامة', 'Field guide')}
                  </span>
                  <DirectionArrow size={15} strokeWidth={1.8} />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export default MajorsPage;
