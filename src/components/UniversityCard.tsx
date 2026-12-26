import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, Check, GitCompareArrows, GraduationCap, MapPin } from 'lucide-react';
import type { UniversitySummary } from '../types/catalog';
import { useApp } from '../state/AppContext';
import { formatNumber, pickText } from '../lib/text';
import { sanitizeImageUrl } from '../lib/security';
import { BidiText } from './BidiText';

interface UniversityCardProps {
  university: UniversitySummary;
  extraContent?: React.ReactNode;
}

export const UniversityCard: React.FC<UniversityCardProps> = ({ university: u, extraContent }) => {
  const { lang, t, workspace, toggleSaveUniversity, toggleCompareUniversity } = useApp();
  const [photoFailed, setPhotoFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const isSaved = workspace.savedUniversities.includes(u.id);
  const isCompared = workspace.comparedUniversities.includes(u.id);
  const photoUrl = sanitizeImageUrl(u.photo);
  const logoUrl = sanitizeImageUrl(u.institutionLogo);
  const displayName = pickText(lang, u.nameAr, u.nameEn);
  const displayCity = pickText(lang, u.cityAr, u.cityEn);
  const displayGov = pickText(lang, u.governorateAr, u.governorateEn);
  const totalPrograms = u.catalogProgramCount + u.verifiedProgramCount;
  const pct = Math.round((u.coverage.complete / u.coverage.total) * 100);

  return (
    <article className="uni-card">
      <a href={`#university/${encodeURIComponent(u.id)}`} className="uni-card-media">
        {photoUrl && !photoFailed ? (
          <img
            className="campus-img"
            src={photoUrl}
            alt={pickText(lang, u.photoAltAr, u.photoAltEn) || displayName}
            loading="lazy"
            decoding="async"
            onError={() => setPhotoFailed(true)}
          />
        ) : (
          <div className="uni-card-media-fallback">
            <GraduationCap size={30} strokeWidth={1.6} aria-hidden="true" />
            <span style={{ fontSize: '12.5px', opacity: 0.9 }}>
              {t('صورة الحرم غير متاحة في المصدر', 'Campus photo unavailable from source')}
            </span>
          </div>
        )}

        <span className="uni-card-kind">{pickText(lang, u.kindAr, u.kindEn)}</span>

        {logoUrl && !logoFailed && (
          <span className="uni-logo-badge" aria-hidden="true">
            <img
              src={logoUrl}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setLogoFailed(true)}
            />
          </span>
        )}
      </a>

      <div className="uni-card-body">
        <a href={`#university/${encodeURIComponent(u.id)}`} className="uni-card-title">
          <BidiText text={displayName} />
        </a>

        <div className="uni-card-loc">
          <MapPin size={14} strokeWidth={1.8} aria-hidden="true" />
          <span>
            {displayCity}
            {u.cityVerified && displayGov && displayGov !== displayCity ? ` · ${displayGov}` : ''}
          </span>
        </div>

        <div className="uni-card-stats">
          {u.verifiedProgramCount > 0 && (
            <span className="badge badge-ok tabular">
              {t(`${formatNumber(u.verifiedProgramCount, lang)} سجلات رسوم موثقة`, `${u.verifiedProgramCount} verified fee records`)}
            </span>
          )}
          {totalPrograms > 0 ? (
            <span className="badge tabular">
              {t(`${formatNumber(totalPrograms, lang)} برنامج`, `${formatNumber(totalPrograms, lang)} programs`)}
            </span>
          ) : u.facultyCount > 0 ? (
            <span className="badge tabular">
              {t(`${formatNumber(u.facultyCount, lang)} كلية`, `${formatNumber(u.facultyCount, lang)} faculties`)}
            </span>
          ) : (
            <span className="badge">{t('البرامج قيد التحقق', 'Programs pending')}</span>
          )}
          {u.latitude != null && <span className="badge">{t('على الخريطة', 'Mapped')}</span>}
        </div>

        <div className="coverage-meter">
          <div className="coverage-meter-head">
            <span>{t('اكتمال المصادر', 'Source coverage')}</span>
            <strong className="tabular">
              {u.coverage.complete}/{u.coverage.total}
            </strong>
          </div>
          <div className="coverage-track" aria-hidden="true">
            <div className="coverage-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        {extraContent}
      </div>

      <div className="uni-card-actions">
        <a href={`#university/${encodeURIComponent(u.id)}`} className="btn btn-secondary btn-sm btn-profile">
          <span>{t('افتح الملف', 'Open profile')}</span>
          {lang === 'ar' ? <ArrowLeft size={15} /> : <ArrowRight size={15} />}
        </a>
        <button
          type="button"
          className={`btn-icon ${isCompared ? 'selected' : ''}`}
          onClick={() => toggleCompareUniversity(u.id)}
          aria-pressed={isCompared}
          aria-label={t(`قارن ${displayName}`, `Compare ${displayName}`)}
          title={t('أضف للمقارنة', 'Add to comparison')}
        >
          <GitCompareArrows size={17} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          className={`btn-icon ${isSaved ? 'selected' : ''}`}
          onClick={() => toggleSaveUniversity(u.id)}
          aria-pressed={isSaved}
          aria-label={t(`احفظ ${displayName}`, `Save ${displayName}`)}
          title={isSaved ? t('محفوظة في قائمتك', 'Saved to shortlist') : t('احفظ في قائمتك', 'Save to shortlist')}
        >
          {isSaved ? <Check size={17} strokeWidth={2} /> : <Bookmark size={17} strokeWidth={1.8} />}
        </button>
      </div>
    </article>
  );
};
