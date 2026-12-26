import React from 'react';
import { Bookmark, Check, ExternalLink, GitCompareArrows, Info } from 'lucide-react';
import type { CatalogProgramEntry } from '../types/catalog';
import { useApp } from '../state/AppContext';
import { formatNumber, formatProgramType, pickText } from '../lib/text';
import { sanitizeHttpUrl } from '../lib/security';
import { STUDY_FIELD_MAP } from '../lib/studyFields';
import { BidiText } from './BidiText';

interface CatalogEntryCardProps {
  entry: CatalogProgramEntry;
  showNoteEditor?: boolean;
}

export const CatalogEntryCard: React.FC<CatalogEntryCardProps> = ({ entry, showNoteEditor = false }) => {
  const {
    lang,
    t,
    universityMap,
    workspace,
    toggleSaveCatalogEntry,
    toggleCompareProgram,
    setActiveCatalogEntryModal,
    setNote,
  } = useApp();

  const u = universityMap.get(entry.universityId);
  const progName = pickText(lang, entry.nameAr, entry.nameEn);
  const facName = pickText(lang, entry.facultyAr, entry.facultyEn);
  const uniLabel = u ? pickText(lang, u.nameAr, u.nameEn) : entry.universityId;
  const field = STUDY_FIELD_MAP[entry.fieldId];
  const isSaved = workspace.savedCatalog.includes(entry.uid);
  const compareKey = `cat:${entry.uid}`;
  const isCompared = workspace.comparedPrograms.includes(compareKey);
  const safeSource = sanitizeHttpUrl(entry.source);
  const noteKey = `cat:${entry.uid}`;

  return (
    <article className="catalog-row">
      <div className="catalog-row-head">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
            <span className="badge">
              {entry.sourceType === 'university-official'
                ? t('قائمة الجامعة الرسمية', 'Official university list')
                : 'Study in Egypt'}
            </span>
            {field && <span className="badge">{t(field.shortAr, field.shortEn)}</span>}
            {entry.type && <span className="badge">{formatProgramType(entry.type, lang)}</span>}
            {entry.availability === 'coming-soon' && (
              <span className="badge badge-warn">{t('قريبًا حسب المصدر', 'Coming soon')}</span>
            )}
          </div>
          <h3>
            <BidiText text={progName} />
          </h3>
        </div>
      </div>

      <div className="catalog-row-meta">
        <a href={`#university/${encodeURIComponent(entry.universityId)}`}>
          <BidiText text={uniLabel} />
        </a>
        {facName && (
          <>
            <span>·</span>
            <BidiText text={facName} />
          </>
        )}
        {u && (
          <>
            <span>·</span>
            <span>{pickText(lang, u.governorateAr, u.governorateEn)}</span>
          </>
        )}
      </div>

      <div className="catalog-row-foot">
        <div style={{ fontSize: '13px' }}>
          {entry.feeUSD != null ? (
            <span className="tabular" style={{ fontWeight: 700 }}>
              USD {formatNumber(entry.feeUSD, lang)}{' '}
              <small style={{ fontWeight: 500, color: 'var(--ink-muted)' }}>
                ({t('فئة الطالب وفترة السداد غير محددتين بالمصدر', 'applicant category & period not stated')})
              </small>
            </span>
          ) : (
            <span style={{ color: 'var(--ink-muted)' }}>
              {t('الرسوم غير مذكورة في هذا المصدر', 'Tuition not listed in this catalog')}
            </span>
          )}
        </div>

        <div className="catalog-row-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setActiveCatalogEntryModal(entry)}
          >
            <Info size={15} />
            <span>{t('تفاصيل', 'Details')}</span>
          </button>
          {safeSource && (
            <a
              href={safeSource}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost btn-sm"
            >
              <span>{t('المصدر', 'Source')}</span>
              <ExternalLink size={14} />
            </a>
          )}
          <button
            type="button"
            className={`btn-icon ${isCompared ? 'selected' : ''}`}
            style={{ minWidth: 38, minHeight: 38 }}
            onClick={() => toggleCompareProgram(compareKey)}
            aria-pressed={isCompared}
            aria-label={t(`قارن ${progName}`, `Compare ${progName}`)}
            title={t('أضف للمقارنة', 'Add to comparison')}
          >
            <GitCompareArrows size={15} />
          </button>
          <button
            type="button"
            className={`btn btn-sm ${isSaved ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => toggleSaveCatalogEntry(entry.uid)}
            aria-pressed={isSaved}
          >
            {isSaved ? <Check size={15} /> : <Bookmark size={15} />}
            <span>{isSaved ? t('محفوظ', 'Saved') : t('احفظ', 'Save')}</span>
          </button>
        </div>
      </div>

      {showNoteEditor && (
        <div className="note-box">
          <label htmlFor={`note-${noteKey}`}>{t('ملاحظتي الشخصية', 'My note')}</label>
          <textarea
            id={`note-${noteKey}`}
            value={workspace.notes[noteKey] || ''}
            onChange={(e) => setNote(noteKey, e.target.value)}
            placeholder={t('أضف ملاحظة للرجوع إليها لاحقًا…', 'Add a note for later…')}
          />
        </div>
      )}
    </article>
  );
};
