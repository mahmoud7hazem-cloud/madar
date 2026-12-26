import type { Language } from '../types/catalog';

const ARABIC_INDIC_DIGITS = /[٠-٩]/g;
const EXTENDED_ARABIC_DIGITS = /[۰-۹]/g;

export function normalizeSearchText(input: string): string {
  return String(input || '')
    .replace(ARABIC_INDIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u064B-\u065F\u0670\u0300-\u036f]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

export function pickText(lang: Language, ar: string | undefined | null, en: string | undefined | null): string {
  const arClean = (ar || '').trim();
  const enClean = (en || '').trim();
  if (lang === 'ar') return arClean || enClean;
  return enClean || arClean;
}

export function isLatinOnly(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  return /[A-Za-z]/.test(trimmed) && !/[\u0600-\u06FF]/.test(trimmed);
}

export function formatNumber(value: number | null | undefined, lang: Language): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return Number(value).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US');
}

export function formatCurrency(amount: number, currency: string, lang: Language): string {
  const num = formatNumber(Math.round(amount), lang);
  if (currency === 'EGP') return lang === 'ar' ? `${num} ج.م` : `EGP ${num}`;
  if (currency === 'USD') return lang === 'ar' ? `${num} دولار` : `USD ${num}`;
  return `${num} ${currency}`;
}

export function formatFeeBasis(basis: string | undefined, lang: Language): string {
  const b = (basis || '').toLowerCase().trim();
  if (b === 'annual' || b === 'academic year' || b === 'year') {
    return lang === 'ar' ? 'سنويًا' : 'per year';
  }
  if (b === 'semester') {
    return lang === 'ar' ? 'لكل فصل دراسي' : 'per semester';
  }
  if (b === 'credit hour') {
    return lang === 'ar' ? 'لكل ساعة معتمدة' : 'per credit hour';
  }
  return lang === 'ar' ? 'حسب المصدر' : basis || 'as published';
}

export function formatTeachingLanguage(code: string | undefined, lang: Language): string {
  if (code === 'en') return lang === 'ar' ? 'الإنجليزية' : 'English';
  if (code === 'ar') return lang === 'ar' ? 'العربية' : 'Arabic';
  return lang === 'ar' ? 'غير مذكورة' : 'Not stated';
}

export function formatProgramType(type: string | undefined, lang: Language): string {
  const key = (type || '').trim();
  const map: Record<string, [string, string]> = {
    creditHours: ['ساعات معتمدة', 'Credit hours'],
    special: ['برنامج خاص', 'Special program'],
    general: ['برنامج عام', 'General program'],
    dualDegree: ['شهادة مزدوجة', 'Dual degree'],
    Track: ['مسار تخصصي', 'Track'],
    Program: ['برنامج', 'Program'],
    'BBA specialization': ['تخصص إدارة أعمال', 'BBA specialization'],
    'Featured programme': ['برنامج مميز', 'Featured program'],
    'Specialization track': ['مسار تخصصي', 'Specialization track'],
    'Analytics option': ['مسار تحليلات', 'Analytics option'],
    'Planned programme': ['برنامج مخطط', 'Planned program'],
    'Focus area': ['مجال تركيز', 'Focus area'],
    'Major option': ['خيار تخصص رئيسي', 'Major option'],
  };
  const found = map[key];
  if (found) return lang === 'ar' ? found[0] : found[1];
  return key;
}

export function formatCertificateRoute(route: string | undefined, lang: Language): string {
  const key = (route || '').trim();
  const map: Record<string, [string, string]> = {
    'Thanaweya Amma Egyptian': ['الثانوية العامة المصرية', 'Egyptian Thanaweya Amma'],
    'Egyptian new entrants': ['الطلاب المصريون الجدد', 'New Egyptian entrants'],
    thanaweya: ['الثانوية العامة المصرية', 'Egyptian Thanaweya Amma'],
    egyptian: ['الطلاب المصريون الجدد', 'New Egyptian entrants'],
  };
  const found = map[key];
  if (found) return lang === 'ar' ? found[0] : found[1];
  return key || (lang === 'ar' ? 'الثانوية العامة المصرية' : 'Egyptian secondary certificate');
}

export function formatRegionName(region: string, lang: Language): string {
  const map: Record<string, [string, string]> = {
    'greater-cairo': ['القاهرة الكبرى', 'Greater Cairo'],
    'alexandria-west': ['الإسكندرية والشمال الغربي', 'Alexandria & Northwest'],
    delta: ['الدلتا ووسط مصر', 'Nile Delta'],
    'canal-sinai': ['القناة وسيناء', 'Suez Canal & Sinai'],
    'upper-egypt': ['الصعيد والبحر الأحمر', 'Upper Egypt & Red Sea'],
    unverified: ['موقع قيد التحقق', 'Location pending verification'],
  };
  const found = map[region];
  return found ? (lang === 'ar' ? found[0] : found[1]) : region;
}

export function splitPhoneList(raw: string | undefined | null): string[] {
  if (!raw) return [];
  const rough = raw.split(/(?:\s*[-–—/|،,؛;]\s*|\n)+/);
  const result: string[] = [];
  for (const part of rough) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (/^(?:\+?\d[\d()]{7,})\s+(?:\+?\d[\d()]{7,}(?:\s+\+?\d[\d()]{7,})*)$/.test(trimmed)) {
      for (const token of trimmed.split(/\s+/)) {
        if (/\d{4,}/.test(token)) result.push(token);
      }
    } else if (/\d{4,}/.test(trimmed)) {
      result.push(trimmed);
    }
  }
  return result;
}
