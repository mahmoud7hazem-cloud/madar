import type { DesignId } from '../types/catalog';

export interface DesignMeta {
  id: DesignId;
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  descAr: string;
  descEn: string;
  fontsLabel: string;
  swatches: [string, string, string, string];
}

export const DESIGNS: DesignMeta[] = [
  {
    id: 'al-masar',
    nameAr: 'المسار — إرشاد واضح',
    nameEn: 'Al-Masar · Wayfinding',
    taglineAr: 'واضح وسريع مثل لوحات المترو',
    taglineEn: 'Instant civic wayfinding & zero clutter',
    descAr: 'تصميم مباشر يضع البحث ومسارات البدء السريع أمامك فورًا، مع ألوان مميزة لكل نوع جامعة وسهولة مسح فورية للأرقام.',
    descEn: 'Search-first transit clarity with instant start lanes, color-coded institution lines, and razor-sharp tabular scanning.',
    fontsLabel: 'Tajawal + Rubik',
    swatches: ['#ffffff', '#f2f4f7', '#0f172a', '#1d4ed8'],
  },
  {
    id: 'alexandria',
    nameAr: 'إسكندرية — إشراقة متوسطية',
    nameEn: 'Alexandria · Coastal Editorial',
    taglineAr: 'واسع ومريح للعين بروح مصرية حديثة',
    taglineEn: 'Sunlit coastal space & breathable hierarchy',
    descAr: 'تصميم هادئ بمساحات رحبة وألوان البحر المتوسط الأزرق والذهبي، يبرز صور الحرم الجامعي ويقلل الزحام البصري.',
    descEn: 'Generous Mediterranean light, Aegean blue architecture, prominent campus photography, and calm editorial pacing.',
    fontsLabel: 'Alexandria + Bricolage Grotesque',
    swatches: ['#fafcfe', '#eef5fa', '#0c2d48', '#0e6ba8'],
  },
  {
    id: 'daftar',
    nameAr: 'دفتر — رفيق الطالب',
    nameEn: 'Daftar · Student Desk',
    taglineAr: 'ودود ومرشد خطوة بخطوة',
    taglineEn: 'Friendly 3-step guide & tactile warmth',
    descAr: 'مصمم ليشعر الطالب بالراحة من أول ثانية: خطوات واضحة مرقمة، أزرار مريحة، وألوان تحديد تساعدك تتابع اختياراتك.',
    descEn: 'Warm, approachable student notebook aesthetic with a clear 3-step starter path, generous touch targets, and highlighter accents.',
    fontsLabel: 'Readex Pro + Manrope',
    swatches: ['#fcfcfa', '#edf4ee', '#146c43', '#fde047'],
  },
  {
    id: 'bawsala',
    nameAr: 'بوصلة — بساطة فائقة',
    nameEn: 'Bawsala · Quiet Minimal',
    taglineAr: 'أقصى وضوح بأقل ضوضاء بصرية',
    taglineEn: 'Ultra-calm minimalist precision',
    descAr: 'أهدأ تجربة استخدام ممكنة: بداية مركزة على بحث واحد بسيط واختصارات جاهزة، حدود ناعمة، ومساحة بيضاء مريحة.',
    descEn: 'Maximum signal and minimum visual noise: centered calm search spotlight, one-click smart presets, and whisper-quiet precision.',
    fontsLabel: 'Almarai + Sora',
    swatches: ['#ffffff', '#f6f6f7', '#111315', '#0f766e'],
  },
];

export const DEFAULT_DESIGN: DesignId = 'al-masar';

export function isDesignId(val: unknown): val is DesignId {
  return val === 'al-masar' || val === 'alexandria' || val === 'daftar' || val === 'bawsala';
}
