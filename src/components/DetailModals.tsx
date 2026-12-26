import React, { useEffect, useState } from 'react';
import { Bookmark, Check, ExternalLink, GitCompareArrows, Info } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { Modal } from './Modal';
import { STUDY_FIELD_MAP } from '../lib/studyFields';
import { formatCertificateRoute, formatNumber, formatProgramType, formatTeachingLanguage, pickText } from '../lib/text';
import { formatResearchedFee } from '../lib/pricing';
import { sanitizeHttpUrl } from '../lib/security';
import { navigateTo } from '../lib/router';
import { fetchUniversityDetail } from '../lib/catalogClient';
import { BidiText } from './BidiText';

export const DetailModals: React.FC = () => {
  const {
    lang,
    t,
    universityMap,
    programMap,
    workspace,
    toggleSaveProgram,
    toggleSaveCatalogEntry,
    toggleCompareProgram,
    activeFieldModal,
    setActiveFieldModal,
    activeProgramModal,
    setActiveProgramModal,
    activeCatalogEntryModal,
    setActiveCatalogEntryModal,
  } = useApp();

  const [catalogDesc, setCatalogDesc] = useState<{ ar: string; en: string } | null>(null);
  const [descLoading, setDescLoading] = useState(false);

  useEffect(() => {
    if (!activeCatalogEntryModal) {
      setCatalogDesc(null);
      return;
    }
    if (!activeCatalogEntryModal.hasDescription) {
      setCatalogDesc(null);
      return;
    }
    let alive = true;
    setDescLoading(true);
    fetchUniversityDetail(activeCatalogEntryModal.universityId)
      .then((detail) => {
        if (!alive) return;
        const found = detail.programCatalog?.programs.find((p) => p.uid === activeCatalogEntryModal.uid);
        setCatalogDesc(found ? { ar: found.descriptionAr, en: found.descriptionEn } : null);
      })
      .catch(() => {
        if (alive) setCatalogDesc(null);
      })
      .finally(() => {
        if (alive) setDescLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [activeCatalogEntryModal]);

  const field = activeFieldModal ? STUDY_FIELD_MAP[activeFieldModal] : null;
  const program = activeProgramModal ? programMap.get(activeProgramModal) || null : null;
  const programUni = program ? universityMap.get(program.universityId) : null;
  const catEntry = activeCatalogEntryModal;
  const catUni = catEntry ? universityMap.get(catEntry.universityId) : null;

  return (
    <>
      <Modal open={Boolean(field)} onClose={() => setActiveFieldModal(null)} title={field ? t(field.ar, field.en) : ''}>
        {field && (
          <>
            <p style={{ color: 'var(--ink-secondary)', lineHeight: 1.85 }}>{t(field.introAr, field.introEn)}</p>
            <div>
              <h3 style={{ marginBottom: '8px' }}>{t('موضوعات ومواد قد تدرسها', 'What you might study')}</h3>
              <ul style={{ margin: 0, paddingInlineStart: '22px', color: 'var(--ink-secondary)' }}>
                {(lang === 'ar' ? field.subjectsAr : field.subjectsEn).map((s) => (
                  <li key={s} style={{ marginBottom: '4px' }}>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 style={{ marginBottom: '6px' }}>{t('طبيعة الدراسة', 'What the study involves')}</h3>
              <p style={{ color: 'var(--ink-secondary)' }}>{t(field.demandsAr, field.demandsEn)}</p>
            </div>
            <div>
              <h3 style={{ marginBottom: '6px' }}>{t('مسارات ممكنة بعد التخرج', 'Possible career paths')}</h3>
              <p style={{ color: 'var(--ink-secondary)' }}>{t(field.careersAr, field.careersEn)}</p>
            </div>
            <div className="notice-box" style={{ marginBlock: '4px' }}>
              <Info size={18} />
              <span>
                {t(
                  'هذه نظرة عامة استرشادية؛ المقررات الدقيقة تختلف من جامعة لأخرى ولا تضمن مسارًا وظيفيًا واحدًا.',
                  'General guidance only; curricula vary by university and do not guarantee a single career outcome.',
                )}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const id = field.id;
                  setActiveFieldModal(null);
                  navigateTo(`#majors?field=${encodeURIComponent(id)}`);
                }}
              >
                {t('استكشف كل البرامج في هذا المجال', 'Browse all programs in this field')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  const id = field.id;
                  setActiveFieldModal(null);
                  navigateTo(`#finder?field=${encodeURIComponent(id)}`);
                }}
              >
                {t('افتح دليل الاختيار لهذا المجال', 'Open Guided Finder for this field')}
              </button>
            </div>
          </>
        )}
      </Modal>

      <Modal
        open={Boolean(program)}
        onClose={() => setActiveProgramModal(null)}
        title={program ? pickText(lang, program.nameAr, program.nameEn) : ''}
      >
        {program && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="badge badge-ok">{program.academicYear}</span>
              <button
                type="button"
                className="inline-link"
                onClick={() => {
                  const uid = program.universityId;
                  setActiveProgramModal(null);
                  navigateTo(`#university/${encodeURIComponent(uid)}`);
                }}
              >
                <BidiText text={programUni ? pickText(lang, programUni.nameAr, programUni.nameEn) : program.universityId} />
              </button>
            </div>

            <div className="detail-grid" style={{ marginBlock: '4px' }}>
              <div className="detail-cell">
                <small>{t('المصروفات المنشورة', 'Published tuition')}</small>
                <strong className="tabular">{formatResearchedFee(program, lang)}</strong>
              </div>
              <div className="detail-cell">
                <small>{t('فئة التقديم', 'Applicant route')}</small>
                <strong>{formatCertificateRoute(program.certificateRoute, lang)}</strong>
              </div>
              <div className="detail-cell">
                <small>{t('لغة الدراسة', 'Teaching language')}</small>
                <strong>{formatTeachingLanguage(program.language, lang)}</strong>
              </div>
              <div className="detail-cell">
                <small>{t('الموقع', 'Location')}</small>
                <strong>{pickText(lang, program.cityAr, program.cityEn)}</strong>
              </div>
            </div>

            {program.admission && (
              <div>
                <h3 style={{ marginBottom: '6px' }}>{t('القبول والشروط المنشورة', 'Published admissions notes')}</h3>
                <p style={{ color: 'var(--ink-secondary)' }}>{pickText(lang, program.admission.labelAr, program.admission.labelEn)}</p>
              </div>
            )}

            {program.admissionScores.length > 0 && (
              <div>
                <h3 style={{ marginBottom: '6px' }}>{t('الحد الأدنى لاختبارات اللغة المنشور', 'Published English test minimums')}</h3>
                <p className="tabular" style={{ color: 'var(--ink-secondary)' }}>
                  {program.admissionScores.map((s) => `${s.name}: ${s.minimum}`).join(' · ')}
                </p>
              </div>
            )}

            {Object.keys(program.fee?.categoryThresholds || {}).length > 0 && (
              <div className="notice-box warn" style={{ marginBlock: '4px' }}>
                <Info size={18} />
                <div>
                  <strong>{t('درجات فئات المنح (ليست حدود القبول)', 'Scholarship tier thresholds (not admission cutoffs)')}</strong>
                  <div className="tabular" style={{ marginTop: '4px' }}>
                    {Object.entries(program.fee!.categoryThresholds)
                      .map(([k, v]) => `${k}: ${v}%`)
                      .join(' · ')}
                  </div>
                </div>
              </div>
            )}

            {program.additionalCosts.length > 0 && (
              <div>
                <h3 style={{ marginBottom: '6px' }}>{t('رسوم إضافية منشورة', 'Published additional charges')}</h3>
                <ul style={{ margin: 0, paddingInlineStart: '20px', color: 'var(--ink-secondary)' }}>
                  {program.additionalCosts.map((c, idx) => (
                    <li key={idx} style={{ marginBottom: '6px' }}>
                      <strong>{pickText(lang, c.titleAr, c.titleEn)}:</strong> {pickText(lang, c.detailAr, c.detailEn)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '13px' }}>
              {sanitizeHttpUrl(program.source) && (
                <a href={sanitizeHttpUrl(program.source)} target="_blank" rel="noopener noreferrer" className="inline-link">
                  {t('مصدر الرسوم الرسمي', 'Official fee source')} <ExternalLink size={14} />
                </a>
              )}
              {sanitizeHttpUrl(program.admissionsSource) && (
                <a href={sanitizeHttpUrl(program.admissionsSource)} target="_blank" rel="noopener noreferrer" className="inline-link">
                  {t('مصدر القبول الرسمي', 'Official admissions source')} <ExternalLink size={14} />
                </a>
              )}
              <span style={{ color: 'var(--ink-muted)' }}>
                {t('آخر مراجعة:', 'Last checked:')} {program.updated || '—'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', paddingTop: '8px' }}>
              <button type="button" className="btn btn-primary" onClick={() => toggleSaveProgram(program.id)}>
                {workspace.savedPrograms.includes(program.id) ? <Check size={16} /> : <Bookmark size={16} />}
                <span>
                  {workspace.savedPrograms.includes(program.id)
                    ? t('محفوظ في قائمتي', 'Saved to shortlist')
                    : t('احفظ في قائمتي', 'Save to shortlist')}
                </span>
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => toggleCompareProgram(program.id)}>
                <GitCompareArrows size={16} />
                <span>
                  {workspace.comparedPrograms.includes(program.id)
                    ? t('إزالة من المقارنة', 'Remove from compare')
                    : t('أضف للمقارنة', 'Add to compare')}
                </span>
              </button>
            </div>
          </>
        )}
      </Modal>

      <Modal
        open={Boolean(catEntry)}
        onClose={() => setActiveCatalogEntryModal(null)}
        title={catEntry ? pickText(lang, catEntry.nameAr, catEntry.nameEn) : ''}
      >
        {catEntry && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="badge">
                {catEntry.sourceType === 'university-official'
                  ? t('قائمة الجامعة الرسمية', 'Official university catalog')
                  : 'Study in Egypt'}
              </span>
              {catEntry.type && <span className="badge">{formatProgramType(catEntry.type, lang)}</span>}
              <button
                type="button"
                className="inline-link"
                onClick={() => {
                  const uid = catEntry.universityId;
                  setActiveCatalogEntryModal(null);
                  navigateTo(`#university/${encodeURIComponent(uid)}`);
                }}
              >
                <BidiText text={catUni ? pickText(lang, catUni.nameAr, catUni.nameEn) : catEntry.universityId} />
              </button>
            </div>

            <div className="detail-grid" style={{ marginBlock: '4px' }}>
              <div className="detail-cell">
                <small>{t('الكلية', 'Faculty')}</small>
                <strong>
                  <BidiText text={pickText(lang, catEntry.facultyAr, catEntry.facultyEn) || t('غير مذكورة', 'Not stated')} />
                </strong>
              </div>
              <div className="detail-cell">
                <small>{t('حقل الرسوم في المصدر', 'Published source fee field')}</small>
                <strong className="tabular">
                  {catEntry.feeUSD != null
                    ? `USD ${formatNumber(catEntry.feeUSD, lang)}`
                    : t('غير مذكور بالمصدر', 'Not listed in source')}
                </strong>
              </div>
              {catEntry.creditHours && (
                <div className="detail-cell">
                  <small>{t('الساعات المعتمدة', 'Credit hours')}</small>
                  <strong className="tabular">{catEntry.creditHours}</strong>
                </div>
              )}
              {(catEntry.minYears || catEntry.maxYears) && (
                <div className="detail-cell">
                  <small>{t('مدة الدراسة المنشورة', 'Published duration')}</small>
                  <strong className="tabular">
                    {catEntry.minYears}
                    {catEntry.maxYears && catEntry.maxYears !== catEntry.minYears ? `–${catEntry.maxYears}` : ''}{' '}
                    {t('سنوات', 'years')}
                  </strong>
                </div>
              )}
            </div>

            {descLoading && <div className="skeleton" style={{ height: '72px' }} />}
            {!descLoading && catalogDesc && (catalogDesc.ar || catalogDesc.en) && (
              <div>
                <h3 style={{ marginBottom: '6px' }}>{t('وصف البرنامج من المصدر', 'Program overview from source')}</h3>
                <p style={{ color: 'var(--ink-secondary)', whiteSpace: 'pre-line', lineHeight: 1.8 }}>
                  <BidiText text={pickText(lang, catalogDesc.ar, catalogDesc.en)} />
                </p>
              </div>
            )}

            <div className="notice-box" style={{ marginBlock: '4px' }}>
              <Info size={18} />
              <span>
                {catEntry.feeUSD != null
                  ? t(
                      'تظهر القيمة بالدولار كما نشرتها المنصة من دون تحديد فئة الطالب (مصري/وافد) أو فترة السداد. راجع الجامعة قبل الاعتماد عليها.',
                      'This USD figure appears as published without stating applicant category or billing period. Confirm directly with the university.',
                    )
                  : t(
                      'غياب الرسوم في هذه القائمة لا يعني أن البرنامج مجاني. افتح المصدر الرسمي أو ملف الجامعة للتفاصيل.',
                      'A missing fee here does not mean the program is free. Open the official source or university profile.',
                    )}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => toggleSaveCatalogEntry(catEntry.uid)}
              >
                {workspace.savedCatalog.includes(catEntry.uid) ? <Check size={16} /> : <Bookmark size={16} />}
                <span>
                  {workspace.savedCatalog.includes(catEntry.uid) ? t('محفوظ في قائمتي', 'Saved') : t('احفظ في قائمتي', 'Save')}
                </span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => toggleCompareProgram(`cat:${catEntry.uid}`)}
              >
                <GitCompareArrows size={16} />
                <span>
                  {workspace.comparedPrograms.includes(`cat:${catEntry.uid}`)
                    ? t('إزالة من المقارنة', 'Remove from compare')
                    : t('أضف للمقارنة', 'Compare')}
                </span>
              </button>
              {sanitizeHttpUrl(catEntry.source) && (
                <a
                  href={sanitizeHttpUrl(catEntry.source)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                >
                  <span>{t('افتح المصدر الرسمي', 'Open official source')}</span>
                  <ExternalLink size={15} />
                </a>
              )}
            </div>
          </>
        )}
      </Modal>
    </>
  );
};
