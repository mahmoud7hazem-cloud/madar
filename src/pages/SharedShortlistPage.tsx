import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  Compass,
  GraduationCap,
  Info,
  RotateCcw,
  Share2,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { parseSharedShortlistParams } from '../lib/export';
import { formatNumber } from '../lib/text';
import { UniversityCard } from '../components/UniversityCard';
import { ProgramCard } from '../components/ProgramCard';
import { CatalogEntryCard } from '../components/CatalogEntryCard';
import type {
  CatalogProgramEntry,
  ResearchedProgram,
  UniversitySummary,
} from '../types/catalog';

const SharedShortlistPage: React.FC = () => {
  const {
    route,
    catalog,
    catalogStatus,
    universityMap,
    programMap,
    catalogPrograms,
    catalogProgramsStatus,
    ensureCatalogPrograms,
    workspace,
    lang,
    t,
    importWorkspace,
    showToast,
  } = useApp();

  const [justSavedAll, setJustSavedAll] = useState(false);

  const parsed = useMemo(
    () => parseSharedShortlistParams(route.query.toString()),
    [route.query],
  );

  const needsCatalog = parsed.catalogUids.length > 0 || parsed.legacyCatalogIds.length > 0;

  useEffect(() => {
    setJustSavedAll(false);
  }, [route.rawHash]);

  useEffect(() => {
    if (needsCatalog && !catalogPrograms) {
      void ensureCatalogPrograms();
    }
  }, [needsCatalog, catalogPrograms, ensureCatalogPrograms]);

  const sharedUniversities = useMemo<UniversitySummary[]>(() => {
    const seen = new Set<string>();
    const list: UniversitySummary[] = [];
    for (const id of parsed.universityIds) {
      if (seen.has(id)) continue;
      const u = universityMap.get(id);
      if (u) {
        seen.add(id);
        list.push(u);
      }
    }
    return list;
  }, [parsed.universityIds, universityMap]);

  const sharedPrograms = useMemo<ResearchedProgram[]>(() => {
    const seen = new Set<string>();
    const list: ResearchedProgram[] = [];
    for (const id of parsed.programIds) {
      if (seen.has(id)) continue;
      const p = programMap.get(id);
      if (p) {
        seen.add(id);
        list.push(p);
      }
    }
    return list;
  }, [parsed.programIds, programMap]);

  const sharedCatalogEntries = useMemo<CatalogProgramEntry[]>(() => {
    if (!catalogPrograms || !needsCatalog) return [];
    const uidSet = new Set(parsed.catalogUids);
    const legacySet = new Set(parsed.legacyCatalogIds);
    const matched: CatalogProgramEntry[] = [];
    const seen = new Set<string>();
    for (const entry of catalogPrograms) {
      if (seen.has(entry.uid)) continue;
      if (uidSet.has(entry.uid) || legacySet.has(entry.legacyId)) {
        seen.add(entry.uid);
        matched.push(entry);
      }
    }
    return matched;
  }, [catalogPrograms, needsCatalog, parsed.catalogUids, parsed.legacyCatalogIds]);

  const totalRequested =
    parsed.universityIds.length +
    parsed.programIds.length +
    parsed.catalogUids.length +
    parsed.legacyCatalogIds.length;

  const totalMatched =
    sharedUniversities.length + sharedPrograms.length + sharedCatalogEntries.length;

  const allAlreadyInShortlist = useMemo(() => {
    if (totalMatched === 0) return false;
    const savedUniSet = new Set(workspace.savedUniversities);
    const savedProgSet = new Set(workspace.savedPrograms);
    const savedCatSet = new Set(workspace.savedCatalog);
    return (
      sharedUniversities.every((u) => savedUniSet.has(u.id)) &&
      sharedPrograms.every((p) => savedProgSet.has(p.id)) &&
      sharedCatalogEntries.every((c) => savedCatSet.has(c.uid))
    );
  }, [
    totalMatched,
    workspace.savedUniversities,
    workspace.savedPrograms,
    workspace.savedCatalog,
    sharedUniversities,
    sharedPrograms,
    sharedCatalogEntries,
  ]);

  const handleSaveAll = () => {
    if (totalMatched === 0) return;
    importWorkspace({
      savedUniversities: sharedUniversities.map((u) => u.id),
      savedPrograms: sharedPrograms.map((p) => p.id),
      savedCatalog: sharedCatalogEntries.map((c) => c.uid),
    });
    setJustSavedAll(true);
    showToast(
      t(
        `تم حفظ كل العناصر (${formatNumber(totalMatched, lang)}) في قائمتك`,
        `Saved all ${formatNumber(totalMatched, lang)} items to your shortlist`,
      ),
    );
  };

  if (catalogStatus === 'loading' && !catalog) {
    return (
      <div className="wrap" style={{ paddingBlock: '40px' }}>
        <div className="skeleton" style={{ height: '42px', width: '48%', marginBottom: '18px' }} />
        <div className="card-grid">
          <div className="skeleton" style={{ height: '240px' }} />
          <div className="skeleton" style={{ height: '240px' }} />
          <div className="skeleton" style={{ height: '240px' }} />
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
          <a href="#shortlist">{t('قائمتي', 'Shortlist')}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{t('قائمة مشاركة', 'Shared shortlist')}</span>
        </nav>
        <h1>{t('قائمة اختيارات مشاركة', 'Shared university shortlist')}</h1>
        <p>
          {t(
            'عرض للقراءة فقط لاختيارات جامعات وبرامج تمت مشاركتها عبر رابط مدار. يمكنك حفظ القائمة بالكامل في قائمتك الشخصية لمتابعة البحث وكتابة ملاحظاتك.',
            'A view-only snapshot of universities and programs shared via a Madar link. Save everything to your own shortlist to continue comparing and add personal notes.',
          )}
        </p>
      </header>

      <div className="notice-box" style={{ marginTop: 0 }}>
        <Info size={18} strokeWidth={1.75} />
        <span>
          {t(
            'روابط المشاركة لا تتضمن أبدًا الملاحظات الشخصية أو قوائم الجاهزية الخاصة بصاحب القائمة.',
            'Shared links never contain the sender’s personal notes or application checklists.',
          )}
        </span>
      </div>

      {totalRequested === 0 ? (
        <div className="empty-state">
          <Share2 size={36} strokeWidth={1.6} />
          <h3>{t('لا توجد عناصر في رابط المشاركة هذا', 'This shared link contains no items')}</h3>
          <p>
            {t(
              'تأكّد من نسخ رابط المشاركة كاملًا، أو ابدأ ببناء قائمتك الخاصة من دليل الجامعات والبرامج.',
              'Check that the full share link was copied, or start building your own shortlist from the directory.',
            )}
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '6px' }}>
            <a href="#universities" className="btn btn-primary">
              <GraduationCap size={16} strokeWidth={1.75} />
              <span>{t('تصفّح الجامعات', 'Browse universities')}</span>
            </a>
            <a href="#finder" className="btn btn-secondary">
              <Compass size={16} strokeWidth={1.75} />
              <span>{t('دليل الاختيار', 'Guided finder')}</span>
            </a>
          </div>
        </div>
      ) : needsCatalog && catalogProgramsStatus === 'loading' && !catalogPrograms ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="skeleton" style={{ height: '64px' }} />
          <div className="card-grid">
            <div className="skeleton" style={{ height: '220px' }} />
            <div className="skeleton" style={{ height: '220px' }} />
            <div className="skeleton" style={{ height: '220px' }} />
          </div>
        </div>
      ) : needsCatalog && catalogProgramsStatus === 'error' && totalMatched === 0 ? (
        <div className="empty-state" role="alert">
          <AlertTriangle size={34} strokeWidth={1.75} />
          <h3>{t('تعذر تحميل دليل البرامج للتحقق من العناصر المشاركة', 'Could not load program catalog for shared entries')}</h3>
          <button type="button" className="btn btn-primary" onClick={() => void ensureCatalogPrograms()}>
            <RotateCcw size={16} strokeWidth={1.75} />
            <span>{t('إعادة المحاولة', 'Retry')}</span>
          </button>
        </div>
      ) : totalMatched === 0 ? (
        <div className="empty-state">
          <Share2 size={36} strokeWidth={1.6} />
          <h3>{t('لم نعثر على عناصر مطابقة في الدليل الحالي', 'No matching items found in the current catalog')}</h3>
          <p>
            {t(
              'قد يكون الرابط غير مكتمل أو يشير إلى معرّفات لم تعد موجودة في النسخة الحالية من الدليل.',
              'The link may be incomplete or reference entries that are no longer in the current catalog version.',
            )}
          </p>
          <a href="#universities" className="btn btn-primary">
            {t('استكشف دليل الجامعات', 'Explore universities')}
          </a>
        </div>
      ) : (
        <>
          <div
            className="filter-panel"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="badge badge-lime tabular">
                {t(`${formatNumber(totalMatched, lang)} عنصر مشارك`, `${formatNumber(totalMatched, lang)} shared items`)}
              </span>
              {sharedUniversities.length > 0 && (
                <span className="badge tabular">
                  {t(`${formatNumber(sharedUniversities.length, lang)} جامعة`, `${sharedUniversities.length} universities`)}
                </span>
              )}
              {sharedPrograms.length > 0 && (
                <span className="badge badge-ok tabular">
                  {t(`${formatNumber(sharedPrograms.length, lang)} برنامج موثق`, `${sharedPrograms.length} verified`)}
                </span>
              )}
              {sharedCatalogEntries.length > 0 && (
                <span className="badge tabular">
                  {t(`${formatNumber(sharedCatalogEntries.length, lang)} سجل دليل`, `${sharedCatalogEntries.length} catalog`)}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSaveAll}
                disabled={allAlreadyInShortlist}
              >
                {allAlreadyInShortlist || justSavedAll ? (
                  <Check size={16} strokeWidth={2} />
                ) : (
                  <Bookmark size={16} strokeWidth={1.75} />
                )}
                <span>
                  {allAlreadyInShortlist
                    ? t('كل العناصر محفوظة في قائمتك', 'All items saved in your shortlist')
                    : t('احفظ الكل في قائمتي', 'Save all to my shortlist')}
                </span>
              </button>

              {(allAlreadyInShortlist || justSavedAll) && (
                <a href="#shortlist" className="btn btn-secondary">
                  {t('افتح قائمتي', 'Open my shortlist')}
                </a>
              )}
            </div>
          </div>

          {sharedUniversities.length > 0 && (
            <section className="section-block" style={{ marginTop: '24px' }}>
              <div className="section-head">
                <h2>
                  {t('الجامعات المشاركة', 'Shared universities')}{' '}
                  <span className="badge tabular">{sharedUniversities.length}</span>
                </h2>
              </div>
              <div className="card-grid">
                {sharedUniversities.map((u) => (
                  <UniversityCard key={u.id} university={u} />
                ))}
              </div>
            </section>
          )}

          {sharedPrograms.length > 0 && (
            <section className="section-block">
              <div className="section-head">
                <h2>
                  {t('البرامج الموثقة المشاركة', 'Shared verified programs')}{' '}
                  <span className="badge badge-ok tabular">{sharedPrograms.length}</span>
                </h2>
              </div>
              <div className="card-grid">
                {sharedPrograms.map((p) => (
                  <ProgramCard key={p.id} program={p} />
                ))}
              </div>
            </section>
          )}

          {sharedCatalogEntries.length > 0 && (
            <section className="section-block">
              <div className="section-head">
                <h2>
                  {t('سجلات دليل البرامج المشاركة', 'Shared catalog listings')}{' '}
                  <span className="badge tabular">{sharedCatalogEntries.length}</span>
                </h2>
              </div>
              <div className="catalog-list">
                {sharedCatalogEntries.map((entry) => (
                  <CatalogEntryCard key={entry.uid} entry={entry} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default SharedShortlistPage;
