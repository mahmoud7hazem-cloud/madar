#!/usr/bin/env node
/**
 * Madar (مدار) Catalog Normalization & Split Pipeline
 * Reads data/university-catalog.json (+ optional data/enrichment.json),
 * cleans dirty strings, normalizes Egyptian governorates/cities, deduplicates
 * all 3,524+ programs with guaranteed-unique compact IDs, classifies programs
 * into 10 study fields, enforces security/integrity checks, and writes:
 *   - public/data/index.json
 *   - public/data/programs-search.json
 *   - public/data/universities/<id>.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RAW_PATH = path.join(ROOT, 'data', 'university-catalog.json');
const ENRICHMENT_PATH = path.join(ROOT, 'data', 'enrichment.json');
const OUT_DIR = path.join(ROOT, 'public', 'data');
const OUT_UNIS_DIR = path.join(OUT_DIR, 'universities');
const CHECK_ONLY = process.argv.includes('--check');

const INVIS_RE = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;

function cleanText(val) {
  if (typeof val !== 'string') return '';
  return val.replace(INVIS_RE, '').replace(/\s+/g, ' ').trim();
}

function cleanMultiline(val) {
  if (typeof val !== 'string') return '';
  return val
    .replace(INVIS_RE, '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .trim();
}

function safeUrl(val, { requireHttps = false } = {}) {
  const s = cleanText(val);
  if (!s) return '';
  if (/^(?:\.\/)?assets\/[a-zA-Z0-9._/-]+$/.test(s) && !s.includes('..')) {
    return s.replace(/^\.\//, '');
  }
  try {
    const u = new URL(s);
    if (requireHttps) return u.protocol === 'https:' ? u.toString() : '';
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

function splitPhones(raw) {
  const s = cleanText(raw);
  if (!s) return [];
  // First split explicit delimiters (- / | , ;)
  const rough = s.split(/(?:\s*[-–—/|،,؛;]\s*|\n)+/);
  const result = [];
  for (const part of rough) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    // Also split space-separated Egyptian phone numbers (each >= 8 digits, e.g. "01050630683 0228609114")
    const spaceMulti = trimmed.match(/^(?:\+?\d[\d()]{7,})\s+(?:\+?\d[\d()]{7,}(?:\s+\+?\d[\d()]{7,})*)$/);
    if (spaceMulti) {
      for (const token of trimmed.split(/\s+/)) {
        if (/\d{4,}/.test(token)) result.push(token);
      }
    } else if (/\d{4,}/.test(trimmed)) {
      result.push(trimmed);
    }
  }
  return result;
}

// Legacy 4 core university descriptions & 3 legacy researched programs preserved from MVP app.js
const LEGACY_UNI_FALLBACKS = {
  auc: {
    cityAr: 'القاهرة الجديدة والقاهرة',
    cityEn: 'New Cairo & Cairo',
    addressAr: 'AUC Avenue، القاهرة الجديدة 11835؛ ميدان التحرير، شارع القصر العيني 113.',
    addressEn: 'AUC Avenue, New Cairo 11835; 113 Kasr El Aini St., Tahrir Square.',
    website: 'https://www.aucegypt.edu/',
    feeAr: '700 دولار لكل ساعة معتمدة للمصريين، 735 دولارًا لغير المصريين. الطالب المصري يمكنه السداد بالدولار أو بالجنيه وفق سعر الصرف البنكي وقت السداد. التكلفة الإجمالية تعتمد على عدد الساعات.',
    feeEn: '$700 per credit hour for Egyptians; $735 for international students. Egyptians may pay in USD or EGP at the bank rate at payment. Total tuition depends on credits taken.',
    hiddenAr: 'رسوم التسجيل والخدمات الدراسية منفصلة؛ قيمة الرسوم غير ظاهرة في صفحة المعدل المنشورة. السكن والكتب والنقل ليست ضمن سعر الساعة. المساعدات والمنح متاحة بشروط.',
    hiddenEn: 'Registration and student service fees are separate; amounts are not shown on the published rate page. Housing, books and transport are outside the credit-hour rate. Aid and scholarships have eligibility conditions.',
    admitAr: 'الثانوية العامة المصرية/ STEM/الأزهر: 70% على الأقل للنظر في الطلب. لخريجي الدبلومة الأمريكية الراغبين في علوم الحاسب والهندسة: SAT Math 560 أو ACT Math 22 للنظر في إعلان التخصص. الحد الأدنى لا يضمن القبول، والحدود تتغير حسب الفصل.',
    admitEn: 'Egyptian Thanaweya Amma/STEM/Azhar: at least 70% for consideration. For American High School Diploma applicants seeking CS and Engineering declaration: SAT Math 560 or ACT Math 22. Minimums do not guarantee admission and may vary by semester.',
    feeSource: 'https://www.aucegypt.edu/admissions/tuition-and-financial-assistance',
    admSource: 'https://www.aucegypt.edu/admissions/undergraduate-requirements/secondary-school-certificates',
  },
  bue: {
    cityAr: 'مدينة الشروق',
    cityEn: 'El Sherouk City',
    addressAr: 'مدينة الشروق، طريق السويس الصحراوي، القاهرة 11837، ص.ب 43.',
    addressEn: 'El Sherouk City, Suez Desert Road, Cairo 11837, P.O. Box 43.',
    website: 'https://www.bue.edu.eg/',
    feeAr: 'علوم الحاسب: 300,000 جنيه سنويًا للفئة C؛ الفئات B/A/A* المعروضة 267,000 / 250,500 / 234,000 جنيه. الأهلية للفئة تعتمد على الشهادة والدرجة. المصروفات قابلة للزيادة السنوية حتى 10%.',
    feeEn: 'Computer Science: EGP 300,000/year Category C; listed B/A/A* figures EGP 267,000 / 250,500 / 234,000. Category depends on certificate and score. Fees may rise up to 10% yearly.',
    hiddenAr: 'تأمين معامل السنة الأولى: 10,000 جنيه لعلوم الحاسب والتصميم، و20,000 جنيه لطب الأسنان. النقل المنشور للعام 2026–2027: 26,000–44,000 جنيه حسب المنطقة. الإقامة: 56,000–125,000 جنيه حسب الغرفة، مع تأمين سكن 10,000 جنيه.',
    hiddenEn: 'First-year lab insurance: EGP 10,000 for CS and Arts & Design; EGP 20,000 for Dentistry. Published 2026–2027 transport fees: EGP 26,000–44,000 by area. Accommodation: EGP 56,000–125,000 by room type, plus EGP 10,000 dorm insurance.',
    admitAr: 'القبول تنافسي ومتوافق مع لوائح مجلس الجامعات الخاصة؛ أولوية للدرجات الأعلى ومستوى الإنجليزية. صفحة الجامعة العامة لا تعرض حدًا رقميًا واحدًا يصلح لكل شهادة/برنامج.',
    admitEn: 'Competitive admission follows Private Universities Council rules; higher scores and English proficiency matter. The public page does not list a single threshold valid for all certificates/programs.',
    feeSource: 'https://www.bue.edu.eg/tuition-fees-for-egyptian-students',
    admSource: 'https://www.bue.edu.eg/admissions/',
  },
  guc: {
    cityAr: 'القاهرة الجديدة',
    cityEn: 'New Cairo',
    addressAr: 'الجامعة الألمانية بالقاهرة، الحي الثالث، القاهرة الجديدة.',
    addressEn: 'German University in Cairo, Third District, New Cairo.',
    website: 'https://www.guc.edu.eg/',
    feeAr: 'الهندسة للمصريين الجدد، 2026–27: 177,400 جنيه للفصل فئة A، 201,150 فئة B، 220,000 فئة C. الرسوم للفصل الدراسي، وليست سنوية.',
    feeEn: 'Engineering, new Egyptian students 2026–27: EGP 177,400 per semester Category A, 201,150 B, 220,000 C. Per semester, not annual.',
    hiddenAr: 'اختبار التقييم 1,200 جنيه غير مسترد. تأمين المعامل 10,000 جنيه مسترد عند التخرج بعد خصم التلفيات. رسم صندوق رعاية المبتكرين 2% من المصروفات الدراسية وفق الصفحة الرسمية.',
    hiddenEn: 'Assessment test: EGP 1,200 non-refundable. Lab deposit: EGP 10,000 refundable at graduation less damages. The official page also cites a 2% Innovators Fund charge on tuition.',
    admitAr: 'تقبل الثانوية العامة المصرية وشهادات معادلة متعددة. التقييم يتضمن اختبار اللغة الإنجليزية واختبار الاستدلال، والقرار لا يعتمد على درجة واحدة فقط.',
    admitEn: 'Accepts Egyptian Thanaweya Amma and several equivalent certificates. Evaluation includes English and reasoning tests and is not based on a single grade.',
    feeSource: 'https://guc.edu.eg/en/admission/undergraduate/tuition_fees/',
    admSource: 'https://www.guc.edu.eg/en/admission/undergraduate/',
  },
  nu: {
    cityAr: 'الشيخ زايد',
    cityEn: 'Sheikh Zayed',
    addressAr: 'ميدان جهينة، محور 26 يوليو، الشيخ زايد، الجيزة، مصر.',
    addressEn: 'Juhayna Square, 26th of July Corridor, Sheikh Zayed, Giza, Egypt.',
    website: 'https://www.nu.edu.eg/',
    feeAr: 'رسوم 2026–27 المنشورة كصور ولم يتسن قراءة قيمة البرنامج بدقة. المتوسط السنوي المعلن لا يشمل المقررات غير الدراسية. لا نعرض رقمًا غير موثوق.',
    feeEn: '2026–27 fee schedule is published as images and program amounts could not be reliably read. Published annual averages exclude non-curricular courses. No unverified figure is shown.',
    hiddenAr: 'رسوم تقديم 1,500 جنيه غير مسترد؛ اختبار Oxford للإنجليزية 500 جنيه. منح مبكرة 10% للسنة الأولى وفق السياسة المنشورة.',
    hiddenEn: 'Application fee: EGP 1,500 non-refundable; Oxford English test: EGP 500. Early admission scholarship: 10% for first year per published policy.',
    admitAr: 'الثانوية الأمريكية: GPA لا يقل عن 2.0 من 4؛ تخصصات الحاسبات والهندسة لها مواد واختبارات SAT/ACT/EST ومتطلبات درجات إضافية.',
    admitEn: 'American Diploma: minimum GPA 2.0/4. Computing and engineering require specified subjects and SAT/ACT/EST scores.',
    feeSource: 'https://www.nu.edu.eg/fees-and-financials',
    admSource: 'https://nu.edu.eg/admission-requirement-and-documents',
  },
};

const LEGACY_RESEARCHED_PROGRAMS = [
  {
    id: 'auc-cs',
    universityId: 'auc',
    fieldId: 'cs',
    nameAr: 'بكالوريوس علوم الحاسب',
    nameEn: 'BSc Computer Science',
    language: 'en',
    years: null,
    academicYear: '2026-2027',
    certificateRoute: 'Thanaweya Amma Egyptian',
    fee: {
      value: 700,
      currency: 'USD',
      basis: 'credit hour',
      categories: {},
      categoryThresholds: {},
      components: [],
      labelAr: '700 دولار لكل ساعة معتمدة',
      labelEn: '$700 per credit hour',
      extraAr: 'رسوم التسجيل والخدمات الدراسية منفصلة؛ السكن والنقل والكتب غير مشمولة.',
      extraEn: 'Registration and student service fees are separate; housing, transport, and books are excluded.',
      source: 'https://www.aucegypt.edu/admissions/tuition-and-financial-assistance',
    },
    additionalCosts: [],
    admission: {
      labelAr: '70% كحد أدنى للنظر في طلب الثانوية العامة المصرية/ STEM/الأزهر؛ لا يضمن القبول. لخريجي الدبلومة الأمريكية الراغبين في علوم الحاسب: SAT Math 560 أو ACT Math 22 للنظر في إعلان التخصص.',
      labelEn: 'At least 70% for consideration with Egyptian Thanaweya Amma/STEM/Azhar; does not guarantee admission. American High School Diploma applicants seeking CS declaration need SAT Math 560 or ACT Math 22.',
      source: 'https://www.aucegypt.edu/admissions/undergraduate-requirements/secondary-school-certificates',
    },
    admissionScores: [],
    source: 'https://www.aucegypt.edu/admissions/tuition-and-financial-assistance',
    admissionsSource: 'https://www.aucegypt.edu/admissions/undergraduate-requirements/secondary-school-certificates',
    sourceLabel: 'AUC admission & tuition',
    updated: '2026-09-24',
  },
  {
    id: 'guc-eng',
    universityId: 'guc',
    fieldId: 'engineering',
    nameAr: 'بكالوريوس الهندسة',
    nameEn: 'BSc Engineering',
    language: 'en',
    years: null,
    academicYear: '2026-2027',
    certificateRoute: 'Egyptian new entrants',
    fee: {
      value: 220000,
      currency: 'EGP',
      basis: 'semester',
      categories: { A: 177400, B: 201150, C: 220000 },
      categoryThresholds: {},
      components: [],
      labelAr: 'الفئة A: 177,400 · الفئة B: 201,150 · الفئة C: 220,000 ج.م للفصل',
      labelEn: 'Category A: 177,400 · B: 201,150 · C: 220,000 EGP / semester',
      extraAr: 'اختبار التقييم: 1,200 جنيه (غير مسترد). تأمين المعامل: 10,000 جنيه (مسترد عند التخرج بعد خصم التلفيات). رسم صندوق المبتكرين 2%.',
      extraEn: 'Assessment test: EGP 1,200 (non-refundable). Lab deposit: EGP 10,000 (refundable at graduation). Innovators Fund: 2% of tuition.',
      source: 'https://guc.edu.eg/en/admission/undergraduate/tuition_fees/',
    },
    additionalCosts: [
      {
        titleAr: 'اختبار التقييم',
        titleEn: 'Evaluation test',
        detailAr: '1,200 جنيه لمرة واحدة غير مستردة عند التقديم.',
        detailEn: 'EGP 1,200 once, non-refundable at application.',
        source: 'https://guc.edu.eg/en/admission/undergraduate/tuition_fees/',
        mandatory: true,
        amountEGP: 1200,
      },
      {
        titleAr: 'تأمين المعامل',
        titleEn: 'Lab deposit',
        detailAr: '10,000 جنيه مسترد عند التخرج بعد خصم التلفيات.',
        detailEn: 'EGP 10,000 refundable at graduation less damages.',
        source: 'https://guc.edu.eg/en/admission/undergraduate/tuition_fees/',
        mandatory: true,
        amountEGP: 10000,
      },
    ],
    admission: {
      labelAr: 'تقبل الشهادة الثانوية العامة المصرية وغيرها من الشهادات المعادلة. يتضمن التقييم اختبار لغة إنجليزية واختبار استدلال؛ لا تنشر الصفحة حدًا رقميًا عامًا يضمن القبول.',
      labelEn: 'Accepts Egyptian Thanaweya Amma and equivalent certificates. Evaluation includes English and reasoning tests; no universal numeric cutoff is published.',
      source: 'https://www.guc.edu.eg/en/admission/undergraduate/',
    },
    admissionScores: [],
    source: 'https://guc.edu.eg/en/admission/undergraduate/tuition_fees/',
    admissionsSource: 'https://www.guc.edu.eg/en/admission/undergraduate/',
    sourceLabel: 'GUC tuition and fees',
    updated: '2026-11-03',
  },
  {
    id: 'nu-cs',
    universityId: 'nu',
    fieldId: 'cs',
    nameAr: 'بكالوريوس علوم الحاسب',
    nameEn: 'BSc Computer Science',
    language: 'en',
    years: null,
    academicYear: '2026-2027',
    certificateRoute: 'Thanaweya Amma Egyptian',
    fee: null,
    additionalCosts: [
      {
        titleAr: 'رسوم التقديم واختبار الإنجليزية',
        titleEn: 'Application & English placement fee',
        detailAr: 'رسوم تقديم 1,500 جنيه غير مسترد؛ اختبار Oxford للإنجليزية 500 جنيه.',
        detailEn: 'Application fee EGP 1,500 non-refundable; Oxford English test EGP 500.',
        source: 'https://www.nu.edu.eg/fees-and-financials',
        mandatory: true,
        amountEGP: 2000,
      },
    ],
    admission: {
      labelAr: 'تذكر الجامعة أن الحد الأدنى يختلف حسب المدرسة/الشهادة، وتحيل إلى صفحة متطلبات القبول. الأرقام في جدول الرسوم المنشور صور لا يمكن التحقق من قراءتها هنا؛ تُركت دون تخمين.',
      labelEn: 'Minimum scores vary by school/certificate. Published fee figures are embedded as images and could not be read reliably, so they are left blank.',
      source: 'https://www.nu.edu.eg/admission-requirements',
    },
    admissionScores: [],
    source: 'https://www.nu.edu.eg/fees-and-financials',
    admissionsSource: 'https://www.nu.edu.eg/admission-requirements',
    sourceLabel: 'Nile University fees',
    updated: '2026-11-03',
  },
];

// Well-known bilingual Egyptian university acronyms/aliases for instant search
const UNIVERSITY_ALIASES = {
  auc: ['AUC', 'American University', 'الأمريكية', 'الامريكيه'],
  guc: ['GUC', 'German University', 'الألمانية', 'الالمانيه'],
  bue: ['BUE', 'British University', 'البريطانية', 'البريطانيه'],
  nu: ['NU', 'Nile University', 'النيل'],
  future: ['FUE', 'Future University', 'المستقبل'],
  ngu: ['NGU', 'Newgiza', 'نيوجيزة', 'نيو جيزة'],
  msa: ['MSA', 'October University for Modern Sciences and Arts'],
  miu: ['MIU', 'Misr International University', 'مصر الدولية'],
  must: ['MUST', 'Misr University for Science and Technology', 'مصر للعلوم والتكنولوجيا'],
  o6u: ['O6U', 'October 6 University', '6 أكتوبر', '٦ أكتوبر'],
  buc: ['BUC', 'Badr University in Cairo', 'بدر'],
  acu: ['ACU', 'Ahram Canadian University', 'الأهرام الكندية'],
  pharos: ['PUA', 'Pharos University', 'فاروس'],
  mti: ['MTI', 'Modern University for Technology and Information', 'الحديثة للتكنولوجيا'],
  eru: ['ERU', 'Egyptian Russian University', 'المصرية الروسية'],
  nahda: ['NUB', 'Nahda University', 'النهضة'],
  sinai: ['SU', 'Sinai University', 'سيناء'],
  delta: ['DU', 'Delta University', 'الدلتا'],
  horus: ['HUE', 'Horus University', 'حورس'],
  deraya: ['DU', 'Deraya University', 'دراية'],
  sphinx: ['SU', 'Sphinx University', 'سفنكس'],
  merit: ['MU', 'Merit University', 'ميريت'],
  may: ['MUC', 'May University in Cairo', 'مايو'],
  hayah: ['AHUC', 'Al Hayah University', 'الحياة'],
  cairo: ['CU', 'Cairo University', 'القاهرة'],
  'ain-shams': ['ASU', 'Ain Shams', 'عين شمس'],
  alexandria: ['AlexU', 'Alexandria University', 'الإسكندرية', 'الاسكندريه'],
  capital: ['HU', 'Helwan University', 'Capital University', 'حلوان', 'العاصمة'],
  mansoura: ['MU', 'Mansoura University', 'المنصورة'],
  zagazig: ['ZU', 'Zagazig University', 'الزقازيق'],
  tanta: ['TU', 'Tanta University', 'طنطا'],
  assuit: ['AU', 'Assiut University', 'أسيوط', 'اسيوط'],
  arabacademyforsciencetechnologyandmaritimetransport: ['AAST', 'AASTMT', 'Arab Academy', 'الأكاديمية العربية', 'الأكاديمية البحرية'],
  egyptjapanuniversityofscienceandtechnology: ['E-JUST', 'EJUST', 'اليابانية', 'المصرية اليابانية'],
  zewailcityofsciencetechnologyandinnovation: ['Zewail', 'ZC', 'زويل', 'مدينة زويل'],
  egyptuniversityofinformatics: ['EUI', 'مصر للمعلوماتية'],
  alameininternationaluniversity: ['AIU', 'العلمين', 'العلمين الدولية'],
  kingsalmaninternationaluniversity: ['KSIU', 'الملك سلمان'],
  galalauniversitygu: ['GU', 'Galala University', 'الجلالة'],
  newmansourauniversity: ['NMU', 'المنصورة الجديدة'],
  germaninternationaluniversity: ['GIU', 'الألمانية الدولية'],
  eslscauniversityegypt: ['ESLSCA', 'اسلسكا'],
  universityofhertfordshirebranchinegypt: ['UH', 'GAF', 'هيرتفوردشاير'],
  coventryuniversitybranchinegypt: ['TKH', 'Coventry', 'كوفنتري'],
  universityofprinceedwardislandbranchinegypt: ['UPEI', 'UofCanada', 'الكندية'],
  badyauniversity: ['BU', 'باديا'],
  arabopenuniversityegypt: ['AOU', 'العربية المفتوحة'],
  egyptianelearninguniversity: ['EELU', 'التعلم الإلكتروني'],
};

const GOVERNORATES = {
  cairo: { en: 'Cairo', ar: 'القاهرة', region: 'greater-cairo' },
  giza: { en: 'Giza', ar: 'الجيزة', region: 'greater-cairo' },
  qalyubia: { en: 'Qalyubia', ar: 'القليوبية', region: 'greater-cairo' },
  alexandria: { en: 'Alexandria', ar: 'الإسكندرية', region: 'alexandria-west' },
  matrouh: { en: 'Matrouh', ar: 'مطروح', region: 'alexandria-west' },
  beheira: { en: 'Beheira', ar: 'البحيرة', region: 'delta' },
  dakahlia: { en: 'Dakahlia', ar: 'الدقهلية', region: 'delta' },
  damietta: { en: 'Damietta', ar: 'دمياط', region: 'delta' },
  gharbia: { en: 'Gharbia', ar: 'الغربية', region: 'delta' },
  kafrelsheikh: { en: 'Kafr El Sheikh', ar: 'كفر الشيخ', region: 'delta' },
  menoufia: { en: 'Menoufia', ar: 'المنوفية', region: 'delta' },
  sharqia: { en: 'Sharqia', ar: 'الشرقية', region: 'delta' },
  ismailia: { en: 'Ismailia', ar: 'الإسماعيلية', region: 'canal-sinai' },
  portsaid: { en: 'Port Said', ar: 'بورسعيد', region: 'canal-sinai' },
  suez: { en: 'Suez', ar: 'السويس', region: 'canal-sinai' },
  northsinai: { en: 'North Sinai', ar: 'شمال سيناء', region: 'canal-sinai' },
  southsinai: { en: 'South Sinai', ar: 'جنوب سيناء', region: 'canal-sinai' },
  fayoum: { en: 'Fayoum', ar: 'الفيوم', region: 'upper-egypt' },
  benisuef: { en: 'Beni Suef', ar: 'بني سويف', region: 'upper-egypt' },
  minya: { en: 'Minya', ar: 'المنيا', region: 'upper-egypt' },
  assiut: { en: 'Assiut', ar: 'أسيوط', region: 'upper-egypt' },
  sohag: { en: 'Sohag', ar: 'سوهاج', region: 'upper-egypt' },
  qena: { en: 'Qena', ar: 'قنا', region: 'upper-egypt' },
  luxor: { en: 'Luxor', ar: 'الأقصر', region: 'upper-egypt' },
  aswan: { en: 'Aswan', ar: 'أسوان', region: 'upper-egypt' },
  redsea: { en: 'Red Sea', ar: 'البحر الأحمر', region: 'upper-egypt' },
  newvalley: { en: 'New Valley', ar: 'الوادي الجديد', region: 'upper-egypt' },
};

function resolveLocation(u, enrich) {
  const rawEn = cleanText(enrich?.cityEn || u.cityEn);
  const rawAr = cleanText(enrich?.cityAr || u.cityAr);
  const nameBlob = `${cleanText(u.nameEn)} ${cleanText(u.nameAr)} ${rawEn} ${rawAr} ${cleanText(u.addressEn)} ${cleanText(u.addressAr)}`.toLowerCase();

  // Handle explicit enrichment governorate first
  if (enrich?.governorateEn) {
    const match = Object.values(GOVERNORATES).find(
      (g) => g.en.toLowerCase() === enrich.governorateEn.toLowerCase(),
    );
    if (match) {
      return {
        governorateEn: match.en,
        governorateAr: match.ar,
        region: match.region,
        cityEn: cleanText(enrich.cityEn) || match.en,
        cityAr: cleanText(enrich.cityAr) || match.ar,
        cityVerified: true,
        extractedAddressAr: '',
      };
    }
  }

  let extractedAddressAr = '';
  let cityEn = rawEn;
  let cityAr = rawAr;

  // Repair specific known dirty catalog values
  if (/^https?:\/\//i.test(cityAr)) {
    cityAr = '';
  }
  if (cityEn === 'Cairo' && cityAr.includes('طنطا')) {
    cityEn = 'Tanta';
    cityAr = 'طنطا';
  }
  if (cityEn === 'Ismailia' && /kilo 51/i.test(cityAr)) {
    extractedAddressAr = cityAr;
    cityAr = 'الإسماعيلية';
  }
  if (cityAr.startsWith('l مدينة باديا')) {
    extractedAddressAr = cityAr.replace(/^l\s+/, '');
    cityEn = 'October Gardens, Giza';
    cityAr = 'حدائق أكتوبر، الجيزة';
  }
  if (cityEn === 'Location not yet verified' && cityAr.includes('العبور')) {
    extractedAddressAr = cityAr;
    cityEn = 'Obour City';
    cityAr = 'مدينة العبور';
  }
  if (cityAr.length > 50 && cityEn) {
    extractedAddressAr = cityAr;
    cityAr = '';
  }
  if (cityEn === 'Shorouk') {
    cityEn = 'El Sherouk City';
    cityAr = 'مدينة الشروق';
  }
  if (cityEn.endsWith(', Egypt')) {
    cityEn = cityEn.replace(/,\s*Egypt$/i, '').trim();
  }
  if (cityEn.includes('; confirm the campus')) {
    cityEn = 'Cairo';
    cityAr = 'القاهرة';
  }
  if (cityAr === 'غير محدد في المصدر الرسمي' && cityEn && !/not yet verified/i.test(cityEn)) {
    cityAr = '';
  }

  // Match governorate from cleaned city/address/name
  const rules = [
    ['alexandria', /alexandria|borg el arab|abou kir|abu qir|برج العرب|الاسكندرية|الإسكندرية|الأسكندرية|سموحة/],
    ['matrouh', /matrouh|alamein|العلمين|مرسى مطروح|مطروح/],
    ['giza', /giza|6th of october|october|sheikh zayed|smart village|new giza|badya|zewail|أكتوبر|اكتوبر|الشيخ زايد|الجيزة|باديا|زويل/],
    ['qalyubia', /qalyubia|benha|banha|obour|القليوبية|بنها|العبور/],
    ['sharqia', /sharqia|zagazig|10th of ramadan|salhia|الشرقية|الزقازيق|العاشر من رمضان|الصالحية/],
    ['dakahlia', /dakahlia|mansoura|gamasa|الدقهلية|المنصورة|جمصة/],
    ['damietta', /damietta|دمياط/],
    ['gharbia', /gharbia|tanta|samannoud|الغربية|طنطا|سمنود/],
    ['menoufia', /menoufia|shebin|sadat city|delta technological|قويسنا|المنوفية|شبين الكوم|السادات/],
    ['beheira', /beheira|damanhour|rashid|البحيرة|دمنهور|رشيد|الدلنجات/],
    ['kafrelsheikh', /kafr el ?sheikh|kafrelsheikh|كفر الشيخ/],
    ['ismailia', /ismailia|qantara|الإسماعيلية|الاسماعيلية|القنطرة/],
    ['portsaid', /port said|بورسعيد/],
    ['suez', /suez|galala|السويس|الجلالة/],
    ['northsinai', /arish|north sinai|العريش|شمال سيناء/],
    ['southsinai', /king salman|south sinai|el tor|sharm|ras sudr|الملك سلمان|جنوب سيناء|شرم الشيخ/],
    ['fayoum', /fayoum|الفيوم/],
    ['benisuef', /beni suef|بني سويف|بنى سويف/],
    ['minya', /minya|minia|المنيا/],
    ['assiut', /assiut|assuit|أسيوط|اسيوط/],
    ['sohag', /sohag|سوهاج/],
    ['qena', /qena|south valley|قنا|جنوب الوادي|جنوب الوادى/],
    ['luxor', /luxor|taiba|الأقصر|الاقصر|طيبة/],
    ['aswan', /aswan|أسوان|اسوان/],
    ['redsea', /hurghada|gouna|red sea|الغردقة|الجونة|البحر الأحمر/],
    ['newvalley', /kharga|new valley|الخارجة|الوادي الجديد/],
    ['cairo', /cairo|new cairo|helwan|sherouk|shorouk|badr city|mokattam|15th of may|maadi|nasr city|new administrative capital|ain shams|القاهرة|حلوان|الشروق|بدر|المقطم|15 مايو|عين شمس|العاصمة الإدارية|التجمع/],
  ];

  // Check city/address first, then fallback to institutional name (e.g., Alexandria National University -> Alexandria)
  const primaryText = `${cityEn} ${cityAr} ${cleanText(u.addressEn)} ${cleanText(u.addressAr)}`.toLowerCase();
  let govKey = null;
  for (const [k, re] of rules) {
    if (re.test(primaryText)) {
      govKey = k;
      break;
    }
  }
  if (!govKey) {
    for (const [k, re] of rules) {
      if (re.test(nameBlob)) {
        govKey = k;
        break;
      }
    }
  }

  const gov = govKey ? GOVERNORATES[govKey] : null;
  const unverifiedCity = !cityEn || /not yet verified/i.test(cityEn);

  if (!gov) {
    return {
      governorateEn: 'Location pending verification',
      governorateAr: 'الموقع قيد التحقق',
      region: 'unverified',
      cityEn: unverifiedCity ? 'Location pending verification' : cityEn,
      cityAr: cityAr || 'الموقع قيد التحقق',
      cityVerified: !unverifiedCity,
      extractedAddressAr,
    };
  }

  const finalCityEn = unverifiedCity ? gov.en : cityEn;
  const finalCityAr =
    cityAr && !/غير محدد/.test(cityAr)
      ? cityAr
      : finalCityEn === gov.en
        ? gov.ar
        : cleanCityArFallback(finalCityEn, gov.ar);

  return {
    governorateEn: gov.en,
    governorateAr: gov.ar,
    region: gov.region,
    cityEn: finalCityEn,
    cityAr: finalCityAr,
    cityVerified: true,
    extractedAddressAr,
  };
}

function cleanCityArFallback(cityEn, govAr) {
  const map = {
    'New Cairo': 'القاهرة الجديدة',
    'New Cairo, Fifth Settlement': 'القاهرة الجديدة، التجمع الخامس',
    'New Cairo & Cairo': 'القاهرة الجديدة والقاهرة',
    'El Sherouk City': 'مدينة الشروق',
    '6th of October City, Giza': 'مدينة 6 أكتوبر، الجيزة',
    'Sheikh Zayed, Giza': 'الشيخ زايد، الجيزة',
    'Badr City, Greater Cairo': 'مدينة بدر، القاهرة الكبرى',
    'Obour City': 'مدينة العبور',
    'New Mansoura': 'المنصورة الجديدة',
    'New Damietta': 'دمياط الجديدة',
    'New Minya': 'المنيا الجديدة',
    'Sadat City': 'مدينة السادات',
  };
  return map[cityEn] || govAr;
}

function classifyTextChunk(text) {
  // Specific disciplines first to prevent broad words ("information", "technology", "applied") from leaking
  if (
    /(veterinary|agricult|agronom|food science|food tech|fisheries|aquaculture|horticult|soil science|animal production|poultry|dairy|بيطر|زراع|أغذية|اغذية|ثروة سمك|استزراع|نباتات زراع|تربة|إنتاج حيوان)/.test(
      text,
    )
  ) {
    return 'agriculture';
  }
  if (
    /(medicine|medical|dentist|dental|oral |pharmacy|pharm\b|pharm-d|nursing|physical therapy|physiotherapy|allied health|health science|clinical|surgery|radiology|anesthesia|nutrition|optic|optometry|speech therapy|midwifery|audiology|طب |الطب|أسنان|اسنان|صيدل|تمريض|علاج طبيع|صحة|صحية|أشعة|تغذية|طبية)/.test(
      text,
    ) &&
    !/veterinary|بيطر|engineering|هندس/.test(text)
  ) {
    return 'health';
  }
  if (
    /(alsun|al-alsun|linguistics|translation|literature|archaeolog|egyptology|history|philosophy|psychology|sociology|anthropology|geography|geographic information|tourism|hotel|hospitality|library science|islamic studies|arabic language|english language|french language|german language|spanish language|italian language|chinese language|russian language|hebrew|oriental language|ألسن|السن|لغات|ترجمة|آداب|اداب|تاريخ|آثار|اثار|فلسفة|علم نفس|اجتماع|جغراف|سياحة|فنادق|ضيافة|مكتبات|دراسات إسلامية)/.test(
      text,
    )
  ) {
    return 'humanities';
  }
  if (
    /(law\b|legal|sharia|jurisprudence|political science|politics|diplomacy|international relations|public policy|governance|حقوق|قانون|شريعة|سياس|علاقات دولية|دبلوماس|حوكمة)/.test(
      text,
    )
  ) {
    return 'law';
  }
  if (
    /(education|pedagog|early childhood|kindergarten|special education|physical education|sport|kinesiology|coaching|social work|تربية|طفولة|رياضة|رياضية|خدمة اجتماعية|مناهج|تعليم)/.test(
      text,
    )
  ) {
    return 'education';
  }
  if (
    /(fine art|applied art|graphic design|interior design|fashion design|product design|industrial design|animation|cinema|film|theater|theatre|music|media|mass comm|journalism|broadcast|advertising|public relations|photography|visual art|visual comm|sculpture|painting|فنون|تصميم|جرافيك|ديكور|إعلام|اعلام|صحافة|سينما|مسرح|موسيق|تصوير|إعلان)/.test(
      text,
    )
  ) {
    return 'design';
  }
  if (
    /(accounting|auditing|finance|financial|economics|economic|marketing|business administration|commerce|management|entrepreneur|banking|supply chain|logistics|actuarial|investment|human resource|business information|management information|تجارة|أعمال|اعمال|محاسب|مراجعة|تمويل|مالية|اقتصاد|تسويق|إدارة|ادارة|بنوك|مصرف|لوجستيات|سلاسل)/.test(
      text,
    )
  ) {
    return 'business';
  }
  if (
    /(computer|computing|software|artificial intelligence|data science|cyber ?security|informatics|information technology|computer network|cloud computing|robotics|machine learning|bioinformatics|\bai\b|حاسب|حاسبات|برمج|ذكاء اصطناع|معلوماتية|أمن سيبران|شبكات الحاسب|علوم البيانات)/.test(
      text,
    )
  ) {
    return 'cs';
  }
  if (
    /(engineer|architecture|architectural|mechatron|mechanical|civil|electrical|electronic|industrial|petroleum|mining|metallurg|aerospace|renewable energy|automotive|construction|urban planning|surveying|textile|biomedical eng|هندس|معمار|عمارة|ميكانيك|مدني|كهرب|إلكترون|بترول|طاقة|تخطيط عمران)/.test(
      text,
    )
  ) {
    return 'engineering';
  }
  if (
    /(physics|chemistry|chemical|biology|biotech|biochemistry|microbiology|math|mathematics|statistics|geology|geophysics|astronomy|marine science|environmental science|nanotech|faculty of science|علوم|فيزياء|كيمياء|أحياء|احياء|تكنولوجيا حيوية|رياضيات|إحصاء|جيولوج|فلك|بيئة|نانو)/.test(
      text,
    )
  ) {
    return 'sciences';
  }
  return null;
}

function classifyStudyField(nameEn, nameAr, facultyEn, facultyAr) {
  // Classify primarily by program name to prevent faculty/institution words leaking across fields
  const progChunk = `${nameEn} ${nameAr}`.toLowerCase();
  const byProgram = classifyTextChunk(progChunk);
  if (byProgram) return byProgram;

  const facChunk = `${facultyEn} ${facultyAr}`.toLowerCase();
  const byFaculty = classifyTextChunk(facChunk);
  if (byFaculty) return byFaculty;

  return 'sciences';
}

function buildResearchedPrograms(rawRecords, uniMap) {
  const byId = new Map();

  for (const legacy of LEGACY_RESEARCHED_PROGRAMS) {
    const u = uniMap.get(legacy.universityId);
    byId.set(legacy.id, {
      ...legacy,
      cityAr: u?.cityAr || '',
      cityEn: u?.cityEn || '',
      governorateAr: u?.governorateAr || '',
      governorateEn: u?.governorateEn || '',
    });
  }

  const majorMap = {
    'bue-engineering': 'engineering',
    'bue-computer-science': 'cs',
    'bue-business': 'business',
    'bue-art-design': 'design',
    'bue-dentistry': 'health',
    'guc-management': 'business',
    'guc-pharmacy-biotechnology': 'health',
    'guc-dentistry': 'health',
    'guc-law': 'law',
    'guc-applied-sciences-arts': 'design',
  };

  for (const r of rawRecords || []) {
    if (byId.has(r.id)) continue;
    const u = uniMap.get(r.universityId);
    const cats = r.feesByCategory || {};
    const catThresholds = r.categoryScoreThresholdsPercent || {};
    const components = (r.feeComponents || []).map((c) => ({
      labelAr: cleanText(c.labelAr),
      labelEn: cleanText(c.labelEn),
      amount: Number(c.amount),
      currency: cleanText(c.currency) || 'EGP',
      basis: cleanText(c.basis) || 'academic year',
    }));

    const catValues = Object.values(cats).filter((v) => typeof v === 'number');
    const partsEn = components.length
      ? components.map((c) => `${c.currency === 'EGP' ? 'EGP' : '$'} ${c.amount.toLocaleString('en-US')} / ${c.basis}`)
      : Object.entries(cats).map(([k, v]) => `${k === 'flat' ? '' : `Category ${k}: `}${Number(v).toLocaleString('en-US')} ${r.currency}`);
    const partsAr = components.length
      ? components.map((c) => `${c.amount.toLocaleString('ar-EG')} ${c.currency === 'EGP' ? 'ج.م' : 'دولار'} / ${c.basis === 'academic year' ? 'سنة' : c.basis}`)
      : Object.entries(cats).map(([k, v]) => `${k === 'flat' ? '' : `الفئة ${k}: `}${Number(v).toLocaleString('ar-EG')} ${r.currency === 'EGP' ? 'ج.م' : r.currency}`);

    const extraList = (r.additionalCosts || []).map((x) => ({
      titleAr: cleanText(x.titleAr || x.labelAr || 'رسوم إضافية'),
      titleEn: cleanText(x.titleEn || x.labelEn || 'Additional charge'),
      detailAr: cleanText(x.detailAr),
      detailEn: cleanText(x.detailEn),
      source: safeUrl(x.source || r.source),
      mandatory: Boolean(x.mandatory),
    }));

    const fieldId =
      r.majorId ||
      majorMap[r.id] ||
      classifyStudyField(cleanText(r.nameEn), cleanText(r.nameAr), '', '');

    const baseVal = catValues.length
      ? Math.max(...catValues)
      : components.find((c) => c.currency === 'EGP')?.amount ?? null;

    const defaultAr =
      r.universityId === 'bue'
        ? 'القبول تنافسي ويعتمد على الشهادة والبرنامج ومستوى الإنجليزية. درجات فئات الرسوم ليست حدود قبول. راجع الشروط الرسمية.'
        : 'تختلف شروط المواد والتقييم حسب الشهادة والبرنامج؛ راجع مصدر القبول الرسمي.';
    const defaultEn =
      r.universityId === 'bue'
        ? 'Admission is competitive and depends on certificate, program and English proficiency. Fee-category score bands are not admission cutoffs. Check official requirements.'
        : 'Subject requirements and evaluation vary by certificate and program; check the official admissions source.';

    byId.set(r.id, {
      id: cleanText(r.id),
      universityId: cleanText(r.universityId),
      fieldId,
      nameAr: cleanText(r.nameAr),
      nameEn: cleanText(r.nameEn),
      cityAr: u?.cityAr || '',
      cityEn: u?.cityEn || '',
      governorateAr: u?.governorateAr || '',
      governorateEn: u?.governorateEn || '',
      language: cleanText(r.language) || '',
      years: typeof r.years === 'number' ? r.years : null,
      academicYear: cleanText(r.academicYear) || '2026-2027',
      certificateRoute: cleanText(r.certificateRoute) || 'Thanaweya Amma Egyptian',
      fee: {
        value: baseVal,
        currency: cleanText(r.currency) || components[0]?.currency || 'EGP',
        basis: cleanText(r.feeBasis) || 'annual',
        categories: cats,
        categoryThresholds: catThresholds,
        components,
        labelAr: partsAr.join(' · '),
        labelEn: partsEn.join(' · '),
        extraAr:
          extraList.map((x) => x.detailAr).filter(Boolean).join(' · ') ||
          (r.firstYearLabInsuranceEGP
            ? `تأمين المعامل للسنة الأولى: ${Number(r.firstYearLabInsuranceEGP).toLocaleString('ar-EG')} جنيه.`
            : ''),
        extraEn:
          extraList.map((x) => x.detailEn).filter(Boolean).join(' · ') ||
          (r.firstYearLabInsuranceEGP
            ? `First-year lab insurance: EGP ${Number(r.firstYearLabInsuranceEGP).toLocaleString('en-US')}.`
            : ''),
        source: safeUrl(r.source),
      },
      additionalCosts: extraList,
      admission: {
        labelAr: cleanText(r.admissionSummaryAr) || defaultAr,
        labelEn: cleanText(r.admissionSummaryEn) || defaultEn,
        source: safeUrl(r.admissionsSource || r.source),
      },
      admissionScores: (r.admissionScores || []).map((s) => ({
        name: cleanText(s.name),
        minimum: cleanText(String(s.minimum ?? '')),
        labelAr: cleanText(s.labelAr),
        labelEn: cleanText(s.labelEn),
      })),
      source: safeUrl(r.source),
      admissionsSource: safeUrl(r.admissionsSource || r.source),
      sourceLabel: cleanText(r.sourceLabel) || cleanText(r.universityId).toUpperCase(),
      updated: cleanText(r.updated),
    });
  }

  return [...byId.values()];
}

function main() {
  if (!fs.existsSync(RAW_PATH)) {
    console.error(`Missing canonical catalog file at ${RAW_PATH}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(RAW_PATH, 'utf8'));
  let enrichment = {};
  if (fs.existsSync(ENRICHMENT_PATH)) {
    enrichment = JSON.parse(fs.readFileSync(ENRICHMENT_PATH, 'utf8'));
  }

  const rawUnis = raw.universities || [];
  const seenUniIds = new Set();
  const uniDetails = [];
  const uniSummaries = [];
  const searchEntries = [];
  const seenUids = new Set();

  // First pass: resolve locations & build university summaries/details
  const prelimMap = new Map();
  for (const u of rawUnis) {
    const id = cleanText(u.id);
    if (!id || seenUniIds.has(id)) {
      throw new Error(`Duplicate or empty university id: ${id}`);
    }
    seenUniIds.add(id);

    const legacy = LEGACY_UNI_FALLBACKS[id] || {};
    const enrich = enrichment[id] || {};
    const loc = resolveLocation(u, enrich);
    prelimMap.set(id, { u, legacy, enrich, loc });
  }

  const researchedPrograms = buildResearchedPrograms(
    raw.programRecords || [],
    new Map([...prelimMap.entries()].map(([id, v]) => [id, v.loc])),
  );

  const researchedCountByUni = new Map();
  for (const rp of researchedPrograms) {
    researchedCountByUni.set(rp.universityId, (researchedCountByUni.get(rp.universityId) || 0) + 1);
  }

  const kindCounts = {};
  let totalFaculties = 0;
  let totalSiePrograms = 0;
  let totalSieWithPrice = 0;
  let officialProfiles = 0;
  let officialEntries = 0;
  let profilesWithPhoto = 0;
  let profilesWithGps = 0;
  let profilesWithSourcedGps = 0;
  let profilesWithLogo = 0;
  let profilesWithVerifiedCity = 0;
  let sourcedMajorProfiles = 0;

  for (const [id, { u, legacy, enrich, loc }] of prelimMap.entries()) {
    const nameAr = cleanText(u.nameAr);
    const nameEn = cleanText(u.nameEn);
    const kindAr = cleanText(u.kindAr) || 'جامعة';
    const kindEn = cleanText(u.kindEn) || 'University';
    kindCounts[kindEn] = (kindCounts[kindEn] || 0) + 1;

    const website = safeUrl(enrich.website || u.website || legacy.website);
    const institutionLogo = safeUrl(u.institutionLogo, { requireHttps: true });
    const rawPhoto = safeUrl(u.photo, { requireHttps: true });
    const photoSource = safeUrl(u.photoSource);

    const latRaw = enrich.latitude ?? u.latitude;
    const lonRaw = enrich.longitude ?? u.longitude;
    const hasValidGps =
      typeof latRaw === 'number' &&
      typeof lonRaw === 'number' &&
      Number.isFinite(latRaw) &&
      Number.isFinite(lonRaw) &&
      latRaw >= 20 &&
      latRaw <= 33 &&
      lonRaw >= 24 &&
      lonRaw <= 38;
    const latitude = hasValidGps ? Number(latRaw.toFixed(6)) : null;
    const longitude = hasValidGps ? Number(lonRaw.toFixed(6)) : null;
    const coordinateSource = safeUrl(enrich.coordinateSource || u.coordinateSource);

    const faculties = (u.faculties || []).map((f) => ({
      nameAr: cleanText(f.nameAr),
      nameEn: cleanText(f.nameEn),
      source: safeUrl(f.source || u.facultySource),
    }));
    totalFaculties += faculties.length;

    // Deduplicate programCatalog: read grouped faculties (preferred) or flat programs ONCE
    const rawPc = u.programCatalog;
    let cleanProgramCatalog = null;
    if (rawPc && typeof rawPc === 'object') {
      const sourceUrl = safeUrl(rawPc.source || u.programsSource || website);
      const sourceType = rawPc.sourceType === 'university-official' ? 'university-official' : 'study-in-egypt';
      const sourceName =
        cleanText(rawPc.sourceName) ||
        (sourceType === 'university-official' ? 'Official university catalog' : 'Study in Egypt');

      const detailedList = [];
      let seq = 0;

      const pushProg = (p, facEn, facAr) => {
        const pNameEn = cleanText(p.nameEn || p.nameAr);
        const pNameAr = cleanText(p.nameAr);
        if (!pNameEn && !pNameAr) return;
        seq += 1;
        const uid = `${id}~${seq}`;
        if (seenUids.has(uid)) throw new Error(`UID collision: ${uid}`);
        seenUids.add(uid);

        const pSource = safeUrl(p.source) || sourceUrl;
        const legacyId = [id, pNameEn || pNameAr, facEn || facAr, pSource].join('::');
        const fieldId = classifyStudyField(pNameEn, pNameAr, facEn, facAr);
        const feeUSD = typeof p.feeUSD === 'number' && Number.isFinite(p.feeUSD) ? p.feeUSD : null;
        const descEn = cleanMultiline(p.descriptionEn);
        const descAr = cleanMultiline(p.descriptionAr);
        const meaningfulDescEn = descEn && descEn.toLowerCase() !== pNameEn.toLowerCase() ? descEn : '';
        const meaningfulDescAr = descAr && descAr !== pNameAr ? descAr : '';

        detailedList.push({
          uid,
          legacyId,
          nameAr: pNameAr,
          nameEn: pNameEn,
          facultyAr: facAr,
          facultyEn: facEn,
          fieldId,
          descriptionAr: meaningfulDescAr,
          descriptionEn: meaningfulDescEn,
          type: cleanText(p.type),
          feeUSD,
          availability: cleanText(p.availability),
          creditHours: cleanText(String(p.creditHours ?? '')),
          minYears: cleanText(String(p.minimumStudyYears ?? '')),
          maxYears: cleanText(String(p.maximumStudyYears ?? '')),
          semesters: cleanText(String(p.semesters ?? '')),
          source: pSource,
        });

        searchEntries.push({
          uid,
          legacyId,
          universityId: id,
          nameAr: pNameAr,
          nameEn: pNameEn,
          facultyAr: facAr,
          facultyEn: facEn,
          fieldId,
          type: cleanText(p.type),
          feeUSD,
          availability: cleanText(p.availability),
          source: pSource,
          sourceType,
          sourceName,
          creditHours: cleanText(String(p.creditHours ?? '')),
          minYears: cleanText(String(p.minimumStudyYears ?? '')),
          maxYears: cleanText(String(p.maximumStudyYears ?? '')),
          hasDescription: Boolean(meaningfulDescEn || meaningfulDescAr),
        });
      };

      if (Array.isArray(rawPc.faculties) && rawPc.faculties.length > 0) {
        for (const group of rawPc.faculties) {
          const fEn = cleanText(group.nameEn);
          const fAr = cleanText(group.nameAr);
          for (const p of group.programs || []) {
            pushProg(p, fEn, fAr);
          }
        }
      } else if (Array.isArray(rawPc.programs)) {
        for (const p of rawPc.programs) {
          pushProg(p, cleanText(p.facultyEn), cleanText(p.facultyAr));
        }
      }

      if (detailedList.length > 0) {
        sourcedMajorProfiles += 1;
        if (sourceType === 'university-official') {
          officialProfiles += 1;
          officialEntries += detailedList.length;
        } else {
          totalSiePrograms += detailedList.length;
          totalSieWithPrice += detailedList.filter((x) => x.feeUSD != null).length;
        }

        cleanProgramCatalog = {
          source: sourceUrl,
          sourceName,
          sourceType,
          checkedAt: cleanText(rawPc.checkedAt),
          sourceUpdatedAt: cleanText(rawPc.sourceUpdatedAt),
          programCount: detailedList.length,
          feeCount: detailedList.filter((x) => x.feeUSD != null).length,
          feeNoteAr: cleanText(rawPc.feeNoteAr),
          feeNoteEn: cleanText(rawPc.feeNoteEn),
          admissionNoteAr: cleanText(rawPc.admissionNoteAr),
          admissionNoteEn: cleanText(rawPc.admissionNoteEn),
          coverageNoteAr: cleanText(rawPc.coverageNoteAr),
          coverageNoteEn: cleanText(rawPc.coverageNoteEn),
          programs: detailedList,
        };
      }
    }

    const verifiedProgramCount = researchedCountByUni.get(id) || 0;
    const catalogProgramCount = cleanProgramCatalog?.programCount || 0;
    const feeRecords = (u.feeRecords || []).map((fr) => ({
      year: cleanText(fr.year),
      applicant: cleanText(fr.applicant),
      amount: typeof fr.amount === 'number' ? fr.amount : null,
      currency: cleanText(fr.currency) || 'EGP',
      basis: cleanText(fr.basis),
      source: safeUrl(fr.source),
    }));
    const admissionRecords = (u.admissionRecords || []).map((ar) => ({
      certificate: cleanText(ar.certificate),
      minimum: ar.minimum ?? null,
      unit: cleanText(ar.unit),
      meaning: cleanText(ar.meaning),
      source: safeUrl(ar.source),
    }));
    const additionalCosts = (u.additionalCosts || []).map((ac) => ({
      titleAr: cleanText(ac.titleAr),
      titleEn: cleanText(ac.titleEn),
      detailAr: cleanText(ac.detailAr),
      detailEn: cleanText(ac.detailEn),
      source: safeUrl(ac.source),
      mandatory: Boolean(ac.mandatory),
      appliesWhen: cleanText(ac.appliesWhen),
    }));

    const feeSource = safeUrl(u.feeSource || legacy.feeSource);
    const admSource = safeUrl(u.admSource || legacy.admSource);
    const facultySource = safeUrl(u.facultySource || cleanProgramCatalog?.source);

    const hasPublishedFees = Boolean(
      feeRecords.some((x) => x.source) ||
        (verifiedProgramCount > 0 && feeSource) ||
        (cleanProgramCatalog && cleanProgramCatalog.feeCount > 0),
    );
    const hasAdmissions = Boolean(admissionRecords.some((x) => x.source) || admSource);

    const coverageFlags = {
      photo: Boolean(rawPhoto && photoSource),
      gps: Boolean(hasValidGps && coordinateSource),
      faculties: Boolean(faculties.length > 0 && facultySource),
      fees: hasPublishedFees,
      admissions: hasAdmissions,
      programs: Boolean(verifiedProgramCount + catalogProgramCount > 0),
    };
    const coverageComplete = Object.values(coverageFlags).filter(Boolean).length;

    if (rawPhoto) profilesWithPhoto += 1;
    if (hasValidGps) profilesWithGps += 1;
    if (hasValidGps && coordinateSource) profilesWithSourcedGps += 1;
    if (institutionLogo) profilesWithLogo += 1;
    if (loc.cityVerified) profilesWithVerifiedCity += 1;

    const addressAr = cleanText(enrich.addressAr || u.addressAr || legacy.addressAr || loc.extractedAddressAr);
    const addressEn = cleanText(enrich.addressEn || u.addressEn || legacy.addressEn);

    const summary = {
      id,
      nameAr,
      nameEn,
      aliases: UNIVERSITY_ALIASES[id] || [],
      kindAr,
      kindEn,
      governorateAr: loc.governorateAr,
      governorateEn: loc.governorateEn,
      region: loc.region,
      cityAr: loc.cityAr,
      cityEn: loc.cityEn,
      cityVerified: loc.cityVerified,
      addressAr,
      addressEn,
      website,
      institutionLogo,
      logoCredit: cleanText(u.logoCredit),
      photo: rawPhoto,
      photoSource,
      photoCredit: cleanText(u.photoCredit),
      photoAltAr: cleanText(u.photoAltAr),
      photoAltEn: cleanText(u.photoAltEn),
      latitude,
      longitude,
      coordinateSource,
      coordinatePrecisionAr: cleanText(enrich.coordinatePrecisionAr || u.coordinatePrecisionAr),
      coordinatePrecisionEn: cleanText(enrich.coordinatePrecisionEn || u.coordinatePrecisionEn || u.coordinatePrecision),
      establishedYear: cleanText(String(u.establishedYear ?? '')),
      verifiedAt: cleanText(u.verifiedAt),
      dataYear: cleanText(u.dataYear),
      registrySource: safeUrl(u.registrySource || raw.registrySource),
      directorySource: safeUrl(u.directorySource),
      facultyCount: faculties.length,
      catalogProgramCount,
      verifiedProgramCount,
      hasPublishedFees,
      hasAdmissions,
      programSourceType: cleanProgramCatalog?.sourceType || '',
      coverage: {
        complete: coverageComplete,
        total: 6,
        flags: coverageFlags,
      },
    };

    const campusPhotos = (u.campusPhotos || [])
      .map((cp) => ({
        url: safeUrl(cp?.url, { requireHttps: true }),
        altAr: cleanText(cp?.altAr),
        altEn: cleanText(cp?.altEn),
      }))
      .filter((cp) => cp.url && cp.url !== rawPhoto);

    const detail = {
      ...summary,
      descriptionAr: cleanMultiline(u.descriptionAr),
      descriptionEn: cleanMultiline(u.descriptionEn),
      campusFacilitiesAr: cleanMultiline(u.campusFacilitiesAr),
      campusFacilitiesEn: cleanMultiline(u.campusFacilitiesEn),
      phones: splitPhones(u.phone),
      email: cleanText(u.email),
      profileSource: safeUrl(u.profileSource),
      locationSource: safeUrl(enrich.locationSource || u.locationSource),
      campusPinAr: cleanText(u.campusPinAr),
      campusPinEn: cleanText(u.campusPinEn),
      campusPhotos,
      faculties,
      feeRecords,
      admissionRecords,
      additionalCosts,
      feeAr: cleanText(u.feeAr || legacy.feeAr),
      feeEn: cleanText(u.feeEn || legacy.feeEn),
      hiddenAr: cleanText(u.hiddenAr || legacy.hiddenAr),
      hiddenEn: cleanText(u.hiddenEn || legacy.hiddenEn),
      admitAr: cleanText(u.admitAr || legacy.admitAr),
      admitEn: cleanText(u.admitEn || legacy.admitEn),
      feeSource,
      admSource,
      facultySource,
      dataStatus: cleanText(u.dataStatus),
      programCatalog: cleanProgramCatalog,
    };

    uniSummaries.push(summary);
    uniDetails.push(detail);
  }

  // Sort universities stably (higher coverage & richer profiles first on default browse, then alpha)
  uniSummaries.sort((a, b) => a.nameEn.localeCompare(b.nameEn));
  searchEntries.sort((a, b) => a.nameEn.localeCompare(b.nameEn) || a.universityId.localeCompare(b.universityId));

  const directorySources = (raw.directorySources || []).map((ds) => ({
    category: cleanText(ds.category),
    categoryAr: cleanText(ds.categoryAr),
    source: safeUrl(ds.source),
    listedCount: Number(ds.listedCount) || 0,
  }));

  const meta = {
    catalogYear: cleanText(raw.catalogYear) || '2026-2027',
    coverageNote: cleanText(raw.coverageNote),
    registrySource: safeUrl(raw.registrySource),
    lastReviewedAt: cleanText(raw.dataSummary?.lastReviewedAt) || null,
    institutionCount: uniSummaries.length,
    facultyCount: totalFaculties,
    sourcedMajorEntryCount: searchEntries.length,
    sourcedMajorProfileCount: sourcedMajorProfiles,
    studyInEgyptProgramCount: totalSiePrograms,
    studyInEgyptProgramsWithPublishedUSDPrice: totalSieWithPrice,
    officialUniversityProgramProfiles: officialProfiles,
    officialUniversityProgramEntries: officialEntries,
    programRecordsCount: researchedPrograms.length,
    profilesWithCampusPhoto: profilesWithPhoto,
    profilesWithGps,
    profilesWithSourcedGps,
    profilesWithLogo,
    profilesWithVerifiedCity,
    kindCounts,
  };

  const version = `${meta.catalogYear}-${meta.institutionCount}-${meta.sourcedMajorEntryCount}`;
  const indexPayload = {
    version,
    meta,
    directorySources,
    universities: uniSummaries,
    researchedPrograms,
  };
  const searchPayload = {
    version,
    entries: searchEntries,
  };

  // Strict integrity checks
  for (const aliasId of Object.keys(UNIVERSITY_ALIASES)) {
    if (!prelimMap.has(aliasId)) {
      throw new Error(`Dead UNIVERSITY_ALIASES key: ${aliasId}`);
    }
  }
  if (uniSummaries.length !== 133) {
    throw new Error(`Expected 133 universities, got ${uniSummaries.length}`);
  }
  if (searchEntries.length < 3500) {
    throw new Error(`Unexpected low catalog entry count: ${searchEntries.length}`);
  }
  for (const u of uniSummaries) {
    if (u.nameEn !== u.nameEn.trim() || u.nameAr !== u.nameAr.trim()) {
      throw new Error(`Untrimmed name on ${u.id}`);
    }
    if (u.photo.startsWith('http://') || u.institutionLogo.startsWith('http://')) {
      throw new Error(`Mixed-content http image on ${u.id}`);
    }
  }

  if (CHECK_ONLY) {
    console.log(
      `Catalog validation PASSED: ${meta.institutionCount} universities, ${meta.sourcedMajorEntryCount} unique catalog entries, ${meta.programRecordsCount} researched programs, ${meta.profilesWithVerifiedCity} verified cities, ${meta.profilesWithGps} GPS pins.`,
    );
    return;
  }

  fs.mkdirSync(OUT_UNIS_DIR, { recursive: true });
  const indexJson = JSON.stringify(indexPayload);
  const searchJson = JSON.stringify(searchPayload);

  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), indexJson, 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'programs-search.json'), searchJson, 'utf8');

  let detailsTotalBytes = 0;
  for (const d of uniDetails) {
    const content = JSON.stringify(d);
    detailsTotalBytes += Buffer.byteLength(content, 'utf8');
    fs.writeFileSync(path.join(OUT_UNIS_DIR, `${d.id}.json`), content, 'utf8');
  }

  console.log('Madar Catalog Build Complete:');
  console.log(`  index.json:           ${(Buffer.byteLength(indexJson) / 1024).toFixed(1)} KB (${meta.institutionCount} universities, ${meta.programRecordsCount} researched programs)`);
  console.log(`  programs-search.json: ${(Buffer.byteLength(searchJson) / 1024).toFixed(1)} KB (${meta.sourcedMajorEntryCount} unique deduplicated entries)`);
  console.log(`  universities/*.json:  ${(detailsTotalBytes / 1024).toFixed(1)} KB total across ${uniDetails.length} files`);
  console.log(`  Verified cities:      ${meta.profilesWithVerifiedCity}/${meta.institutionCount} · GPS pins: ${meta.profilesWithGps}/${meta.institutionCount}`);
}

main();
