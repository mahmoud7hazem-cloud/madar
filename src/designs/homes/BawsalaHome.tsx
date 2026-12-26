import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Cog,
  Cpu,
  FileCheck2,
  FlaskConical,
  GitCompareArrows,
  GraduationCap,
  MapPin,
  PenTool,
  RotateCcw,
  Scale,
  Search,
  SlidersHorizontal,
  Sprout,
  Stethoscope,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { UniversityCard } from '../../components/UniversityCard';
import { STUDY_FIELDS } from '../../lib/studyFields';
import { formatNumber, normalizeSearchText } from '../../lib/text';
import { navigateTo } from '../../lib/router';
import type { StudyFieldId, UniversitySummary } from '../../types/catalog';

interface CategorySpec {
  kindEn: string;
  labelAr: string;
  labelEn: string;
  hintAr: string;
  hintEn: string;
  fallbackCount: number;
}

const INSTITUTION_CATEGORIES: CategorySpec[] = [
  {
    kindEn: 'Public',
    labelAr: 'جامعات حكومية',
    labelEn: 'Public',
    hintAr: 'معتمدة عبر مكتب التنسيق',
    hintEn: 'State-funded national campuses',
    fallbackCount: 28,
  },
  {
    kindEn: 'National',
    labelAr: 'جامعات أهلية',
    labelEn: 'National',
    hintAr: 'برامج حديثة غير هادفة للربح',
    hintEn: 'Non-profit modern campuses',
    fallbackCount: 33,
  },
  {
    kindEn: 'Private',
    labelAr: 'جامعات خاصة',
    labelEn: 'Private',
    hintAr: 'قبول مباشر وجداول رسوم منشورة',
    hintEn: 'Independent accredited campuses',
    fallbackCount: 39,
  },
  {
    kindEn: 'Government technological',
    labelAr: 'تكنولوجية حكومية',
    labelEn: 'Gov. Technological',
    hintAr: 'مسارات تطبيقية وصناعية',
    hintEn: 'Applied industry tracks',
    fallbackCount: 12,
  },
  {
    kindEn: 'Private technological',
    labelAr: 'تكنولوجية خاصة',
    labelEn: 'Private Technological',
    hintAr: 'تعليم تكنولوجي تطبيقي خاص',
    hintEn: 'Private applied technology',
    fallbackCount: 2,
  },
  {
    kindEn: 'Foreign university branch',
    labelAr: 'فروع جامعات أجنبية',
    labelEn: 'Foreign Branches',
    hintAr: 'العاصمة الإدارية الجديدة',
    hintEn: 'International branch campuses',
    fallbackCount: 10,
  },
  {
    kindEn: 'International agreement',
    labelAr: 'اتفاق دولي',
    labelEn: 'International',
    hintAr: 'مؤسسات باتفاقيات دولية وإطارية',
    hintEn: 'Treaty & framework institutions',
    fallbackCount: 7,
  },
  {
    kindEn: 'Special nature university',
    labelAr: 'ذات طبيعة خاصة',
    labelEn: 'Special Nature',
    hintAr: 'مؤسسات متخصصة معتمدة',
    hintEn: 'Specialized accredited bodies',
    fallbackCount: 2,
  },
];

const SAMPLE_SEARCHES: Array<{
  id: string;
  labelAr: string;
  labelEn: string;
  hrefAr: string;
  hrefEn: string;
}> = [
  {
    id: 'auc',
    labelAr: 'AUC',
    labelEn: 'AUC',
    hrefAr: '#university/auc',
    hrefEn: '#university/auc',
  },
  {
    id: 'cairo',
    labelAr: 'جامعة القاهرة',
    labelEn: 'Cairo University',
    hrefAr: '#university/cairo',
    hrefEn: '#university/cairo',
  },
  {
    id: 'cs',
    labelAr: 'حاسبات',
    labelEn: 'Computer Science',
    hrefAr: `#majors?q=${encodeURIComponent('حاسبات')}`,
    hrefEn: `#majors?q=${encodeURIComponent('Computer Science')}`,
  },
  {
    id: 'medicine',
    labelAr: 'طب',
    labelEn: 'Medicine',
    hrefAr: `#majors?q=${encodeURIComponent('طب')}`,
    hrefEn: `#majors?q=${encodeURIComponent('Medicine')}`,
  },
];

function renderFieldIcon(fieldId: StudyFieldId): React.ReactNode {
  const props = { size: 17, strokeWidth: 1.75, 'aria-hidden': true as const };
  switch (fieldId) {
    case 'cs':
      return <Cpu {...props} />;
    case 'engineering':
      return <Cog {...props} />;
    case 'health':
      return <Stethoscope {...props} />;
    case 'business':
      return <Briefcase {...props} />;
    case 'design':
      return <PenTool {...props} />;
    case 'law':
      return <Scale {...props} />;
    case 'sciences':
      return <FlaskConical {...props} />;
    case 'humanities':
      return <BookOpen {...props} />;
    case 'agriculture':
      return <Sprout {...props} />;
    case 'education':
      return <GraduationCap {...props} />;
  }
}

const BawsalaHome: React.FC = () => {
  const {
    catalog,
    catalogStatus,
    reloadCatalog,
    lang,
    t,
    setCommandOpen,
    setActiveFieldModal,
  } = useApp();

  const [query, setQuery] = useState('');

  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const Chevron = lang === 'ar' ? ChevronLeft : ChevronRight;

  const institutionCount = catalog?.meta.institutionCount ?? 133;
  const programCount = catalog?.meta.sourcedMajorEntryCount ?? 3524;
  const mapCount = catalog?.meta.profilesWithGps ?? 111;

  const categoryRows = useMemo(() => {
    const kindCounts = catalog?.meta.kindCounts;
    const rows = INSTITUTION_CATEGORIES.map((cat) => ({
      ...cat,
      count: kindCounts ? (kindCounts[cat.kindEn] ?? 0) : cat.fallbackCount,
    }));
    const maxCount = Math.max(1, ...rows.map((r) => r.count));
    return rows.map((r) => ({
      ...r,
      ratio: Math.max(8, Math.round((r.count / maxCount) * 100)),
    }));
  }, [catalog]);

  // Curate 3 diverse high-coverage starting profiles with real campus photos
  const curatedUniversities = useMemo<UniversitySummary[]>(() => {
    const list = catalog?.universities || [];
    if (list.length === 0) return [];

    const ranked = [...list].sort((a, b) => {
      if (b.coverage.complete !== a.coverage.complete) {
        return b.coverage.complete - a.coverage.complete;
      }
      const photoDiff = Number(Boolean(b.photo)) - Number(Boolean(a.photo));
      if (photoDiff !== 0) return photoDiff;
      if (b.verifiedProgramCount !== a.verifiedProgramCount) {
        return b.verifiedProgramCount - a.verifiedProgramCount;
      }
      return b.catalogProgramCount - a.catalogProgramCount;
    });

    const picked: UniversitySummary[] = [];
    const seenKinds = new Set<string>();
    for (const u of ranked) {
      if (picked.length === 3) break;
      if (!seenKinds.has(u.kindEn)) {
        picked.push(u);
        seenKinds.add(u.kindEn);
      }
    }
    if (picked.length < 3) {
      for (const u of ranked) {
        if (picked.length === 3) break;
        if (!picked.some((p) => p.id === u.id)) {
          picked.push(u);
        }
      }
    }
    return picked;
  }, [catalog]);

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setCommandOpen(true);
      return;
    }

    const norm = normalizeSearchText(trimmed);
    const universities = catalog?.universities || [];

    // Direct jump when query matches a specific university name, id, or acronym
    const exactUni = universities.find(
      (u) =>
        normalizeSearchText(u.id) === norm ||
        normalizeSearchText(u.nameAr) === norm ||
        normalizeSearchText(u.nameEn) === norm ||
        u.aliases.some((alias) => normalizeSearchText(alias) === norm),
    );
    if (exactUni) {
      navigateTo(`#university/${encodeURIComponent(exactUni.id)}`);
      return;
    }

    // If query targets a study field or majors/programs, open full program search;
    // if it only matches universities with no published catalog programs yet, open Universities directory
    const matchesField = STUDY_FIELDS.some((f) =>
      normalizeSearchText(`${f.ar} ${f.en} ${f.shortAr} ${f.shortEn} ${f.descAr} ${f.descEn}`).includes(norm),
    );
    if (!matchesField && universities.length > 0) {
      const matchedUnis = universities.filter((u) =>
        normalizeSearchText(
          `${u.id} ${u.nameAr} ${u.nameEn} ${u.aliases.join(' ')} ${u.cityAr} ${u.cityEn} ${u.governorateAr} ${u.governorateEn}`,
        ).includes(norm),
      );
      if (matchedUnis.length > 0 && matchedUnis.every((u) => u.catalogProgramCount === 0)) {
        navigateTo(`#universities?q=${encodeURIComponent(trimmed)}`);
        return;
      }
    }

    navigateTo(`#majors?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="bawsala-home">
      <div className="wrap">
        {/* Centered Calm Spotlight */}
        <section className="bawsala-spotlight" aria-labelledby="bawsala-hero-heading">
          <h1 id="bawsala-hero-heading" className="bawsala-headline">
            {t(
              'كل جامعات مصر وبرامجها في مكان واحد هادئ.',
              'Every Egyptian university & program, in one calm place.',
            )}
          </h1>

          <p className="bawsala-lead tabular">
            <span>{t(`${formatNumber(institutionCount, lang)} جامعة`, `${formatNumber(institutionCount, lang)} universities`)}</span>
            <span className="bawsala-lead-sep" aria-hidden="true">·</span>
            <span>{t(`${formatNumber(programCount, lang)} برنامجًا`, `${formatNumber(programCount, lang)} programs`)}</span>
            <span className="bawsala-lead-sep" aria-hidden="true">·</span>
            <span>{t(`${formatNumber(mapCount, lang)} خريطة حرم`, `${formatNumber(mapCount, lang)} campus maps`)}</span>
          </p>

          <form className="bawsala-search-form" role="search" onSubmit={handleSearchSubmit}>
            <div className="bawsala-search-field">
              <label htmlFor="bawsala-spotlight-search" className="sr-only">
                {t('ابحث عن جامعة أو برنامج أو محافظة', 'Search for a university, program, or governorate')}
              </label>
              <Search size={18} strokeWidth={1.8} className="bawsala-search-icon" aria-hidden="true" />
              <input
                id="bawsala-spotlight-search"
                type="search"
                className="bawsala-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  'ابحث عن جامعة، تخصص، أو محافظة…',
                  'Search a university, major, or governorate…',
                )}
              />
            </div>

            <button
              type="button"
              className="bawsala-kbd-btn"
              onClick={() => setCommandOpen(true)}
              aria-label={t('افتح البحث السريع بالاختصار Ctrl+K', 'Open quick search with Ctrl+K')}
              title={t('بحث سريع فوري (Ctrl+K)', 'Instant quick search (Ctrl+K)')}
            >
              <span>Ctrl K</span>
            </button>

            <button type="submit" className="bawsala-search-submit">
              <span>{t('ابحث', 'Search')}</span>
            </button>
          </form>

          <div className="bawsala-samples" aria-label={t('أمثلة بحث سريعة', 'Quick sample searches')}>
            <span className="bawsala-samples-label">{t('جرّب:', 'Try:')}</span>
            {SAMPLE_SEARCHES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                className="bawsala-sample-chip"
                onClick={() => navigateTo(lang === 'ar' ? sample.hrefAr : sample.hrefEn)}
              >
                {t(sample.labelAr, sample.labelEn)}
              </button>
            ))}
          </div>

          <nav className="bawsala-shortcuts" aria-label={t('اختصارات سريعة', 'Quick shortcuts')}>
            <a href="#finder" className="bawsala-shortcut">
              <SlidersHorizontal size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>{t('دليل الاختيار بالميزانية', 'Budget finder')}</span>
            </a>
            <a href="#map" className="bawsala-shortcut">
              <MapPin size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>{t('خريطة الجامعات', 'Campus map')}</span>
            </a>
            <a href="#compare" className="bawsala-shortcut">
              <GitCompareArrows size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>{t('قارن اختياراتك', 'Compare choices')}</span>
            </a>
            <a href="#programs" className="bawsala-shortcut">
              <FileCheck2 size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>{t('سجلات الرسوم الموثقة', 'Verified fee records')}</span>
            </a>
          </nav>
        </section>

        <hr className="bawsala-divider" />

        {/* Browse by Study Field — 5x2 Desktop / 2x5 Mobile */}
        <section className="bawsala-section" aria-labelledby="bawsala-fields-heading">
          <div className="bawsala-section-head">
            <div>
              <h2 id="bawsala-fields-heading">{t('تصفّح حسب المجال الدراسي', 'Browse by study field')}</h2>
              <p>
                {t(
                  'افتح أي مجال لنظرة واضحة على المواد وطبيعة الدراسة والبرامج المتاحة.',
                  'Open any field for a calm overview of subjects, study demands, and available programs.',
                )}
              </p>
            </div>
            <a href="#majors" className="bawsala-more-link">
              <span>{t('كل البرامج', 'All programs')}</span>
              <Arrow size={15} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </div>

          <div className="bawsala-fields-grid">
            {STUDY_FIELDS.map((field) => (
              <button
                key={field.id}
                type="button"
                className="bawsala-field-item"
                onClick={() => setActiveFieldModal(field.id)}
                aria-label={t(field.ar, field.en)}
              >
                <span className="bawsala-field-icon">{renderFieldIcon(field.id)}</span>
                <span className="bawsala-field-copy">
                  <span className="bawsala-field-title">{t(field.shortAr, field.shortEn)}</span>
                  <span className="bawsala-field-sub">{t(field.descAr, field.descEn)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <hr className="bawsala-divider" />

        {/* Explore by Institution Category — Clean Tabular Horizontal List */}
        <section className="bawsala-section" aria-labelledby="bawsala-categories-heading">
          <div className="bawsala-section-head">
            <div>
              <h2 id="bawsala-categories-heading">{t('استكشف حسب نوع المؤسسة', 'Explore by institution category')}</h2>
              <p>
                {t(
                  'توزيع الجامعات المصرية المعتمدة وفق قوائم المجلس الأعلى للجامعات.',
                  'Official Supreme Council of Universities categories across Egypt.',
                )}
              </p>
            </div>
            <a href="#universities" className="bawsala-more-link">
              <span>{t(`جميع الجامعات (${formatNumber(institutionCount, lang)})`, `All ${formatNumber(institutionCount, lang)} universities`)}</span>
              <Arrow size={15} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </div>

          <div className="bawsala-cat-list" role="list">
            {categoryRows.map((cat) => (
              <a
                key={cat.kindEn}
                role="listitem"
                href={`#universities?kind=${encodeURIComponent(cat.kindEn)}`}
                className="bawsala-cat-row"
              >
                <span className="bawsala-cat-main">
                  <span className="bawsala-cat-name">{t(cat.labelAr, cat.labelEn)}</span>
                  <span className="bawsala-cat-hint">{t(cat.hintAr, cat.hintEn)}</span>
                </span>
                <span className="bawsala-cat-metric">
                  <span className="bawsala-cat-bar" aria-hidden="true">
                    <span className="bawsala-cat-bar-fill" style={{ width: `${cat.ratio}%` }} />
                  </span>
                  <span className="bawsala-cat-count tabular">{formatNumber(cat.count, lang)}</span>
                  <Chevron size={15} strokeWidth={1.8} className="bawsala-cat-arrow" aria-hidden="true" />
                </span>
              </a>
            ))}
          </div>
        </section>

        <hr className="bawsala-divider" />

        {/* Curated Starting Profiles */}
        <section className="bawsala-section" aria-labelledby="bawsala-curated-heading">
          <div className="bawsala-section-head">
            <div>
              <h2 id="bawsala-curated-heading">{t('ملفات جامعية للبدء منها', 'Curated starting profiles')}</h2>
              <p>
                {t(
                  'أمثلة ذات تغطية مرتفعة للبرامج والرسوم والموقع لاستعراض شكل ملف الجامعة.',
                  'High-coverage university profiles with verified fees, program lists, and campus maps.',
                )}
              </p>
            </div>
            <a href="#universities" className="bawsala-more-link">
              <span>{t('تصفّح كل الجامعات', 'Browse all universities')}</span>
              <Arrow size={15} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </div>

          {catalogStatus === 'loading' ? (
            <div className="card-grid" aria-busy="true">
              <div className="skeleton" style={{ height: '350px' }} />
              <div className="skeleton" style={{ height: '350px' }} />
              <div className="skeleton" style={{ height: '350px' }} />
            </div>
          ) : catalogStatus === 'error' ? (
            <div className="empty-state" role="alert">
              <AlertTriangle size={28} strokeWidth={1.75} aria-hidden="true" />
              <h3>{t('تعذر تحميل ملفات الجامعات', 'Could not load university profiles')}</h3>
              <p>
                {t(
                  'أعد المحاولة لتحميل الفهرس الكامل للجامعات المصرية.',
                  'Retry to load the complete Egyptian university index.',
                )}
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={reloadCatalog}>
                <RotateCcw size={15} strokeWidth={1.8} aria-hidden="true" />
                <span>{t('إعادة المحاولة', 'Retry')}</span>
              </button>
            </div>
          ) : (
            <div className="card-grid">
              {curatedUniversities.map((u) => (
                <UniversityCard key={u.id} university={u} />
              ))}
            </div>
          )}

          <div className="bawsala-all-cta">
            <a href="#universities" className="btn btn-secondary">
              <span>
                {t(
                  `عرض جميع الجامعات (${formatNumber(institutionCount, lang)})`,
                  `View all ${formatNumber(institutionCount, lang)} universities`,
                )}
              </span>
              <Arrow size={15} strokeWidth={1.8} aria-hidden="true" />
            </a>
          </div>
        </section>
      </div>
    </div>
  );
};

export default BawsalaHome;
