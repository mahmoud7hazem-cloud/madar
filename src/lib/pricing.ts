import type { Language, ResearchedProgram } from '../types/catalog';
import { formatCurrency, formatFeeBasis } from './text';

export interface AnnualEstimateResult {
  egpAnnual: number | null;
  usdAnnual: number | null;
  combinedEstimateEgp: number | null;
  isEstimated: boolean;
  basisNoteAr: string;
  basisNoteEn: string;
}

/**
 * Computes a transparent, conservative upper-bound annual fee estimate for filtering/comparison.
 * - Never hides USD charges inside EGP figures; keeps currencies separate and only sums an
 *   optional user-supplied estimate rate when requested.
 * - Transparently normalizes semester fees x 2 for annual budget matching.
 */
export function estimateProgramAnnualCost(
  p: ResearchedProgram,
  usdToEgpRate: number,
): AnnualEstimateResult {
  const f = p.fee;
  if (!f) {
    return {
      egpAnnual: null,
      usdAnnual: null,
      combinedEstimateEgp: null,
      isEstimated: false,
      basisNoteAr: 'الرسوم غير متاحة كبيانات رقمية مقروءة',
      basisNoteEn: 'Tuition not available as readable numeric data',
    };
  }

  const basis = (f.basis || '').toLowerCase();
  const isSemester = basis === 'semester';
  const isCreditHour = basis === 'credit hour';
  const mult = isSemester ? 2 : 1;

  if (isCreditHour) {
    return {
      egpAnnual: null,
      usdAnnual: null,
      combinedEstimateEgp: null,
      isEstimated: false,
      basisNoteAr: 'الرسوم بالساعة المعتمدة وتعتمد على عدد الساعات المسجلة',
      basisNoteEn: 'Charged per credit hour; annual total depends on credits taken',
    };
  }

  let egpAnnual = 0;
  let usdAnnual = 0;

  if (f.components.length > 0) {
    for (const c of f.components) {
      const cMult = (c.basis || '').toLowerCase() === 'semester' ? 2 : 1;
      if (c.currency === 'EGP') egpAnnual += c.amount * cMult;
      else if (c.currency === 'USD') usdAnnual += c.amount * cMult;
    }
  } else {
    const catValues = Object.values(f.categories || {}).filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v),
    );
    const highest = catValues.length > 0 ? Math.max(...catValues) : f.value ?? 0;
    if (f.currency === 'EGP') egpAnnual = highest * mult;
    else if (f.currency === 'USD') usdAnnual = highest * mult;
  }

  const hasEgp = egpAnnual > 0;
  const hasUsd = usdAnnual > 0;
  const combinedEstimateEgp =
    hasEgp || hasUsd
      ? Math.round((hasEgp ? egpAnnual : 0) + (hasUsd && usdToEgpRate > 0 ? usdAnnual * usdToEgpRate : 0))
      : null;

  return {
    egpAnnual: hasEgp ? egpAnnual : null,
    usdAnnual: hasUsd ? usdAnnual : null,
    combinedEstimateEgp,
    isEstimated: isSemester || hasUsd,
    basisNoteAr: isSemester
      ? 'الرسوم منشورة بالفصل الدراسي (تقدير السنة = فصلان)'
      : hasUsd
        ? 'يتضمن جزءًا بالدولار محوّلًا بسعر الصرف التقديري الذي أدخلته'
        : 'أعلى فئة سنوية منشورة بالجنيه',
    basisNoteEn: isSemester
      ? 'Published per semester (annual comparison uses 2 semesters)'
      : hasUsd
        ? 'Includes a USD component converted with your reference rate'
        : 'Highest published annual EGP tier',
  };
}

export function formatResearchedFee(p: ResearchedProgram, lang: Language): string {
  const f = p.fee;
  if (!f) {
    return lang === 'ar'
      ? 'غير منشورة نصيًا · لا تفترض أنها مجانية'
      : 'Not published as readable data · Not free';
  }
  if (f.components.length > 0) {
    return f.components
      .map((c) => `${formatCurrency(c.amount, c.currency, lang)} / ${formatFeeBasis(c.basis, lang)}`)
      .join(' + ');
  }
  const label = lang === 'ar' ? f.labelAr : f.labelEn;
  if (label) return label;
  if (f.value != null) {
    return `${formatCurrency(f.value, f.currency, lang)} / ${formatFeeBasis(f.basis, lang)}`;
  }
  return lang === 'ar' ? 'راجع المصدر الرسمي' : 'Check official source';
}

type BudgetBucket = 'within' | 'over' | 'unknown';

export function classifyBudget(
  estimate: AnnualEstimateResult,
  budgetEgp: number,
  includeUsdEstimate: boolean,
): BudgetBucket {
  if (!budgetEgp || budgetEgp <= 0) return 'within';
  if (estimate.usdAnnual && !includeUsdEstimate) return 'unknown';
  const compareVal = includeUsdEstimate ? estimate.combinedEstimateEgp : estimate.egpAnnual;
  if (compareVal == null || compareVal <= 0) return 'unknown';
  return compareVal <= budgetEgp ? 'within' : 'over';
}
