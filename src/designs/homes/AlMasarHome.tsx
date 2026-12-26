import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Compass,
  MapPin,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { UniversityCard } from '../../components/UniversityCard';
import { FieldArtwork } from '../../components/FieldArtwork';
import { STUDY_FIELDS } from '../../lib/studyFields';
import { formatNumber, normalizeSearchText, pickText } from '../../lib/text';
import { navigateTo } from '../../lib/router';

interface InstitutionLineItem {
  kindEn: string;
  lineKey: 'public' | 'national' | 'private' | 'tech' | 'foreign';
  labelAr: string;
  labelEn: string;
}

const INSTITUTION_LINES: InstitutionLineItem[] = [
  { kindEn: 'Public', lineKey: 'public', labelAr: 'جامعات حكومية', labelEn: 'Public' },
  { kindEn: 'National', lineKey: 'national', labelAr: 'جامعات أهلية', labelEn: 'National' },
  { kindEn: 'Private', lineKey: 'private', labelAr: 'جامعات خاصة', labelEn: 'Private' },
  {
    kindEn: 'Government technological',
    lineKey: 'tech',
    labelAr: 'تكنولوجية حكومية',
    labelEn: 'Technological',
  },
  {
    kindEn: 'Foreign university branch',
    lineKey: 'foreign',
    labelAr: 'فروع أجنبية',
    labelEn: 'Foreign Branches',
  },
];

const AlMasarHome: React.FC = () => {
  const {
    catalog,
    catalogStatus,
    reloadCatalog,
    lang,
    t,
    setActiveFieldModal,
  } = useApp();

  const [query, setQuery] = useState('');

  const meta = catalog?.meta;
  const universities = useMemo(() => catalog?.universities || [], [catalog]);

  const uniCount = meta?.institutionCount ?? 133;
  const mappedCount = meta?.profilesWithGps ?? 111;
  const programCount = meta?.sourcedMajorEntryCount ?? 3524;
  const verifiedFeeCount = meta?.programRecordsCount ?? 29;
  const catalogYear = meta?.catalogYear ?? '2026-2027';

  const featuredUniversities = useMemo(() => {
    if (universities.length === 0) return [];
    return [...universities]
      .sort((a, b) => {
        const photoDiff = Number(Boolean(b.photo)) - Number(Boolean(a.photo));
        if (photoDiff !== 0) return photoDiff;
        const covDiff = b.coverage.complete - a.coverage.complete;
        if (covDiff !== 0) return covDiff;
        const verDiff = b.verifiedProgramCount - a.verifiedProgramCount;
        if (verDiff !== 0) return verDiff;
        const catDiff = b.catalogProgramCount - a.catalogProgramCount;
        if (catDiff !== 0) return catDiff;
        return a.nameEn.localeCompare(b.nameEn);
      })
      .slice(0, 6);
  }, [universities]);

  const kindCounts = useMemo(() => {
    const counts: Record<string, number> = { ...(meta?.kindCounts || {}) };
    if (Object.keys(counts).length === 0 && universities.length > 0) {
      for (const u of universities) {
        counts[u.kindEn] = (counts[u.kindEn] || 0) + 1;
      }
    }
    return counts;
  }, [meta?.kindCounts, universities]);

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      navigateTo('#universities');
      return;
    }

    const norm = normalizeSearchText(trimmed);
    const matchesUniversity = universities.some((u) => {
      if (
        normalizeSearchText(u.nameAr).includes(norm) ||
        normalizeSearchText(u.nameEn).includes(norm) ||
        normalizeSearchText(u.governorateAr).includes(norm) ||
        normalizeSearchText(u.governorateEn).includes(norm) ||
        normalizeSearchText(u.cityAr).includes(norm) ||
        normalizeSearchText(u.cityEn).includes(norm) ||
        normalizeSearchText(u.kindAr).includes(norm) ||
        normalizeSearchText(u.kindEn).includes(norm)
      ) {
        return true;
      }
      return u.aliases.some((alias) => normalizeSearchText(alias).includes(norm));
    });

    if (matchesUniversity) {
      navigateTo(`#universities?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigateTo(`#majors?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  const quickChips: Array<{ href: string; ar: string; en: string; highlight?: boolean }> = [
    { href: '#majors?field=cs', ar: 'حاسبات وذكاء اصطناعي', en: 'Computing & AI' },
    { href: '#majors?field=health', ar: 'طب وصيدلة', en: 'Medicine & Pharmacy' },
    { href: '#universities?kind=National', ar: 'جامعات أهلية', en: 'National universities' },
    { href: '#universities?kind=Public', ar: 'جامعات حكومية', en: 'Public universities' },
    {
      href: '#finder?budget=350000',
      ar: 'رسوم موثقة أقل من 350 ألف',
      en: 'Verified fees under EGP 350k',
      highlight: true,
    },
  ];

  const routeLanes: Array<{
    num: string;
    href: string;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    statAr: string;
    statEn: string;
    icon: React.ReactNode;
  }> = [
    {
      num: '01',
      href: '#finder',
      titleAr: 'اعرف المناسب لميزانيتك',
      titleEn: 'Match by budget & city',
      descAr: 'حدّد الميزانية السنوية والمحافظة والشهادة لفرز الخيارات الأنسب فورًا.',
      descEn: 'Filter by annual budget, city, and certificate to narrow options fast.',
      statAr: `${formatNumber(verifiedFeeCount, lang)} سجل رسوم موثق`,
      statEn: `${formatNumber(verifiedFeeCount, lang)} verified fee records`,
      icon: <SlidersHorizontal size={18} strokeWidth={1.9} aria-hidden="true" />,
    },
    {
      num: '02',
      href: '#universities',
      titleAr: 'تصفّح كل الجامعات',
      titleEn: `Browse all ${formatNumber(uniCount, lang)} universities`,
      descAr: 'دليل معتمد يضم الجامعات الحكومية والأهلية والخاصة والتكنولوجية.',
      descEn: 'Accredited public, national, private, technological & foreign campuses.',
      statAr: `${formatNumber(uniCount, lang)} جامعة معتمدة`,
      statEn: `${formatNumber(uniCount, lang)} accredited campuses`,
      icon: <Building2 size={18} strokeWidth={1.9} aria-hidden="true" />,
    },
    {
      num: '03',
      href: '#map',
      titleAr: 'خريطة الجامعات في مصر',
      titleEn: `Explore ${formatNumber(mappedCount, lang)} mapped campuses`,
      descAr: 'اعرف مواقع الحرم الجامعي حسب المحافظة والإقليم على خريطة تفاعلية.',
      descEn: 'Inspect verified campus locations across Egypt by governorate and region.',
      statAr: `${formatNumber(mappedCount, lang)} موقع على الخريطة`,
      statEn: `${formatNumber(mappedCount, lang)} mapped locations`,
      icon: <MapPin size={18} strokeWidth={1.9} aria-hidden="true" />,
    },
    {
      num: '04',
      href: '#majors',
      titleAr: 'ابحث في كل البرامج',
      titleEn: `Search ${formatNumber(programCount, lang)}+ programs`,
      descAr: 'ابحث في البرامج والكليات ومسارات الدراسة المرتبطة بالمصادر الرسمية.',
      descEn: 'Search source-linked degree programs, faculties, and study tracks.',
      statAr: `${formatNumber(programCount, lang)}+ برنامج دراسي`,
      statEn: `${formatNumber(programCount, lang)}+ degree programs`,
      icon: <BookOpen size={18} strokeWidth={1.9} aria-hidden="true" />,
    },
  ];

  return (
    <div className="wrap masar-home">
      {/* 1. Wayfinding Command Board */}
      <section className="masar-command-board" aria-labelledby="masar-home-heading">
        <div className="masar-board-head">
          <div className="masar-board-title-group">
            <h1 id="masar-home-heading">
              {t(
                `ابحث وقارن بين ${formatNumber(uniCount, lang)} جامعة مصرية بوضوح`,
                `Search & compare ${formatNumber(uniCount, lang)} Egyptian universities clearly`,
              )}
            </h1>
            <p className="masar-board-sub">
              {t(
                `دليل موثق يضم ${formatNumber(programCount, lang)} برنامجًا دراسيًا و${formatNumber(mappedCount, lang)} موقعًا على الخريطة مرتبطة بالمصادر الرسمية.`,
                `Source-linked directory covering ${formatNumber(programCount, lang)} programs and ${formatNumber(mappedCount, lang)} mapped campuses across Egypt.`,
              )}
            </p>
          </div>
          <div className="masar-board-meta tabular">
            <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />
            <span>{t(`إصدار الدليل ${catalogYear}`, `Registry ${catalogYear}`)}</span>
          </div>
        </div>

        <form className="masar-search-form" role="search" onSubmit={handleSearchSubmit}>
          <label htmlFor="masar-command-search" className="sr-only">
            {t('ابحث عن جامعة أو محافظة أو تخصص', 'Search for a university, governorate, or major')}
          </label>
          <div className="masar-search-field">
            <Search size={20} strokeWidth={2} className="masar-search-icon" aria-hidden="true" />
            <input
              id="masar-command-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                'ابحث باسم الجامعة أو المحافظة أو التخصص… مثلاً: القاهرة، حاسبات، طب، أهلية',
                'Search university, governorate, or major… e.g. Cairo, Computer Science, Medicine',
              )}
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                className="masar-search-clear"
                onClick={() => setQuery('')}
                aria-label={t('مسح البحث', 'Clear search')}
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
          <button type="submit" className="masar-search-submit">
            <span>{t('ابحث في الدليل', 'Search directory')}</span>
            <DirArrow size={16} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </form>

        <div className="masar-chips-row" aria-label={t('اختصارات البدء السريع', 'Instant start shortcuts')}>
          <span className="masar-chips-label">{t('ابدأ فورًا:', 'Quick start:')}</span>
          {quickChips.map((chip) => (
            <a
              key={chip.href}
              href={chip.href}
              className={`masar-chip ${chip.highlight ? 'masar-chip-highlight' : ''}`}
            >
              <span>{t(chip.ar, chip.en)}</span>
            </a>
          ))}
        </div>
      </section>

      {/* 2. Four Civic Route Lanes */}
      <nav className="masar-lanes-grid" aria-label={t('مسارات البدء الرئيسية', 'Primary wayfinding routes')}>
        {routeLanes.map((lane) => (
          <a key={lane.num} href={lane.href} className="masar-lane">
            <div className="masar-lane-top">
              <span className="masar-route-badge" aria-hidden="true">
                {lane.num}
              </span>
              <span className="masar-lane-icon">{lane.icon}</span>
            </div>
            <h2>{t(lane.titleAr, lane.titleEn)}</h2>
            <p>{t(lane.descAr, lane.descEn)}</p>
            <div className="masar-lane-foot tabular">
              <span>{t(lane.statAr, lane.statEn)}</span>
              <DirArrow size={15} strokeWidth={2.1} className="masar-lane-arrow" aria-hidden="true" />
            </div>
          </a>
        ))}
      </nav>

      {/* 3. Quick Institution-Type Index Strip */}
      <section className="masar-type-strip" aria-labelledby="masar-types-heading">
        <div className="masar-strip-head">
          <h2 id="masar-types-heading">
            {t('تصفية سريعة حسب نوع الجامعة', 'Index by institution type')}
          </h2>
          <a href="#universities" className="inline-link tabular">
            <span>{t(`عرض الكل (${formatNumber(uniCount, lang)})`, `View all (${formatNumber(uniCount, lang)})`)}</span>
            <DirArrow size={14} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>

        <div className="masar-type-grid">
          {INSTITUTION_LINES.map((item) => {
            const count = kindCounts[item.kindEn] ?? 0;
            return (
              <a
                key={item.kindEn}
                href={`#universities?kind=${encodeURIComponent(item.kindEn)}`}
                className="masar-type-item"
              >
                <span className="masar-type-label">
                  <span className="masar-line-swatch" data-line={item.lineKey} aria-hidden="true" />
                  <span>{t(item.labelAr, item.labelEn)}</span>
                </span>
                <span className="masar-type-count tabular">{formatNumber(count, lang)}</span>
              </a>
            );
          })}
        </div>
      </section>

      {/* 4. 10 Study Fields Compact Directory Grid */}
      <section className="masar-section" aria-labelledby="masar-fields-heading">
        <div className="masar-section-head">
          <div>
            <h2 id="masar-fields-heading">
              {t('دليل المجالات الدراسية العشرة', 'Ten study fields directory')}
            </h2>
            <p>
              {t(
                'اختر أي مجال للتعرف على المواد الدراسية وفرص العمل ومتطلبات الدراسة.',
                'Select any field for core subjects, career paths, and study expectations.',
              )}
            </p>
          </div>
          <div className="masar-section-links">
            <a href="#majors" className="inline-link">
              <span>{t('تصفّح كل البرامج', 'Browse all programs')}</span>
              <DirArrow size={14} strokeWidth={2} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="masar-fields-grid">
          {STUDY_FIELDS.map((field) => (
            <button
              key={field.id}
              type="button"
              className="masar-field-tile"
              onClick={() => setActiveFieldModal(field.id)}
            >
              <div className="masar-field-tile-top">
                <span className="masar-field-icon" data-tone={field.tone} aria-hidden="true">
                  <FieldArtwork field={field.id} />
                </span>
                <DirArrow size={15} strokeWidth={2} className="masar-field-cue" aria-hidden="true" />
              </div>
              <h3>{pickText(lang, field.ar, field.en)}</h3>
              <p>{pickText(lang, field.descAr, field.descEn)}</p>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Featured Verified Universities */}
      <section className="masar-section" aria-labelledby="masar-featured-heading">
        <div className="masar-section-head">
          <div>
            <h2 id="masar-featured-heading">
              {t('جامعات ببيانات ومصادر مكتملة', 'Featured verified universities')}
            </h2>
            <p>
              {t(
                'نماذج بأعلى تغطية للبيانات الرسمية والرسوم الموثقة والموقع الجغرافي.',
                'Profiles with the highest verified coverage across fees, programs, and campus GPS.',
              )}
            </p>
          </div>
          <div className="masar-section-links">
            <a href="#compare" className="btn btn-secondary btn-sm">
              <Scale size={15} strokeWidth={1.9} aria-hidden="true" />
              <span>{t('جدول المقارنة', 'Compare table')}</span>
            </a>
            <a href="#universities" className="btn btn-primary btn-sm">
              <span>{t(`كل الجامعات (${formatNumber(uniCount, lang)})`, `All universities (${formatNumber(uniCount, lang)})`)}</span>
              <DirArrow size={15} strokeWidth={2} aria-hidden="true" />
            </a>
          </div>
        </div>

        {catalogStatus === 'error' ? (
          <div className="empty-state" role="alert">
            <AlertTriangle size={30} aria-hidden="true" />
            <h3>{t('تعذر تحميل بيانات الجامعات', 'Could not load university directory')}</h3>
            <p>
              {t(
                'تحقق من اتصالك وأعد المحاولة لعرض الجامعات والبرامج الموثقة.',
                'Check your connection and retry loading the verified university index.',
              )}
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={reloadCatalog}>
              <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />
              <span>{t('إعادة المحاولة', 'Try again')}</span>
            </button>
          </div>
        ) : catalogStatus === 'loading' && featuredUniversities.length === 0 ? (
          <div className="card-grid" aria-busy="true" aria-label={t('جاري التحميل', 'Loading universities')}>
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="skeleton" style={{ height: '330px' }} />
            ))}
          </div>
        ) : (
          <div className="card-grid">
            {featuredUniversities.map((uni) => (
              <UniversityCard key={uni.id} university={uni} />
            ))}
          </div>
        )}
      </section>

      {/* 6. Honest 1-line Footer Strip */}
      <aside className="masar-honest-strip" aria-label={t('روابط مساعدة والمصادر', 'Helpful links and sources')}>
        <span className="masar-honest-note">
          <ShieldCheck size={17} strokeWidth={2} aria-hidden="true" />
          <span>
            {t(
              'دليل مستقل ومفتوح: كل بيان مرتبط بمصدره الرسمي وقوائمك محفوظة محليًا على جهازك فقط.',
              'Independent directory: every record links to its official source and your shortlist stays local on your device.',
            )}
          </span>
        </span>
        <div className="masar-honest-actions">
          <a href="#interests" className="inline-link">
            <Compass size={15} strokeWidth={2} aria-hidden="true" />
            <span>{t('ابدأ من اهتماماتك', 'Explore by interest')}</span>
          </a>
          <a href="#data" className="inline-link">
            <span>{t('المصادر والخصوصية', 'Sources & privacy')}</span>
            <DirArrow size={14} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>
      </aside>
    </div>
  );
};

export default AlMasarHome;
