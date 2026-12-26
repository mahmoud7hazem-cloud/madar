import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Info,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { STUDY_FIELDS } from '../lib/studyFields';
import { formatNumber } from '../lib/text';
import { FieldArtwork } from '../components/FieldArtwork';
import type { StudyFieldGuide, StudyFieldId } from '../types/catalog';

const InterestsPage: React.FC = () => {
  const {
    catalog,
    catalogPrograms,
    catalogProgramsStatus,
    ensureCatalogPrograms,
    lang,
    t,
    setActiveFieldModal,
  } = useApp();

  const [selectedIds, setSelectedIds] = useState<StudyFieldId[]>([]);
  const [showMatches, setShowMatches] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!catalogPrograms) {
      void ensureCatalogPrograms();
    }
  }, [catalogPrograms, ensureCatalogPrograms]);

  const fieldCounts = useMemo<Record<StudyFieldId, number>>(() => {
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
    for (const p of catalog?.researchedPrograms || []) {
      counts[p.fieldId] = (counts[p.fieldId] || 0) + 1;
    }
    for (const entry of catalogPrograms || []) {
      counts[entry.fieldId] = (counts[entry.fieldId] || 0) + 1;
    }
    return counts;
  }, [catalog, catalogPrograms]);

  const toggleInterest = (id: StudyFieldId) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const matchedFields = useMemo<StudyFieldGuide[]>(() => {
    const set = new Set(selectedIds);
    return STUDY_FIELDS.filter((f) => set.has(f.id));
  }, [selectedIds]);

  const handleExplore = () => {
    if (selectedIds.length === 0) return;
    setShowMatches(true);
    window.requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleReset = () => {
    setSelectedIds([]);
    setShowMatches(false);
  };

  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="wrap">
      <header className="page-header">
        <nav className="breadcrumbs" aria-label={t('مسار التنقل', 'Breadcrumb')}>
          <a href="#home">{t('الرئيسية', 'Home')}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{t('ابدأ من اهتماماتك', 'Explore by interest')}</span>
        </nav>
        <h1>{t('لسه مش متأكد من التخصص؟ ابدأ من اهتماماتك', 'Not sure about a major yet? Start with what interests you')}</h1>
        <p>
          {t(
            'اختر موضوعًا أو أكثر مما يشد انتباهك أو تستمتع بتعلّمه، وسنربطك بالمجالات الدراسية القريبة منه مع عدد البرامج الحقيقية المتاحة في الدليل.',
            'Pick one or more themes you genuinely enjoy exploring, and we will map them to relevant study fields with real program counts from the directory.',
          )}
        </p>
      </header>

      <section aria-labelledby="interest-picker-heading">
        <div className="section-head" style={{ marginBottom: '12px' }}>
          <div>
            <h2 id="interest-picker-heading">{t('ما الذي يثير فضولك؟', 'What sparks your curiosity?')}</h2>
            <p>
              {t(
                'يمكنك اختيار أكثر من اهتمام — اضغط على أي بطاقة لتحديدها أو إلغاء تحديدها.',
                'Select as many as fit — press any card to toggle your selection.',
              )}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge-lime tabular">
              {t(`${formatNumber(selectedIds.length, lang)} محدد`, `${selectedIds.length} selected`)}
            </span>
            {selectedIds.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleReset}>
                <RotateCcw size={14} strokeWidth={1.75} />
                <span>{t('إعادة التحديد', 'Clear')}</span>
              </button>
            )}
          </div>
        </div>

        <div className="interest-grid" role="group" aria-label={t('إشارات الاهتمام الدراسي', 'Study interest signals')}>
          {STUDY_FIELDS.map((field) => {
            const isSelected = selectedIds.includes(field.id);
            const count = fieldCounts[field.id];
            return (
              <button
                key={field.id}
                type="button"
                className={`interest-card ${isSelected ? 'selected' : ''}`}
                aria-pressed={isSelected}
                onClick={() => toggleInterest(field.id)}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                  <span>{t(field.interestAr, field.interestEn)}</span>
                  <span
                    style={{
                      fontSize: '12.5px',
                      fontWeight: 500,
                      opacity: isSelected ? 0.9 : 0.78,
                    }}
                  >
                    {t(field.ar, field.en)} ·{' '}
                    <span className="tabular">
                      {catalogPrograms
                        ? t(`${formatNumber(count, lang)} برنامج`, `${formatNumber(count, lang)} programs`)
                        : catalogProgramsStatus === 'loading'
                          ? t('جارٍ حساب البرامج…', 'Counting programs…')
                          : t(`${formatNumber(count, lang)} موثق`, `${count} verified`)}
                    </span>
                  </span>
                </div>
                <span
                  aria-hidden="true"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    border: '1.5px solid currentColor',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                    background: isSelected ? 'var(--ink-primary)' : 'transparent',
                    color: isSelected ? 'var(--accent-lime)' : 'var(--ink-muted)',
                  }}
                >
                  {isSelected ? <Check size={15} strokeWidth={2.2} /> : <Sparkles size={14} strokeWidth={1.75} />}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '8px' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={selectedIds.length === 0}
            onClick={handleExplore}
          >
            <Compass size={17} strokeWidth={1.75} />
            <span>{t('استكشف المجالات المطابقة', 'Explore matching fields')}</span>
            <DirArrow size={16} strokeWidth={1.75} />
          </button>

          {selectedIds.length === 0 && (
            <span style={{ fontSize: '13.5px', color: 'var(--ink-muted)' }}>
              {t('اختر اهتمامًا واحدًا على الأقل للمتابعة.', 'Choose at least one interest to see matching fields.')}
            </span>
          )}
        </div>
      </section>

      {showMatches && matchedFields.length > 0 && (
        <section ref={resultsRef} className="section-block" aria-labelledby="matched-fields-heading">
          <div className="section-head">
            <div>
              <h2 id="matched-fields-heading">
                {t('المجالات الأقرب لاهتماماتك', 'Fields matching your interests')}{' '}
                <span className="badge badge-lime tabular">{matchedFields.length}</span>
              </h2>
              <p>
                {t(
                  'اقرأ لمحة عن كل مجال أو انتقل مباشرة لتصفّح برامجه وجامعاته في مصر.',
                  'Read why each field connects to your interests, open its full guide, or jump directly to its programs.',
                )}
              </p>
            </div>
          </div>

          <div className="card-grid">
            {matchedFields.map((field) => {
              const count = fieldCounts[field.id];
              return (
                <article
                  key={field.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-surface)',
                    overflow: 'hidden',
                  }}
                >
                  <div className="field-art" data-tone={field.tone}>
                    <FieldArtwork field={field.id} />
                  </div>

                  <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '17px' }}>{t(field.ar, field.en)}</h3>
                      <span className="badge tabular">
                        {t(`${formatNumber(count, lang)} برنامج`, `${formatNumber(count, lang)} programs`)}
                      </span>
                    </div>

                    <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink-primary)' }}>
                      {t(field.interestWhyAr, field.interestWhyEn)}
                    </p>

                    <p style={{ fontSize: '13.5px', color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
                      {t(field.descAr, field.descEn)}
                    </p>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {(lang === 'ar' ? field.subjectsAr : field.subjectsEn).slice(0, 3).map((subj) => (
                        <span key={subj} className="badge" style={{ fontWeight: 500 }}>
                          {subj}
                        </span>
                      ))}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 'auto', paddingTop: '10px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setActiveFieldModal(field.id)}
                      >
                        <BookOpen size={15} strokeWidth={1.75} />
                        <span>{t('افتح دليل المجال', 'Open field guide')}</span>
                      </button>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <a
                          href={`#majors?field=${encodeURIComponent(field.id)}`}
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1 }}
                        >
                          <span>{t('تصفّح البرامج', 'Browse programs')}</span>
                          <DirArrow size={14} strokeWidth={1.75} />
                        </a>
                        <a
                          href={`#finder?field=${encodeURIComponent(field.id)}`}
                          className="btn btn-ghost btn-sm"
                          style={{ flex: 1, border: '1px solid var(--border-subtle)' }}
                        >
                          <span>{t('دليل الاختيار', 'Guided finder')}</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <div className="notice-box" style={{ marginTop: '32px' }}>
        <Info size={18} strokeWidth={1.75} />
        <span>
          {t(
            'هذه الأداة نقطة بداية للتفكير والاستكشاف وليست اختبار قدرات أو ضمانًا للقبول. راجع دائمًا شروط الشهادة والتنسيق لكل كلية وجامعة.',
            'This picker is a starting point for exploration — not an aptitude test or admission guarantee. Always verify certificate and admission requirements for each university.',
          )}
        </span>
      </div>
    </div>
  );
};

export default InterestsPage;
