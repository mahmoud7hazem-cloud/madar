import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, GraduationCap, MapPin, Search, Sparkles, X } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { normalizeSearchText, pickText } from '../lib/text';
import { STUDY_FIELDS } from '../lib/studyFields';
import { navigateTo } from '../lib/router';
import { trapFocusInContainer } from '../lib/focusTrap';
import { BidiText } from './BidiText';

export const CommandSearch: React.FC = () => {
  const {
    commandOpen,
    setCommandOpen,
    catalog,
    catalogPrograms,
    ensureCatalogPrograms,
    universityMap,
    lang,
    t,
    setActiveFieldModal,
    setActiveCatalogEntryModal,
  } = useApp();

  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!commandOpen) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    setQuery('');
    ensureCatalogPrograms();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setCommandOpen(false);
        return;
      }
      trapFocusInContainer(panelRef.current, e);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      prevFocusRef.current?.focus?.();
    };
  }, [commandOpen, ensureCatalogPrograms, setCommandOpen]);

  const normalized = useMemo(() => normalizeSearchText(deferredQuery), [deferredQuery]);

  const matchedFields = useMemo(() => {
    if (!normalized) return STUDY_FIELDS.slice(0, 4);
    return STUDY_FIELDS.filter((f) =>
      normalizeSearchText(`${f.ar} ${f.en} ${f.descAr} ${f.descEn}`).includes(normalized),
    ).slice(0, 4);
  }, [normalized]);

  const matchedUniversities = useMemo(() => {
    const list = catalog?.universities || [];
    if (!normalized) return list.slice(0, 5);
    return list
      .filter((u) =>
        normalizeSearchText(
          `${u.id} ${u.nameAr} ${u.nameEn} ${u.aliases.join(' ')} ${u.cityAr} ${u.cityEn} ${u.governorateAr} ${u.governorateEn} ${u.kindAr} ${u.kindEn}`,
        ).includes(normalized),
      )
      .slice(0, 7);
  }, [catalog, normalized]);

  const matchedPrograms = useMemo(() => {
    if (!normalized || !catalogPrograms) return [];
    return catalogPrograms
      .filter((p) => {
        const u = universityMap.get(p.universityId);
        return normalizeSearchText(
          `${p.nameAr} ${p.nameEn} ${p.facultyAr} ${p.facultyEn} ${u?.nameAr || ''} ${u?.nameEn || ''}`,
        ).includes(normalized);
      })
      .slice(0, 8);
  }, [catalogPrograms, normalized, universityMap]);

  if (!commandOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) setCommandOpen(false);
      }}
    >
      <div ref={panelRef} className="cmd-panel" role="dialog" aria-modal="true" aria-label={t('بحث سريع في الدليل', 'Quick search')}>
        <div className="cmd-input-row">
          <Search size={18} strokeWidth={1.9} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t('ابحث في الجامعات والبرامج والمجالات', 'Search universities, programs, and study fields')}
            placeholder={t(
              'ابحث عن جامعة (مثل: AUC، القاهرة، العلمين)، برنامج، كلية، أو محافظة…',
              'Search a university (e.g. AUC, Cairo, Alamein), program, faculty, or governorate…',
            )}
          />
          <button
            type="button"
            className="btn-icon"
            style={{ minWidth: 36, minHeight: 36 }}
            onClick={() => setCommandOpen(false)}
            aria-label={t('إغلاق البحث', 'Close search')}
          >
            <X size={16} />
          </button>
        </div>

        <div className="cmd-results">
          {matchedUniversities.length > 0 && (
            <>
              <div className="cmd-group-label">{t('الجامعات', 'Universities')}</div>
              {matchedUniversities.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    setCommandOpen(false);
                    navigateTo(`#university/${encodeURIComponent(u.id)}`);
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <GraduationCap size={16} strokeWidth={1.8} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      <BidiText text={pickText(lang, u.nameAr, u.nameEn)} />
                    </span>
                  </span>
                  <span className="badge" style={{ flexShrink: 0 }}>
                    {pickText(lang, u.governorateAr, u.governorateEn)}
                  </span>
                </button>
              ))}
            </>
          )}

          {matchedPrograms.length > 0 && (
            <>
              <div className="cmd-group-label">{t('البرامج والتخصصات المنشورة', 'Published programs')}</div>
              {matchedPrograms.map((p) => {
                const u = universityMap.get(p.universityId);
                return (
                  <button
                    key={p.uid}
                    type="button"
                    className="cmd-item"
                    onClick={() => {
                      setCommandOpen(false);
                      setActiveCatalogEntryModal(p);
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <BookOpen size={16} strokeWidth={1.8} />
                      <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <strong style={{ fontSize: '14px' }}>
                          <BidiText text={pickText(lang, p.nameAr, p.nameEn)} />
                        </strong>
                        <small style={{ color: 'var(--ink-muted)', fontSize: '12px' }}>
                          {u ? pickText(lang, u.nameAr, u.nameEn) : p.universityId}
                        </small>
                      </span>
                    </span>
                    {p.feeUSD != null && <span className="badge tabular">USD {p.feeUSD.toLocaleString()}</span>}
                  </button>
                );
              })}
            </>
          )}

          {matchedFields.length > 0 && (
            <>
              <div className="cmd-group-label">{t('المجالات الدراسية', 'Study fields')}</div>
              {matchedFields.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    setCommandOpen(false);
                    setActiveFieldModal(f.id);
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Sparkles size={16} strokeWidth={1.8} />
                    <span>{t(f.ar, f.en)}</span>
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>{t('نظرة عامة', 'Field guide')}</span>
                </button>
              ))}
            </>
          )}

          {normalized && matchedUniversities.length === 0 && matchedPrograms.length === 0 && matchedFields.length === 0 && (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--ink-secondary)' }}>
              <p>{t('لا توجد نتائج مطابقة لهذا البحث.', 'No direct matches found.')}</p>
              <button
                type="button"
                className="inline-link"
                style={{ marginTop: '8px' }}
                onClick={() => {
                  setCommandOpen(false);
                  navigateTo(`#majors?q=${encodeURIComponent(query)}`);
                }}
              >
                <MapPin size={14} />
                {t('ابحث في كل دليل البرامج', 'Search full program directory')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
