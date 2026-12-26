import React from 'react';
import { ArrowLeft, ArrowRight, Bookmark, Check, Clock, GitCompareArrows, Globe, MapPin } from 'lucide-react';
import type { ResearchedProgram } from '../types/catalog';
import { useApp } from '../state/AppContext';
import { formatTeachingLanguage, pickText } from '../lib/text';
import { formatResearchedFee } from '../lib/pricing';
import { STUDY_FIELD_MAP } from '../lib/studyFields';
import { navigateTo } from '../lib/router';
import { BidiText } from './BidiText';

interface ProgramCardProps {
  program: ResearchedProgram;
  showNoteEditor?: boolean;
}

export const ProgramCard: React.FC<ProgramCardProps> = ({ program: p, showNoteEditor = false }) => {
  const {
    lang,
    t,
    universityMap,
    workspace,
    toggleSaveProgram,
    toggleCompareProgram,
    setActiveProgramModal,
    setNote,
  } = useApp();

  const u = universityMap.get(p.universityId);
  const uniLabel = u ? pickText(lang, u.nameAr, u.nameEn) : p.universityId;
  const progLabel = pickText(lang, p.nameAr, p.nameEn);
  const field = STUDY_FIELD_MAP[p.fieldId];
  const isSaved = workspace.savedPrograms.includes(p.id);
  const isCompared = workspace.comparedPrograms.includes(p.id);
  const extraText = p.additionalCosts.length
    ? p.additionalCosts.map((c) => pickText(lang, c.detailAr, c.detailEn)).join(' · ')
    : pickText(lang, p.fee?.extraAr, p.fee?.extraEn);

  return (
    <article className="program-card">
      <div className="program-card-top">
        <span className="badge badge-ok">
          {t(`مصدر رسمي · ${p.academicYear}`, `Official source · ${p.academicYear}`)}
        </span>
        {field && <span className="badge">{t(field.shortAr, field.shortEn)}</span>}
      </div>

      <h3>
        <BidiText text={progLabel} />
      </h3>

      <button
        type="button"
        className="program-uni-btn"
        onClick={() => navigateTo(`#university/${encodeURIComponent(p.universityId)}`)}
      >
        <BidiText text={uniLabel} />
      </button>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '13px', color: 'var(--ink-secondary)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <MapPin size={14} />
          {pickText(lang, p.cityAr, p.cityEn)}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <Globe size={14} />
          {formatTeachingLanguage(p.language, lang)}
        </span>
        {p.years && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Clock size={14} />
            {p.years} {t('سنوات', 'years')}
          </span>
        )}
      </div>

      <div className="program-fee-block">
        <div className="program-fee-label">{t(`الرسوم المنشورة (${p.academicYear})`, `Published tuition (${p.academicYear})`)}</div>
        <div className="program-fee-value tabular">{formatResearchedFee(p, lang)}</div>
        {Object.keys(p.fee?.categoryThresholds || {}).length > 0 && (
          <div style={{ fontSize: '12px', color: 'var(--status-warn-ink)', marginTop: '4px' }}>
            {t('فئات الرسوم والمنح ليست حدًا للقبول.', 'Fee/scholarship tiers are not admission cutoffs.')}
          </div>
        )}
      </div>

      {extraText && (
        <details className="tbn-details" style={{ background: 'var(--bg-canvas)' }}>
          <summary style={{ padding: '10px 12px', fontSize: '13px' }}>
            {t('تكاليف إضافية منشورة', 'Published additional costs')}
          </summary>
          <div className="details-body" style={{ padding: '10px 12px', fontSize: '12.5px', color: 'var(--ink-secondary)' }}>
            {extraText}
          </div>
        </details>
      )}

      {p.admissionScores.length > 0 && (
        <details className="tbn-details" style={{ background: 'var(--bg-canvas)' }}>
          <summary style={{ padding: '10px 12px', fontSize: '13px' }}>
            {t('اختبارات اللغة المنشورة', 'Published English test scores')}
          </summary>
          <div className="details-body" style={{ padding: '10px 12px', fontSize: '12.5px', color: 'var(--ink-secondary)' }}>
            {p.admissionScores.map((s) => `${s.name}: ${s.minimum}`).join(' · ')}
          </div>
        </details>
      )}

      <div style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
        {p.updated
          ? t(`آخر مراجعة للمصدر: ${p.updated}`, `Source checked: ${p.updated}`)
          : t('تاريخ المراجعة غير مسجل', 'Check date not recorded')}
      </div>

      <div className="program-card-actions">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActiveProgramModal(p.id)}>
          <span>{t('تفاصيل البرنامج', 'Program details')}</span>
          {lang === 'ar' ? <ArrowLeft size={15} /> : <ArrowRight size={15} />}
        </button>
        <button
          type="button"
          className={`btn-icon ${isCompared ? 'selected' : ''}`}
          onClick={() => toggleCompareProgram(p.id)}
          aria-pressed={isCompared}
          aria-label={t(`قارن ${progLabel}`, `Compare ${progLabel}`)}
          title={t('أضف للمقارنة', 'Add to comparison')}
        >
          <GitCompareArrows size={17} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          className={`btn-icon ${isSaved ? 'selected' : ''}`}
          onClick={() => toggleSaveProgram(p.id)}
          aria-pressed={isSaved}
          aria-label={t(`احفظ ${progLabel}`, `Save ${progLabel}`)}
          title={isSaved ? t('محفوظ', 'Saved') : t('احفظ في قائمتك', 'Save to shortlist')}
        >
          {isSaved ? <Check size={17} strokeWidth={2} /> : <Bookmark size={17} strokeWidth={1.8} />}
        </button>
      </div>

      {showNoteEditor && (
        <div className="note-box">
          <label htmlFor={`note-${p.id}`}>{t('ملاحظتي الشخصية على هذا البرنامج', 'My personal note on this program')}</label>
          <textarea
            id={`note-${p.id}`}
            value={workspace.notes[p.id] || ''}
            onChange={(e) => setNote(p.id, e.target.value)}
            placeholder={t('ما الذي أعجبك؟ ما الأسئلة التي تريد طرحها على القبول؟', 'What stands out? What questions will you ask admissions?')}
          />
        </div>
      )}
    </article>
  );
};
