import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Database,
  Download,
  ExternalLink,
  Info,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { formatNumber, pickText } from '../lib/text';
import { sanitizeHttpUrl } from '../lib/security';
import { triggerFileDownload } from '../lib/export';
import { Modal } from '../components/Modal';
import { BidiText } from '../components/BidiText';

type CorrectionIssueType =
  | 'fees'
  | 'admissions'
  | 'programs'
  | 'location'
  | 'website'
  | 'photo'
  | 'other';

const GITHUB_NEW_ISSUE_BASE =
  'https://github.com/mahmoud7hazem-cloud/madar/issues/new';
const STUDY_IN_EGYPT_URL = 'https://study-in-egypt.gov.eg/';

const ISSUE_TYPES: Array<{ value: CorrectionIssueType; ar: string; en: string }> = [
  { value: 'fees', ar: 'رسوم دراسية أو تكاليف إضافية', en: 'Tuition fees or additional costs' },
  { value: 'admissions', ar: 'شروط قبول أو تنسيق أو اختبارات', en: 'Admissions, cutoffs, or tests' },
  { value: 'programs', ar: 'برنامج ناقص أو اسم كلية/تخصص', en: 'Missing program or faculty name' },
  { value: 'location', ar: 'عنوان الحرم أو الإحداثيات على الخريطة', en: 'Campus address or map pin' },
  { value: 'website', ar: 'رابط رسمي أو بيانات تواصل', en: 'Official website or contact info' },
  { value: 'photo', ar: 'صورة الحرم أو شعار الجامعة', en: 'Campus photo or university logo' },
  { value: 'other', ar: 'تصحيح أو ملاحظة أخرى', en: 'Other correction or feedback' },
];

function validateHttpsUrl(raw: string): { ok: boolean; normalized: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, normalized: '' };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { ok: false, normalized: '' };
    }
    return { ok: true, normalized: parsed.toString() };
  } catch {
    return { ok: false, normalized: '' };
  }
}

const DataPolicyPage: React.FC = () => {
  const {
    route,
    catalog,
    catalogStatus,
    reloadCatalog,
    workspace,
    lang,
    t,
    clearAllLocalData,
    showToast,
    shortlistCount,
    compareCount,
  } = useApp();

  const correctionRef = useRef<HTMLElement>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);

  // Correction form state
  const [selectedUniId, setSelectedUniId] = useState('');
  const [issueType, setIssueType] = useState<CorrectionIssueType>('fees');
  const [programOrField, setProgramOrField] = useState('');
  const [details, setDetails] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const sortedUniversities = useMemo(() => {
    return [...(catalog?.universities || [])].sort((a, b) =>
      pickText(lang, a.nameAr, a.nameEn).localeCompare(
        pickText(lang, b.nameAr, b.nameEn),
        lang === 'ar' ? 'ar' : 'en',
      ),
    );
  }, [catalog, lang]);

  // Pre-select university from query string & scroll into view when section=correction
  useEffect(() => {
    const qUni = route.query.get('university') || route.query.get('uni');
    if (qUni && catalog?.universities.some((u) => u.id === qUni)) {
      setSelectedUniId(qUni);
    }
    if (route.query.get('section') === 'correction') {
      window.requestAnimationFrame(() => {
        correctionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [route.query, catalog]);

  const meta = catalog?.meta;
  const directorySources = catalog?.directorySources || [];
  const safeRegistryUrl = sanitizeHttpUrl(meta?.registrySource);
  const safeStudyInEgyptUrl = sanitizeHttpUrl(STUDY_IN_EGYPT_URL);

  const selectedUniversity = useMemo(
    () => (catalog?.universities || []).find((u) => u.id === selectedUniId) || null,
    [catalog, selectedUniId],
  );

  const validateAndBuildCorrection = () => {
    setFormError('');
    setFormSuccess('');

    const cleanDetails = details.trim();
    if (cleanDetails.length < 10) {
      setFormError(
        t(
          'يرجى كتابة تفاصيل التصحيح بوضوح (10 أحرف على الأقل) حتى نتمكن من مراجعته.',
          'Please describe the correction clearly (at least 10 characters) so it can be verified.',
        ),
      );
      return null;
    }

    const urlCheck = validateHttpsUrl(sourceUrl);
    if (!urlCheck.ok) {
      setFormError(
        t(
          'رابط المصدر الرسمي اختياري، لكن عند إدخاله يجب أن يكون رابطًا صالحًا يبدأ بـ https://',
          'The official source URL is optional, but if provided it must be a valid https:// URL.',
        ),
      );
      return null;
    }

    const issueMeta = ISSUE_TYPES.find((it) => it.value === issueType) || ISSUE_TYPES[0]!;
    const uniNameEn = selectedUniversity ? selectedUniversity.nameEn : 'General / Directory-wide';
    const uniNameAr = selectedUniversity ? selectedUniversity.nameAr : 'عام / على مستوى الدليل';
    const cleanField = programOrField.trim();

    const title = `[Data Correction] ${uniNameEn} — ${issueMeta.en}`;
    const bodyLines = [
      '### Madar (مدار) Data Correction Report',
      '',
      `- **Catalog Year:** ${meta?.catalogYear || 'N/A'}`,
      `- **University:** ${uniNameEn} (${uniNameAr})${selectedUniversity ? ` \`[${selectedUniversity.id}]\`` : ''}`,
      `- **Category:** ${issueMeta.en} (${issueMeta.ar})`,
      cleanField ? `- **Program / Field:** ${cleanField}` : '',
      urlCheck.normalized ? `- **Official Source URL:** ${urlCheck.normalized}` : '- **Official Source URL:** (not provided)',
      '',
      '### Details',
      cleanDetails,
    ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''));

    const markdownBody = bodyLines.join('\n');

    const jsonPayload = {
      schema: 'madar-correction-v1',
      createdAt: new Date().toISOString(),
      catalogYear: meta?.catalogYear || '',
      catalogVersion: catalog?.version || '',
      universityId: selectedUniversity?.id || '',
      universityNameEn: uniNameEn,
      universityNameAr: uniNameAr,
      issueType,
      issueLabelEn: issueMeta.en,
      programOrField: cleanField,
      details: cleanDetails,
      officialSourceUrl: urlCheck.normalized,
    };

    return { title, markdownBody, jsonPayload };
  };

  const handleOpenGitHubIssue = () => {
    const built = validateAndBuildCorrection();
    if (!built) return;
    let bodyParam = built.markdownBody;
    // Prevent HTTP 414 on long Arabic UTF-8 percent-encoded URLs (~8 KB GitHub URL limit)
    if (encodeURIComponent(bodyParam).length > 6000) {
      bodyParam =
        bodyParam.slice(0, 750) +
        '\n\n…(Truncated for URL length — please use "Copy structured report" on Madar and paste the full text here.)';
    }
    const qs = new URLSearchParams({
      title: built.title,
      body: bodyParam,
    });
    const issueUrl = sanitizeHttpUrl(`${GITHUB_NEW_ISSUE_BASE}?${qs.toString()}`);
    if (!issueUrl) return;
    window.open(issueUrl, '_blank', 'noopener,noreferrer');
    const msg = t(
      'تم فتح صفحة بلاغ GitHub في تبويب جديد (تتطلب صلاحية الوصول للمستودع).',
      'Opened a pre-filled GitHub Issue tab (requires repository access).',
    );
    setFormSuccess(msg);
    showToast(msg);
  };

  const handlePrepareSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleCopyReport();
  };

  const handleCopyReport = async () => {
    const built = validateAndBuildCorrection();
    if (!built) return;
    const text = `${built.title}\n\n${built.markdownBody}`;
    try {
      await navigator.clipboard.writeText(text);
      const msg = t('تم نسخ تقرير التصحيح المنظّم', 'Structured correction report copied');
      setFormSuccess(msg);
      showToast(msg);
    } catch {
      const tmp = document.createElement('textarea');
      tmp.value = text;
      tmp.setAttribute('readonly', 'true');
      tmp.style.position = 'fixed';
      tmp.style.opacity = '0';
      document.body.appendChild(tmp);
      tmp.select();
      const ok = document.execCommand('copy');
      tmp.remove();
      const msg = ok
        ? t('تم نسخ تقرير التصحيح المنظّم', 'Structured correction report copied')
        : t('تعذر النسخ التلقائي — يمكنك تنزيل تذكرة JSON بدلاً من ذلك.', 'Could not copy automatically — try downloading the JSON ticket.');
      if (ok) setFormSuccess(msg);
      else setFormError(msg);
      showToast(msg);
    }
  };

  const handleDownloadTicket = () => {
    const built = validateAndBuildCorrection();
    if (!built) return;
    const slug = (selectedUniversity?.id || 'general').replace(/[^a-zA-Z0-9_-]/g, '');
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      JSON.stringify(built.jsonPayload, null, 2),
      `madar-correction-${slug}-${dateStamp}.json`,
      'application/json;charset=utf-8',
    );
    const msg = t('تم تنزيل تذكرة التصحيح بصيغة JSON', 'JSON correction ticket downloaded');
    setFormSuccess(msg);
    showToast(msg);
  };

  const totalListedFromScu = useMemo(
    () => directorySources.reduce((acc, s) => acc + s.listedCount, 0),
    [directorySources],
  );

  const notesCount = Object.values(workspace.notes).filter((v) => v.trim().length > 0).length;

  return (
    <div className="wrap">
      <header className="page-header">
        <nav className="breadcrumbs" aria-label={t('مسار التنقل', 'Breadcrumb')}>
          <a href="#home">{t('الرئيسية', 'Home')}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{t('المصادر والخصوصية والتصحيحات', 'Sources, privacy & corrections')}</span>
        </nav>
        <h1>{t('المصادر، تغطية البيانات، الخصوصية، والتصحيحات', 'Data sources, live coverage, privacy & corrections')}</h1>
        <p>
          {t(
            'شفافية كاملة حول مصدر كل رقم في مدار، وما الذي تم التحقق منه وما يزال قيد الاستكمال، وكيف تبقى بياناتك الشخصية على جهازك، وكيف ترسل تصحيحًا رسميًا.',
            'Full transparency on where every figure in Madar comes from, what is verified vs. partial, how your personal data stays on your device, and how to submit a correction.',
          )}
        </p>
      </header>

      {/* ============================================================
          1. DYNAMIC LIVE COVERAGE DASHBOARD (100% from catalog.meta)
         ============================================================ */}
      <section className="section-block" style={{ marginTop: '12px' }} aria-labelledby="coverage-heading">
        <div className="section-head">
          <div>
            <h2 id="coverage-heading" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <Database size={20} strokeWidth={1.75} />
              <span>{t('لوحة تغطية الدليل المباشرة', 'Live directory coverage')}</span>
            </h2>
            {meta && (
              <p>
                {t(
                  `دليل العام الأكاديمي ${meta.catalogYear}${meta.lastReviewedAt ? ` · آخر مراجعة للبيانات: ${meta.lastReviewedAt}` : ''}`,
                  `Academic year ${meta.catalogYear}${meta.lastReviewedAt ? ` · Last data review: ${meta.lastReviewedAt}` : ''}`,
                )}
              </p>
            )}
          </div>
        </div>

        {catalogStatus === 'loading' && !meta ? (
          <div className="stats-grid">
            <div className="skeleton" style={{ height: '92px' }} />
            <div className="skeleton" style={{ height: '92px' }} />
            <div className="skeleton" style={{ height: '92px' }} />
            <div className="skeleton" style={{ height: '92px' }} />
          </div>
        ) : catalogStatus === 'error' || !meta ? (
          <div className="empty-state">
            <AlertTriangle size={30} strokeWidth={1.75} />
            <h3>{t('تعذر تحميل إحصاءات الدليل', 'Could not load catalog statistics')}</h3>
            <button type="button" className="btn btn-primary" onClick={reloadCatalog}>
              <RotateCcw size={16} strokeWidth={1.75} />
              <span>{t('إعادة المحاولة', 'Retry')}</span>
            </button>
          </div>
        ) : (
          <>
            <div className="stats-grid">
              <div className="stat-card">
                <strong className="tabular">{formatNumber(meta.institutionCount, lang)}</strong>
                <span>{t('مؤسسة جامعية معتمدة في الدليل', 'Accredited institutions indexed')}</span>
              </div>
              <div className="stat-card">
                <strong className="tabular">{formatNumber(meta.sourcedMajorEntryCount, lang)}</strong>
                <span>
                  {t(
                    `سجل برنامج مرتبط بمصدر (${formatNumber(meta.sourcedMajorProfileCount, lang)} جامعة)`,
                    `Source-linked program entries (${formatNumber(meta.sourcedMajorProfileCount, lang)} profiles)`,
                  )}
                </span>
              </div>
              <div className="stat-card">
                <strong className="tabular">{formatNumber(meta.programRecordsCount, lang)}</strong>
                <span>{t('سجل رسوم وقبول موثق بالكامل', 'Verified tuition & admissions records')}</span>
              </div>
              <div className="stat-card">
                <strong className="tabular">{formatNumber(meta.facultyCount, lang)}</strong>
                <span>{t('كلية مفهرسة عبر الجامعات', 'Indexed faculties across profiles')}</span>
              </div>
              <div className="stat-card">
                <strong className="tabular">{formatNumber(meta.profilesWithCampusPhoto, lang)}</strong>
                <span>{t('ملف جامعة بصورة حرم موثقة المصدر', 'Profiles with sourced campus photos')}</span>
              </div>
              <div className="stat-card">
                <strong className="tabular">{formatNumber(meta.profilesWithGps, lang)}</strong>
                <span>
                  {t(
                    `حرم جامعي على الخريطة (${formatNumber(meta.profilesWithSourcedGps, lang)} بمصدر إحداثيات)`,
                    `Mapped campuses (${formatNumber(meta.profilesWithSourcedGps, lang)} source-pinned)`,
                  )}
                </span>
              </div>
              <div className="stat-card">
                <strong className="tabular">{formatNumber(meta.officialUniversityProgramEntries, lang)}</strong>
                <span>
                  {t(
                    `برنامج من مواقع الجامعات الرسمية (${formatNumber(meta.officialUniversityProgramProfiles, lang)} جامعة)`,
                    `Official university-site programs (${formatNumber(meta.officialUniversityProgramProfiles, lang)} profiles)`,
                  )}
                </span>
              </div>
              <div className="stat-card">
                <strong className="tabular">{formatNumber(meta.studyInEgyptProgramCount, lang)}</strong>
                <span>
                  {t(
                    `سجل من Study in Egypt (${formatNumber(meta.studyInEgyptProgramsWithPublishedUSDPrice, lang)} بحقل USD)`,
                    `Study in Egypt listings (${formatNumber(meta.studyInEgyptProgramsWithPublishedUSDPrice, lang)} with USD field)`,
                  )}
                </span>
              </div>
            </div>

            <div className="notice-box" style={{ marginTop: 0 }}>
              <Info size={18} strokeWidth={1.75} />
              <div>
                <strong>{t('ملاحظة التغطية والمنهجية', 'Coverage & methodology note')}</strong>
                <div style={{ marginTop: '4px' }}>
                  {t(
                    'قوائم البرامج مرتبطة بمصادر رسمية وجزئية بطبيعتها؛ تُعرض سجلات منصة Study in Egypt وقوائم الجامعات الرسمية بشكل منفصل، وتُميَّز البيانات غير المتاحة بوضوح دون تخمين أو افتراض مجانية الرسوم.',
                    meta.coverageNote,
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </section>

      {/* ============================================================
          2. COMPLETE PROVENANCE TABLE (ALL 8 SCU SOURCES + MINISTRY + SIE)
         ============================================================ */}
      <section className="section-block" aria-labelledby="provenance-heading">
        <div className="section-head">
          <div>
            <h2 id="provenance-heading">{t('مصادر الاعتماد الرسمية (المجلس الأعلى للجامعات والوزارة)', 'Official accreditation & directory sources')}</h2>
            <p>
              {t(
                'جميع فئات الجامعات المعتمدة مستقاة من قوائم المجلس الأعلى للجامعات المصري (SCU) وسجل الوزارة المحدث ومنصة Study in Egypt.',
                'All accredited university categories trace directly to the Supreme Council of Universities (SCU), the official Ministry registry, and Study in Egypt.',
              )}
            </p>
          </div>
        </div>

        <div className="compare-scroll" style={{ marginBottom: '18px' }}>
          <table className="compare-table" style={{ minWidth: '540px' }}>
            <caption className="sr-only">
              {t('جدول مصادر المجلس الأعلى للجامعات', 'Supreme Council of Universities directory sources')}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t('فئة المؤسسة التعليمية', 'Institution category')}</th>
                <th scope="col" style={{ background: 'var(--bg-subtle)' }}>
                  {t('العدد المدرج في الدليل', 'Listed count')}
                </th>
                <th scope="col" style={{ background: 'var(--bg-subtle)' }}>
                  {t('المصدر الرسمي', 'Official SCU source')}
                </th>
              </tr>
            </thead>
            <tbody>
              {directorySources.map((src) => {
                const safeUrl = sanitizeHttpUrl(src.source);
                return (
                  <tr key={src.category}>
                    <th scope="row" style={{ width: 'auto' }}>
                      {pickText(lang, src.categoryAr, src.category)}
                    </th>
                    <td className="tabular" style={{ fontWeight: 700 }}>
                      {formatNumber(src.listedCount, lang)}
                    </td>
                    <td>
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-link"
                        >
                          <span>{t('قائمة المجلس الأعلى للجامعات (scu.eg)', 'Supreme Council of Universities (scu.eg)')}</span>
                          <ExternalLink size={14} strokeWidth={1.75} />
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
              {directorySources.length > 0 && (
                <tr>
                  <th scope="row">{t('الإجمالي عبر قوائم المجلس الأعلى للجامعات', 'Total across SCU lists')}</th>
                  <td className="tabular" style={{ fontWeight: 800 }}>
                    {formatNumber(totalListedFromScu, lang)}
                  </td>
                  <td style={{ color: 'var(--ink-secondary)' }}>
                    {t(
                      `${formatNumber(directorySources.length, lang)} قوائم رسمية معتمدة`,
                      `${formatNumber(directorySources.length, lang)} official category registries`,
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="detail-grid">
          <div className="detail-cell">
            <small>{t('السجل الرسمي للجامعات المعتمدة', 'Accredited Institutions Registry')}</small>
            <strong>{t('بوابة الهيئة العامة للاستعلامات / وزارة التعليم العالي', 'Ministry of Higher Education / Egypt SIS Registry')}</strong>
            {safeRegistryUrl && (
              <a
                href={safeRegistryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-link"
                style={{ marginTop: '6px' }}
              >
                <span>{t('افتح القائمة المحدثة للجامعات المعتمدة', 'Open accredited institutions registry')}</span>
                <ExternalLink size={14} strokeWidth={1.75} />
              </a>
            )}
          </div>

          <div className="detail-cell">
            <small>{t('منصة ادرس في مصر الرسمية', 'Official national portal')}</small>
            <strong>
              <BidiText text="Study in Egypt (study-in-egypt.gov.eg)" />
            </strong>
            {safeStudyInEgyptUrl && (
              <a
                href={safeStudyInEgyptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-link"
                style={{ marginTop: '6px' }}
              >
                <span>{t('افتح منصة Study in Egypt', 'Open Study in Egypt portal')}</span>
                <ExternalLink size={14} strokeWidth={1.75} />
              </a>
            )}
          </div>
        </div>
      </section>

      {/* ============================================================
          3. ACCURATE PRIVACY POLICY & LOCAL DATA CONTROL
         ============================================================ */}
      <section className="section-block" aria-labelledby="privacy-heading">
        <div className="section-head">
          <div>
            <h2 id="privacy-heading" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={20} strokeWidth={1.75} />
              <span>{t('الخصوصية والبيانات المحلية', 'Privacy & local storage policy')}</span>
            </h2>
            <p>
              {t(
                'يعمل مدار بالكامل داخل متصفحك بدون حسابات مستخدمين، وبدون ملفات تعريف تتبّع أو إعلانات أو خوادم تحفظ اختياراتك.',
                'Madar runs entirely in your browser with no user accounts, no tracking cookies, no ads, and no server storing your choices.',
              )}
            </p>
          </div>
        </div>

        <div className="detail-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))' }}>
          <div className="detail-cell">
            <small>{t('ما الذي يُحفظ على جهازك فقط', 'What stays strictly on your device')}</small>
            <p style={{ fontSize: '13.5px', color: 'var(--ink-secondary)', lineHeight: 1.75 }}>
              {t(
                'الجامعات والبرامج المحفوظة، وعناصر المقارنة، وملاحظاتك الشخصية، وقوائم جاهزية التقديم، واللغة والوضع (فاتح/داكن)، وسعر الصرف التقديري تُحفظ في localStorage بمتصفحك ولا تُرسل لأي خادم. عند مشاركة قائمة عبر الرابط، تُضمَّن معرّفات الجامعات والبرامج فقط دون ملاحظاتك.',
                'Saved universities and programs, comparison selections, personal notes, checklists, language/theme preferences, and your reference exchange rate are saved only in browser localStorage and never uploaded. Shared shortlist URLs include item IDs only and never personal notes.',
              )}
            </p>
          </div>

          <div className="detail-cell">
            <small>{t('المضيفات الخارجية الفعلية المستخدمة فقط', 'Exact external hosts contacted')}</small>
            <ul style={{ margin: '4px 0 0', paddingInlineStart: '20px', fontSize: '13.5px', color: 'var(--ink-secondary)', lineHeight: 1.75 }}>
              <li>
                {t(
                  'مواقع الجامعات الرسمية ومضيفات صور الحرم الجامعي (لعرض صور الحرم وعند فتح الروابط الرسمية).',
                  'Official university websites & campus photo hosts (to load campus photos and when opening official links).',
                )}
              </li>
              <li>
                {t(
                  'المجلس الأعلى للجامعات (scu.eg) — شعارات الجامعات وروابط القوائم المعتمدة.',
                  'Supreme Council of Universities (scu.eg) — institutional logos and accreditation directory links.',
                )}
              </li>
              <li>
                {t(
                  'OpenStreetMap (tile.openstreetmap.org) — تحميل بلاطات الخريطة التفاعلية في صفحة الخريطة وملفات الجامعات.',
                  'OpenStreetMap (tile.openstreetmap.org) — interactive map tiles on Campus Map and University Profile maps.',
                )}
              </li>
              <li>
                {t(
                  'Google Fonts (fonts.googleapis.com / fonts.gstatic.com) — الخطوط العربية واللاتينية الخاصة بالتصاميم الأربعة.',
                  'Google Fonts (fonts.googleapis.com / fonts.gstatic.com) — Arabic and Latin web fonts for the four interface themes.',
                )}
              </li>
              <li>
                {t(
                  'Google Maps — فقط عند ضغطك يدويًا على رابط فتح الاتجاهات أو الموقع على خرائط جوجل.',
                  'Google Maps — ONLY when you explicitly click an external "Open in Google Maps" link.',
                )}
              </li>
            </ul>
            <small style={{ marginTop: '8px', color: 'var(--ink-primary)' }}>
              {t(
                'لا يستخدم مدار أي أدوات تحليلات أو شبكات إعلانية أو ملفات تتبّع خارجية.',
                'Madar uses zero analytics scripts, ad networks, or third-party trackers.',
              )}
            </small>
          </div>
        </div>

        <div
          className="filter-panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            flexWrap: 'wrap',
            marginTop: '16px',
          }}
        >
          <div>
            <strong style={{ display: 'block', fontSize: '15px' }}>
              {t('إدارة بياناتك المحلية', 'Manage your local browser data')}
            </strong>
            <span style={{ fontSize: '13.5px', color: 'var(--ink-secondary)' }}>
              {t(
                `المحفوظ حاليًا: ${formatNumber(shortlistCount, lang)} في قائمتك · ${formatNumber(compareCount, lang)} في المقارنة · ${formatNumber(notesCount, lang)} ملاحظة.`,
                `Currently stored: ${formatNumber(shortlistCount, lang)} shortlisted · ${formatNumber(compareCount, lang)} compared · ${formatNumber(notesCount, lang)} notes.`,
              )}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setClearModalOpen(true)}
          >
            <Trash2 size={16} strokeWidth={1.75} />
            <span>{t('مسح كل بيانات مدار المحلية', 'Clear all local Madar data')}</span>
          </button>
        </div>
      </section>

      {/* ============================================================
          4. WORKING CORRECTION SUBMISSION CHANNEL
         ============================================================ */}
      <section
        id="correctionForm"
        ref={correctionRef}
        className="section-block"
        aria-labelledby="correction-heading"
        style={{ scrollMarginTop: '96px' }}
      >
        <div className="section-head">
          <div>
            <h2 id="correction-heading">{t('أبلغ عن تصحيح أو تحديث في البيانات', 'Report a data correction or update')}</h2>
            <p>
              {t(
                'هل تغيّرت رسوم جامعة للعام الجديد أو لاحظت رابطًا أو موقعًا غير دقيق؟ املأ النموذج وأرسله عبر GitHub Issue مُعبّأ تلقائيًا، أو انسخ التقرير المنظّم، أو نزّل تذكرة JSON.',
                'Spotted updated tuition, a broken official link, or an inaccurate pin? Fill in the details below to open a pre-filled GitHub Issue, copy a structured report, or download a JSON correction ticket.',
              )}
            </p>
          </div>
        </div>

        <form
          onSubmit={handlePrepareSubmit}
          noValidate
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: '22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          <div className="filter-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))' }}>
            <div className="field">
              <label htmlFor="corr-university">{t('الجامعة المعنية', 'University')}</label>
              <select
                id="corr-university"
                value={selectedUniId}
                onChange={(e) => setSelectedUniId(e.target.value)}
              >
                <option value="">
                  {t('عام / غير مرتبط بجامعة واحدة', 'General / not specific to one university')}
                </option>
                {sortedUniversities.map((u) => (
                  <option key={u.id} value={u.id}>
                    {pickText(lang, u.nameAr, u.nameEn)}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="corr-type">{t('نوع التصحيح', 'Correction category')}</label>
              <select
                id="corr-type"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as CorrectionIssueType)}
              >
                {ISSUE_TYPES.map((it) => (
                  <option key={it.value} value={it.value}>
                    {t(it.ar, it.en)}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="corr-program">
                {t('البرنامج أو الحقل (اختياري)', 'Program or field (optional)')}
              </label>
              <input
                id="corr-program"
                type="text"
                value={programOrField}
                onChange={(e) => setProgramOrField(e.target.value)}
                placeholder={t('مثال: هندسة الحاسبات، رسوم 2026–2027', 'e.g. Computer Engineering, 2026–2027 fees')}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="corr-details">
              {t('تفاصيل التصحيح المطلوب *', 'Correction details *')}
            </label>
            <textarea
              id="corr-details"
              rows={4}
              maxLength={2500}
              required
              value={details}
              onChange={(e) => {
                setDetails(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder={t(
                'اذكر المعلومة الحالية غير الدقيقة، والقيمة الصحيحة المنشورة، وأي تفاصيل مساعدة للمراجعة…',
                'Describe what is currently inaccurate, the updated official value, and any context that helps verify it…',
              )}
            />
          </div>

          <div className="field">
            <label htmlFor="corr-source">
              {t('رابط المصدر الرسمي (اختياري — يجب أن يبدأ بـ https://)', 'Official source URL (optional — must start with https://)')}
            </label>
            <input
              id="corr-source"
              type="url"
              dir="ltr"
              value={sourceUrl}
              onChange={(e) => {
                setSourceUrl(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="https://university.edu.eg/admissions/tuition"
            />
            <small>
              {t(
                'نقبل فقط الروابط الرسمية الآمنة (https://) للتحقق من التصحيح قبل تحديث الدليل.',
                'Only secure https:// official source links are accepted to verify corrections.',
              )}
            </small>
          </div>

          {formError && (
            <div className="notice-box warn" role="alert" style={{ marginBlock: 0 }}>
              <AlertTriangle size={18} strokeWidth={1.75} />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div
              className="notice-box"
              role="status"
              style={{
                marginBlock: 0,
                background: 'var(--status-ok-bg)',
                color: 'var(--status-ok-ink)',
                borderColor: 'color-mix(in srgb, var(--status-ok-ink) 25%, transparent)',
              }}
            >
              <CheckCircle2 size={18} strokeWidth={1.75} />
              <span>{formSuccess}</span>
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', paddingTop: '4px' }}>
            <button type="submit" className="btn btn-primary">
              <ClipboardCopy size={16} strokeWidth={1.75} />
              <span>{t('جهّز وانسخ التقرير المنظّم', 'Prepare & copy structured report')}</span>
            </button>

            <button type="button" className="btn btn-secondary" onClick={handleDownloadTicket}>
              <Download size={16} strokeWidth={1.75} />
              <span>{t('تنزيل تذكرة JSON', 'Download JSON ticket')}</span>
            </button>

            <button type="button" className="btn btn-ghost" onClick={handleOpenGitHubIssue}>
              <Send size={16} strokeWidth={1.75} />
              <span>{t('فتح بلاغ GitHub (للمساهمين)', 'Open GitHub Issue (contributors)')}</span>
              <ExternalLink size={14} strokeWidth={1.75} />
            </button>
          </div>
        </form>
      </section>

      {/* Non-blocking custom Modal confirmation for clearing local data */}
      <Modal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        title={t('تأكيد مسح بيانات مدار المحلية', 'Confirm clearing local Madar data')}
      >
        <div className="notice-box warn" style={{ marginBlock: 0 }}>
          <AlertTriangle size={18} strokeWidth={1.75} />
          <span>
            {t(
              'سيؤدي هذا الإجراء إلى مسح كل الجامعات والبرامج المحفوظة، وعناصر المقارنة، وملاحظاتك الشخصية، وقوائم جاهزية التقديم، وإعدادات اللغة والمظهر من هذا المتصفح ولا يمكن التراجع عنه.',
              'This permanently deletes all saved universities and programs, comparison items, personal notes, readiness checklists, and preferences from this browser. This action cannot be undone.',
            )}
          </span>
        </div>

        <p style={{ fontSize: '14px', color: 'var(--ink-secondary)' }}>
          {t(
            'إذا أردت الاحتفاظ بنسخة أولًا، اذهب إلى «قائمتي» واضغط «تصدير نسخة JSON».',
            'If you want to keep a copy first, go to "My Shortlist" and click "Export JSON backup".',
          )}
        </p>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap', paddingTop: '6px' }}>
          <button type="button" className="btn btn-secondary" onClick={() => setClearModalOpen(false)}>
            {t('إلغاء', 'Cancel')}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              clearAllLocalData();
              setClearModalOpen(false);
            }}
          >
            <Trash2 size={16} strokeWidth={1.75} />
            <span>{t('نعم، امسح كل البيانات المحلية', 'Yes, clear all local data')}</span>
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default DataPolicyPage;
