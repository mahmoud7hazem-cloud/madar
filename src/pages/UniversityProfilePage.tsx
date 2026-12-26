import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Building2,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Flag,
  GitCompareArrows,
  Globe,
  GraduationCap,
  Info,
  Layers,
  Mail,
  MapPin,
  MinusCircle,
  Navigation,
  Phone,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { fetchUniversityDetail } from '../lib/catalogClient';
import {
  formatCurrency,
  formatFeeBasis,
  formatNumber,
  formatProgramType,
  normalizeSearchText,
  pickText,
  splitPhoneList,
} from '../lib/text';
import {
  isValidCoordinate,
  sanitizeHttpUrl,
  sanitizeImageUrl,
  sanitizeMailtoHref,
  sanitizeTelHref,
} from '../lib/security';
import { STUDY_FIELD_MAP } from '../lib/studyFields';
import { CampusMap } from '../components/CampusMap';
import { ProgramCard } from '../components/ProgramCard';
import { Modal } from '../components/Modal';
import { BidiText } from '../components/BidiText';
import type {
  AdditionalCostRecord,
  CampusPhotoItem,
  DetailedCatalogProgram,
  Language,
  ResearchedProgram,
  UniversityDetail,
} from '../types/catalog';

const CATALOG_PAGE_SIZE = 24;

interface EstimatorExtraItem {
  key: string;
  titleAr: string;
  titleEn: string;
  detailAr: string;
  detailEn: string;
  mandatory: boolean;
  amountEgp: number | null;
  source: string;
}

/**
 * Extracts a single unambiguous one-time EGP figure ONLY when explicitly published
 * without ranges, percentages, multiple options, or ambiguous multi-period rates. Never guesses.
 */
function extractSingleFixedEgp(cost: AdditionalCostRecord): number | null {
  if (typeof cost.amountEGP === 'number' && Number.isFinite(cost.amountEGP) && cost.amountEGP > 0) {
    return cost.amountEGP;
  }
  const text = cost.detailEn || '';
  if (!text) return null;
  if (/[–—%]|\bto\b|\brange\b|\bper semester\b|\bper month\b|\bby room\b|\bby area\b/i.test(text)) {
    return null;
  }
  const egpMatches = [...text.matchAll(/\bEGP\s*([0-9][0-9,]*)/gi)];
  if (egpMatches.length !== 1) return null;
  // Guard against lists where EGP is only printed before the first option (e.g. "EGP 166,000; single 158,000...")
  const allLargeNums = [...text.matchAll(/\b\d{1,3}(?:,\d{3})+\b|\b\d{4,}\b/g)]
    .map((m) => Number.parseInt(m[0].replace(/,/g, ''), 10))
    .filter((n) => Number.isFinite(n) && n >= 100 && !(n >= 2020 && n <= 2035));
  if (allLargeNums.length > 1) return null;
  const rawNum = egpMatches[0]?.[1]?.replace(/,/g, '');
  if (!rawNum) return null;
  const val = Number.parseInt(rawNum, 10);
  return Number.isFinite(val) && val > 0 ? val : null;
}

function cleanPhotoAlt(rawAlt: string, fallback: string): string {
  const trimmed = rawAlt.trim();
  if (!trimmed || /\.(jpe?g|png|webp|gif)$/i.test(trimmed)) return fallback;
  return trimmed;
}

function buildEstimatorExtras(
  program: ResearchedProgram,
  detail: UniversityDetail,
): EstimatorExtraItem[] {
  const items: EstimatorExtraItem[] = [];
  const seen = new Set<string>();

  const pushCost = (cost: AdditionalCostRecord, prefix: string, idx: number) => {
    const dedupeKey = normalizeSearchText(cost.titleEn || cost.titleAr || cost.detailEn || `${prefix}-${idx}`);
    if (seen.has(dedupeKey)) return;
    const amountEgp = extractSingleFixedEgp(cost);
    // Avoid double-counting identically priced lab/deposit/test entries with slightly different labels (e.g. GUC)
    if (
      amountEgp != null &&
      items.some(
        (existing) =>
          existing.amountEgp === amountEgp &&
          ((/lab|deposit|insurance/i.test(`${existing.titleEn} ${existing.detailEn}`) &&
            /lab|deposit|insurance/i.test(`${cost.titleEn} ${cost.detailEn}`)) ||
            (/test|evaluation|application/i.test(`${existing.titleEn} ${existing.detailEn}`) &&
              /test|evaluation|application/i.test(`${cost.titleEn} ${cost.detailEn}`))),
      )
    ) {
      return;
    }
    seen.add(dedupeKey);
    items.push({
      key: `${prefix}-${idx}`,
      titleAr: cost.titleAr,
      titleEn: cost.titleEn,
      detailAr: cost.detailAr,
      detailEn: cost.detailEn,
      mandatory: Boolean(cost.mandatory),
      amountEgp,
      source: cost.source || program.source || detail.feeSource || '',
    });
  };

  // Program-specific additional costs first
  program.additionalCosts.forEach((c, idx) => {
    const isGenericTitle = normalizeSearchText(c.titleEn) === 'published additional charge';
    const fixedAmt = extractSingleFixedEgp(c);
    // Skip generic wrapper if university-level detailed additionalCosts cover the same text without a program-specific number
    if (isGenericTitle && detail.additionalCosts.length > 0 && fixedAmt === null) {
      return;
    }
    // If generic wrapper carries a program-specific lab insurance amount (e.g. NGU), adopt the university cost's clear title & mandatory flag
    if (isGenericTitle && fixedAmt != null) {
      const matchedUni = detail.additionalCosts.find((uc) => /insurance|deposit|تأمين/i.test(`${uc.titleEn} ${uc.titleAr}`));
      if (matchedUni) {
        pushCost(
          {
            ...c,
            titleAr: matchedUni.titleAr,
            titleEn: matchedUni.titleEn,
            mandatory: Boolean(matchedUni.mandatory),
          },
          'prog',
          idx,
        );
        return;
      }
    }
    pushCost(c, 'prog', idx);
  });

  // Program fee extra note if it specifies a single exact one-time EGP figure (e.g., BUE lab insurance)
  if (program.fee?.extraEn) {
    const synthetic: AdditionalCostRecord = {
      titleAr: 'تأمين المعامل للسنة الأولى',
      titleEn: 'First-year lab insurance',
      detailAr: program.fee.extraAr || program.fee.extraEn,
      detailEn: program.fee.extraEn,
      source: program.fee.source || program.source,
      mandatory: true,
    };
    const exact = extractSingleFixedEgp(synthetic);
    if (exact != null && !items.some((it) => it.amountEgp === exact)) {
      pushCost(synthetic, 'fee-extra', 0);
    }
  }

  // University-level additional costs
  detail.additionalCosts.forEach((c, idx) => {
    // Avoid duplicating generic lab insurance if program-specific exact lab insurance is already added
    const isUnivLabInsurance =
      /insurance|deposit/i.test(c.titleEn) &&
      extractSingleFixedEgp(c) === null &&
      items.some((it) => /insurance|deposit|تأمين/i.test(`${it.titleEn} ${it.detailEn} ${it.detailAr}`) && it.amountEgp != null);
    if (!isUnivLabInsurance) {
      pushCost(c, 'uni', idx);
    }
  });

  return items;
}

/**
 * Safely renders plain/markdown-like source descriptions into React elements without dangerouslySetInnerHTML.
 */
function renderStructuredText(raw: string): React.ReactNode {
  const blocks = raw
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block, idx) => {
    const headingMatch = block.match(/^#{1,6}\s+(.+)$/);
    if (headingMatch && headingMatch[1]) {
      return (
        <h3 key={idx} style={{ fontSize: '16px', marginTop: idx === 0 ? 0 : '12px', marginBottom: '4px' }}>
          <BidiText text={headingMatch[1].trim()} />
        </h3>
      );
    }
    return (
      <p key={idx} style={{ color: 'var(--ink-secondary)', whiteSpace: 'pre-line', lineHeight: 1.85, marginBottom: '10px' }}>
        <BidiText text={block} />
      </p>
    );
  });
}

interface CostEstimatorProps {
  detail: UniversityDetail;
  programs: ResearchedProgram[];
  lang: Language;
  t: (ar: string, en: string) => string;
  usdToEgpRate: number;
  setUsdToEgpRate: (rate: number) => void;
}

const FirstYearCostEstimator: React.FC<CostEstimatorProps> = ({
  detail,
  programs,
  lang,
  t,
  usdToEgpRate,
  setUsdToEgpRate,
}) => {
  const [selectedProgramId, setSelectedProgramId] = useState<string>(programs[0]?.id || '');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [creditHours, setCreditHours] = useState<number>(30);
  const [selectedExtraKeys, setSelectedExtraKeys] = useState<Record<string, boolean>>({});
  const [rateInput, setRateInput] = useState<string>(String(usdToEgpRate));

  useEffect(() => {
    setRateInput(String(usdToEgpRate));
  }, [usdToEgpRate]);

  useEffect(() => {
    if (!programs.some((p) => p.id === selectedProgramId)) {
      setSelectedProgramId(programs[0]?.id || '');
    }
  }, [programs, selectedProgramId]);

  const selectedProgram = useMemo(
    () => programs.find((p) => p.id === selectedProgramId) || programs[0] || null,
    [programs, selectedProgramId],
  );

  const categoryEntries = useMemo(() => {
    if (!selectedProgram?.fee) return [];
    return Object.entries(selectedProgram.fee.categories || {}).filter(
      ([, v]) => typeof v === 'number' && Number.isFinite(v),
    );
  }, [selectedProgram]);

  useEffect(() => {
    if (categoryEntries.length > 0) {
      const firstKey = categoryEntries[0]?.[0] || '';
      setSelectedCategory((prev) => (categoryEntries.some(([k]) => k === prev) ? prev : firstKey));
    } else {
      setSelectedCategory('');
    }
  }, [categoryEntries]);

  const extras = useMemo(
    () => (selectedProgram ? buildEstimatorExtras(selectedProgram, detail) : []),
    [selectedProgram, detail],
  );

  useEffect(() => {
    const initial: Record<string, boolean> = {};
    for (const item of extras) {
      initial[item.key] = item.mandatory;
    }
    setSelectedExtraKeys(initial);
  }, [extras]);

  if (!selectedProgram || !selectedProgram.fee) return null;

  const fee = selectedProgram.fee;
  const basisLower = (fee.basis || '').toLowerCase().trim();
  const isSemester = basisLower === 'semester';
  const isCreditHour = basisLower === 'credit hour';
  const mult = isSemester ? 2 : 1;

  // Compute itemized annual tuition by currency without ever silently mixing currencies
  const tuitionLines: Array<{ label: string; amount: number; currency: string }> = [];
  let tuitionEgp = 0;
  let tuitionUsd = 0;

  if (fee.components.length > 0) {
    for (const c of fee.components) {
      const cMult = (c.basis || '').toLowerCase().trim() === 'semester' ? 2 : 1;
      const annualAmt = c.amount * cMult;
      tuitionLines.push({
        label: pickText(lang, c.labelAr, c.labelEn),
        amount: annualAmt,
        currency: c.currency,
      });
      if (c.currency === 'EGP') tuitionEgp += annualAmt;
      else if (c.currency === 'USD') tuitionUsd += annualAmt;
    }
  } else if (isCreditHour) {
    const ratePerCredit = fee.value ?? 0;
    const annualAmt = ratePerCredit * creditHours;
    tuitionLines.push({
      label: t(
        `المصروفات (${formatNumber(creditHours, lang)} ساعة معتمدة × ${formatCurrency(ratePerCredit, fee.currency, lang)})`,
        `Tuition (${formatNumber(creditHours, lang)} credit hours × ${formatCurrency(ratePerCredit, fee.currency, lang)})`,
      ),
      amount: annualAmt,
      currency: fee.currency,
    });
    if (fee.currency === 'EGP') tuitionEgp += annualAmt;
    else if (fee.currency === 'USD') tuitionUsd += annualAmt;
  } else {
    const chosenCatVal = selectedCategory ? fee.categories[selectedCategory] : undefined;
    const baseAmount = typeof chosenCatVal === 'number' ? chosenCatVal : fee.value ?? 0;
    const annualAmt = baseAmount * mult;
    const catSuffix =
      selectedCategory && selectedCategory !== 'flat'
        ? t(` (الفئة ${selectedCategory})`, ` (Category ${selectedCategory})`)
        : '';
    tuitionLines.push({
      label: isSemester
        ? t(`مصروفات العام الدراسي (فصلان)${catSuffix}`, `2-semester academic year tuition${catSuffix}`)
        : t(`المصروفات الدراسية السنوية${catSuffix}`, `Annual tuition${catSuffix}`),
      amount: annualAmt,
      currency: fee.currency,
    });
    if (fee.currency === 'EGP') tuitionEgp += annualAmt;
    else if (fee.currency === 'USD') tuitionUsd += annualAmt;
  }

  let selectedExtrasEgp = 0;
  const includedNumericExtras: EstimatorExtraItem[] = [];
  const includedUnpricedExtras: EstimatorExtraItem[] = [];

  for (const item of extras) {
    if (!selectedExtraKeys[item.key]) continue;
    if (item.amountEgp != null) {
      selectedExtrasEgp += item.amountEgp;
      includedNumericExtras.push(item);
    } else {
      includedUnpricedExtras.push(item);
    }
  }

  const totalEgp = tuitionEgp + selectedExtrasEgp;
  const totalUsd = tuitionUsd;
  const hasUsd = totalUsd > 0;
  const estimatedCombinedEgp =
    hasUsd && usdToEgpRate > 0 ? Math.round(totalEgp + totalUsd * usdToEgpRate) : null;

  const feeSourceUrl = sanitizeHttpUrl(fee.source || selectedProgram.source || detail.feeSource);

  const handleRateChange = (raw: string) => {
    setRateInput(raw);
    const parsed = Number.parseFloat(raw);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 500) {
      setUsdToEgpRate(parsed);
    }
  };

  return (
    <section className="estimator-panel" aria-labelledby="cost-estimator-heading">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Calculator size={20} strokeWidth={1.75} style={{ color: 'var(--accent-clay)' }} aria-hidden="true" />
          <h2 id="cost-estimator-heading" style={{ fontSize: '20px' }}>
            {t('حاسبة تقديرية لتكلفة السنة الأولى', 'Interactive First-Year Cost Estimator')}
          </h2>
        </div>
        <span className="badge badge-ok tabular">
          {t(`بيانات ${selectedProgram.academicYear}`, `${selectedProgram.academicYear} published data`)}
        </span>
      </div>
      <p style={{ marginTop: '6px', fontSize: '13.5px', color: 'var(--ink-secondary)' }}>
        {t(
          'الأرقام الأساسية مأخوذة من صفحة الرسوم الرسمية للجامعة. لا تُدمج العملات تلقائيًا أبدًا — الجنيه والدولار يظهران منفصلين بوضوح.',
          'Base figures come directly from the university’s published fee page. EGP and USD are never silently mixed.',
        )}
      </p>

      <div className="estimator-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="field">
            <label htmlFor="est-program-select">{t('اختر البرنامج الموثق', 'Choose a verified program')}</label>
            <select
              id="est-program-select"
              value={selectedProgram.id}
              onChange={(e) => setSelectedProgramId(e.target.value)}
            >
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {pickText(lang, p.nameAr, p.nameEn)}
                </option>
              ))}
            </select>
          </div>

          {categoryEntries.length > 1 && (
            <div className="field">
              <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ink-primary)' }}>
                {t('فئة المصروفات / المنحة المنشورة', 'Published fee / scholarship tier')}
              </span>
              <div className="pill-strip" style={{ marginBottom: 0 }} role="group" aria-label={t('فئة المصروفات', 'Fee category')}>
                {categoryEntries.map(([cat, amount]) => {
                  const active = selectedCategory === cat;
                  const threshold = fee.categoryThresholds[cat];
                  return (
                    <button
                      key={cat}
                      type="button"
                      className={`filter-pill ${active ? 'active' : ''}`}
                      aria-pressed={active}
                      onClick={() => setSelectedCategory(cat)}
                    >
                      <span>{t(`فئة ${cat}`, `Cat ${cat}`)}</span>
                      <span className="pill-num tabular">
                        {formatCurrency(amount, fee.currency, lang)}
                        {threshold != null ? ` (≥${threshold}%)` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
              {Object.keys(fee.categoryThresholds || {}).length > 0 && (
                <small>
                  {t(
                    'ملاحظة: نسب الفئات المعلنة تخص المنح/الشرائح المالية فقط وليست حدًا أدنى للقبول.',
                    'Note: Published tier percentages govern fee categories only and are not admission cutoffs.',
                  )}
                </small>
              )}
            </div>
          )}

          {isCreditHour && (
            <div className="field">
              <label htmlFor="est-credits-input">
                {t(
                  `عدد الساعات المعتمدة التقديرية في السنة الأولى: ${formatNumber(creditHours, lang)} ساعة`,
                  `Estimated first-year credit hours: ${formatNumber(creditHours, lang)} credits`,
                )}
              </label>
              <input
                id="est-credits-input"
                type="range"
                min={12}
                max={40}
                step={1}
                value={creditHours}
                onChange={(e) => setCreditHours(Number.parseInt(e.target.value, 10))}
                style={{ padding: 0, minHeight: '34px' }}
              />
              <small>
                {t(
                  'تُحتسب المصروفات بالساعة المعتمدة؛ العبء الدراسي المعتاد يتراوح غالبًا بين 24 و34 ساعة في العام.',
                  'Tuition is billed per credit hour; a typical full-time load is often 24–34 credits per year.',
                )}
              </small>
            </div>
          )}

          {hasUsd && (
            <div className="field">
              <label htmlFor="est-fx-input">
                {t('سعر صرف استرشادي (1 دولار كم جنيه مصري؟)', 'Reference exchange rate (EGP per 1 USD)')}
              </label>
              <input
                id="est-fx-input"
                type="number"
                min={1}
                max={500}
                step={0.5}
                value={rateInput}
                onChange={(e) => handleRateChange(e.target.value)}
                onBlur={() => {
                  const parsed = Number.parseFloat(rateInput);
                  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 500) {
                    setRateInput(String(usdToEgpRate));
                  }
                }}
              />
              <small>
                {t(
                  'يُستخدم فقط لعرض معادل تقريبي منفصل؛ السداد الفعلي يخضع لسعر البنك يوم الدفع.',
                  'Used solely for a clearly labeled estimate; actual payments follow the bank rate on payment day.',
                )}
              </small>
            </div>
          )}

          {extras.length > 0 && (
            <div className="field">
              <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ink-primary)' }}>
                {t('تكاليف إضافية منشورة (اختر ما ينطبق عليك)', 'Published extra costs (toggle applicable items)')}
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {extras.map((item) => {
                  const checked = Boolean(selectedExtraKeys[item.key]);
                  return (
                    <label
                      key={item.key}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '10px',
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-subtle)',
                        background: checked ? 'var(--bg-subtle)' : 'var(--bg-canvas)',
                        cursor: 'pointer',
                        fontWeight: 500,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedExtraKeys((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                        }
                        style={{ width: '18px', height: '18px', minHeight: '18px', marginTop: '3px', flexShrink: 0 }}
                      />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '13.5px' }}>{pickText(lang, item.titleAr, item.titleEn)}</strong>
                          <span className={`badge ${item.mandatory ? 'badge-warn' : ''}`}>
                            {item.mandatory ? t('إلزامي منشور', 'Published mandatory') : t('اختياري / مشروط', 'Optional / conditional')}
                          </span>
                          {item.amountEgp != null ? (
                            <span className="badge badge-ok tabular">
                              +{formatCurrency(item.amountEgp, 'EGP', lang)}
                            </span>
                          ) : (
                            <span className="badge">{t('متغير / حسب النطاق', 'Range / variable')}</span>
                          )}
                        </span>
                        <span style={{ display: 'block', fontSize: '12.5px', color: 'var(--ink-secondary)', marginTop: '3px' }}>
                          {pickText(lang, item.detailAr, item.detailEn)}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="estimator-total">
          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ink-secondary)' }}>
            {t('ملخص التكلفة المفصّل للسنة الأولى', 'Itemized first-year summary')}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13.5px' }}>
            {tuitionLines.map((line, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'var(--ink-secondary)' }}>{line.label}</span>
                <strong className="tabular">{formatCurrency(line.amount, line.currency, lang)}</strong>
              </div>
            ))}
            {includedNumericExtras.map((item) => (
              <div key={item.key} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'var(--ink-secondary)' }}>{pickText(lang, item.titleAr, item.titleEn)}</span>
                <strong className="tabular">
                  {item.amountEgp != null ? formatCurrency(item.amountEgp, 'EGP', lang) : '—'}
                </strong>
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--border-strong)', paddingTop: '12px', marginTop: '4px' }}>
            {totalEgp > 0 && (
              <div>
                <div style={{ fontSize: '12.5px', color: 'var(--ink-muted)' }}>
                  {t('إجمالي الجزء بالجنيه المصري', 'Published EGP total')}
                </div>
                <div className="estimator-big tabular">{formatCurrency(totalEgp, 'EGP', lang)}</div>
              </div>
            )}

            {hasUsd && (
              <div style={{ marginTop: totalEgp > 0 ? '10px' : 0 }}>
                <div style={{ fontSize: '12.5px', color: 'var(--ink-muted)' }}>
                  {t('إجمالي الجزء بالدولار الأمريكي (عملة منفصلة)', 'Published USD portion (separate currency)')}
                </div>
                <div className="estimator-big tabular" style={{ color: 'var(--accent-clay)' }}>
                  {formatCurrency(totalUsd, 'USD', lang)}
                </div>
              </div>
            )}

            {estimatedCombinedEgp != null && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '13px',
                }}
              >
                <div style={{ color: 'var(--ink-muted)' }}>
                  {t(
                    `معادل تقديري شامل بالجنيه (بسعر ${formatNumber(usdToEgpRate, lang)} ج.م/دولار):`,
                    `Estimated combined EGP equivalent (at EGP ${formatNumber(usdToEgpRate, lang)}/USD):`,
                  )}
                </div>
                <strong className="tabular" style={{ fontSize: '17px', display: 'block', marginTop: '2px' }}>
                  ≈ {formatCurrency(estimatedCombinedEgp, 'EGP', lang)}
                </strong>
              </div>
            )}
          </div>

          {includedUnpricedExtras.length > 0 && (
            <div
              style={{
                fontSize: '12.5px',
                color: 'var(--status-warn-ink)',
                background: 'var(--status-warn-bg)',
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              <strong>
                {t('بنود مختارة غير مضافة للإجمالي الرقمي (تعتمد على النطاق أو النسبة):', 'Selected items not added to numeric sum (range/percentage-based):')}
              </strong>
              <ul style={{ margin: '6px 0 0', paddingInlineStart: '18px' }}>
                {includedUnpricedExtras.map((it) => (
                  <li key={it.key}>{pickText(lang, it.titleAr, it.titleEn)}</li>
                ))}
              </ul>
            </div>
          )}

          {isSemester && (
            <div style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>
              {t(
                'تم ضرب رسوم الفصل الدراسي المنشورة × 2 لحساب السنة الأكاديمية.',
                'Published per-semester tuition was multiplied by 2 semesters for an academic year estimate.',
              )}
            </div>
          )}

          {feeSourceUrl && (
            <a
              href={feeSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-link"
              style={{ marginTop: 'auto', paddingTop: '6px' }}
            >
              <span>{t('تحقّق من مصدر الرسوم الرسمي', 'Verify official fee source')}</span>
              <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </section>
  );
};

const UniversityProfilePage: React.FC = () => {
  const {
    route,
    catalog,
    lang,
    t,
    workspace,
    toggleSaveUniversity,
    toggleCompareUniversity,
    toggleSaveCatalogEntry,
    toggleCompareProgram,
    setUsdToEgpRate,
  } = useApp();

  const uniId = route.param;

  const [detail, setDetail] = useState<UniversityDetail | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadTick, setReloadTick] = useState(0);

  const [heroPhotoFailed, setHeroPhotoFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [failedGalleryUrls, setFailedGalleryUrls] = useState<Record<string, boolean>>({});
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // In-profile program catalog filters
  const [progSearch, setProgSearch] = useState('');
  const [progFaculty, setProgFaculty] = useState('');
  const [progFeeFilter, setProgFeeFilter] = useState<'all' | 'usd' | 'unlisted'>('all');
  const [progVisibleCount, setProgVisibleCount] = useState(CATALOG_PAGE_SIZE);

  const deferredProgSearch = useDeferredValue(progSearch);

  useEffect(() => {
    setHeroPhotoFailed(false);
    setLogoFailed(false);
    setFailedGalleryUrls({});
    setLightboxIndex(null);
    setProgSearch('');
    setProgFaculty('');
    setProgFeeFilter('all');
    setProgVisibleCount(CATALOG_PAGE_SIZE);

    if (!uniId) {
      setDetail(null);
      setStatus('error');
      return;
    }

    let alive = true;
    setStatus('loading');
    fetchUniversityDetail(uniId)
      .then((data) => {
        if (!alive) return;
        setDetail(data);
        setStatus('ready');
      })
      .catch(() => {
        if (!alive) return;
        setDetail(null);
        setStatus('error');
      });

    return () => {
      alive = false;
    };
  }, [uniId, reloadTick]);

  const researchedPrograms = useMemo<ResearchedProgram[]>(() => {
    if (!detail || !catalog) return [];
    return catalog.researchedPrograms.filter((p) => p.universityId === detail.id);
  }, [catalog, detail]);

  const estimatorPrograms = useMemo<ResearchedProgram[]>(
    () => researchedPrograms.filter((p) => p.fee !== null),
    [researchedPrograms],
  );

  const galleryPhotos = useMemo<CampusPhotoItem[]>(() => {
    if (!detail) return [];
    const seen = new Set<string>();
    const list: CampusPhotoItem[] = [];
    for (const item of detail.campusPhotos || []) {
      const safe = sanitizeImageUrl(item.url);
      if (!safe || seen.has(safe) || failedGalleryUrls[safe]) continue;
      seen.add(safe);
      list.push({ ...item, url: safe });
    }
    return list;
  }, [detail, failedGalleryUrls]);

  const catalogFaculties = useMemo(() => {
    const programs = detail?.programCatalog?.programs || [];
    const map = new Map<string, { key: string; ar: string; en: string; count: number }>();
    for (const p of programs) {
      const key = p.facultyEn || p.facultyAr;
      if (!key) continue;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { key, ar: p.facultyAr || p.facultyEn, en: p.facultyEn || p.facultyAr, count: 1 });
      }
    }
    return [...map.values()].sort((a, b) =>
      (lang === 'ar' ? a.ar : a.en).localeCompare(lang === 'ar' ? b.ar : b.en, lang === 'ar' ? 'ar' : 'en'),
    );
  }, [detail, lang]);

  const catalogFeeStats = useMemo(() => {
    const programs = detail?.programCatalog?.programs || [];
    let withUsd = 0;
    for (const p of programs) {
      if (p.feeUSD != null) withUsd += 1;
    }
    return { total: programs.length, withUsd, unlisted: programs.length - withUsd };
  }, [detail]);

  const filteredCatalogPrograms = useMemo<DetailedCatalogProgram[]>(() => {
    const programs = detail?.programCatalog?.programs || [];
    const norm = normalizeSearchText(deferredProgSearch);
    return programs.filter((p) => {
      if (progFaculty && (p.facultyEn || p.facultyAr) !== progFaculty) return false;
      if (progFeeFilter === 'usd' && p.feeUSD == null) return false;
      if (progFeeFilter === 'unlisted' && p.feeUSD != null) return false;
      if (norm) {
        const hay = normalizeSearchText(
          `${p.nameAr} ${p.nameEn} ${p.facultyAr} ${p.facultyEn} ${p.descriptionAr} ${p.descriptionEn}`,
        );
        if (!hay.includes(norm)) return false;
      }
      return true;
    });
  }, [detail, deferredProgSearch, progFaculty, progFeeFilter]);

  useEffect(() => {
    setProgVisibleCount(CATALOG_PAGE_SIZE);
  }, [deferredProgSearch, progFaculty, progFeeFilter]);

  // Extract individual dialable phones cleanly
  const phoneItems = useMemo(() => {
    if (!detail) return [];
    const rawList = (detail.phones || []).flatMap((entry) => {
      const split = splitPhoneList(entry);
      return split.length > 0 ? split : [entry.trim()];
    });
    const seen = new Set<string>();
    const result: Array<{ label: string; href: string }> = [];
    for (const raw of rawList) {
      const label = raw.trim();
      if (!label) continue;
      const href = sanitizeTelHref(label);
      const dedupeKey = href || label;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      result.push({ label, href });
    }
    return result;
  }, [detail]);

  const ArrowBackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  if (status === 'loading') {
    return (
      <div className="wrap" style={{ paddingBlock: '32px' }} aria-busy="true">
        <div className="skeleton" style={{ height: '24px', width: '220px', marginBottom: '16px' }} />
        <div className="skeleton" style={{ height: '320px', borderRadius: 'var(--radius-lg)', marginBottom: '20px' }} />
        <div className="detail-grid">
          <div className="skeleton" style={{ height: '96px' }} />
          <div className="skeleton" style={{ height: '96px' }} />
          <div className="skeleton" style={{ height: '96px' }} />
        </div>
      </div>
    );
  }

  if (status === 'error' || !detail) {
    return (
      <div className="wrap" style={{ paddingBlock: '48px' }}>
        <div className="empty-state" role="alert">
          <AlertTriangle size={36} strokeWidth={1.75} aria-hidden="true" />
          <h3>{t('لم نتمكن من فتح ملف هذه الجامعة', 'Could not load this university profile')}</h3>
          <p>
            {t(
              'قد يكون معرف الجامعة غير صحيح أو حدث خطأ مؤقت أثناء تحميل البيانات.',
              'The university ID may be invalid, or a temporary network issue prevented loading its profile.',
            )}
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '8px' }}>
            {uniId && (
              <button type="button" className="btn btn-primary" onClick={() => setReloadTick((n) => n + 1)}>
                <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>{t('إعادة المحاولة', 'Retry')}</span>
              </button>
            )}
            <a href="#universities" className="btn btn-secondary">
              <ArrowBackIcon size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{t('كل الجامعات', 'All universities')}</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  const displayName = pickText(lang, detail.nameAr, detail.nameEn);
  const secondaryName = lang === 'ar' ? detail.nameEn : detail.nameAr;
  const showSecondaryName = Boolean(secondaryName && secondaryName.trim() !== displayName.trim());

  const heroPhotoUrl = sanitizeImageUrl(detail.photo);
  const showHeroPhoto = Boolean(heroPhotoUrl && !heroPhotoFailed);
  const logoUrl = sanitizeImageUrl(detail.institutionLogo);
  const photoSourceUrl = sanitizeHttpUrl(detail.photoSource);
  const websiteUrl = sanitizeHttpUrl(detail.website);
  const registryUrl = sanitizeHttpUrl(detail.registrySource);
  const directoryUrl = sanitizeHttpUrl(detail.directorySource);
  const profileSourceUrl = sanitizeHttpUrl(detail.profileSource);
  const coordSourceUrl = sanitizeHttpUrl(detail.coordinateSource || detail.locationSource);
  const feeSourceUrl = sanitizeHttpUrl(detail.feeSource);
  const admSourceUrl = sanitizeHttpUrl(detail.admSource);
  const emailHref = detail.email ? sanitizeMailtoHref(detail.email) : '';

  const isSaved = workspace.savedUniversities.includes(detail.id);
  const isCompared = workspace.comparedUniversities.includes(detail.id);

  const hasValidCoords = isValidCoordinate(detail.latitude, detail.longitude);
  const googleMapsDirectionsUrl = hasValidCoords
    ? sanitizeHttpUrl(`https://www.google.com/maps/dir/?api=1&destination=${detail.latitude},${detail.longitude}`)
    : '';
  const googleMapsSearchUrl = sanitizeHttpUrl(
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${detail.nameEn || detail.nameAr} Egypt`)}`,
  );

  const aboutText = pickText(lang, detail.descriptionAr, detail.descriptionEn);
  const facilitiesText = pickText(lang, detail.campusFacilitiesAr, detail.campusFacilitiesEn);
  const addressText = pickText(lang, detail.addressAr, detail.addressEn);
  const cityText = pickText(lang, detail.cityAr, detail.cityEn);
  const govText = pickText(lang, detail.governorateAr, detail.governorateEn);

  const coverageItems: Array<{ key: keyof UniversityDetail['coverage']['flags']; ar: string; en: string }> = [
    { key: 'photo', ar: 'صورة الحرم', en: 'Campus photo' },
    { key: 'gps', ar: 'إحداثيات موثقة', en: 'Sourced GPS pin' },
    { key: 'faculties', ar: 'قائمة الكليات', en: 'Faculties list' },
    { key: 'fees', ar: 'رسوم منشورة', en: 'Published fees' },
    { key: 'admissions', ar: 'بيانات القبول', en: 'Admissions info' },
    { key: 'programs', ar: 'دليل البرامج', en: 'Program catalog' },
  ];

  const hasTuitionSection = Boolean(
    detail.feeAr ||
      detail.feeEn ||
      detail.feeRecords.length > 0 ||
      detail.admitAr ||
      detail.admitEn ||
      detail.admissionRecords.length > 0 ||
      detail.additionalCosts.length > 0 ||
      detail.hiddenAr ||
      detail.hiddenEn,
  );

  const activeLightboxPhoto =
    lightboxIndex != null && lightboxIndex >= 0 && lightboxIndex < galleryPhotos.length
      ? galleryPhotos[lightboxIndex] || null
      : null;

  const visibleCatalogPrograms = filteredCatalogPrograms.slice(0, progVisibleCount);
  const remainingCatalogPrograms = filteredCatalogPrograms.length - visibleCatalogPrograms.length;

  return (
    <div className="wrap" style={{ paddingTop: '24px' }}>
      <nav className="breadcrumbs" aria-label={t('مسار التنقل', 'Breadcrumb')}>
        <a href="#home">{t('الرئيسية', 'Home')}</a>
        <span aria-hidden="true">/</span>
        <a href="#universities">{t('الجامعات', 'Universities')}</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">
          <BidiText text={displayName} />
        </span>
      </nav>

      {/* RTL-aware Profile Hero */}
      <section className="profile-hero" aria-labelledby="uni-profile-title">
        {showHeroPhoto && (
          <img
            className="profile-hero-img"
            src={heroPhotoUrl}
            alt={cleanPhotoAlt(pickText(lang, detail.photoAltAr, detail.photoAltEn), displayName)}
            onError={() => setHeroPhotoFailed(true)}
          />
        )}
        <div className="profile-hero-scrim" aria-hidden="true" />

        {showHeroPhoto && (detail.photoCredit || photoSourceUrl) && (
          <div className="photo-credit-pill">
            {t('مصدر الصورة:', 'Photo:')}{' '}
            {photoSourceUrl ? (
              <a href={photoSourceUrl} target="_blank" rel="noopener noreferrer">
                <BidiText text={detail.photoCredit || t('المصدر الأصلي', 'Source')} />
              </a>
            ) : (
              <BidiText text={detail.photoCredit} />
            )}
          </div>
        )}

        <div className="profile-hero-content">
          {logoUrl && !logoFailed && (
            <div className="profile-hero-logo">
              <img
                src={logoUrl}
                alt={t(`شعار ${displayName}`, `${displayName} logo`)}
                onError={() => setLogoFailed(true)}
              />
            </div>
          )}

          <div className="profile-hero-text">
            <h1 id="uni-profile-title">
              <BidiText text={displayName} />
            </h1>
            {showSecondaryName && (
              <p style={{ fontSize: '15px', opacity: 0.9, marginBottom: '10px' }}>
                <BidiText text={secondaryName} />
              </p>
            )}
            <div className="profile-hero-sub">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Building2 size={15} strokeWidth={1.75} aria-hidden="true" />
                {pickText(lang, detail.kindAr, detail.kindEn)}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={15} strokeWidth={1.75} aria-hidden="true" />
                {cityText}
                {detail.cityVerified && govText && govText !== cityText ? ` · ${govText}` : ''}
              </span>
              {detail.establishedYear && (
                <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Calendar size={15} strokeWidth={1.75} aria-hidden="true" />
                  {t(`تأسست ${detail.establishedYear}`, `Est. ${detail.establishedYear}`)}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Photo Gallery Strip */}
      {galleryPhotos.length > 0 && (
        <section aria-label={t('معرض صور الحرم الجامعي', 'Campus photo gallery')}>
          <div className="gallery-strip">
            {galleryPhotos.map((photo, idx) => (
              <button
                key={photo.url}
                type="button"
                className="gallery-thumb"
                onClick={() => setLightboxIndex(idx)}
                aria-label={t(
                  `عرض صورة الحرم ${idx + 1} من ${galleryPhotos.length}`,
                  `View campus photo ${idx + 1} of ${galleryPhotos.length}`,
                )}
              >
                <img
                  src={photo.url}
                  alt={cleanPhotoAlt(
                    pickText(lang, photo.altAr, photo.altEn),
                    t(`${displayName} — صورة الحرم ${idx + 1}`, `${displayName} — campus photo ${idx + 1}`),
                  )}
                  loading="lazy"
                  decoding="async"
                  onError={() =>
                    setFailedGalleryUrls((prev) => ({ ...prev, [photo.url]: true }))
                  }
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Quick Actions Bar */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          alignItems: 'center',
          marginBottom: '20px',
        }}
      >
        <button
          type="button"
          className={`btn ${isSaved ? 'btn-accent' : 'btn-primary'}`}
          aria-pressed={isSaved}
          onClick={() => toggleSaveUniversity(detail.id)}
        >
          {isSaved ? <Check size={17} strokeWidth={2} aria-hidden="true" /> : <Bookmark size={17} strokeWidth={1.75} aria-hidden="true" />}
          <span>{isSaved ? t('محفوظة في قائمتي', 'Saved to shortlist') : t('احفظ الجامعة', 'Save university')}</span>
        </button>

        <button
          type="button"
          className={`btn ${isCompared ? 'btn-accent' : 'btn-secondary'}`}
          aria-pressed={isCompared}
          onClick={() => toggleCompareUniversity(detail.id)}
        >
          <GitCompareArrows size={17} strokeWidth={1.75} aria-hidden="true" />
          <span>{isCompared ? t('مضافة للمقارنة', 'In comparison') : t('قارن الجامعة', 'Compare university')}</span>
        </button>

        {websiteUrl && (
          <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
            <Globe size={17} strokeWidth={1.75} aria-hidden="true" />
            <span>{t('الموقع الرسمي للجامعة', 'Official website')}</span>
            <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
          </a>
        )}

        <a href="#universities" className="btn btn-ghost">
          <ArrowBackIcon size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{t('كل الجامعات', 'All universities')}</span>
        </a>

        <a
          href={`#data?university=${encodeURIComponent(detail.id)}&section=correction`}
          className="btn btn-ghost"
          style={{ marginInlineStart: 'auto' }}
        >
          <Flag size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>{t('أبلغ عن تصحيح', 'Report a correction')}</span>
        </a>
      </div>

      {/* 6-Pill Data Coverage Panel + Verification Date */}
      <section
        aria-labelledby="coverage-panel-heading"
        style={{
          padding: '18px 20px',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface)',
          marginBottom: '28px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '12px',
          }}
        >
          <h2 id="coverage-panel-heading" style={{ fontSize: '16px' }}>
            {t('حالة تغطية المصادر في الدليل', 'Directory source coverage')}
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontSize: '13px', color: 'var(--ink-secondary)' }}>
            <strong className="tabular">
              {t(
                `${detail.coverage.complete} من ${detail.coverage.total} عناصر متاحة`,
                `${detail.coverage.complete} of ${detail.coverage.total} verified items`,
              )}
            </strong>
            {detail.verifiedAt && (
              <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--ink-muted)' }}>
                <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
                {t(`آخر مراجعة: ${detail.verifiedAt}`, `Last verified: ${detail.verifiedAt}`)}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {coverageItems.map((item) => {
            const ok = detail.coverage.flags[item.key];
            return (
              <span key={item.key} className={`badge ${ok ? 'badge-ok' : ''}`}>
                {ok ? (
                  <CheckCircle2 size={14} strokeWidth={1.9} aria-hidden="true" />
                ) : (
                  <MinusCircle size={14} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{t(item.ar, item.en)}</span>
              </span>
            );
          })}
        </div>
      </section>

      {/* About, Campus Facilities & Contact Section */}
      <section className="section-block" aria-labelledby="about-uni-heading">
        <div className="section-head">
          <div>
            <h2 id="about-uni-heading">{t('نبذة عن الجامعة وبيانات التواصل', 'About & official contact details')}</h2>
          </div>
          {profileSourceUrl && (
            <a href={profileSourceUrl} target="_blank" rel="noopener noreferrer" className="inline-link">
              <span>{t('مصدر الملف التعريفي', 'Profile source')}</span>
              <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
            </a>
          )}
        </div>

        {aboutText && (
          <div
            style={{
              padding: '20px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              marginBottom: '14px',
            }}
          >
            {renderStructuredText(aboutText)}
          </div>
        )}

        {facilitiesText && (
          <details className="tbn-details" style={{ marginBottom: '16px' }}>
            <summary>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <Building2 size={16} strokeWidth={1.75} aria-hidden="true" />
                {t('مرافق الحرم الجامعي والخدمات الطلابية', 'Campus facilities & student life')}
              </span>
              <span className="badge">{t('عرض / إخفاء', 'Toggle')}</span>
            </summary>
            <div className="details-body" style={{ paddingTop: '14px' }}>
              {renderStructuredText(facilitiesText)}
            </div>
          </details>
        )}

        <div className="detail-grid">
          <div className="detail-cell">
            <small>{t('العنوان والموقع', 'Address & location')}</small>
            <strong>
              <BidiText text={addressText || `${cityText}${govText && govText !== cityText ? ` · ${govText}` : ''}`} />
            </strong>
          </div>

          <div className="detail-cell">
            <small>{t('أرقام الهاتف', 'Phone numbers')}</small>
            {phoneItems.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {phoneItems.map((phone) =>
                  phone.href ? (
                    <a key={phone.label} href={phone.href} className="inline-link tabular" style={{ fontSize: '14px' }}>
                      <Phone size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span dir="ltr">{phone.label}</span>
                    </a>
                  ) : (
                    <strong key={phone.label} className="tabular" dir="ltr">
                      {phone.label}
                    </strong>
                  ),
                )}
              </div>
            ) : (
              <strong style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>
                {t('غير مسجلة في المصدر', 'Not recorded in source')}
              </strong>
            )}
          </div>

          <div className="detail-cell">
            <small>{t('البريد الإلكتروني الرسمي', 'Official email')}</small>
            {emailHref ? (
              <a href={emailHref} className="inline-link" style={{ fontSize: '14px', overflowWrap: 'anywhere' }}>
                <Mail size={14} strokeWidth={1.75} aria-hidden="true" />
                <span lang="en" dir="ltr">
                  {detail.email}
                </span>
              </a>
            ) : (
              <strong style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>
                {t('غير مسجل في المصدر', 'Not recorded in source')}
              </strong>
            )}
          </div>

          <div className="detail-cell">
            <small>{t('الاعتماد وسجل المجلس الأعلى للجامعات', 'SCU & government accreditation registry')}</small>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {directoryUrl && (
                <a href={directoryUrl} target="_blank" rel="noopener noreferrer" className="inline-link">
                  <span>{t('قائمة المجلس الأعلى للجامعات (SCU)', 'SCU category directory')}</span>
                  <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
                </a>
              )}
              {registryUrl && (
                <a href={registryUrl} target="_blank" rel="noopener noreferrer" className="inline-link">
                  <span>{t('سجل المؤسسات المعتمدة الحكومي', 'Official accredited registry')}</span>
                  <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Location & Campus Map Section */}
      <section className="section-block" aria-labelledby="location-heading">
        <div className="section-head">
          <div>
            <h2 id="location-heading">{t('موقع الحرم على الخريطة', 'Campus location & map')}</h2>
            <p>
              {hasValidCoords
                ? pickText(lang, detail.coordinatePrecisionAr, detail.coordinatePrecisionEn) ||
                  t('نقطة تقريبية لموقع الحرم؛ تأكد دائمًا من البوابة الصحيحة قبل الزيارة.', 'Approximate campus location; confirm the exact gate before visiting.')
                : t(
                    'إحداثيات GPS الدقيقة لهذا الحرم لم تُوثق في الدليل بعد.',
                    'Verified GPS coordinates for this campus have not been added yet.',
                  )}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {hasValidCoords && googleMapsDirectionsUrl && (
              <a href={googleMapsDirectionsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                <Navigation size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{t('الاتجاهات عبر خرائط جوجل', 'Google Maps directions')}</span>
                <ExternalLink size={13} strokeWidth={1.75} aria-hidden="true" />
              </a>
            )}
            {hasValidCoords && coordSourceUrl && (
              <a href={coordSourceUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
                <span>{t('مصدر الإحداثيات', 'Coordinate source')}</span>
                <ExternalLink size={13} strokeWidth={1.75} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {hasValidCoords ? (
          <div>
            <CampusMap universities={[detail]} lang={lang} selectedId={detail.id} compact />
            <div style={{ marginTop: '8px', fontSize: '12.5px', color: 'var(--ink-muted)' }} className="tabular">
              {t('الإحداثيات:', 'Coordinates:')} <span dir="ltr">{detail.latitude!.toFixed(5)}, {detail.longitude!.toFixed(5)}</span>
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: '22px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <MapPin size={22} strokeWidth={1.75} style={{ color: 'var(--accent-clay)', flexShrink: 0 }} aria-hidden="true" />
              <div>
                <strong style={{ display: 'block', fontSize: '14.5px' }}>
                  {t('دبوس GPS قيد التحقق', 'GPS pin pending verification')}
                </strong>
                <span style={{ fontSize: '13.5px', color: 'var(--ink-secondary)' }}>
                  {t(
                    'يمكنك البحث عن موقع الجامعة مباشرة على خرائط جوجل لحين توثيق الإحداثيات.',
                    'Search for this campus directly on Google Maps until verified coordinates are added.',
                  )}
                </span>
              </div>
            </div>
            {googleMapsSearchUrl && (
              <a href={googleMapsSearchUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                <MapPin size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{t('ابحث على خرائط جوجل', 'Search on Google Maps')}</span>
                <ExternalLink size={13} strokeWidth={1.75} aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </section>

      {/* Interactive First-Year Cost Estimator (rendered whenever university has researched programs with fees) */}
      {estimatorPrograms.length > 0 && (
        <FirstYearCostEstimator
          detail={detail}
          programs={estimatorPrograms}
          lang={lang}
          t={t}
          usdToEgpRate={workspace.usdToEgpRate}
          setUsdToEgpRate={setUsdToEgpRate}
        />
      )}

      {/* Structured Published Tuition, Admissions & Additional Costs */}
      <section className="section-block" aria-labelledby="tuition-adm-heading">
        <div className="section-head">
          <div>
            <h2 id="tuition-adm-heading">{t('الرسوم والقبول والتكاليف الإضافية المنشورة', 'Published tuition, admissions & additional costs')}</h2>
            <p>
              {t(
                'جميع البيانات المالية وشروط القبول منقولة عن الصفحات الرسمية للجامعة. تحقّق دائمًا من التحديثات قبل السداد.',
                'All tuition and admission figures reflect official university publications. Confirm current terms before paying.',
              )}
            </p>
          </div>
        </div>

        {!hasTuitionSection ? (
          <div className="notice-box">
            <Info size={18} strokeWidth={1.75} aria-hidden="true" />
            <div>
              <strong>{t('الرسوم وشروط القبول غير مسجلة كبيانات مهيكلة بعد', 'Structured tuition & admission details are not yet recorded')}</strong>
              <p style={{ marginTop: '4px' }}>
                {t(
                  'عدم وجود أرقام مصروفات هنا لا يعني أن الدراسة مجانية. راجع الموقع الرسمي للجامعة أو دليل البرامج أدناه.',
                  'The absence of published tuition figures here does not mean tuition is free. Check the official university website or program catalog below.',
                )}
              </p>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* Tuition Summary & Structured Fee Records */}
            {(detail.feeAr || detail.feeEn || detail.feeRecords.length > 0) && (
              <div
                style={{
                  padding: '20px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  <h3 style={{ fontSize: '17px' }}>{t('المصروفات الدراسية المنشورة', 'Published tuition records')}</h3>
                  {feeSourceUrl && (
                    <a href={feeSourceUrl} target="_blank" rel="noopener noreferrer" className="inline-link">
                      <span>{t('صفحة المصروفات الرسمية', 'Official tuition page')}</span>
                      <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
                    </a>
                  )}
                </div>

                {(detail.feeAr || detail.feeEn) && (
                  <p style={{ color: 'var(--ink-secondary)', lineHeight: 1.8, marginBottom: detail.feeRecords.length > 0 ? '14px' : 0 }}>
                    {pickText(lang, detail.feeAr, detail.feeEn)}
                  </p>
                )}

                {detail.feeRecords.length > 0 && (
                  <div className="detail-grid" style={{ marginBlock: 0 }}>
                    {detail.feeRecords.map((rec, idx) => {
                      const recSource = sanitizeHttpUrl(rec.source);
                      return (
                        <div key={idx} className="detail-cell" style={{ background: 'var(--bg-canvas)' }}>
                          <small className="tabular">{rec.year}</small>
                          <strong>
                            <BidiText text={rec.applicant} />
                          </strong>
                          <div className="tabular" style={{ fontSize: '16px', fontWeight: 800, color: 'var(--accent-clay)' }}>
                            {rec.amount != null
                              ? `${formatCurrency(rec.amount, rec.currency, lang)} / ${formatFeeBasis(rec.basis, lang)}`
                              : t('راجع المصدر', 'Check source')}
                          </div>
                          {recSource && (
                            <a href={recSource} target="_blank" rel="noopener noreferrer" className="inline-link" style={{ fontSize: '12.5px', marginTop: '4px' }}>
                              <span>{t('المصدر الرسمي', 'Official source')}</span>
                              <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Admission Details & Records */}
            {(detail.admitAr || detail.admitEn || detail.admissionRecords.length > 0) && (
              <div
                style={{
                  padding: '20px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  <h3 style={{ fontSize: '17px' }}>{t('شروط القبول والتقديم المنشورة', 'Published admission details')}</h3>
                  {admSourceUrl && (
                    <a href={admSourceUrl} target="_blank" rel="noopener noreferrer" className="inline-link">
                      <span>{t('صفحة القبول الرسمية', 'Official admissions page')}</span>
                      <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
                    </a>
                  )}
                </div>

                {(detail.admitAr || detail.admitEn) && (
                  <p style={{ color: 'var(--ink-secondary)', lineHeight: 1.8, marginBottom: detail.admissionRecords.length > 0 ? '14px' : 0 }}>
                    {pickText(lang, detail.admitAr, detail.admitEn)}
                  </p>
                )}

                {detail.admissionRecords.length > 0 && (
                  <div className="detail-grid" style={{ marginBlock: 0 }}>
                    {detail.admissionRecords.map((rec, idx) => {
                      const recSource = sanitizeHttpUrl(rec.source);
                      return (
                        <div key={idx} className="detail-cell" style={{ background: 'var(--bg-canvas)' }}>
                          <small>{t('الشهادة / المسار', 'Certificate / route')}</small>
                          <strong>
                            <BidiText text={rec.certificate} />
                          </strong>
                          {rec.minimum != null && (
                            <div className="tabular" style={{ fontSize: '15px', fontWeight: 800, color: 'var(--ink-primary)' }}>
                              {rec.minimum}
                              {rec.unit === 'percent' ? '%' : rec.unit ? ` ${rec.unit}` : ''}
                            </div>
                          )}
                          {rec.meaning && (
                            <span style={{ fontSize: '13px', color: 'var(--ink-secondary)' }}>
                              <BidiText text={rec.meaning} />
                            </span>
                          )}
                          {recSource && (
                            <a href={recSource} target="_blank" rel="noopener noreferrer" className="inline-link" style={{ fontSize: '12.5px', marginTop: '4px' }}>
                              <span>{t('مصدر القبول', 'Admissions source')}</span>
                              <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Additional / Hidden Costs */}
            {(detail.additionalCosts.length > 0 || detail.hiddenAr || detail.hiddenEn) && (
              <div
                style={{
                  padding: '20px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                }}
              >
                <h3 style={{ fontSize: '17px', marginBottom: '12px' }}>
                  {t('التكاليف الإضافية والملاحظات المالية المنشورة', 'Additional published costs & notes')}
                </h3>
                {detail.additionalCosts.length > 0 ? (
                  <div className="detail-grid" style={{ marginBlock: 0 }}>
                    {detail.additionalCosts.map((c, idx) => {
                      const cSource = sanitizeHttpUrl(c.source);
                      return (
                        <div key={idx} className="detail-cell" style={{ background: 'var(--bg-canvas)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                            <strong>{pickText(lang, c.titleAr, c.titleEn)}</strong>
                            <span className={`badge ${c.mandatory ? 'badge-warn' : ''}`}>
                              {c.mandatory ? t('إلزامي', 'Mandatory') : t('اختياري / مشروط', 'Optional / conditional')}
                            </span>
                          </div>
                          <p style={{ fontSize: '13.5px', color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
                            {pickText(lang, c.detailAr, c.detailEn)}
                          </p>
                          {cSource && (
                            <a href={cSource} target="_blank" rel="noopener noreferrer" className="inline-link" style={{ fontSize: '12.5px', marginTop: '4px' }}>
                              <span>{t('المصدر الرسمي', 'Official source')}</span>
                              <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ color: 'var(--ink-secondary)', lineHeight: 1.8 }}>
                    {pickText(lang, detail.hiddenAr, detail.hiddenEn)}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Researched Program Cards */}
      {researchedPrograms.length > 0 && (
        <section className="section-block" aria-labelledby="researched-programs-heading">
          <div className="section-head">
            <div>
              <h2 id="researched-programs-heading">
                {t(
                  `سجلات البرامج والرسوم الموثقة (${formatNumber(researchedPrograms.length, lang)})`,
                  `Verified program & fee records (${formatNumber(researchedPrograms.length, lang)})`,
                )}
              </h2>
              <p>
                {t(
                  'برامج راجعنا فيها الرسوم الرسمية والتكاليف الإضافية وشروط القبول المنشورة مباشرة من الجامعة.',
                  'Programs with directly reviewed official tuition schedules, additional costs, and admissions notes.',
                )}
              </p>
            </div>
          </div>

          <div className="card-grid">
            {researchedPrograms.map((p) => (
              <ProgramCard key={p.id} program={p} />
            ))}
          </div>
        </section>
      )}

      {/* Searchable, Filterable In-Profile Program Catalog */}
      {detail.programCatalog && detail.programCatalog.programs.length > 0 && (
        <section className="section-block" id="profile-program-catalog" aria-labelledby="in-profile-catalog-heading">
          <div className="section-head">
            <div>
              <h2 id="in-profile-catalog-heading">
                {t(
                  `دليل البرامج والتخصصات في الجامعة (${formatNumber(detail.programCatalog.programs.length, lang)})`,
                  `University program catalog (${formatNumber(detail.programCatalog.programs.length, lang)})`,
                )}
              </h2>
              <p>
                {detail.programCatalog.sourceType === 'university-official'
                  ? t('قائمة برامج منشورة من الموقع الرسمي للجامعة.', 'Program catalog sourced from the official university website.')
                  : t('قائمة برامج منشورة عبر منصة ادرس في مصر (Study in Egypt) التابعة لوزارة التعليم العالي.', 'Program catalog sourced from the Ministry-supervised Study in Egypt platform.')}
                {detail.programCatalog.checkedAt && (
                  <>
                    {' · '}
                    <span className="tabular">
                      {t(`مراجعة: ${detail.programCatalog.checkedAt}`, `Checked: ${detail.programCatalog.checkedAt}`)}
                    </span>
                  </>
                )}
              </p>
            </div>
            {sanitizeHttpUrl(detail.programCatalog.source) && (
              <a
                href={sanitizeHttpUrl(detail.programCatalog.source)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-link"
              >
                <span>{t('افتح قائمة المصدر الكاملة', 'Open source catalog')}</span>
                <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
              </a>
            )}
          </div>

          {(detail.programCatalog.coverageNoteAr || detail.programCatalog.coverageNoteEn || detail.programCatalog.feeNoteAr || detail.programCatalog.feeNoteEn) && (
            <div className="notice-box" style={{ marginTop: 0 }}>
              <Info size={18} strokeWidth={1.75} aria-hidden="true" />
              <div>
                {(detail.programCatalog.coverageNoteAr || detail.programCatalog.coverageNoteEn) && (
                  <p style={{ marginBottom: '4px' }}>
                    {pickText(lang, detail.programCatalog.coverageNoteAr, detail.programCatalog.coverageNoteEn)}
                  </p>
                )}
                {(detail.programCatalog.feeNoteAr || detail.programCatalog.feeNoteEn) && (
                  <p>{pickText(lang, detail.programCatalog.feeNoteAr, detail.programCatalog.feeNoteEn)}</p>
                )}
              </div>
            </div>
          )}

          <div className="filter-panel">
            <div className="filter-grid">
              <div className="field">
                <label htmlFor="profile-prog-search">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Search size={14} strokeWidth={1.75} aria-hidden="true" />
                    {t('ابحث في برامج هذه الجامعة', 'Search programs at this university')}
                  </span>
                </label>
                <input
                  id="profile-prog-search"
                  type="search"
                  value={progSearch}
                  onChange={(e) => setProgSearch(e.target.value)}
                  placeholder={t('ابحث بالاسم أو الكلية أو الوصف…', 'Search by name, faculty, or description…')}
                />
              </div>

              {catalogFaculties.length > 1 && (
                <div className="field">
                  <label htmlFor="profile-prog-faculty">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Layers size={14} strokeWidth={1.75} aria-hidden="true" />
                      {t('الكلية', 'Faculty')}
                    </span>
                  </label>
                  <select
                    id="profile-prog-faculty"
                    value={progFaculty}
                    onChange={(e) => setProgFaculty(e.target.value)}
                  >
                    <option value="">{t('جميع الكليات', 'All faculties')}</option>
                    {catalogFaculties.map((f) => (
                      <option key={f.key} value={f.key}>
                        {pickText(lang, f.ar, f.en)} ({formatNumber(f.count, lang)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="field">
                <label htmlFor="profile-prog-fee">{t('حقل الرسوم في القائمة', 'Catalog fee listing')}</label>
                <select
                  id="profile-prog-fee"
                  value={progFeeFilter}
                  onChange={(e) => setProgFeeFilter(e.target.value as 'all' | 'usd' | 'unlisted')}
                >
                  <option value="all">
                    {t(`الكل (${formatNumber(catalogFeeStats.total, lang)})`, `All (${formatNumber(catalogFeeStats.total, lang)})`)}
                  </option>
                  <option value="usd">
                    {t(
                      `بها قيمة بالدولار (${formatNumber(catalogFeeStats.withUsd, lang)})`,
                      `USD listed (${formatNumber(catalogFeeStats.withUsd, lang)})`,
                    )}
                  </option>
                  <option value="unlisted">
                    {t(
                      `غير مدرجة (${formatNumber(catalogFeeStats.unlisted, lang)})`,
                      `Unlisted (${formatNumber(catalogFeeStats.unlisted, lang)})`,
                    )}
                  </option>
                </select>
              </div>
            </div>
          </div>

          <div className="results-bar" role="status" aria-live="polite">
            <span className="tabular">
              {t(
                `عرض ${formatNumber(visibleCatalogPrograms.length, lang)} من أصل ${formatNumber(filteredCatalogPrograms.length, lang)} برنامج`,
                `Showing ${formatNumber(visibleCatalogPrograms.length, lang)} of ${formatNumber(filteredCatalogPrograms.length, lang)} programs`,
              )}
            </span>
            {(progSearch || progFaculty || progFeeFilter !== 'all') && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setProgSearch('');
                  setProgFaculty('');
                  setProgFeeFilter('all');
                }}
              >
                <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>{t('مسح فلاتر البرامج', 'Reset program filters')}</span>
              </button>
            )}
          </div>

          {filteredCatalogPrograms.length === 0 ? (
            <div className="empty-state">
              <GraduationCap size={30} strokeWidth={1.75} aria-hidden="true" />
              <h3>{t('لا توجد برامج مطابقة لبحثك', 'No matching programs found')}</h3>
              <p>{t('جرّب كلمة بحث أخرى أو اختر كل الكليات.', 'Try a broader keyword or select all faculties.')}</p>
            </div>
          ) : (
            <>
              <div className="catalog-list">
                {visibleCatalogPrograms.map((p) => {
                  const progTitle = pickText(lang, p.nameAr, p.nameEn);
                  const facultyTitle = pickText(lang, p.facultyAr, p.facultyEn);
                  const descText = pickText(lang, p.descriptionAr, p.descriptionEn);
                  const fieldGuide = STUDY_FIELD_MAP[p.fieldId];
                  const isEntrySaved = workspace.savedCatalog.includes(p.uid);
                  const compareKey = `cat:${p.uid}`;
                  const isEntryCompared = workspace.comparedPrograms.includes(compareKey);
                  const entrySourceUrl = sanitizeHttpUrl(p.source);

                  return (
                    <article key={p.uid} className="catalog-row">
                      <div className="catalog-row-head">
                        <div style={{ minWidth: 0 }}>
                          <h3>
                            <BidiText text={progTitle} />
                          </h3>
                          {facultyTitle && (
                            <div className="catalog-row-meta" style={{ marginTop: '4px' }}>
                              <BidiText text={facultyTitle} />
                            </div>
                          )}
                        </div>
                        {p.feeUSD != null ? (
                          <span className="badge badge-warn tabular" style={{ flexShrink: 0 }}>
                            USD {formatNumber(p.feeUSD, lang)}
                          </span>
                        ) : (
                          <span className="badge" style={{ flexShrink: 0 }}>
                            {t('الرسوم غير مدرجة', 'Fee unlisted')}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {fieldGuide && <span className="badge">{t(fieldGuide.shortAr, fieldGuide.shortEn)}</span>}
                        {p.type && <span className="badge">{formatProgramType(p.type, lang)}</span>}
                        {p.creditHours && (
                          <span className="badge tabular">
                            {t(`${p.creditHours} ساعة معتمدة`, `${p.creditHours} credit hrs`)}
                          </span>
                        )}
                        {(p.minYears || p.maxYears) && (
                          <span className="badge tabular">
                            {p.minYears}
                            {p.maxYears && p.maxYears !== p.minYears ? `–${p.maxYears}` : ''} {t('سنوات', 'yrs')}
                          </span>
                        )}
                        {p.semesters && (
                          <span className="badge tabular">
                            {t(`${p.semesters} فصول`, `${p.semesters} semesters`)}
                          </span>
                        )}
                        {p.availability === 'coming-soon' ? (
                          <span className="badge badge-warn">{t('قريبًا حسب المصدر', 'Coming soon')}</span>
                        ) : p.availability ? (
                          <span className="badge">{p.availability}</span>
                        ) : null}
                      </div>

                      {descText && (
                        <details className="tbn-details" style={{ background: 'var(--bg-canvas)' }}>
                          <summary style={{ padding: '10px 12px', fontSize: '13px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <FileText size={14} strokeWidth={1.75} aria-hidden="true" />
                              {t('وصف البرنامج والتخصصات من المصدر', 'Program overview & details from source')}
                            </span>
                          </summary>
                          <div
                            className="details-body"
                            style={{
                              padding: '10px 12px',
                              fontSize: '13px',
                              color: 'var(--ink-secondary)',
                              whiteSpace: 'pre-line',
                              lineHeight: 1.75,
                            }}
                          >
                            <BidiText text={descText} />
                          </div>
                        </details>
                      )}

                      <div className="catalog-row-foot">
                        <div className="catalog-row-actions">
                          <button
                            type="button"
                            className={`btn btn-sm ${isEntrySaved ? 'btn-accent' : 'btn-secondary'}`}
                            aria-pressed={isEntrySaved}
                            onClick={() => toggleSaveCatalogEntry(p.uid)}
                          >
                            {isEntrySaved ? <Check size={14} strokeWidth={2} aria-hidden="true" /> : <Bookmark size={14} strokeWidth={1.75} aria-hidden="true" />}
                            <span>{isEntrySaved ? t('محفوظ', 'Saved') : t('احفظ', 'Save')}</span>
                          </button>

                          <button
                            type="button"
                            className={`btn btn-sm ${isEntryCompared ? 'btn-accent' : 'btn-secondary'}`}
                            aria-pressed={isEntryCompared}
                            onClick={() => toggleCompareProgram(compareKey)}
                          >
                            <GitCompareArrows size={14} strokeWidth={1.75} aria-hidden="true" />
                            <span>{isEntryCompared ? t('بالمقارنة', 'Compared') : t('قارن', 'Compare')}</span>
                          </button>
                        </div>

                        {entrySourceUrl && (
                          <a
                            href={entrySourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-link"
                            style={{ fontSize: '12.5px' }}
                          >
                            <span>{t('المصدر الرسمي', 'Official source')}</span>
                            <ExternalLink size={13} strokeWidth={1.75} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {remainingCatalogPrograms > 0 && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: '20px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setProgVisibleCount((c) => c + CATALOG_PAGE_SIZE)}
                  >
                    {t(
                      `اعرض ${formatNumber(Math.min(CATALOG_PAGE_SIZE, remainingCatalogPrograms), lang)} برنامجًا إضافيًا (المتبقي ${formatNumber(remainingCatalogPrograms, lang)})`,
                      `Show ${formatNumber(Math.min(CATALOG_PAGE_SIZE, remainingCatalogPrograms), lang)} more programs (${formatNumber(remainingCatalogPrograms, lang)} remaining)`,
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Faculties Grid */}
      {detail.faculties.length > 0 && (
        <section className="section-block" aria-labelledby="faculties-heading">
          <div className="section-head">
            <div>
              <h2 id="faculties-heading">
                {t(
                  `الكليات والمدارس (${formatNumber(detail.faculties.length, lang)})`,
                  `Faculties & schools (${formatNumber(detail.faculties.length, lang)})`,
                )}
              </h2>
            </div>
            {sanitizeHttpUrl(detail.facultySource) && (
              <a
                href={sanitizeHttpUrl(detail.facultySource)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-link"
              >
                <span>{t('مصدر قائمة الكليات', 'Faculties source')}</span>
                <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="detail-grid">
            {detail.faculties.map((f, idx) => {
              const facultyName = pickText(lang, f.nameAr, f.nameEn);
              const fSource = sanitizeHttpUrl(f.source);
              return (
                <div key={`${f.nameEn || f.nameAr}-${idx}`} className="detail-cell">
                  <strong>
                    <BidiText text={facultyName} />
                  </strong>
                  {lang === 'ar' && f.nameAr && f.nameEn && f.nameAr !== f.nameEn && (
                    <small>
                      <BidiText text={f.nameEn} />
                    </small>
                  )}
                  {fSource && (
                    <a
                      href={fSource}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-link"
                      style={{ fontSize: '12.5px', marginTop: 'auto', paddingTop: '6px' }}
                    >
                      <span>{t('المصدر', 'Source')}</span>
                      <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Lightbox Modal for Campus Gallery */}
      <Modal
        open={Boolean(activeLightboxPhoto)}
        onClose={() => setLightboxIndex(null)}
        title={
          activeLightboxPhoto
            ? `${displayName} (${(lightboxIndex ?? 0) + 1} / ${galleryPhotos.length})`
            : displayName
        }
      >
        {activeLightboxPhoto && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <img
                src={activeLightboxPhoto.url}
                alt={cleanPhotoAlt(
                  pickText(lang, activeLightboxPhoto.altAr, activeLightboxPhoto.altEn),
                  t(
                    `${displayName} — صورة الحرم ${(lightboxIndex ?? 0) + 1}`,
                    `${displayName} — campus photo ${(lightboxIndex ?? 0) + 1}`,
                  ),
                )}
                style={{ width: '100%', maxHeight: '62vh', objectFit: 'contain', display: 'block' }}
              />
            </div>

            {galleryPhotos.length > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setLightboxIndex((curr) =>
                      curr == null ? 0 : (curr - 1 + galleryPhotos.length) % galleryPhotos.length,
                    )
                  }
                >
                  {lang === 'ar' ? <ChevronRight size={16} aria-hidden="true" /> : <ChevronLeft size={16} aria-hidden="true" />}
                  <span>{t('السابقة', 'Previous')}</span>
                </button>
                <span className="tabular" style={{ fontSize: '13px', color: 'var(--ink-secondary)' }}>
                  {formatNumber((lightboxIndex ?? 0) + 1, lang)} / {formatNumber(galleryPhotos.length, lang)}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setLightboxIndex((curr) =>
                      curr == null ? 0 : (curr + 1) % galleryPhotos.length,
                    )
                  }
                >
                  <span>{t('التالية', 'Next')}</span>
                  {lang === 'ar' ? <ChevronLeft size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default UniversityProfilePage;
