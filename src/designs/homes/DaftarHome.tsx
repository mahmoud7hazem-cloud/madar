import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Building2,
  Compass,
  Cpu,
  GraduationCap,
  MapPin,
  Receipt,
  RotateCcw,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { STUDY_FIELDS } from '../../lib/studyFields';
import { formatNumber, normalizeSearchText, pickText } from '../../lib/text';
import { navigateTo } from '../../lib/router';
import { FieldArtwork } from '../../components/FieldArtwork';
import { UniversityCard } from '../../components/UniversityCard';
import { BidiText } from '../../components/BidiText';
import type { UniversitySummary } from '../../types/catalog';

const DaftarHome: React.FC = () => {
  const {
    catalog,
    catalogStatus,
    reloadCatalog,
    lang,
    t,
    setActiveFieldModal,
    shortlistCount,
    compareCount,
  } = useApp();

  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  // Close live suggestion popover on outside click or Escape
  useEffect(() => {
    if (!dropdownOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [dropdownOpen]);

  const normalizedQuery = useMemo(() => normalizeSearchText(deferredQuery), [deferredQuery]);

  const instantUniversities = useMemo<UniversitySummary[]>(() => {
    if (!normalizedQuery || !catalog) return [];
    return catalog.universities
      .filter((u) =>
        normalizeSearchText(
          `${u.id} ${u.nameAr} ${u.nameEn} ${u.aliases.join(' ')} ${u.cityAr} ${u.cityEn} ${u.governorateAr} ${u.governorateEn}`,
        ).includes(normalizedQuery),
      )
      .slice(0, 4);
  }, [catalog, normalizedQuery]);

  const instantFields = useMemo(() => {
    if (!normalizedQuery) return [];
    return STUDY_FIELDS.filter((f) =>
      normalizeSearchText(`${f.ar} ${f.en} ${f.shortAr} ${f.shortEn} ${f.descAr} ${f.descEn}`).includes(
        normalizedQuery,
      ),
    ).slice(0, 3);
  }, [normalizedQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    setDropdownOpen(false);
    if (!cleaned) {
      searchInputRef.current?.focus();
      return;
    }
    const norm = normalizeSearchText(cleaned);
    const matchingUnis = (catalog?.universities || []).filter((u) =>
      normalizeSearchText(
        `${u.id} ${u.nameAr} ${u.nameEn} ${u.aliases.join(' ')} ${u.cityAr} ${u.cityEn} ${u.governorateAr} ${u.governorateEn}`,
      ).includes(norm),
    );
    const matchesAnyField = STUDY_FIELDS.some((f) =>
      normalizeSearchText(`${f.ar} ${f.en} ${f.shortAr} ${f.shortEn} ${f.descAr} ${f.descEn}`).includes(norm),
    );
    if (matchingUnis.length > 0 && !matchesAnyField && matchingUnis.every((u) => u.catalogProgramCount === 0)) {
      navigateTo(`#universities?q=${encodeURIComponent(cleaned)}`);
      return;
    }
    navigateTo(`#majors?q=${encodeURIComponent(cleaned)}`);
  };

  // Top 6 high-coverage universities for the Student Favorites showcase
  const featuredUniversities = useMemo<UniversitySummary[]>(() => {
    const list = catalog?.universities || [];
    return [...list]
      .sort((a, b) => {
        if (b.coverage.complete !== a.coverage.complete) return b.coverage.complete - a.coverage.complete;
        const photoDiff = (b.photo ? 1 : 0) - (a.photo ? 1 : 0);
        if (photoDiff !== 0) return photoDiff;
        if (b.verifiedProgramCount !== a.verifiedProgramCount) {
          return b.verifiedProgramCount - a.verifiedProgramCount;
        }
        if (b.catalogProgramCount !== a.catalogProgramCount) {
          return b.catalogProgramCount - a.catalogProgramCount;
        }
        return b.facultyCount - a.facultyCount;
      })
      .slice(0, 6);
  }, [catalog]);

  const institutionCount = catalog?.meta.institutionCount ?? 133;
  const programCount = catalog?.meta.sourcedMajorEntryCount ?? 3524;
  const verifiedFeesCount = catalog?.researchedPrograms.length ?? 29;
  const mappedCount = catalog?.meta.profilesWithGps ?? 0;

  const nationalUniCount = useMemo(() => {
    if (!catalog) return 0;
    return catalog.universities.filter((u) => u.kindEn === 'National').length;
  }, [catalog]);

  const quickStarts = [
    {
      id: 'national',
      href: '#universities?kind=National',
      accent: 'jade',
      icon: <Building2 size={20} strokeWidth={1.85} aria-hidden="true" />,
      titleAr: 'أشهر الجامعات الأهلية',
      titleEn: 'Popular National (Ahleya) universities',
      descAr: 'استعرض الجامعات الأهلية المعتمدة في كل المحافظات وبرامجها المتاحة.',
      descEn: 'Browse accredited national universities, locations, and available programs.',
      meta:
        nationalUniCount > 0
          ? t(`${formatNumber(nationalUniCount, lang)} جامعة أهلية`, `${formatNumber(nationalUniCount, lang)} national universities`)
          : t('دليل الجامعات', 'University directory'),
    },
    {
      id: 'health',
      href: '#majors?field=health',
      accent: 'rose',
      icon: <Stethoscope size={20} strokeWidth={1.85} aria-hidden="true" />,
      titleAr: 'برامج الطب والصيدلة',
      titleEn: 'Medicine & Pharmacy programs',
      descAr: 'الطب البشري، الأسنان، الصيدلة، العلاج الطبيعي، والتمريض في مكان واحد.',
      descEn: 'Medicine, dentistry, pharmacy, physiotherapy, and nursing in one view.',
      meta: t('العلوم الصحية', 'Health sciences'),
    },
    {
      id: 'cs',
      href: '#majors?field=cs',
      accent: 'jade',
      icon: <Cpu size={20} strokeWidth={1.85} aria-hidden="true" />,
      titleAr: 'الحاسبات والذكاء الاصطناعي',
      titleEn: 'Computing & AI programs',
      descAr: 'علوم الحاسب، هندسة البرمجيات، علوم البيانات، والأمن السيبراني.',
      descEn: 'Computer science, software engineering, data science, and cybersecurity.',
      meta: t('مسار التكنولوجيا', 'Tech & AI track'),
    },
    {
      id: 'fees',
      href: '#programs',
      accent: 'yellow',
      icon: <Receipt size={20} strokeWidth={1.85} aria-hidden="true" />,
      titleAr: 'مقارنة سريعة للرسوم الموثقة',
      titleEn: 'Quick look at verified tuition',
      descAr: 'جداول المصروفات السنوية واختبارات اللغة المأخوذة مباشرة من مواقع الجامعات.',
      descEn: 'Official annual tuition tables and English score rules from university sites.',
      meta: t(
        `${formatNumber(verifiedFeesCount, lang)} سجل رسوم موثق`,
        `${formatNumber(verifiedFeesCount, lang)} verified fee records`,
      ),
    },
    {
      id: 'map',
      href: '#map',
      accent: 'violet',
      icon: <MapPin size={20} strokeWidth={1.85} aria-hidden="true" />,
      titleAr: 'استكشف الجامعات القريبة منك على الخريطة',
      titleEn: 'Explore nearby universities on the map',
      descAr: 'شوف أماكن الحرم الجامعي في محافظتك وعلى مستوى مصر بوضوح.',
      descEn: 'Spot accredited campuses near your governorate across Egypt.',
      meta:
        mappedCount > 0
          ? t(`${formatNumber(mappedCount, lang)} حرم على الخريطة`, `${formatNumber(mappedCount, lang)} mapped campuses`)
          : t('خريطة تفاعلية', 'Interactive map'),
    },
    {
      id: 'interests',
      href: '#interests',
      accent: 'violet',
      icon: <Compass size={20} strokeWidth={1.85} aria-hidden="true" />,
      titleAr: 'مش عارف تبدأ منين؟ جرّب دليل الاهتمامات',
      titleEn: 'Not sure where to start? Try the interest guide',
      descAr: 'اختار المواضيع اللي بتشدّك وهنقترح عليك المجالات الدراسية الأقرب ليك.',
      descEn: 'Pick what sparks your curiosity and discover study fields that match.',
      meta: t('دقيقة واحدة للبدء', '1-minute starter'),
    },
  ];

  const showSuggestions = dropdownOpen && normalizedQuery.length > 0;

  return (
    <div className="wrap daftar-home">
      {/* ====================================================================
          First Viewport: Friendly Welcome + Simple Search + 3-Step Journey
         ==================================================================== */}
      <section className="daftar-hero-sheet" aria-labelledby="daftar-hero-heading">
        <div className="daftar-hero-header">
          <h1 id="daftar-hero-heading" className="daftar-hero-title">
            {lang === 'ar' ? (
              <>
                اختيار جامعتك <span className="daftar-highlight">أسهل مما تتخيل</span>
              </>
            ) : (
              <>
                Picking your university{' '}
                <span className="daftar-highlight">doesn&apos;t have to be overwhelming</span>
              </>
            )}
          </h1>
          <p className="daftar-hero-lead">
            {t(
              `دليل واضح ومرتّب لـ ${formatNumber(institutionCount, lang)} جامعة مصرية معتمدة و${formatNumber(programCount, lang)} برنامج موثّق بالمصادر الرسمية. ابحث مباشرة أو امشِ معنا خطوة بخطوة.`,
              `A calm, organized guide to ${formatNumber(institutionCount, lang)} accredited Egyptian universities and ${formatNumber(programCount, lang)} source-linked programs. Search right away or follow three simple steps.`,
            )}
          </p>
        </div>

        {/* Immediate Simple Search Bar */}
        <div className="daftar-search-wrap" ref={searchWrapRef}>
          <form className="daftar-search-form" onSubmit={handleSearchSubmit} role="search">
            <label htmlFor="daftar-home-search" className="sr-only">
              {t('ابحث عن جامعة أو كلية أو تخصص', 'Search a university, faculty, or major')}
            </label>
            <Search size={19} strokeWidth={2} className="daftar-search-icon" aria-hidden="true" />
            <input
              ref={searchInputRef}
              id="daftar-home-search"
              type="search"
              className="daftar-search-input"
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder={t(
                'ابحث عن جامعة أو تخصص… مثل: حاسبات، عين شمس، طب، العلمين، BUE',
                'Search a university or major… e.g. Computer Science, Cairo, Medicine, BUE',
              )}
              autoComplete="off"
            />
            {query.trim().length > 0 && (
              <button
                type="button"
                className="daftar-search-clear"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label={t('مسح البحث', 'Clear search')}
              >
                <X size={16} strokeWidth={2} />
              </button>
            )}
            <button type="submit" className="btn btn-primary daftar-search-submit">
              <span>{t('ابحث', 'Search')}</span>
            </button>
          </form>

          {showSuggestions && (
            <div
              className="daftar-search-dropdown"
              role="region"
              aria-label={t('اقتراحات البحث السريع', 'Instant search suggestions')}
            >
              {instantUniversities.length > 0 && (
                <>
                  <div className="daftar-dropdown-label">{t('جامعات مطابقة', 'Matching universities')}</div>
                  {instantUniversities.map((u) => (
                    <a
                      key={u.id}
                      href={`#university/${encodeURIComponent(u.id)}`}
                      className="daftar-dropdown-item"
                      onClick={() => setDropdownOpen(false)}
                    >
                      <span className="daftar-dropdown-item-main">
                        <GraduationCap size={16} strokeWidth={1.85} aria-hidden="true" />
                        <span className="daftar-dropdown-item-title">
                          <BidiText text={pickText(lang, u.nameAr, u.nameEn)} />
                        </span>
                      </span>
                      <span className="badge" style={{ flexShrink: 0 }}>
                        {pickText(lang, u.governorateAr, u.governorateEn)}
                      </span>
                    </a>
                  ))}
                </>
              )}

              {instantFields.length > 0 && (
                <>
                  <div className="daftar-dropdown-label">{t('مجالات دراسية', 'Study fields')}</div>
                  {instantFields.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className="daftar-dropdown-item"
                      onClick={() => {
                        setDropdownOpen(false);
                        setActiveFieldModal(f.id);
                      }}
                    >
                      <span className="daftar-dropdown-item-main">
                        <Sparkles size={16} strokeWidth={1.85} aria-hidden="true" />
                        <span className="daftar-dropdown-item-title">{t(f.ar, f.en)}</span>
                      </span>
                      <span className="badge">{t('دليل المجال', 'Field guide')}</span>
                    </button>
                  ))}
                </>
              )}

              <div className="daftar-dropdown-actions">
                <a
                  href={`#majors?q=${encodeURIComponent(query.trim())}`}
                  className="btn btn-primary btn-sm"
                  onClick={() => setDropdownOpen(false)}
                >
                  <Search size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{t(`ابحث في كل البرامج عن «${query.trim()}»`, `Search all programs for "${query.trim()}"`)}</span>
                </a>
                <a
                  href={`#universities?q=${encodeURIComponent(query.trim())}`}
                  className="btn btn-secondary btn-sm"
                  onClick={() => setDropdownOpen(false)}
                >
                  <GraduationCap size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{t('ابحث في الجامعات', 'Search universities')}</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* 3-Step Visual Journey Bar */}
        <div className="daftar-steps-wrap" aria-labelledby="daftar-steps-heading">
          <h2 id="daftar-steps-heading" className="sr-only">
            {t('3 خطوات بسيطة لاختيار جامعتك', '3 simple steps to pick your university')}
          </h2>
          <div className="daftar-steps-grid">
            {/* Step 1 */}
            <article className="daftar-step-card" data-step="1">
              <div className="daftar-step-head">
                <span className="daftar-step-num">
                  <span className="daftar-step-circle tabular" aria-hidden="true">
                    1
                  </span>
                  <span>{t('الخطوة الأولى', 'Step 1')}</span>
                </span>
                <span className="daftar-step-icon" aria-hidden="true">
                  <Sparkles size={16} strokeWidth={2} />
                </span>
              </div>
              <h3 className="daftar-step-title">{t('اختر مجالك أو اهتماماتك', 'Pick your field or interests')}</h3>
              <p className="daftar-step-desc">
                {t(
                  'ابدأ باللي بتحب تتعلمه أو استكشف البرامج المتاحة في الـ 10 مجالات الدراسية.',
                  'Start from what you enjoy learning or browse programs across all 10 study fields.',
                )}
              </p>
              <div className="daftar-step-links">
                <a href="#interests" className="daftar-step-pill daftar-step-pill-primary">
                  <Compass size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{t('دليل الاهتمامات', 'By interest')}</span>
                </a>
                <a href="#majors" className="daftar-step-pill">
                  <span>{t('دليل البرامج', 'Programs')}</span>
                  <Arrow size={14} strokeWidth={2} aria-hidden="true" />
                </a>
              </div>
            </article>

            {/* Step 2 */}
            <article className="daftar-step-card" data-step="2">
              <div className="daftar-step-head">
                <span className="daftar-step-num">
                  <span className="daftar-step-circle tabular" aria-hidden="true">
                    2
                  </span>
                  <span>{t('الخطوة الثانية', 'Step 2')}</span>
                </span>
                <span className="daftar-step-icon" aria-hidden="true">
                  <SlidersHorizontal size={16} strokeWidth={2} />
                </span>
              </div>
              <h3 className="daftar-step-title">{t('صفّي حسب المحافظة والميزانية', 'Filter by governorate & budget')}</h3>
              <p className="daftar-step-desc">
                {t(
                  'حدّد محافظتك ونوع الجامعة وميزانيتك السنوية، وشوف أماكن الحرم على خريطة مصر.',
                  'Narrow by governorate, university type, and annual budget — or explore Egypt on the map.',
                )}
              </p>
              <div className="daftar-step-links">
                <a href="#finder" className="daftar-step-pill daftar-step-pill-primary">
                  <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{t('دليلك للاختيار', 'Guided finder')}</span>
                </a>
                <a href="#map" className="daftar-step-pill">
                  <MapPin size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{t('خريطة مصر', 'Campus map')}</span>
                </a>
              </div>
            </article>

            {/* Step 3 */}
            <article className="daftar-step-card" data-step="3">
              <div className="daftar-step-head">
                <span className="daftar-step-num">
                  <span className="daftar-step-circle tabular" aria-hidden="true">
                    3
                  </span>
                  <span>{t('الخطوة الثالثة', 'Step 3')}</span>
                </span>
                <span className="daftar-step-icon" aria-hidden="true">
                  <BookmarkCheck size={16} strokeWidth={2} />
                </span>
              </div>
              <h3 className="daftar-step-title">{t('احفظ وقارن واطبع قائمتك', 'Save, compare & print your list')}</h3>
              <p className="daftar-step-desc">
                {t(
                  'علّم اختياراتك المفضلة، اكتب ملاحظاتك، قارن بينهم جنبًا إلى جنب، واطبعها مع أهلك.',
                  'Bookmark favorites, jot personal notes, compare side by side, and print to share with family.',
                )}
              </p>
              <div className="daftar-step-links">
                <a href="#shortlist" className="daftar-step-pill daftar-step-pill-primary">
                  <Bookmark size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{t('قائمتي', 'Shortlist')}</span>
                  {shortlistCount > 0 && <span className="daftar-step-count tabular">{shortlistCount}</span>}
                </a>
                <a href="#compare" className="daftar-step-pill">
                  <Scale size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{t('قارن', 'Compare')}</span>
                  {compareCount > 0 && <span className="daftar-step-count tabular">{compareCount}</span>}
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* ====================================================================
          Section 2: Popular Quick Starts for Students (6 Relatable One-Click)
         ==================================================================== */}
      <section className="daftar-section" aria-labelledby="daftar-quick-heading">
        <div className="daftar-section-head">
          <div>
            <h2 id="daftar-quick-heading">{t('بدايات سريعة يختارها الطلبة', 'Popular quick starts for students')}</h2>
            <p>
              {t(
                'اختصارات جاهزة لأكثر المسارات التي يبحث عنها طلاب الثانوية والشهادات المعادلة.',
                'One-click shortcuts to the paths students look up most — ready to browse immediately.',
              )}
            </p>
          </div>
          <a href="#finder" className="inline-link">
            <span>{t('افتح دليل الاختيار الكامل', 'Open full guided finder')}</span>
            <Arrow size={15} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>

        <div className="daftar-quick-grid">
          {quickStarts.map((item) => (
            <a key={item.id} href={item.href} className="daftar-quick-card" data-accent={item.accent}>
              <span className="daftar-quick-icon">{item.icon}</span>
              <span className="daftar-quick-body">
                <span className="daftar-quick-title-row">
                  <span className="daftar-quick-title">{t(item.titleAr, item.titleEn)}</span>
                  <Arrow size={16} strokeWidth={2} className="daftar-quick-arrow" aria-hidden="true" />
                </span>
                <span className="daftar-quick-desc">{t(item.descAr, item.descEn)}</span>
                <span className="daftar-quick-meta tabular">{item.meta}</span>
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* ====================================================================
          Section 3: Friendly Study Field Explorer (10 Study Fields)
         ==================================================================== */}
      <section className="daftar-section" aria-labelledby="daftar-fields-heading">
        <div className="daftar-section-head">
          <div>
            <h2 id="daftar-fields-heading">{t('استكشف المجالات الدراسية العشرة', 'Explore all 10 study fields')}</h2>
            <p>
              {t(
                'اضغط على أي مجال لتقرأ ببساطة عن المواد الدراسية، طبيعة المذاكرة، ومجالات الشغل بعد التخرج.',
                'Tap any field for a friendly, plain-language preview of subjects, daily study demands, and career paths.',
              )}
            </p>
          </div>
          <a href="#interests" className="inline-link">
            <span>{t('مش متأكد؟ ابدأ من اهتماماتك', 'Unsure? Start from your interests')}</span>
            <Arrow size={15} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>

        <div className="daftar-fields-grid">
          {STUDY_FIELDS.map((field) => (
            <button
              key={field.id}
              type="button"
              className="daftar-field-card"
              onClick={() => setActiveFieldModal(field.id)}
            >
              <div className="daftar-field-art" data-tone={field.tone}>
                <FieldArtwork field={field.id} />
              </div>
              <div className="daftar-field-body">
                <h3>{t(field.ar, field.en)}</h3>
                <p>{t(field.descAr, field.descEn)}</p>
                <div className="daftar-field-foot">
                  <span>{t('اعرف أكتر', 'Read guide')}</span>
                  <Arrow size={14} strokeWidth={2} aria-hidden="true" />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ====================================================================
          Section 4: Student Favorites / High-Coverage Universities (6 Cards)
         ==================================================================== */}
      <section className="daftar-section" aria-labelledby="daftar-unis-heading">
        <div className="daftar-section-head">
          <div>
            <h2 id="daftar-unis-heading">
              {t('جامعات بملفات مكتملة تبدأ منها المقارنة', 'Well-documented universities to start exploring')}
            </h2>
            <p>
              {t(
                'اخترنا لك 6 جامعات بتغطية عالية للصور والموقع والبرامج. احفظ اللي يعجبك في قائمتك أو أضف حتى 4 جامعات للمقارنة.',
                'Six high-coverage profiles with photos, locations, and programs. Bookmark favorites or add up to 4 to compare.',
              )}
            </p>
          </div>
          <a href="#universities" className="btn btn-secondary btn-sm">
            <span>
              {t(
                `كل الجامعات (${formatNumber(institutionCount, lang)})`,
                `All universities (${formatNumber(institutionCount, lang)})`,
              )}
            </span>
            <Arrow size={15} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>

        {catalogStatus === 'loading' ? (
          <div className="card-grid" aria-busy="true" aria-label={t('جارٍ تحميل الجامعات', 'Loading universities')}>
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="skeleton" style={{ height: '350px' }} />
            ))}
          </div>
        ) : catalogStatus === 'error' ? (
          <div className="empty-state" role="alert">
            <AlertTriangle size={34} strokeWidth={1.75} aria-hidden="true" />
            <h3>{t('تعذر تحميل قائمة الجامعات حاليًا', 'Could not load universities right now')}</h3>
            <p>
              {t(
                'تأكد من الاتصال وجرّب إعادة التحميل لإظهار الجامعات الموثقة.',
                'Check your connection and retry to display the verified university directory.',
              )}
            </p>
            <button type="button" className="btn btn-primary" onClick={reloadCatalog}>
              <RotateCcw size={16} strokeWidth={1.85} aria-hidden="true" />
              <span>{t('إعادة المحاولة', 'Retry')}</span>
            </button>
          </div>
        ) : (
          <div className="card-grid">
            {featuredUniversities.map((u) => (
              <UniversityCard key={u.id} university={u} />
            ))}
          </div>
        )}

        {/* Calm Student Notebook Reassurance Footer */}
        <div className="daftar-desk-footer-note">
          <div className="daftar-desk-footer-copy">
            <span className="daftar-desk-footer-badge" aria-hidden="true">
              <BookmarkCheck size={22} strokeWidth={2} />
            </span>
            <div>
              <h3>{t('دفترك الشخصي محفوظ على جهازك فقط', 'Your personal study desk stays privately on your device')}</h3>
              <p>
                {t(
                  'بدون تسجيل حساب ولا إعلانات: احفظ الجامعات، علّم خطوات جاهزية التقديم، اكتب أسئلتك لمكتب القبول، واطبعها أو صدّرها في أي وقت.',
                  'No sign-up and no clutter: bookmark universities, track readiness steps, keep notes for admissions offices, and print or export anytime.',
                )}
              </p>
            </div>
          </div>
          <div className="daftar-desk-footer-actions">
            <a href="#shortlist" className="btn btn-primary btn-sm">
              <Bookmark size={15} strokeWidth={2} aria-hidden="true" />
              <span>
                {shortlistCount > 0
                  ? t(`افتح قائمتي (${formatNumber(shortlistCount, lang)})`, `Open shortlist (${formatNumber(shortlistCount, lang)})`)
                  : t('افتح قائمتي', 'Open shortlist')}
              </span>
            </a>
            <a href="#data" className="btn btn-secondary btn-sm">
              <span>{t('كيف نتحقق من المصادر؟', 'How we verify sources')}</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};

export default DaftarHome;
