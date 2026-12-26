import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Scale,
  Search,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { STUDY_FIELDS } from '../../lib/studyFields';
import { formatNumber, normalizeSearchText } from '../../lib/text';
import { navigateTo } from '../../lib/router';
import { UniversityCard } from '../../components/UniversityCard';
import { FieldArtwork } from '../../components/FieldArtwork';
import type { UniversitySummary } from '../../types/catalog';

const PREFERRED_SPOTLIGHT_IDS = ['alexandria', 'ngu', 'future', 'galalauniversitygu'] as const;

const AlexandriaHome: React.FC = () => {
  const {
    catalog,
    catalogStatus,
    reloadCatalog,
    universityMap,
    lang,
    t,
    compareCount,
    setCommandOpen,
    setActiveFieldModal,
  } = useApp();

  const [query, setQuery] = useState('');
  const DirectionArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  // Select 4 campus-photo-rich Egyptian universities representing public, private, and national campuses
  const spotlightUniversities = useMemo<UniversitySummary[]>(() => {
    const list = catalog?.universities || [];
    if (list.length === 0) return [];

    const picked: UniversitySummary[] = [];
    const pickedIds = new Set<string>();

    for (const id of PREFERRED_SPOTLIGHT_IDS) {
      const candidate = universityMap.get(id);
      if (candidate && candidate.photo) {
        picked.push(candidate);
        pickedIds.add(candidate.id);
      }
    }

    if (picked.length < 4) {
      const remainingWithPhotos = list
        .filter((u) => Boolean(u.photo) && !pickedIds.has(u.id))
        .sort(
          (a, b) =>
            b.coverage.complete - a.coverage.complete ||
            b.verifiedProgramCount - a.verifiedProgramCount ||
            b.catalogProgramCount - a.catalogProgramCount,
        );

      for (const u of remainingWithPhotos) {
        if (picked.length >= 4) break;
        picked.push(u);
        pickedIds.add(u.id);
      }
    }

    if (picked.length < 4) {
      for (const u of list) {
        if (picked.length >= 4) break;
        if (!pickedIds.has(u.id)) {
          picked.push(u);
          pickedIds.add(u.id);
        }
      }
    }

    return picked;
  }, [catalog, universityMap]);

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setCommandOpen(true);
      return;
    }

    const normalized = normalizeSearchText(trimmed);
    const universities = catalog?.universities || [];
    const matchesUniversityDirectly = universities.some((u) => {
      const uniHaystack = normalizeSearchText(
        `${u.id} ${u.nameAr} ${u.nameEn} ${u.aliases.join(' ')}`,
      );
      return uniHaystack.includes(normalized);
    });

    if (matchesUniversityDirectly) {
      navigateTo(`#universities?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigateTo(`#majors?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const meta = catalog?.meta;
  const institutionCount = meta?.institutionCount ?? 133;
  const programCount = meta?.sourcedMajorEntryCount ?? 3524;
  const mappedCount = meta?.profilesWithGps ?? 111;
  const feeGuideCount = meta?.programRecordsCount ?? 29;

  return (
    <div className="alex-home">
      {/* 1. Asymmetric 60/40 Sunlit Mediterranean Hero */}
      <section className="alex-hero-band" aria-labelledby="alex-hero-heading">
        <div className="wrap">
          <div className="alex-hero">
            <div className="alex-hero-main">
              <h1 id="alex-hero-heading" className="alex-hero-title">
                {t('اختار جامعتك بهدوء ووضوح', 'Choose your university with calm clarity')}
              </h1>

              <p className="alex-hero-lead">
                {t(
                  'دليل مصري موثّق بالمصادر الرسمية يساعدك وأسرتك على استكشاف الجامعات والتخصصات والرسوم ومواقع الحرم بدون زحام أو تخمين.',
                  'A source-verified Egyptian guide helping students and families explore universities, majors, published fees, and campuses without the clutter.',
                )}
              </p>

              <form
                className="alex-search-form"
                role="search"
                aria-label={t('ابحث في دليل الجامعات والتخصصات', 'Search universities and majors')}
                onSubmit={handleSearchSubmit}
              >
                <div className="alex-search-field">
                  <Search size={19} strokeWidth={1.85} className="alex-search-icon" aria-hidden="true" />
                  <label htmlFor="alex-hero-search" className="sr-only">
                    {t('ابحث باسم جامعة أو تخصص أو مدينة', 'Search by university, major, or city')}
                  </label>
                  <input
                    id="alex-hero-search"
                    type="search"
                    className="alex-search-input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t(
                      'ابحث عن جامعة أو تخصص… مثل: الإسكندرية، هندسة، BUE',
                      'Search a university or major… e.g. Alexandria, Engineering, BUE',
                    )}
                  />
                </div>
                <button type="submit" className="btn btn-accent alex-search-submit">
                  <span>{t('ابحث الآن', 'Search')}</span>
                  <DirectionArrow size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </form>

              <div className="alex-hero-actions">
                <a href="#finder" className="btn btn-primary alex-pill-btn">
                  <Compass size={17} strokeWidth={1.85} aria-hidden="true" />
                  <span>{t('ابدأ دليلك للاختيار', 'Start Guided Finder')}</span>
                </a>
                <a href="#map" className="btn btn-secondary alex-pill-btn">
                  <MapPin size={17} strokeWidth={1.85} aria-hidden="true" />
                  <span>{t('استكشف خريطة مصر', 'Explore Campus Map')}</span>
                </a>
              </div>
            </div>

            {/* Companion Deep-Aegean Coastal Showcase Block */}
            <aside
              className="alex-showcase"
              aria-label={t('إحصاءات الدليل الموثّق وبوابات الأقاليم', 'Verified directory statistics and region portals')}
            >
              <svg
                className="alex-showcase-arcs"
                viewBox="0 0 480 420"
                fill="none"
                preserveAspectRatio="xMaxYMin slice"
                aria-hidden="true"
              >
                <circle cx="430" cy="40" r="165" stroke="var(--alex-arc-stroke)" strokeWidth="1.2" />
                <circle cx="430" cy="40" r="235" stroke="var(--alex-arc-stroke)" strokeWidth="1" />
                <circle cx="430" cy="40" r="305" stroke="var(--alex-arc-gold)" strokeWidth="1" strokeDasharray="4 6" />
                <path d="M-20 385 Q 190 310 500 365" stroke="var(--alex-arc-stroke)" strokeWidth="1.2" />
                <path d="M-20 405 Q 210 340 500 390" stroke="var(--alex-arc-gold)" strokeWidth="1" />
              </svg>

              <div className="alex-showcase-head">
                <h2>{t('الدليل المصري الموثّق في لمحة', 'Egypt’s verified directory at a glance')}</h2>
                <p>
                  {t(
                    'أرقام حيّة مرتبطة بقوائم المجلس الأعلى للجامعات والمواقع الرسمية.',
                    'Live records linked to Supreme Council of Universities lists and official university sources.',
                  )}
                </p>
              </div>

              <div className="alex-metrics-grid">
                <a href="#universities" className="alex-metric">
                  <strong className="tabular">{formatNumber(institutionCount, lang)}</strong>
                  <span>{t('جامعة معتمدة', 'Accredited universities')}</span>
                </a>
                <a href="#majors" className="alex-metric">
                  <strong className="tabular">{formatNumber(programCount, lang)}</strong>
                  <span>{t('برنامج وتخصص', 'Sourced programs')}</span>
                </a>
                <a href="#map" className="alex-metric">
                  <strong className="tabular">{formatNumber(mappedCount, lang)}</strong>
                  <span>{t('حرم على الخريطة', 'Mapped campuses')}</span>
                </a>
                <a href="#programs" className="alex-metric">
                  <strong className="tabular">{formatNumber(feeGuideCount, lang)}</strong>
                  <span>{t('دليل رسوم موثّق', 'Verified fee guides')}</span>
                </a>
              </div>

              <div className="alex-portals">
                <span className="alex-portals-label">
                  {t('انتقل سريعًا حسب المنطقة:', 'Jump straight to a region:')}
                </span>
                <div className="alex-portals-row">
                  <a href="#universities?region=greater-cairo" className="alex-portal-chip">
                    <MapPin size={14} strokeWidth={1.85} aria-hidden="true" />
                    <span>{t('القاهرة الكبرى', 'Greater Cairo')}</span>
                  </a>
                  <a href="#universities?region=alexandria-west" className="alex-portal-chip">
                    <MapPin size={14} strokeWidth={1.85} aria-hidden="true" />
                    <span>{t('الإسكندرية', 'Alexandria')}</span>
                  </a>
                  <a href="#universities?region=delta" className="alex-portal-chip">
                    <MapPin size={14} strokeWidth={1.85} aria-hidden="true" />
                    <span>{t('الدلتا والصعيد', 'Delta & Upper Egypt')}</span>
                  </a>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <div className="wrap">
        {/* 2. "Where would you like to begin?" — 3 Large Editorial Doors */}
        <section className="alex-section" aria-labelledby="alex-doors-heading">
          <div className="alex-section-head">
            <div>
              <h2 id="alex-doors-heading">{t('من أين تحب أن تبدأ؟', 'Where would you like to begin?')}</h2>
              <p>
                {t(
                  'ثلاثة مسارات واضحة تناسب طريقتك في البحث — بدون خطوات معقدة.',
                  'Three calm doors built around the questions families actually ask first.',
                )}
              </p>
            </div>
          </div>

          <div className="alex-doors-grid">
            <a href="#majors" className="alex-door is-featured">
              <div className="alex-door-top">
                <span className="alex-door-icon" aria-hidden="true">
                  <BookOpen size={24} strokeWidth={1.75} />
                </span>
                <span className="alex-door-meta tabular">
                  {t(`${formatNumber(programCount, lang)} برنامج`, `${formatNumber(programCount, lang)} programs`)}
                </span>
              </div>
              <h3>{t('استكشف حسب التخصص', 'Explore by Major')}</h3>
              <p>
                {t(
                  'ابحث باسم الكلية أو التخصص لتعرف أي جامعات مصرية تدرّسه وما المصادر والرسوم المنشورة له.',
                  'Search by major or faculty to see which Egyptian universities offer it alongside official sources.',
                )}
              </p>
              <span className="alex-door-foot">
                <span>{t('افتح دليل البرامج', 'Browse programs')}</span>
                <DirectionArrow size={17} strokeWidth={1.9} className="alex-door-arrow" aria-hidden="true" />
              </span>
            </a>

            <a href="#map" className="alex-door">
              <div className="alex-door-top">
                <span className="alex-door-icon" aria-hidden="true">
                  <MapIcon size={24} strokeWidth={1.75} />
                </span>
                <span className="alex-door-meta tabular">
                  {t(`${formatNumber(mappedCount, lang)} حرم`, `${formatNumber(mappedCount, lang)} campuses`)}
                </span>
              </div>
              <h3>{t('استكشف خريطة الجامعات في مصر', 'Explore Egypt Campus Map')}</h3>
              <p>
                {t(
                  'شاهد أماكن الجامعات في محافظتك والمحافظات المجاورة لتقدّر المسافة والمواصلات قبل الاختيار.',
                  'View campus pins across Egypt so distance, city, and daily commute are clear before you shortlist.',
                )}
              </p>
              <span className="alex-door-foot">
                <span>{t('افتح الخريطة التفاعلية', 'Open campus map')}</span>
                <DirectionArrow size={17} strokeWidth={1.9} className="alex-door-arrow" aria-hidden="true" />
              </span>
            </a>

            <a href="#compare" className="alex-door">
              <div className="alex-door-top">
                <span className="alex-door-icon" aria-hidden="true">
                  <Scale size={24} strokeWidth={1.75} />
                </span>
                <span className="alex-door-meta tabular">
                  {compareCount > 0
                    ? t(`${formatNumber(compareCount, lang)} جاهز للمقارنة`, `${formatNumber(compareCount, lang)} queued`)
                    : t('حتى 4 خيارات', 'Up to 4 items')}
                </span>
              </div>
              <h3>{t('قارن جنبًا إلى جنب', 'Compare Side-by-Side')}</h3>
              <p>
                {t(
                  'اجمع الجامعات أو البرامج التي تفكر فيها في جدول واحد واضح لمقارنة الرسوم والموقع والمصادر بهدوء.',
                  'Place your shortlisted universities or programs in one calm table to weigh tuition, city, and sources.',
                )}
              </p>
              <span className="alex-door-foot">
                <span>{t('افتح جدول المقارنة', 'Open comparison')}</span>
                <DirectionArrow size={17} strokeWidth={1.9} className="alex-door-arrow" aria-hidden="true" />
              </span>
            </a>
          </div>
        </section>

        {/* 3. Campus Photography Spotlight (Spacious 2x2 Gallery Grid) */}
        <section className="alex-section" aria-labelledby="alex-spotlight-heading">
          <div className="alex-section-head">
            <div>
              <h2 id="alex-spotlight-heading">
                {t('جولة مصوّرة في جامعات مصر', 'Campus Photography Spotlight')}
              </h2>
              <p>
                {t(
                  'تعرّف على جامعات حكومية وأهلية وخاصة من خلال صور الحرم الفعلية وسجلات المصادر والرسوم.',
                  'Explore public, national, and private Egyptian universities through campus photography and verified records.',
                )}
              </p>
            </div>
            <a href="#universities" className="inline-link">
              <span>
                {t(
                  `كل الجامعات (${formatNumber(institutionCount, lang)})`,
                  `All ${formatNumber(institutionCount, lang)} universities`,
                )}
              </span>
              <DirectionArrow size={15} strokeWidth={1.9} aria-hidden="true" />
            </a>
          </div>

          {catalogStatus === 'loading' ? (
            <div className="alex-spotlight-grid" aria-busy="true" aria-label={t('جارٍ تحميل الجامعات', 'Loading universities')}>
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="skeleton" style={{ height: '420px', borderRadius: '18px' }} />
              ))}
            </div>
          ) : catalogStatus === 'error' ? (
            <div className="empty-state" role="alert">
              <AlertTriangle size={32} strokeWidth={1.75} aria-hidden="true" />
              <h3>{t('تعذر تحميل قائمة الجامعات الآن', 'Could not load featured universities')}</h3>
              <p>
                {t(
                  'تحقّق من الاتصال وأعد المحاولة لعرض صور وملفات الجامعات.',
                  'Please retry to load campus profiles and directory records.',
                )}
              </p>
              <button type="button" className="btn btn-primary" onClick={reloadCatalog}>
                <RotateCcw size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>{t('إعادة المحاولة', 'Retry')}</span>
              </button>
            </div>
          ) : (
            <div className="alex-spotlight-grid">
              {spotlightUniversities.map((university) => (
                <UniversityCard key={university.id} university={university} />
              ))}
            </div>
          )}
        </section>

        {/* 4. All 10 Study Fields (Clean 5x2 / 2-col mobile Editorial Strip) */}
        <section className="alex-section" aria-labelledby="alex-fields-heading">
          <div className="alex-section-head">
            <div>
              <h2 id="alex-fields-heading">{t('استكشف المجالات الدراسية العشرة', 'All 10 study fields')}</h2>
              <p>
                {t(
                  'اختر أي مجال لعرض نظرة بسيطة على المواد الدراسية وطبيعة الدراسة والمسارات المحتملة بعد التخرج.',
                  'Select any field for a plain-spoken guide to subjects, study rhythm, and possible post-graduation paths.',
                )}
              </p>
            </div>
            <a href="#majors" className="inline-link">
              <span>{t('افتح دليل البرامج الكامل', 'Open full program directory')}</span>
              <DirectionArrow size={15} strokeWidth={1.9} aria-hidden="true" />
            </a>
          </div>

          <div className="alex-fields-grid">
            {STUDY_FIELDS.map((field) => (
              <button
                key={field.id}
                type="button"
                className="alex-field-tile"
                onClick={() => setActiveFieldModal(field.id)}
              >
                <div className="alex-field-art" data-tone={field.tone}>
                  <FieldArtwork field={field.id} />
                </div>
                <div className="alex-field-body">
                  <h3>{t(field.ar, field.en)}</h3>
                  <p>{t(field.descAr, field.descEn)}</p>
                  <span className="alex-field-cue">
                    <span>{t('اقرأ النبذة', 'Read guide')}</span>
                    <DirectionArrow size={14} strokeWidth={1.9} aria-hidden="true" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 5. Quiet, Warm Bottom Invitation to #interests */}
        <section className="alex-undecided" aria-labelledby="alex-undecided-heading">
          <div className="alex-undecided-lead">
            <span className="alex-undecided-mark" aria-hidden="true">
              <Sparkles size={22} strokeWidth={1.85} />
            </span>
            <div className="alex-undecided-copy">
              <h2 id="alex-undecided-heading">
                {t('لسه محتار في التخصص؟', 'Still undecided on a major?')}
              </h2>
              <p>
                {t(
                  'ابدأ من اهتماماتك اليومية وما تحب تعلّمه، وسنقرّب لك المجالات الدراسية الأنسب لك بهدوء ومن غير استعجال.',
                  'Start from what genuinely interests you, and narrow down the study fields that fit you best at your own pace.',
                )}
              </p>
            </div>
          </div>

          <a href="#interests" className="btn btn-primary alex-pill-btn">
            <span>{t('ابدأ من اهتماماتك', 'Explore by interest')}</span>
            <DirectionArrow size={16} strokeWidth={1.9} aria-hidden="true" />
          </a>
        </section>
      </div>
    </div>
  );
};

export default AlexandriaHome;
