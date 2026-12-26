import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Compass,
  Download,
  FileJson,
  FileSpreadsheet,
  GraduationCap,
  Info,
  Printer,
  Share2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import {
  buildShortlistCsv,
  buildShortlistShareHash,
  parseWorkspaceBackup,
  serializeWorkspaceBackup,
  triggerFileDownload,
} from '../lib/export';
import { formatNumber, pickText } from '../lib/text';
import { UniversityCard } from '../components/UniversityCard';
import { ProgramCard } from '../components/ProgramCard';
import { CatalogEntryCard } from '../components/CatalogEntryCard';
import type {
  CatalogProgramEntry,
  ChecklistKey,
  ResearchedProgram,
  UniversitySummary,
} from '../types/catalog';

const CHECKLIST_ITEMS: Array<{ key: ChecklistKey; ar: string; en: string }> = [
  {
    key: 'fees',
    ar: 'تحقّقت من الرسوم الرسمية للعام الحالي',
    en: 'Checked official fees',
  },
  {
    key: 'requirements',
    ar: 'تأكّدت من شروط الشهادة والقبول',
    en: 'Confirmed certificate rules',
  },
  {
    key: 'deadlines',
    ar: 'راجعت مواعيد التقديم والاختبارات',
    en: 'Checked deadlines',
  },
  {
    key: 'campus',
    ar: 'تحقّقت من موقع الحرم والمواصلات',
    en: 'Checked campus / directions',
  },
  {
    key: 'contacted',
    ar: 'تواصلت مع مكتب القبول',
    en: 'Contacted admissions',
  },
];

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

const ShortlistPage: React.FC = () => {
  const {
    catalog,
    catalogStatus,
    universityMap,
    programMap,
    catalogPrograms,
    catalogProgramsStatus,
    ensureCatalogPrograms,
    workspace,
    storageOk,
    lang,
    t,
    setNote,
    toggleChecklist,
    importWorkspace,
    showToast,
    shortlistCount,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState('');

  useEffect(() => {
    if (workspace.savedCatalog.length > 0 && !catalogPrograms) {
      void ensureCatalogPrograms();
    }
  }, [workspace.savedCatalog.length, catalogPrograms, ensureCatalogPrograms]);

  const savedUniversities = useMemo<UniversitySummary[]>(() => {
    return workspace.savedUniversities
      .map((id) => universityMap.get(id))
      .filter((u): u is UniversitySummary => Boolean(u));
  }, [workspace.savedUniversities, universityMap]);

  const savedPrograms = useMemo<ResearchedProgram[]>(() => {
    return workspace.savedPrograms
      .map((id) => programMap.get(id))
      .filter((p): p is ResearchedProgram => Boolean(p));
  }, [workspace.savedPrograms, programMap]);

  const savedCatalogEntries = useMemo<CatalogProgramEntry[]>(() => {
    if (!catalogPrograms || workspace.savedCatalog.length === 0) return [];
    const byUid = new Map<string, CatalogProgramEntry>();
    const byLegacy = new Map<string, CatalogProgramEntry>();
    for (const entry of catalogPrograms) {
      byUid.set(entry.uid, entry);
      if (!byLegacy.has(entry.legacyId)) byLegacy.set(entry.legacyId, entry);
    }
    const resolved: CatalogProgramEntry[] = [];
    const seen = new Set<string>();
    for (const key of workspace.savedCatalog) {
      const found = byUid.get(key) || byLegacy.get(key);
      if (found && !seen.has(found.uid)) {
        seen.add(found.uid);
        resolved.push(found);
      }
    }
    return resolved;
  }, [catalogPrograms, workspace.savedCatalog]);

  const handleShare = async () => {
    if (shortlistCount === 0) return;
    const hash = buildShortlistShareHash({
      universities: workspace.savedUniversities,
      programs: workspace.savedPrograms,
      catalogUids: workspace.savedCatalog,
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t('قائمتي الجامعية على مدار', 'My Madar University Shortlist'),
          text: t(
            'مشاركة اختياراتي من الجامعات والبرامج عبر دليل مدار (لا تشمل الملاحظات الشخصية).',
            'Sharing my shortlisted Egyptian universities and programs from Madar (personal notes excluded).',
          ),
          url: shareUrl,
        });
        showToast(t('تمت مشاركة الرابط (بدون ملاحظاتك الشخصية)', 'Shortlist link shared (personal notes excluded)'));
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(t('تم نسخ رابط المشاركة (بدون ملاحظاتك الشخصية)', 'Share link copied (personal notes excluded)'));
    } catch {
      const tmp = document.createElement('textarea');
      tmp.value = shareUrl;
      tmp.setAttribute('readonly', 'true');
      tmp.style.position = 'fixed';
      tmp.style.opacity = '0';
      document.body.appendChild(tmp);
      tmp.select();
      const copied = document.execCommand('copy');
      tmp.remove();
      showToast(
        copied
          ? t('تم نسخ رابط المشاركة (بدون ملاحظاتك الشخصية)', 'Share link copied (personal notes excluded)')
          : t('تعذر نسخ الرابط تلقائيًا', 'Could not copy link automatically'),
      );
    }
  };

  const handleExportCsv = async () => {
    if (shortlistCount === 0) return;
    let catalogForCsv = savedCatalogEntries;
    if (workspace.savedCatalog.length > 0 && !catalogPrograms) {
      const loaded = await ensureCatalogPrograms();
      const byUid = new Map(loaded.map((e) => [e.uid, e]));
      catalogForCsv = workspace.savedCatalog
        .map((uid) => byUid.get(uid))
        .filter((e): e is CatalogProgramEntry => Boolean(e));
    }
    const csv = buildShortlistCsv({
      lang,
      catalogYear: catalog?.meta.catalogYear || '',
      universities: savedUniversities,
      researchedPrograms: savedPrograms,
      catalogEntries: catalogForCsv,
      universityMap,
      notes: workspace.notes,
    });
    triggerFileDownload(csv, 'madar-shortlist.csv', 'text/csv;charset=utf-8');
    showToast(t('تم تنزيل ملف CSV الآمن لقائمتك', 'Safe CSV shortlist downloaded'));
  };

  const handleExportJson = () => {
    const json = serializeWorkspaceBackup(workspace);
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(json, `madar-backup-${dateStamp}.json`, 'application/json;charset=utf-8');
    showToast(t('تم تنزيل النسخة الاحتياطية (JSON)', 'JSON workspace backup downloaded'));
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_IMPORT_BYTES) {
      const msg = t('حجم الملف كبير جدًا (الحد الأقصى 2 ميجابايت).', 'File is too large (maximum 2 MB).');
      setImportError(msg);
      showToast(msg);
      return;
    }

    try {
      const raw = await file.text();
      const parsed = parseWorkspaceBackup(raw);
      if (!parsed) {
        const msg = t(
          'تعذر قراءة الملف. تأكّد أنه ملف نسخة احتياطية JSON صالح من مدار.',
          'Could not parse file. Make sure it is a valid Madar JSON backup.',
        );
        setImportError(msg);
        showToast(msg);
        return;
      }

      const itemCount =
        (parsed.savedUniversities?.length || 0) +
        (parsed.savedPrograms?.length || 0) +
        (parsed.savedCatalog?.length || 0) +
        (parsed.comparedUniversities?.length || 0) +
        (parsed.comparedPrograms?.length || 0);
      const noteCount = Object.keys(parsed.notes || {}).length;
      const checklistCount = Object.keys(parsed.checklists || {}).length;

      if (itemCount === 0 && noteCount === 0 && checklistCount === 0) {
        const msg = t(
          'الملف صالح لكنه لا يحتوي على عناصر محفوظة أو ملاحظات للاستيراد.',
          'The file is valid JSON but contains no saved items, notes, or checklists to import.',
        );
        setImportError(msg);
        showToast(msg);
        return;
      }

      importWorkspace(parsed);
    } catch {
      const msg = t('حدث خطأ أثناء قراءة الملف المحدد.', 'An error occurred while reading the selected file.');
      setImportError(msg);
      showToast(msg);
    }
  };

  if (catalogStatus === 'loading' && !catalog) {
    return (
      <div className="wrap" style={{ paddingBlock: '40px' }}>
        <div className="skeleton" style={{ height: '42px', width: '44%', marginBottom: '18px' }} />
        <div className="card-grid">
          <div className="skeleton" style={{ height: '260px' }} />
          <div className="skeleton" style={{ height: '260px' }} />
          <div className="skeleton" style={{ height: '260px' }} />
        </div>
      </div>
    );
  }

  return (
    <div className="wrap">
      <header className="page-header">
        <nav className="breadcrumbs" aria-label={t('مسار التنقل', 'Breadcrumb')}>
          <a href="#home">{t('الرئيسية', 'Home')}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{t('قائمتي وملاحظاتي', 'My shortlist & notes')}</span>
        </nav>
        <h1>{t('قائمتي وملاحظاتي', 'My shortlist & notes')}</h1>
        <p>
          {t(
            'مساحتك الشخصية لتنظيم الجامعات والبرامج التي تفكّر فيها، ومتابعة جاهزية التقديم، وكتابة أسئلتك لمكاتب القبول. كل بياناتك محفوظة محليًا على جهازك فقط.',
            'Your personal workspace to organize shortlisted universities and programs, track application readiness, and keep notes for admissions offices. Everything stays locally on your device.',
          )}
        </p>
      </header>

      {!storageOk && (
        <div className="notice-box warn" role="alert">
          <AlertTriangle size={18} strokeWidth={1.75} />
          <span>
            {t(
              'التخزين المحلي في المتصفح غير متاح حاليًا (ربما بسبب التصفح الخاص). استخدم «تصدير نسخة JSON» لحفظ قائمتك وملاحظاتك قبل إغلاق الصفحة.',
              'Browser local storage is currently unavailable (possibly private browsing). Use "Export JSON Backup" to keep your shortlist and notes before closing this tab.',
            )}
          </span>
        </div>
      )}

      {/* Action Toolbar */}
      <div
        className="filter-panel no-print"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <span className="badge badge-lime tabular">
            {t(`${formatNumber(shortlistCount, lang)} عنصر محفوظ`, `${formatNumber(shortlistCount, lang)} saved items`)}
          </span>
          {savedUniversities.length > 0 && (
            <span className="badge tabular">
              {t(`${formatNumber(savedUniversities.length, lang)} جامعة`, `${savedUniversities.length} universities`)}
            </span>
          )}
          {savedPrograms.length > 0 && (
            <span className="badge badge-ok tabular">
              {t(`${formatNumber(savedPrograms.length, lang)} برنامج موثق`, `${savedPrograms.length} verified`)}
            </span>
          )}
          {workspace.savedCatalog.length > 0 && (
            <span className="badge tabular">
              {t(`${formatNumber(workspace.savedCatalog.length, lang)} سجل دليل`, `${workspace.savedCatalog.length} catalog`)}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void handleShare()}
            disabled={shortlistCount === 0}
          >
            <Share2 size={15} strokeWidth={1.75} />
            <span>{t('مشاركة القائمة', 'Share shortlist')}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void handleExportCsv()}
            disabled={shortlistCount === 0}
          >
            <FileSpreadsheet size={15} strokeWidth={1.75} />
            <span>{t('تصدير CSV آمن', 'Export safe CSV')}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleExportJson}
            disabled={shortlistCount === 0 && Object.keys(workspace.notes).length === 0}
          >
            <FileJson size={15} strokeWidth={1.75} />
            <span>{t('تصدير نسخة JSON', 'Export JSON backup')}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} strokeWidth={1.75} />
            <span>{t('استيراد نسخة JSON', 'Import JSON backup')}</span>
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => window.print()}
            disabled={shortlistCount === 0}
          >
            <Printer size={15} strokeWidth={1.75} />
            <span>{t('طباعة / حفظ PDF', 'Print / Save PDF')}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-label={t('استيراد ملف نسخة احتياطية JSON', 'Import JSON workspace backup file')}
            onChange={(e) => void handleImportFile(e)}
          />
        </div>
      </div>

      {importError && (
        <div className="notice-box warn no-print" role="alert">
          <AlertTriangle size={18} strokeWidth={1.75} />
          <span>{importError}</span>
        </div>
      )}

      {shortlistCount > 0 && (
        <div className="notice-box no-print" style={{ marginTop: 0 }}>
          <Info size={18} strokeWidth={1.75} />
          <span>
            {t(
              'رابط «مشاركة القائمة» يشارك أسماء الجامعات والبرامج فقط ولا يتضمن ملاحظاتك الشخصية أو قوائم الجاهزية. لنقل ملاحظاتك لجهاز آخر، استخدم «تصدير نسخة JSON».',
              '"Share shortlist" shares only university and program IDs — your personal notes and checklists are never included. To move notes to another device, use "Export JSON backup".',
            )}
          </span>
        </div>
      )}

      {shortlistCount === 0 ? (
        <div className="empty-state">
          <Bookmark size={38} strokeWidth={1.6} />
          <h3>{t('قائمتك فارغة حاليًا', 'Your shortlist is empty')}</h3>
          <p>
            {t(
              'ابدأ بحفظ الجامعات أو البرامج التي تهمك لتتبع خطوات التقديم وكتابة ملاحظاتك، أو استورد نسخة احتياطية JSON من جهاز آخر.',
              'Start saving universities or programs to track application steps and write notes, or import a JSON backup from another device.',
            )}
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '8px' }}>
            <a href="#finder" className="btn btn-primary">
              <Compass size={16} strokeWidth={1.75} />
              <span>{t('افتح دليل الاختيار', 'Open guided finder')}</span>
            </a>
            <a href="#universities" className="btn btn-secondary">
              <GraduationCap size={16} strokeWidth={1.75} />
              <span>{t('تصفّح الجامعات', 'Browse universities')}</span>
            </a>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Download size={16} strokeWidth={1.75} />
              <span>{t('استيراد نسخة JSON', 'Import JSON backup')}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Section 1: Saved Universities with 5-item Readiness Checklist + Personal Note */}
          {savedUniversities.length > 0 && (
            <section className="section-block" style={{ marginTop: '24px' }}>
              <div className="section-head">
                <div>
                  <h2>
                    {t('الجامعات المحفوظة', 'Saved universities')}{' '}
                    <span className="badge tabular">{savedUniversities.length}</span>
                  </h2>
                  <p>
                    {t(
                      'تابع خطوات التحقق الخمس لكل جامعة وسجّل ملاحظاتك الخاصة.',
                      'Track the 5 application readiness checks for each university and jot down personal notes.',
                    )}
                  </p>
                </div>
              </div>

              <div className="card-grid">
                {savedUniversities.map((u) => {
                  const uniChecks = workspace.checklists[u.id] || {};
                  const completedCount = CHECKLIST_ITEMS.filter((item) => Boolean(uniChecks[item.key])).length;
                  const noteKey = `uni:${u.id}`;
                  const uniName = pickText(lang, u.nameAr, u.nameEn);

                  return (
                    <UniversityCard
                      key={u.id}
                      university={u}
                      extraContent={
                        <>
                          <div className="checklist-box">
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px',
                                marginBottom: '2px',
                              }}
                            >
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  fontSize: '12.5px',
                                  fontWeight: 700,
                                  color: 'var(--ink-primary)',
                                }}
                              >
                                <CheckCircle2 size={14} strokeWidth={1.75} />
                                <span>{t('قائمة جاهزية التقديم', 'Application readiness')}</span>
                              </span>
                              <span
                                className={`badge tabular ${completedCount === CHECKLIST_ITEMS.length ? 'badge-ok' : ''}`}
                              >
                                {completedCount}/{CHECKLIST_ITEMS.length}
                              </span>
                            </div>

                            {CHECKLIST_ITEMS.map((item) => {
                              const checked = Boolean(uniChecks[item.key]);
                              return (
                                <label key={item.key} className="checklist-item">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleChecklist(u.id, item.key)}
                                  />
                                  <span
                                    style={{
                                      textDecoration: checked ? 'line-through' : 'none',
                                      opacity: checked ? 0.72 : 1,
                                    }}
                                  >
                                    {t(item.ar, item.en)}
                                  </span>
                                </label>
                              );
                            })}
                          </div>

                          <div className="note-box">
                            <label htmlFor={`note-uni-${u.id}`}>
                              {t('ملاحظتي الشخصية على الجامعة', 'My personal note on this university')}
                            </label>
                            <textarea
                              id={`note-uni-${u.id}`}
                              aria-label={t(`ملاحظة لـ ${uniName}`, `Personal note for ${uniName}`)}
                              value={workspace.notes[noteKey] || ''}
                              onChange={(e) => setNote(noteKey, e.target.value)}
                              placeholder={t(
                                'مواعيد فتح التقديم، سؤال لمكتب القبول، المواصلات…',
                                'Application windows, questions for admissions, commute notes…',
                              )}
                            />
                          </div>
                        </>
                      }
                    />
                  );
                })}
              </div>
            </section>
          )}

          {/* Section 2: Saved Verified Programs */}
          {savedPrograms.length > 0 && (
            <section className="section-block">
              <div className="section-head">
                <div>
                  <h2>
                    {t('البرامج الموثقة المحفوظة', 'Saved verified programs')}{' '}
                    <span className="badge badge-ok tabular">{savedPrograms.length}</span>
                  </h2>
                  <p>
                    {t(
                      'برامج ذات رسوم وبيانات قبول موثقة من صفحات الجامعات الرسمية.',
                      'Programs with official university-published tuition and admissions records.',
                    )}
                  </p>
                </div>
              </div>

              <div className="card-grid">
                {savedPrograms.map((p) => (
                  <ProgramCard key={p.id} program={p} showNoteEditor />
                ))}
              </div>
            </section>
          )}

          {/* Section 3: Saved Catalog Entries */}
          {workspace.savedCatalog.length > 0 && (
            <section className="section-block">
              <div className="section-head">
                <div>
                  <h2>
                    {t('سجلات دليل البرامج المحفوظة', 'Saved catalog entries')}{' '}
                    <span className="badge tabular">{workspace.savedCatalog.length}</span>
                  </h2>
                  <p>
                    {t(
                      'برامج محفوظة من قوائم الجامعات الرسمية ومنصة Study in Egypt.',
                      'Programs saved from official university listings and Study in Egypt.',
                    )}
                  </p>
                </div>
              </div>

              {catalogProgramsStatus === 'loading' && !catalogPrograms ? (
                <div className="catalog-list">
                  <div className="skeleton" style={{ height: '140px' }} />
                  <div className="skeleton" style={{ height: '140px' }} />
                </div>
              ) : savedCatalogEntries.length > 0 ? (
                <div className="catalog-list">
                  {savedCatalogEntries.map((entry) => (
                    <CatalogEntryCard key={entry.uid} entry={entry} showNoteEditor />
                  ))}
                </div>
              ) : (
                <div className="notice-box">
                  <Sparkles size={18} strokeWidth={1.75} />
                  <span>
                    {t(
                      'تعذر تحميل تفاصيل سجلات الدليل المحفوظة حاليًا. حاول تحديث الصفحة.',
                      'Could not load details for your saved catalog entries right now. Try refreshing.',
                    )}
                  </span>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default ShortlistPage;
