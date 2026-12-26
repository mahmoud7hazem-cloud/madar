import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Info,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import type { StudyFieldId } from '../types/catalog';
import { STUDY_FIELDS, STUDY_FIELD_MAP } from '../lib/studyFields';
import { estimateProgramAnnualCost } from '../lib/pricing';
import { formatNumber, normalizeSearchText, pickText } from '../lib/text';
import { ProgramCard } from '../components/ProgramCard';

type ProgramSort = 'university' | 'fee-asc' | 'fee-desc';

function isValidFieldId(value: string | null): value is StudyFieldId {
  return Boolean(value && value in STUDY_FIELD_MAP);
}

const ProgramsPage: React.FC = () => {
  const {
    route,
    catalog,
    catalogStatus,
    reloadCatalog,
    universityMap,
    workspace,
    lang,
    t,
  } = useApp();

  const [search, setSearch] = useState<string>(() => route.query.get('q') || '');
  const [fieldFilter, setFieldFilter] = useState<'' | StudyFieldId>(() => {
    const raw = route.query.get('field');
    return isValidFieldId(raw) ? raw : '';
  });
  const [uniFilter, setUniFilter] = useState<string>(() => route.query.get('uni') || '');
  const [cityFilter, setCityFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<ProgramSort>('university');

  const deferredSearch = useDeferredValue(search);
  const prevRawHashRef = useRef<string>(route.rawHash);

  useEffect(() => {
    if (prevRawHashRef.current === route.rawHash) return;
    prevRawHashRef.current = route.rawHash;
    setSearch(route.query.get('q') || '');
    const fieldParam = route.query.get('field');
    setFieldFilter(isValidFieldId(fieldParam) ? fieldParam : '');
    setUniFilter(route.query.get('uni') || '');
  }, [route.rawHash, route.query]);

  const researchedPrograms = useMemo(
    () => catalog?.researchedPrograms || [],
    [catalog],
  );

  // Dynamically derived universities that actually have researched records (zero dead options)
  const universityOptions = useMemo(() => {
    const seen = new Map<string, { id: string; ar: string; en: string; count: number }>();
    for (const p of researchedPrograms) {
      const existing = seen.get(p.universityId);
      if (existing) {
        existing.count += 1;
      } else {
        const u = universityMap.get(p.universityId);
        seen.set(p.universityId, {
          id: p.universityId,
          ar: u?.nameAr || p.universityId,
          en: u?.nameEn || p.universityId,
          count: 1,
        });
      }
    }
    return [...seen.values()].sort((a, b) =>
      pickText(lang, a.ar, a.en).localeCompare(
        pickText(lang, b.ar, b.en),
        lang === 'ar' ? 'ar' : 'en',
      ),
    );
  }, [researchedPrograms, universityMap, lang]);

  // Dynamically derived cities/locations from researched records (zero dead options)
  const cityOptions = useMemo(() => {
    const seen = new Map<string, { key: string; ar: string; en: string; count: number }>();
    for (const p of researchedPrograms) {
      const key = (p.cityEn || p.governorateEn || '').trim();
      if (!key) continue;
      const existing = seen.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        seen.set(key, {
          key,
          ar: p.cityAr || p.governorateAr || key,
          en: p.cityEn || p.governorateEn || key,
          count: 1,
        });
      }
    }
    return [...seen.values()].sort((a, b) =>
      pickText(lang, a.ar, a.en).localeCompare(
        pickText(lang, b.ar, b.en),
        lang === 'ar' ? 'ar' : 'en',
      ),
    );
  }, [researchedPrograms, lang]);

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
    for (const p of researchedPrograms) {
      counts[p.fieldId] = (counts[p.fieldId] || 0) + 1;
    }
    return counts;
  }, [researchedPrograms]);

  const normalizedQuery = useMemo(() => normalizeSearchText(deferredSearch), [deferredSearch]);

  const filteredPrograms = useMemo(() => {
    const matches = researchedPrograms.filter((p) => {
      if (fieldFilter && p.fieldId !== fieldFilter) return false;
      if (uniFilter && p.universityId !== uniFilter) return false;
      if (cityFilter) {
        const key = (p.cityEn || p.governorateEn || '').trim();
        if (key !== cityFilter) return false;
      }

      if (normalizedQuery) {
        const u = universityMap.get(p.universityId);
        const field = STUDY_FIELD_MAP[p.fieldId];
        // Match program AR/EN, study field, city/governorate, AND full university names + aliases
        const haystack = normalizeSearchText(
          [
            p.id,
            p.nameAr,
            p.nameEn,
            p.cityAr,
            p.cityEn,
            p.governorateAr,
            p.governorateEn,
            p.academicYear,
            p.certificateRoute,
            p.sourceLabel,
            field?.ar || '',
            field?.en || '',
            field?.shortAr || '',
            field?.shortEn || '',
            u?.id || p.universityId,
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
    const costCache = new Map<string, number | null>();
    if (sortBy === 'fee-asc' || sortBy === 'fee-desc') {
      for (const p of matches) {
        costCache.set(p.id, estimateProgramAnnualCost(p, workspace.usdToEgpRate).combinedEstimateEgp);
      }
    }

    return [...matches].sort((a, b) => {
      if (sortBy === 'fee-asc' || sortBy === 'fee-desc') {
        const feeA = costCache.get(a.id) ?? null;
        const feeB = costCache.get(b.id) ?? null;
        if (feeA != null && feeB != null && feeA !== feeB) {
          return sortBy === 'fee-asc' ? feeA - feeB : feeB - feeA;
        }
        if (feeA != null && feeB == null) return -1;
        if (feeA == null && feeB != null) return 1;
      }

      const ua = universityMap.get(a.universityId);
      const ub = universityMap.get(b.universityId);
      const uniA = ua ? pickText(lang, ua.nameAr, ua.nameEn) : a.universityId;
      const uniB = ub ? pickText(lang, ub.nameAr, ub.nameEn) : b.universityId;
      const uniCmp = uniA.localeCompare(uniB, locale);
      if (uniCmp !== 0) return uniCmp;

      return pickText(lang, a.nameAr, a.nameEn).localeCompare(
        pickText(lang, b.nameAr, b.nameEn),
        locale,
      );
    });
  }, [
    researchedPrograms,
    fieldFilter,
    uniFilter,
    cityFilter,
    normalizedQuery,
    sortBy,
    universityMap,
    workspace.usdToEgpRate,
    lang,
  ]);

  const hasActiveFilters = Boolean(
    search.trim() || fieldFilter || uniFilter || cityFilter || sortBy !== 'university',
  );

  const clearFilters = () => {
    setSearch('');
    setFieldFilter('');
    setUniFilter('');
    setCityFilter('');
    setSortBy('university');
  };

  if (catalogStatus === 'error') {
    return (
      <div className="wrap" style={{ paddingBlock: '48px' }}>
        <div className="empty-state" role="alert">
          <AlertTriangle size={34} strokeWidth={1.75} />
          <h3>{t('تعذر تحميل سجلات الرسوم والقبول', 'Could not load verified fee records')}</h3>
          <p>{t('حاول إعادة تحميل البيانات مرة أخرى.', 'Please try reloading the directory index.')}</p>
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
        <div className="skeleton" style={{ height: '42px', width: '50%', marginBottom: '16px' }} />
        <div className="skeleton" style={{ height: '130px', marginBottom: '18px' }} />
        <div className="card-grid">
          <div className="skeleton" style={{ height: '270px' }} />
          <div className="skeleton" style={{ height: '270px' }} />
          <div className="skeleton" style={{ height: '270px' }} />
        </div>
      </div>
    );
  }

  const DirectionArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="wrap">
      <header className="page-header">
        <nav className="breadcrumbs" aria-label={t('مسار الصفحة', 'Breadcrumb')}>
          <a href="#home">{t('الرئيسية', 'Home')}</a>
          <span>/</span>
          <a href="#majors">{t('دليل البرامج', 'Programs')}</a>
          <span>/</span>
          <span aria-current="page">{t('سجلات الرسوم والقبول الموثقة', 'Verified fee & admissions records')}</span>
        </nav>
        <h1>{t('سجلات الرسوم والقبول الموثقة بمصادر رسمية', 'Verified Tuition & Admissions Records')}</h1>
        <p>
          {t(
            `تضم هذه الصفحة ${formatNumber(researchedPrograms.length, lang)} سجلًا تمت مراجعتها فرديًا من جداول المصروفات الرسمية للجامعات (مع الرسوم الإضافية المنشورة واختبارات اللغة)، لـ ${formatNumber(universityOptions.length, lang)} جامعات حتى الآن.`,
            `This view highlights ${formatNumber(researchedPrograms.length, lang)} individually researched tuition schedules (including published additional charges and English test minimums) across ${formatNumber(universityOptions.length, lang)} universities so far.`,
          )}
        </p>
      </header>

      <div className="notice-box" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: '1 1 320px' }}>
          <BookOpen size={19} strokeWidth={1.8} />
          <div>
            <strong style={{ color: 'var(--ink-primary)' }}>
              {t(
                `تريد استكشاف كل التخصصات عبر الجامعات الحكومية والأهلية والخاصة؟`,
                `Want to browse majors across Public, National, Private & Technological universities?`,
              )}
            </strong>
            <div style={{ marginTop: '3px' }}>
              {t(
                `افتح دليل البرامج الشامل (${formatNumber(catalog.meta.sourcedMajorEntryCount, lang)} برنامجًا مصدريًا) أو جرّب دليل الاختيار للمقارنة حسب الميزانية والمحافظة.`,
                `Explore the full ${formatNumber(catalog.meta.sourcedMajorEntryCount, lang)}-program directory or use the Guided Finder to compare options by budget and governorate.`,
              )}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <a href="#majors" className="btn btn-primary btn-sm">
            <span>
              {t(
                `كل دليل البرامج (${formatNumber(catalog.meta.sourcedMajorEntryCount, lang)})`,
                `Full directory (${formatNumber(catalog.meta.sourcedMajorEntryCount, lang)})`,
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

      <section className="filter-panel" aria-label={t('تصفية السجلات الموثقة', 'Filter verified records')}>
        <div className="field" style={{ marginBottom: '12px' }}>
          <label htmlFor="programs-search">
            {t('ابحث باسم البرنامج أو الجامعة أو الاختصار (AUC، GUC، BUE، FUE، NGU، NU)', 'Search by program, university name, or acronym (AUC, GUC, BUE, FUE, NGU, NU)')}
          </label>
          <input
            id="programs-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'مثال: Future، نيوجيزة، BUE، هندسة، طب، حاسبات، الشيخ زايد…',
              'e.g. Future, Newgiza, BUE, Engineering, Medicine, Computer Science, Zayed…',
            )}
          />
        </div>

        <div className="filter-grid">

          <div className="field">
            <label htmlFor="programs-field">{t('المجال الدراسي', 'Study field')}</label>
            <select
              id="programs-field"
              value={fieldFilter}
              onChange={(e) => setFieldFilter(e.target.value as '' | StudyFieldId)}
            >
              <option value="">{t('كل المجالات (10)', 'All study fields (10)')}</option>
              {STUDY_FIELDS.map((f) => (
                <option key={f.id} value={f.id}>
                  {t(f.ar, f.en)} ({formatNumber(fieldCounts[f.id], lang)})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="programs-uni">{t('الجامعة', 'University')}</label>
            <select id="programs-uni" value={uniFilter} onChange={(e) => setUniFilter(e.target.value)}>
              <option value="">
                {t(
                  `كل الجامعات الموثقة (${formatNumber(universityOptions.length, lang)})`,
                  `All verified universities (${formatNumber(universityOptions.length, lang)})`,
                )}
              </option>
              {universityOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {pickText(lang, u.ar, u.en)} ({formatNumber(u.count, lang)})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="programs-city">{t('المدينة / الموقع', 'City / Location')}</label>
            <select id="programs-city" value={cityFilter} onChange={(e) => setCityFilter(e.target.value)}>
              <option value="">{t('كل المواقع المتاحة', 'All available locations')}</option>
              {cityOptions.map((c) => (
                <option key={c.key} value={c.key}>
                  {pickText(lang, c.ar, c.en)} ({formatNumber(c.count, lang)})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="programs-sort">{t('الترتيب', 'Sort by')}</label>
            <select
              id="programs-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ProgramSort)}
            >
              <option value="university">{t('حسب الجامعة', 'By university')}</option>
              <option value="fee-asc">{t('الرسوم السنوية: الأقل أولًا', 'Annual tuition: lowest first')}</option>
              <option value="fee-desc">{t('الرسوم السنوية: الأعلى أولًا', 'Annual tuition: highest first')}</option>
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

      {(sortBy === 'fee-asc' || sortBy === 'fee-desc') && (
        <div className="notice-box" style={{ marginTop: 0 }}>
          <Info size={18} strokeWidth={1.8} />
          <span className="tabular">
            {t(
              `يستخدم الترتيب حسب الرسوم تقديرًا سنويًا لأعلى فئة منشورة (مضافًا إليه الجزء بالدولار بسعر مرجعي ${formatNumber(workspace.usdToEgpRate, lang)} ج.م — يمكنك تعديله من دليل الاختيار). البرامج المسعّرة بالساعة المعتمدة تظهر في النهاية.`,
              `Fee sorting uses the highest published annual tier (combining any USD component at your reference rate of ${formatNumber(workspace.usdToEgpRate, lang)} EGP/USD, editable in the Guided Finder). Credit-hour schedules appear at the end.`,
            )}
          </span>
        </div>
      )}

      <div className="results-bar">
        <span className="tabular">
          {t(
            `عرض ${formatNumber(filteredPrograms.length, lang)} من أصل ${formatNumber(researchedPrograms.length, lang)} سجلًا موثقًا`,
            `Showing ${formatNumber(filteredPrograms.length, lang)} of ${formatNumber(researchedPrograms.length, lang)} verified records`,
          )}
        </span>
        {hasActiveFilters && (
          <button type="button" className="inline-link" onClick={clearFilters}>
            {t('إعادة ضبط الفلاتر', 'Reset filters')}
          </button>
        )}
      </div>

      {filteredPrograms.length === 0 ? (
        <div className="empty-state">
          <Search size={32} strokeWidth={1.75} />
          <h3>{t('لا توجد سجلات موثقة مطابقة لهذا البحث', 'No verified fee records match your search')}</h3>
          <p>
            {t(
              `هذه الصفحة تغطي فقط البرامج التي راجعنا جداول رسومها التفصيلية حتى الآن. يمكنك مسح التصفية أو البحث في دليل البرامج الكامل الذي يغطي ${formatNumber(catalog.meta.sourcedMajorProfileCount, lang)} جامعة.`,
              `This page covers only programs with individually verified tuition schedules so far. Clear your filters or search the full ${formatNumber(catalog.meta.sourcedMajorProfileCount, lang)}-university program directory.`,
            )}
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={clearFilters}>
              <RotateCcw size={15} strokeWidth={1.8} />
              <span>{t('مسح التصفية', 'Clear filters')}</span>
            </button>
            <a
              href={search.trim() ? `#majors?q=${encodeURIComponent(search.trim())}` : '#majors'}
              className="btn btn-secondary"
            >
              <span>{t('ابحث في كل دليل البرامج', 'Search full program directory')}</span>
              <DirectionArrow size={15} strokeWidth={1.8} />
            </a>
          </div>
        </div>
      ) : (
        <div className="card-grid">
          {filteredPrograms.map((program) => (
            <ProgramCard key={program.id} program={program} />
          ))}
        </div>
      )}
    </div>
  );
};

export default ProgramsPage;
