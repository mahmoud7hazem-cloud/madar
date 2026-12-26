import { describe, expect, it } from 'vitest';
import {
  formatFeeBasis,
  isLatinOnly,
  normalizeSearchText,
  pickText,
  splitPhoneList,
} from '../text';
import { classifyBudget, estimateProgramAnnualCost } from '../pricing';
import type { ResearchedProgram } from '../../types/catalog';

describe('bilingual text normalization & formatting', () => {
  it('normalizes Arabic alef, taa marbuta, alef maqsura, diacritics, and Arabic-Indic numerals', () => {
    expect(normalizeSearchText('أكاديمية ٦ أكتوبر')).toBe('اكاديميه 6 اكتوبر');
    expect(normalizeSearchText('الجامعة الأهلية بالإسكندرية')).toBe('الجامعه الاهليه بالاسكندريه');
    expect(normalizeSearchText('مستشفى ومُختبرات')).toBe('مستشفي ومختبرات');
    expect(normalizeSearchText('\u2060جامعة القاهرة الجديدة')).toBe('جامعه القاهره الجديده');
  });

  it('detects Latin-only text for bidi isolation', () => {
    expect(isLatinOnly('Accounting and Auditing')).toBe(true);
    expect(isLatinOnly('المحاسبة والمراجعة')).toBe(false);
    expect(isLatinOnly('الصيدلة Pharm-D')).toBe(false);
  });

  it('picks localized text with graceful fallback', () => {
    expect(pickText('ar', 'القاهرة', 'Cairo')).toBe('القاهرة');
    expect(pickText('en', 'القاهرة', 'Cairo')).toBe('Cairo');
    expect(pickText('ar', '', 'Cairo')).toBe('Cairo');
  });

  it('formats all fee bases in Arabic and English (including annual & credit hour)', () => {
    expect(formatFeeBasis('annual', 'ar')).toBe('سنويًا');
    expect(formatFeeBasis('academic year', 'ar')).toBe('سنويًا');
    expect(formatFeeBasis('semester', 'ar')).toBe('لكل فصل دراسي');
    expect(formatFeeBasis('credit hour', 'ar')).toBe('لكل ساعة معتمدة');
    expect(formatFeeBasis('semester', 'en')).toBe('per semester');
  });

  it('splits concatenated multi-number phone strings into distinct callable numbers', () => {
    expect(splitPhoneList('0133231011 - 0133231012 - 0133213514')).toEqual([
      '0133231011',
      '0133231012',
      '0133213514',
    ]);
    expect(splitPhoneList('+226831231 / +226831417')).toEqual(['+226831231', '+226831417']);
  });
});

describe('pricing & budget classification', () => {
  const baseProgram: ResearchedProgram = {
    id: 'test-prog',
    universityId: 'guc',
    fieldId: 'engineering',
    nameAr: 'الهندسة',
    nameEn: 'Engineering',
    cityAr: 'القاهرة الجديدة',
    cityEn: 'New Cairo',
    governorateAr: 'القاهرة',
    governorateEn: 'Cairo',
    language: 'en',
    years: 5,
    academicYear: '2026-2027',
    certificateRoute: 'Egyptian new entrants',
    fee: {
      value: 220000,
      currency: 'EGP',
      basis: 'semester',
      categories: { A: 177400, B: 201150, C: 220000 },
      categoryThresholds: {},
      components: [],
      labelAr: '',
      labelEn: '',
      extraAr: '',
      extraEn: '',
      source: 'https://guc.edu.eg/',
    },
    additionalCosts: [],
    admission: null,
    admissionScores: [],
    source: 'https://guc.edu.eg/',
    admissionsSource: 'https://guc.edu.eg/',
    sourceLabel: 'GUC',
    updated: '2026-11-03',
  };

  it('normalizes semester EGP tuition x2 for annual budget matching', () => {
    const est = estimateProgramAnnualCost(baseProgram, 50);
    expect(est.egpAnnual).toBe(440000);
    expect(est.usdAnnual).toBeNull();
    expect(classifyBudget(est, 500000, false)).toBe('within');
    expect(classifyBudget(est, 350000, false)).toBe('over');
  });

  it('handles dual-currency EGP + USD tuition components honestly', () => {
    const dualProg: ResearchedProgram = {
      ...baseProgram,
      fee: {
        ...baseProgram.fee!,
        basis: 'academic year',
        categories: {},
        components: [
          { labelAr: 'سنوي', labelEn: 'Annual', amount: 230000, currency: 'EGP', basis: 'academic year' },
          { labelAr: 'إضافي', labelEn: 'Extra', amount: 1800, currency: 'USD', basis: 'academic year' },
        ],
      },
    };
    const est = estimateProgramAnnualCost(dualProg, 50);
    expect(est.egpAnnual).toBe(230000);
    expect(est.usdAnnual).toBe(1800);
    expect(est.combinedEstimateEgp).toBe(320000);
    expect(classifyBudget(est, 350000, false)).toBe('unknown');
    expect(classifyBudget(est, 350000, true)).toBe('within');
    expect(classifyBudget(est, 300000, true)).toBe('over');
  });

  it('marks credit-hour tuition as needing confirmation', () => {
    const creditProg: ResearchedProgram = {
      ...baseProgram,
      fee: {
        ...baseProgram.fee!,
        basis: 'credit hour',
        currency: 'USD',
        value: 700,
        categories: {},
      },
    };
    const est = estimateProgramAnnualCost(creditProg, 50);
    expect(classifyBudget(est, 500000, true)).toBe('unknown');
  });
});
