import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ExternalLink,
  GitCompareArrows,
  Info,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import type { UniversitySummary } from '../types/catalog';
import { CampusMap, KIND_COLORS } from '../components/CampusMap';
import { BidiText } from '../components/BidiText';
import { formatNumber, normalizeSearchText, pickText } from '../lib/text';
import { isValidCoordinate, sanitizeHttpUrl } from '../lib/security';

const KIND_ORDER = Object.keys(KIND_COLORS);

const KIND_LABELS_AR: Record<string, string> = {
  Public: 'حكومية',
  National: 'أهلية',
  Private: 'خاصة',
  'Government technological': 'تكنولوجية حكومية',
  'Private technological': 'تكنولوجية خاصة',
  'Foreign university branch': 'فرع جامعة أجنبية',
  'International agreement': 'اتفاق دولي أو إطاري',
  'Special nature university': 'جامعة ذات طبيعة خاصة',
};

function hasVerifiedCoords(u: UniversitySummary): u is UniversitySummary & { latitude: number; longitude: number } {
  return isValidCoordinate(u.latitude, u.longitude);
}

const MapPage: React.FC = () => {
  const {
    route,
    catalog,
    catalogStatus,
    reloadCatalog,
    workspace,
    toggleSaveUniversity,
    toggleCompareUniversity,
    lang,
    t,
  } = useApp();

  const [search, setSearch] = useState<string>('');
  const [kindFilter, setKindFilter] = useState<string>('');
  const [govFilter, setGovFilter] = useState<string>('');
  const [onlyWithPrograms, setOnlyWithPrograms] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<string | null>(() => route.query.get('uni') || null);

  const deferredSearch = useDeferredValue(search);
  const sidebarItemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  useEffect(() => {
    const uniParam = route.query.get('uni');
    if (uniParam) {
      setSelectedId(uniParam);
    }
  }, [route.rawHash, route.query]);

  const universities = useMemo(() => catalog?.universities || [], [catalog]);

  const governorateOptions = useMemo(() => {
    const map = new Map<string, { en: string; ar: string }>();
    for (const u of universities) {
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
  }, [universities, lang]);

  const normalizedQuery = useMemo(() => normalizeSearchText(deferredSearch), [deferredSearch]);

  const matchesNonKindFilters = useCallback(
    (u: UniversitySummary): boolean => {
      if (govFilter && u.governorateEn !== govFilter) return false;
      if (onlyWithPrograms && u.catalogProgramCount + u.verifiedProgramCount === 0) return false;
      if (normalizedQuery) {
        const haystack = normalizeSearchText(
          [
            u.id,
            u.nameAr,
            u.nameEn,
            ...u.aliases,
            u.cityAr,
            u.cityEn,
            u.governorateAr,
            u.governorateEn,
            u.addressAr,
            u.addressEn,
            u.kindAr,
            u.kindEn,
          ].join(' '),
        );
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    },
    [govFilter, onlyWithPrograms, normalizedQuery],
  );

  // Institution type pills with live counts reflecting search / governorate / program-list filters
  const kindPills = useMemo(() => {
    const baseFiltered = universities.filter(matchesNonKindFilters);
    const counts = new Map<string, { en: string; ar: string; count: number }>();

    for (const u of universities) {
      if (!counts.has(u.kindEn)) {
        counts.set(u.kindEn, {
          en: u.kindEn,
          ar: u.kindAr || KIND_LABELS_AR[u.kindEn] || u.kindEn,
          count: 0,
        });
      }
    }
    for (const u of baseFiltered) {
      const entry = counts.get(u.kindEn);
      if (entry) entry.count += 1;
    }

    const ordered = [...counts.values()].sort((a, b) => {
      const ia = KIND_ORDER.indexOf(a.en);
      const ib = KIND_ORDER.indexOf(b.en);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    return { total: baseFiltered.length, items: ordered };
  }, [universities, matchesNonKindFilters]);

  const { mappedUniversities, unmappedUniversities } = useMemo(() => {
    const filtered = universities.filter((u) => {
      if (kindFilter && u.kindEn !== kindFilter) return false;
      return matchesNonKindFilters(u);
    });

    const locale = lang === 'ar' ? 'ar' : 'en';
    const sorted = [...filtered].sort((a, b) =>
      pickText(lang, a.nameAr, a.nameEn).localeCompare(pickText(lang, b.nameAr, b.nameEn), locale),
    );

    const mapped: Array<UniversitySummary & { latitude: number; longitude: number }> = [];
    const unmapped: UniversitySummary[] = [];
    for (const u of sorted) {
      if (hasVerifiedCoords(u)) mapped.push(u);
      else unmapped.push(u);
    }
    return { mappedUniversities: mapped, unmappedUniversities: unmapped };
  }, [universities, kindFilter, matchesNonKindFilters, lang]);

  // Clear selected university if filtered out (only after catalog has loaded)
  useEffect(() => {
    if (!catalog || !selectedId) return;
    const stillMapped = mappedUniversities.some((u) => u.id === selectedId);
    if (!stillMapped) {
      setSelectedId(null);
    }
  }, [catalog, mappedUniversities, selectedId]);

  // Sync sidebar scroll when a marker or item is selected
  useEffect(() => {
    if (!selectedId) return;
    const btn = sidebarItemRefs.current.get(selectedId);
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedId]);

  const handleSelectUniversity = useCallback((id: string) => {
    setSelectedId(id);
  }, []);

  const selectedUni = useMemo(
    () => mappedUniversities.find((u) => u.id === selectedId) || null,
    [mappedUniversities, selectedId],
  );

  const hasActiveFilters = Boolean(search.trim() || kindFilter || govFilter || onlyWithPrograms);

  const clearFilters = () => {
    setSearch('');
    setKindFilter('');
    setGovFilter('');
    setOnlyWithPrograms(false);
  };

  if (catalogStatus === 'error') {
    return (
      <div className="wrap" style={{ paddingBlock: '48px' }}>
        <div className="empty-state" role="alert">
          <AlertTriangle size={34} strokeWidth={1.75} />
          <h3>{t('تعذر تحميل بيانات خريطة الجامعات', 'Could not load campus map data')}</h3>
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
        <div className="skeleton" style={{ height: '130px', marginBottom: '18px' }} />
        <div className="skeleton" style={{ height: '520px' }} />
      </div>
    );
  }

  const DirectionArrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const selectedDirectionsUrl = selectedUni
    ? sanitizeHttpUrl(
        `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
          `${selectedUni.latitude},${selectedUni.longitude}`,
        )}`,
      )
    : '';
  const isSelectedSaved = selectedUni ? workspace.savedUniversities.includes(selectedUni.id) : false;
  const isSelectedCompared = selectedUni ? workspace.comparedUniversities.includes(selectedUni.id) : false;

  return (
    <div className="wrap">
      <header className="page-header">
        <nav className="breadcrumbs" aria-label={t('مسار الصفحة', 'Breadcrumb')}>
          <a href="#home">{t('الرئيسية', 'Home')}</a>
          <span>/</span>
          <span aria-current="page">{t('خريطة الجامعات المصرية', 'Egypt campus map')}</span>
        </nav>
        <h1>{t('خريطة الجامعات المصرية التفاعلية', 'Interactive Egypt Campus Map')}</h1>
        <p>
          {t(
            `استكشف مواقع ${formatNumber(catalog.meta.profilesWithGps, lang)} جامعة مصرية بإحداثيات جغرافية مرصودة على خريطة OpenStreetMap، مع قائمة واضحة للجامعات التي تنتظر توثيق إحداثياتها.`,
            `Explore ${formatNumber(catalog.meta.profilesWithGps, lang)} Egyptian universities plotted with GPS coordinates on OpenStreetMap, alongside a transparent list of institutions awaiting verified pins.`,
          )}
        </p>
      </header>

      {/* Filter Panel */}
      <section className="filter-panel" aria-label={t('تصفية خريطة الجامعات', 'Map filters')}>
        <div className="field" style={{ marginBottom: '12px' }}>
          <label htmlFor="map-search">{t('ابحث عن جامعة أو مدينة أو عنوان', 'Search university, city, or address')}</label>
          <input
            id="map-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'مثال: القاهرة، الإسكندرية، العلمين، BUE، AUC، أسيوط…',
              'e.g. Cairo, Alexandria, Alamein, BUE, AUC, Assiut…',
            )}
          />
        </div>

        <div className="filter-grid">

          <div className="field">
            <label htmlFor="map-gov">{t('المحافظة', 'Governorate')}</label>
            <select id="map-gov" value={govFilter} onChange={(e) => setGovFilter(e.target.value)}>
              <option value="">{t('كل المحافظات', 'All governorates')}</option>
              {governorateOptions.map((g) => (
                <option key={g.en} value={g.en}>
                  {pickText(lang, g.ar, g.en)}
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <label
              htmlFor="map-has-programs"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '9px',
                minHeight: '44px',
                padding: '0 12px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-surface)',
                cursor: 'pointer',
              }}
            >
              <input
                id="map-has-programs"
                type="checkbox"
                checked={onlyWithPrograms}
                onChange={(e) => setOnlyWithPrograms(e.target.checked)}
                style={{ width: '18px', height: '18px', accentColor: 'var(--ink-primary)' }}
              />
              <span style={{ fontSize: '13.5px', fontWeight: 700 }}>
                {t('تضم قائمة برامج منشورة', 'Has program list')}
              </span>
            </label>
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

        {/* Institution Type Pills with counts */}
        <div
          className="pill-strip"
          style={{ marginTop: '14px', marginBottom: 0 }}
          role="group"
          aria-label={t('تصفية حسب نوع الجامعة', 'Filter by institution type')}
        >
          <button
            type="button"
            className={`filter-pill ${kindFilter === '' ? 'active' : ''}`}
            aria-pressed={kindFilter === ''}
            onClick={() => setKindFilter('')}
          >
            <span>{t('الكل', 'All')}</span>
            <span className="pill-num tabular">{formatNumber(kindPills.total, lang)}</span>
          </button>
          {kindPills.items.map((item) => {
            const active = kindFilter === item.en;
            const dotColor = KIND_COLORS[item.en] || '#133833';
            return (
              <button
                key={item.en}
                type="button"
                className={`filter-pill ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => setKindFilter(active ? '' : item.en)}
              >
                <span
                  className="legend-dot"
                  style={{
                    background: dotColor,
                    border: active ? '1.5px solid var(--ink-inverse)' : '1px solid rgba(19,56,51,0.2)',
                  }}
                  aria-hidden="true"
                />
                <span>{pickText(lang, item.ar, item.en)}</span>
                <span className="pill-num tabular">{formatNumber(item.count, lang)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Color-coded legend */}
      <div className="map-legend" aria-label={t('دليل ألوان أنواع الجامعات', 'Institution type color legend')}>
        {KIND_ORDER.map((kindEn) => (
          <span key={kindEn} className="legend-item">
            <span
              className="legend-dot"
              style={{ background: KIND_COLORS[kindEn] }}
              aria-hidden="true"
            />
            <span>{t(KIND_LABELS_AR[kindEn] || kindEn, kindEn)}</span>
          </span>
        ))}
      </div>

      {/* Results bar */}
      <div className="results-bar">
        <span className="tabular">
          {t(
            `على الخريطة الآن: ${formatNumber(mappedUniversities.length, lang)} جامعة · بدون إحداثيات موثقة: ${formatNumber(unmappedUniversities.length, lang)}`,
            `Mapped now: ${formatNumber(mappedUniversities.length, lang)} universities · Without verified GPS: ${formatNumber(unmappedUniversities.length, lang)}`,
          )}
        </span>
        {selectedUni && (
          <button type="button" className="inline-link" onClick={() => setSelectedId(null)}>
            {t('إلغاء التحديد وإظهار كل الخريطة', 'Clear selection & show full map')}
          </button>
        )}
      </div>

      {/* Split Layout: Sidebar (360px) + Interactive Map Column (1fr) */}
      <div className="map-shell">
        <aside className="map-sidebar" aria-label={t('قائمة الجامعات على الخريطة', 'Mapped universities list')}>
          {mappedUniversities.length === 0 ? (
            <div className="empty-state" style={{ padding: '28px 16px' }}>
              <Search size={26} strokeWidth={1.75} />
              <h3 style={{ fontSize: '16px' }}>{t('لا توجد جامعات مرصودة تطابق الفلتر', 'No mapped universities match')}</h3>
              <p style={{ fontSize: '13px' }}>
                {unmappedUniversities.length > 0
                  ? t(
                      `توجد ${formatNumber(unmappedUniversities.length, lang)} جامعة مطابقة بدون إحداثيات موثقة في القسم أسفل الخريطة.`,
                      `${formatNumber(unmappedUniversities.length, lang)} matching universities without verified GPS pins are listed below the map.`,
                    )
                  : t('جرّب مسح أحد الفلاتر.', 'Try clearing a filter.')}
              </p>
              {hasActiveFilters && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                  <RotateCcw size={14} strokeWidth={1.8} />
                  <span>{t('مسح التصفية', 'Clear filters')}</span>
                </button>
              )}
            </div>
          ) : (
            mappedUniversities.map((u) => {
              const isSelected = u.id === selectedId;
              const dotColor = KIND_COLORS[u.kindEn] || '#133833';
              const totalPrograms = u.catalogProgramCount + u.verifiedProgramCount;
              return (
                <button
                  key={u.id}
                  ref={(el) => {
                    if (el) sidebarItemRefs.current.set(u.id, el);
                    else sidebarItemRefs.current.delete(u.id);
                  }}
                  type="button"
                  onClick={() => handleSelectUniversity(u.id)}
                  aria-pressed={isSelected}
                  style={{
                    width: '100%',
                    textAlign: 'start',
                    padding: '13px 15px',
                    borderRadius: 'var(--radius-md)',
                    border: isSelected ? '2px solid var(--ink-primary)' : '1px solid var(--border-subtle)',
                    background: isSelected ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '5px',
                    transition: 'border-color 0.14s ease, background-color 0.14s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                    <strong style={{ fontSize: '14.5px', lineHeight: 1.4, color: 'var(--ink-primary)' }}>
                      <BidiText text={pickText(lang, u.nameAr, u.nameEn)} />
                    </strong>
                    <span
                      className="legend-dot"
                      style={{ background: dotColor, marginTop: '6px', flexShrink: 0 }}
                      aria-hidden="true"
                    />
                  </div>
                  <div style={{ fontSize: '12.5px', color: 'var(--ink-secondary)', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    <span>{pickText(lang, u.kindAr, u.kindEn)}</span>
                    <span>·</span>
                    <span>{pickText(lang, u.cityAr, u.cityEn)}</span>
                  </div>
                  {totalPrograms > 0 && (
                    <div style={{ marginTop: '2px' }}>
                      <span className="badge tabular" style={{ fontSize: '11.5px' }}>
                        {t(
                          `${formatNumber(totalPrograms, lang)} برنامج بمصدر`,
                          `${formatNumber(totalPrograms, lang)} sourced programs`,
                        )}
                      </span>
                    </div>
                  )}
                </button>
              );
            })
          )}
        </aside>

        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Selected University Quick Action Bar */}
          {selectedUni && (
            <div
              role="region"
              aria-label={t('إجراءات سريعة للجامعة المحددة', 'Quick actions for selected university')}
              style={{
                background: 'var(--bg-surface)',
                border: '1.5px solid var(--border-strong)',
                borderRadius: 'var(--radius-md)',
                padding: '16px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span className="badge">
                      <span
                        className="legend-dot"
                        style={{ background: KIND_COLORS[selectedUni.kindEn] || '#133833' }}
                        aria-hidden="true"
                      />
                      <span>{pickText(lang, selectedUni.kindAr, selectedUni.kindEn)}</span>
                    </span>
                    <span className="badge">
                      <MapPin size={12} strokeWidth={1.8} />
                      <span>{pickText(lang, selectedUni.cityAr, selectedUni.cityEn)}</span>
                    </span>
                    {selectedUni.catalogProgramCount + selectedUni.verifiedProgramCount > 0 && (
                      <span className="badge badge-ok tabular">
                        {t(
                          `${formatNumber(selectedUni.catalogProgramCount + selectedUni.verifiedProgramCount, lang)} برنامج`,
                          `${formatNumber(selectedUni.catalogProgramCount + selectedUni.verifiedProgramCount, lang)} programs`,
                        )}
                      </span>
                    )}
                  </div>
                  <h2 style={{ fontSize: '18px' }}>
                    <BidiText text={pickText(lang, selectedUni.nameAr, selectedUni.nameEn)} />
                  </h2>
                  {(selectedUni.coordinatePrecisionAr || selectedUni.coordinatePrecisionEn) && (
                    <p style={{ fontSize: '12.5px', color: 'var(--ink-muted)', marginTop: '3px' }}>
                      {pickText(lang, selectedUni.coordinatePrecisionAr, selectedUni.coordinatePrecisionEn)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-icon"
                  style={{ minWidth: 38, minHeight: 38 }}
                  onClick={() => setSelectedId(null)}
                  aria-label={t('إغلاق شريط الجامعة المحددة', 'Dismiss selected university')}
                >
                  <X size={16} strokeWidth={1.8} />
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <a
                  href={`#university/${encodeURIComponent(selectedUni.id)}`}
                  className="btn btn-primary btn-sm"
                >
                  <span>{t('افتح ملف الجامعة', 'Open profile')}</span>
                  <DirectionArrow size={15} strokeWidth={1.8} />
                </a>
                {selectedDirectionsUrl && (
                  <a
                    href={selectedDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <Navigation size={15} strokeWidth={1.8} />
                    <span>{t('الاتجاهات على خرائط جوجل', 'Google Maps directions')}</span>
                    <ExternalLink size={13} strokeWidth={1.8} />
                  </a>
                )}
                <button
                  type="button"
                  className={`btn btn-sm ${isSelectedSaved ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => toggleSaveUniversity(selectedUni.id)}
                  aria-pressed={isSelectedSaved}
                >
                  {isSelectedSaved ? <Check size={15} strokeWidth={2} /> : <Bookmark size={15} strokeWidth={1.8} />}
                  <span>{isSelectedSaved ? t('محفوظة', 'Saved') : t('احفظ', 'Save')}</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${isSelectedCompared ? 'btn-accent' : 'btn-secondary'}`}
                  onClick={() => toggleCompareUniversity(selectedUni.id)}
                  aria-pressed={isSelectedCompared}
                >
                  <GitCompareArrows size={15} strokeWidth={1.8} />
                  <span>{isSelectedCompared ? t('في المقارنة', 'In compare') : t('قارن', 'Compare')}</span>
                </button>
              </div>
            </div>
          )}

          <CampusMap
            universities={mappedUniversities}
            lang={lang}
            selectedId={selectedId}
            onSelectUniversity={handleSelectUniversity}
          />

          <p style={{ fontSize: '12.5px', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Info size={14} strokeWidth={1.8} style={{ flexShrink: 0 }} />
            <span>
              {t(
                'الإحداثيات المعروضة مصدرها Study in Egypt أو OpenStreetMap أو الموقع التقريبي للحرم؛ أكّد بوابة الدخول قبل السفر.',
                'Coordinates come from Study in Egypt, OpenStreetMap, or approximate campus centers; confirm the main gate before traveling.',
              )}
            </span>
          </p>
        </div>
      </div>

      {/* Collapsible section below map: Universities without verified GPS coordinates */}
      <section className="section-block">
        <details className="tbn-details">
          <summary>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <MapPin size={18} strokeWidth={1.8} style={{ color: 'var(--accent-clay)' }} />
              <span>
                {t(
                  'جامعات معتمدة بدون إحداثيات GPS موثقة على الخريطة بعد',
                  'Accredited universities without verified GPS coordinates yet',
                )}
              </span>
              <span className="badge tabular">{formatNumber(unmappedUniversities.length, lang)}</span>
            </span>
            <ChevronDown size={18} strokeWidth={1.8} />
          </summary>

          <div className="details-body" style={{ paddingTop: '14px' }}>
            <p style={{ fontSize: '13.5px', color: 'var(--ink-secondary)', marginBottom: '14px' }}>
              {t(
                'نضع دبابيس الخريطة فقط للجامعات ذات الإحداثيات المرصودة. يمكنك البحث فورًا عن موقع أي جامعة على خرائط جوجل، أو فتح ملفها، أو إرسال إحداثيات الحرم لتوثيقها في التحديث القادم.',
                'We only place map markers for universities with verified or sourced coordinates. Use the links below to search Google Maps directly, open the university profile, or report verified campus coordinates.',
              )}
            </p>

            {unmappedUniversities.length === 0 ? (
              <p style={{ fontSize: '13.5px', color: 'var(--ink-muted)' }}>
                {t('جميع الجامعات المطابقة للفلتر الحالي مرصودة على الخريطة بالأعلى.', 'All universities matching your current filter are already plotted on the map above.')}
              </p>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
                  gap: '12px',
                }}
              >
                {unmappedUniversities.map((u) => {
                  const dotColor = KIND_COLORS[u.kindEn] || '#133833';
                  const mapsQuery = `${u.nameEn || u.nameAr} ${u.cityVerified ? u.cityEn : u.governorateEn !== 'Location pending verification' ? u.governorateEn : ''} Egypt`.trim();
                  const mapsSearchUrl = sanitizeHttpUrl(
                    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`,
                  );

                  return (
                    <article
                      key={u.id}
                      style={{
                        padding: '14px 16px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-canvas)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: '14.5px', color: 'var(--ink-primary)', display: 'block' }}>
                          <BidiText text={pickText(lang, u.nameAr, u.nameEn)} />
                        </strong>
                        <div
                          style={{
                            fontSize: '12.5px',
                            color: 'var(--ink-secondary)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            flexWrap: 'wrap',
                            marginTop: '3px',
                          }}
                        >
                          <span className="legend-dot" style={{ background: dotColor }} aria-hidden="true" />
                          <span>{pickText(lang, u.kindAr, u.kindEn)}</span>
                          <span>·</span>
                          <span>{pickText(lang, u.governorateAr, u.governorateEn)}</span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: 'auto', paddingTop: '4px' }}>
                        <a href={`#university/${encodeURIComponent(u.id)}`} className="inline-link" style={{ fontSize: '12.5px' }}>
                          <span>{t('ملف الجامعة', 'Open profile')}</span>
                        </a>
                        {mapsSearchUrl && (
                          <a
                            href={mapsSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-link"
                            style={{ fontSize: '12.5px' }}
                          >
                            <span>{t('بحث على خرائط جوجل', 'Google Maps search')}</span>
                            <ExternalLink size={12} strokeWidth={1.8} />
                          </a>
                        )}
                        <a
                          href={`#data?section=correction&university=${encodeURIComponent(u.id)}`}
                          className="inline-link"
                          style={{ fontSize: '12.5px', color: 'var(--ink-secondary)' }}
                        >
                          <span>{t('أبلغ عن الإحداثيات', 'Report coordinates')}</span>
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </details>
      </section>
    </div>
  );
};

export default MapPage;
