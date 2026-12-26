import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Info,
  MapPin,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import type { EgyptRegion, ResearchedProgram, StudyFieldId, UniversitySummary } from '../types/catalog';
import { STUDY_FIELDS, STUDY_FIELD_MAP } from '../lib/studyFields';
import { classifyBudget, estimateProgramAnnualCost, type AnnualEstimateResult } from '../lib/pricing';
import { formatCurrency, formatNumber, formatRegionName, pickText } from '../lib/text';
import { sanitizeHttpUrl } from '../lib/security';
import { ProgramCard } from '../components/ProgramCard';
import { CatalogEntryCard } from '../components/CatalogEntryCard';

type InstitutionFilter =
  | ''
  | 'Public'
  | 'National'
  | 'Private'
  | 'Technological'
  | 'Foreign university branch'
  | 'International agreement'
  | 'Special nature university';

type CertificateId = 'thanaweya' | 'igcse' | 'american' | 'stem' | 'azhar' | 'arab';

interface CertificateGuide {
  id: CertificateId;
  ar: string;
  en: string;
  summaryAr: string;
  summaryEn: string;
  checklistAr: string[];
  checklistEn: string[];
  officialLinks: Array<{ labelAr: string; labelEn: string; url: string }>;
}

const REGIONS_ORDER: EgyptRegion[] = [
  'greater-cairo',
  'alexandria-west',
  'delta',
  'canal-sinai',
  'upper-egypt',
];

const INSTITUTION_OPTIONS: Array<{ value: InstitutionFilter; ar: string; en: string }> = [
  { value: '', ar: 'كل أنواع الجامعات', en: 'All institution types' },
  { value: 'Public', ar: 'جامعات حكومية', en: 'Public universities' },
  { value: 'National', ar: 'جامعات أهلية', en: 'National (Ahleya) universities' },
  { value: 'Private', ar: 'جامعات خاصة', en: 'Private universities' },
  { value: 'Technological', ar: 'جامعات تكنولوجية (حكومية وخاصة)', en: 'Technological (public & private)' },
  { value: 'Foreign university branch', ar: 'فروع الجامعات الأجنبية', en: 'Foreign university branches' },
  { value: 'International agreement', ar: 'اتفاقيات دولية وإطارية', en: 'International agreement institutions' },
  { value: 'Special nature university', ar: 'جامعات ذات طبيعة خاصة', en: 'Special nature universities' },
];

const BUDGET_OPTIONS: Array<{ value: number; ar: string; en: string }> = [
  { value: 0, ar: 'بدون حد أقصى للميزانية', en: 'Any annual budget' },
  { value: 150000, ar: 'حتى 150,000 ج.م سنويًا', en: 'Up to EGP 150,000 / year' },
  { value: 250000, ar: 'حتى 250,000 ج.م سنويًا', en: 'Up to EGP 250,000 / year' },
  { value: 350000, ar: 'حتى 350,000 ج.م سنويًا', en: 'Up to EGP 350,000 / year' },
  { value: 500000, ar: 'حتى 500,000 ج.م سنويًا', en: 'Up to EGP 500,000 / year' },
  { value: 700000, ar: 'حتى 700,000 ج.م سنويًا', en: 'Up to EGP 700,000 / year' },
];

const CERTIFICATE_GUIDES: CertificateGuide[] = [
  {
    id: 'thanaweya',
    ar: 'الثانوية العامة المصرية',
    en: 'Egyptian Thanaweya Amma',
    summaryAr:
      'القبول بالجامعات الحكومية يتم عبر بوابة التنسيق الإلكتروني وفقًا للشعبة والتوزيع الجغرافي، بينما يعلن مجلس الجامعات الخاصة والأهلية الحدود الدنيا للتقدم لكل قطاع سنويًا.',
    summaryEn:
      'Public university placement runs through the central Tansiq portal by stream and geographic zone, while the Council of Private & National Universities sets annual sector eligibility thresholds.',
    checklistAr: [
      'تأكّد من مطابقة شعبتك (علمي علوم / علمي رياضة / أدبي) لاشتراطات الكلية المستهدفة قبل تسجيل الرغبات.',
      'للجامعات الحكومية: راجع قواعد التوزيع الجغرافي ومواعيد المراحل واختبارات القدرات لبعض الكليات (مثل الفنون والتربية الرياضية).',
      'للجامعات الخاصة والأهلية: استيفاء الحد الأدنى المعلن من المجلس الأعلى للجامعات الخاصة والأهلية شرط للتقدم، يليه التقديم المباشر واختبارات تحديد مستوى اللغة الإنجليزية والأماكن الشاغرة.',
      'جهّز أصل شهادة النجاح والرقم السري للتنسيق وشهادة الميلاد المميكنة والصور الشخصية.',
    ],
    checklistEn: [
      'Confirm your stream (Science-Biology, Science-Math, or Literary) matches the target faculty prerequisites.',
      'For Public universities: check geographic distribution rules, Tansiq phases, and aptitude tests required by select faculties (e.g., Fine/Applied Arts, Sports Education).',
      'For Private & National universities: meeting the annual council minimum allows you to apply, followed by direct application, English placement tests, and seat availability.',
      'Keep your original Thanaweya Amma certificate, Tansiq PIN, digitized birth certificate, and ID copies ready.',
    ],
    officialLinks: [
      { labelAr: 'بوابة التنسيق الإلكتروني', labelEn: 'Egypt Tansiq Portal', url: 'https://tansik.digital.gov.eg/' },
      { labelAr: 'المجلس الأعلى للجامعات', labelEn: 'Supreme Council of Universities', url: 'https://scu.eg/' },
    ],
  },
  {
    id: 'igcse',
    ar: 'الشهادة البريطانية (IGCSE / A-Level)',
    en: 'IGCSE / British Curriculum',
    summaryAr:
      'يعتمد القبول على قواعد معادلة المجلس الأعلى للجامعات (عدد مواد O-Level المؤهلة ومواد A-Level أو AS-Level المطلوبة حسب القطاع الدراسي).',
    summaryEn:
      'Admission follows Supreme Council of Universities (SCU) equivalency rules covering qualifying O-Level subjects plus required A-Level or AS-Level subjects per sector.',
    checklistAr: [
      'يشترط عادةً 8 مواد O-Level مؤهلة بالحد الأدنى للتقديرات المقررة سنويًا من المجلس الأعلى للجامعات، مع مراعاة قواعد التكرار وسنوات الصلاحية.',
      'القطاعات الطبية والهندسية تتطلب عادةً مواد A-Level أو AS-Level محددة (مثل الأحياء/الكيمياء للطب، أو الرياضيات/الفيزياء للهندسة) حسب قرارات المعادلة السارية.',
      'امتحانات المواد القومية (اللغة العربية والتربية الدينية والتربية الوطنية) مطلوبة عادةً للطلاب المصريين إن لم تُجتَز مسبقًا.',
      'تأكّد من ختم واعتماد الشهادات من المجلس الثقافي البريطاني والجهات المختصة والخارجية قبل التقديم للتنسيق أو الجامعة.',
    ],
    checklistEn: [
      'Typically requires 8 qualifying O-Level subjects meeting annual SCU grade rules, subject-list eligibility, and exam sitting windows.',
      'Medicine, Dentistry, Pharmacy, and Engineering sectors typically require specific A-Level or AS-Level science/math subjects per current SCU decrees.',
      'Egyptian students generally must satisfy Ministry of Education Arabic, Religion, and Civics exams if not already completed.',
      'Ensure statements of results/certificates carry British Council and official legalization stamps required for SCU equivalency.',
    ],
    officialLinks: [
      { labelAr: 'المجلس الأعلى للجامعات (المعادلات)', labelEn: 'Supreme Council of Universities', url: 'https://scu.eg/' },
      { labelAr: 'بوابة تنسيق الشهادات المعادلة', labelEn: 'Tansiq Equivalency Portal', url: 'https://tansik.digital.gov.eg/' },
    ],
  },
  {
    id: 'american',
    ar: 'الدبلومة الأمريكية (American Diploma)',
    en: 'American High School Diploma',
    summaryAr:
      'يُحتسب المجموع الاعتباري وفق قواعد وزارة التعليم العالي بدمج درجات المدرسة المعتمدة (GPA) مع نتائج الاختبارات الدولية/الوطنية المعترف بها (EST / SAT / ACT).',
    summaryEn:
      'Equivalency follows Ministry & SCU rules combining accredited high school GPA grades with recognized standardized tests (EST, SAT where accepted, or ACT).',
    checklistAr: [
      'تحقّق من اعتماد المدرسة (مثل Cognia / AdvancED وغيرها من الجهات المعتمدة لدى وزارة التربية والتعليم المصرية) ومن استيفاء 12 سنة دراسية و8 مواد مؤهلة.',
      'راجع أحدث قرارات المجلس الأعلى للجامعات حول الاختبارات المقبولة هذا العام: EST I وEST II أو ACT I وACT II أو SAT (حيثما يُعتمد) ومتطلبات كل قطاع.',
      'الكليات الهندسية والعلمية والطبية تشترط عادةً درجات إضافية في مواد Subject Tests (مثل EST II / ACT II رياضيات وعلوم).',
      'اطلب إرسال تقارير الدرجات الرسمية مباشرة من جهة الاختبار وتحقق من اشتراطات اللغة الإنجليزية (IELTS/TOEFL) في الجامعات التي تطلبها.',
    ],
    checklistEn: [
      'Verify your school holds accreditation recognized by Egypt’s Ministry of Education and that your transcript covers 12 schooling years and 8 qualifying courses.',
      'Check the current year’s SCU decree on accepted standardized tests (EST I & II, ACT I & II, or SAT where approved) and score matching rules.',
      'Engineering, Computing, and Health sectors commonly require subject-level scores (EST II / ACT II Math and Sciences).',
      'Request official score reports directly from the test provider and confirm whether your target university also requires IELTS or TOEFL.',
    ],
    officialLinks: [
      { labelAr: 'المجلس الأعلى للجامعات', labelEn: 'Supreme Council of Universities', url: 'https://scu.eg/' },
      { labelAr: 'بوابة التنسيق الإلكتروني', labelEn: 'Egypt Tansiq Portal', url: 'https://tansik.digital.gov.eg/' },
    ],
  },
  {
    id: 'stem',
    ar: 'مدارس المتفوقين للعلوم والتكنولوجيا (STEM)',
    en: 'Egyptian STEM Schools',
    summaryAr:
      'لخريجي مدارس STEM مسار تنسيق خاص للجامعات الحكومية يعتمد على النسبة المرنة، بالإضافة إلى فرص مخصصة ومنح في بعض الجامعات الأهلية والخاصة وذات الطبيعة الخاصة.',
    summaryEn:
      'STEM graduates follow a dedicated public Tansiq track using the annual flexible ratio, alongside dedicated admissions tracks and scholarships at select national, private, and special-nature universities.',
    checklistAr: [
      'تأكّد من شعبتك (علمي علوم أم علمي رياضة) لأنها تحدد الكليات المتاحة في تنسيق STEM.',
      'تابع إعلان الوزارة السنوي لمواعيد تنسيق طلاب STEM وقواعد النسبة المرنة ومقاعد الكليات الحكومية.',
      'اسأل عن المنح الدراسية وبرامج القبول المخصصة لطلاب STEM في الجامعات الأهلية ومدينة زويل وجامعة النيل والجامعات الخاصة.',
      'جهّز شهادة التخرج الرسمية وأوراق المسار البحثي/مشروعات الكابستون إن طلبتها الجامعة في مقابلات المنح.',
    ],
    checklistEn: [
      'Verify your STEM stream (Science vs. Math) matches your target sector prerequisites.',
      'Track the Ministry’s annual announcement for STEM Tansiq dates, flexible-ratio allocations, and public seat distributions.',
      'Ask directly about STEM-specific scholarships or merit tracks at national universities, Zewail City, Nile University, and private institutions.',
      'Keep your official graduation transcript and Capstone/research summaries ready if applying for merit scholarships.',
    ],
    officialLinks: [
      { labelAr: 'بوابة التنسيق الإلكتروني', labelEn: 'Egypt Tansiq Portal', url: 'https://tansik.digital.gov.eg/' },
      { labelAr: 'المجلس الأعلى للجامعات', labelEn: 'Supreme Council of Universities', url: 'https://scu.eg/' },
    ],
  },
  {
    id: 'azhar',
    ar: 'الثانوية الأزهرية',
    en: 'Al-Azhar Secondary Certificate',
    summaryAr:
      'يلتحق طلاب الثانوية الأزهرية بكليات جامعة الأزهر عبر تنسيق الأزهر، كما يمكنهم التقديم للجامعات الخاصة والأهلية وفق قواعد تحويل المجموع التي يقرّها المجلس سنويًا.',
    summaryEn:
      'Al-Azhar graduates apply to Al-Azhar University via its dedicated Tansiq system, and may apply to private/national universities under annual council conversion rules.',
    checklistAr: [
      'لجامعة الأزهر: تابع بوابة تنسيق الأزهر وجدول الرغبات والتوزيع الجغرافي الخاص بكليات البنين والبنات.',
      'للجامعات الخاصة والأهلية: تحقّق من طريقة إعادة حساب المجموع الاعتباري للمواد الثقافية (باستبعاد المواد الشرعية أو وفق أحدث قرار لمجلس الجامعات الخاصة والأهلية).',
      'تأكّد من استيفاء المواد المؤهلة للشعبة (علمي أم أدبي) وشروط اختبارات اللغة الإنجليزية والقبول داخل كل جامعة.',
      'احصل على بيان درجات رسمي معتمد من المنطقة الأزهرية قبل التقديم للجامعات غير الأزهرية.',
    ],
    checklistEn: [
      'For Al-Azhar University: follow the dedicated Al-Azhar Tansiq timeline and campus/regional assignment rules.',
      'For Private & National universities: confirm the current year’s council rule for recalculating the qualifying academic score excluding religious subjects.',
      'Verify stream eligibility (Science vs. Literary) and any university-specific English or admissions tests.',
      'Obtain an officially stamped grade breakdown from your Al-Azhar regional directorate before applying outside Al-Azhar.',
    ],
    officialLinks: [
      { labelAr: 'بوابة التنسيق الإلكتروني (الأزهر)', labelEn: 'Tansiq Portal', url: 'https://tansik.digital.gov.eg/' },
      { labelAr: 'المجلس الأعلى للجامعات', labelEn: 'Supreme Council of Universities', url: 'https://scu.eg/' },
    ],
  },
  {
    id: 'arab',
    ar: 'الشهادات العربية المعادلة',
    en: 'Arab Equivalent Certificates',
    summaryAr:
      'تشمل الثانوية السعودية والإماراتية والكويتية وغيرها من الشهادات العربية؛ وتتطلب توثيقًا رسميًا ومعادلة وفق قواعد المجلس الأعلى للجامعات والاختبارات المصاحبة لكل دولة.',
    summaryEn:
      'Covers Saudi, UAE, Kuwaiti, and other Arab secondary diplomas; requires official embassy/ministry legalization and SCU equivalency rules including any required national exams.',
    checklistAr: [
      'استكمل التصديقات الرسمية المطلوبة: وزارة التعليم والخارجية في دولة الإصدار، ثم السفارة المصرية، ثم الخارجية المصرية.',
      'تحقّق من الاختبارات الوطنية الإلزامية لبعض الدول ضمن قواعد المعادلة (مثل اختبارَي القدرات والتحصيلي للشهادة السعودية وفق النسب المعلنة سنويًا).',
      'للجامعات الحكومية: قدّم خلال نافذة تنسيق الشهادات المعادلة العربية والأجنبية على بوابة التنسيق مع تقديم ملف الأوراق بالمكتب المختص.',
      'للجامعات الخاصة والأهلية: راجع نسبة المعادلة والمواد المؤهلة لكل قطاع مع مكتب القبول مباشرة قبل سداد أي رسوم.',
    ],
    checklistEn: [
      'Complete full authentication: issuing country’s Ministry of Education & Foreign Affairs, Egyptian Embassy, and Egyptian Ministry of Foreign Affairs.',
      'Check country-specific standardized exam requirements under annual SCU rules (such as Saudi Qudurat and Tahsili weightings).',
      'For Public universities: apply during the Arab & Foreign Equivalent Certificates Tansiq window and submit verified originals as instructed.',
      'For Private & National universities: verify equivalency percentage calculation and subject requirements directly with admissions before paying fees.',
    ],
    officialLinks: [
      { labelAr: 'تنسيق الشهادات المعادلة', labelEn: 'Tansiq Equivalency Portal', url: 'https://tansik.digital.gov.eg/' },
      { labelAr: 'المجلس الأعلى للجامعات', labelEn: 'Supreme Council of Universities', url: 'https://scu.eg/' },
    ],
  },
];

function isValidFieldId(value: string | null): value is StudyFieldId {
  return Boolean(value && value in STUDY_FIELD_MAP);
}

function matchesInstitutionType(kindEn: string | undefined, filter: InstitutionFilter): boolean {
  if (!filter) return true;
  if (!kindEn) return false;
  if (filter === 'Technological') {
    return kindEn === 'Government technological' || kindEn === 'Private technological';
  }
  return kindEn === filter;
}

function matchesLocation(
  u: UniversitySummary | undefined,
  fallbackGovEn: string | undefined,
  locationFilter: string,
): boolean {
  if (!locationFilter) return true;
  if (locationFilter.startsWith('region:')) {
    const region = locationFilter.slice('region:'.length);
    return u?.region === region;
  }
  if (locationFilter.startsWith('gov:')) {
    const gov = locationFilter.slice('gov:'.length);
    return u?.governorateEn === gov || fallbackGovEn === gov;
  }
  return true;
}

const FinderPage: React.FC = () => {
  const {
    route,
    catalog,
    catalogStatus,
    reloadCatalog,
    universityMap,
    catalogPrograms,
    catalogProgramsStatus,
    ensureCatalogPrograms,
    workspace,
    setUsdToEgpRate,
    lang,
    t,
  } = useApp();

  // All filter state kept in language-neutral React state so toggling AR/EN preserves everything
  const [fieldFilter, setFieldFilter] = useState<'' | StudyFieldId>(() => {
    const raw = route.query.get('field');
    return isValidFieldId(raw) ? raw : '';
  });
  const [locationFilter, setLocationFilter] = useState<string>(() => route.query.get('loc') || '');
  const [kindFilter, setKindFilter] = useState<InstitutionFilter>('');
  const [budgetEgp, setBudgetEgp] = useState<number>(0);
  const [includeUsd, setIncludeUsd] = useState<boolean>(false);
  const [rateDraft, setRateDraft] = useState<string>(() => String(workspace.usdToEgpRate));
  const [certificateId, setCertificateId] = useState<CertificateId>('thanaweya');

  const prevRawHashRef = useRef<string>(route.rawHash);

  useEffect(() => {
    void ensureCatalogPrograms();
  }, [ensureCatalogPrograms]);

  useEffect(() => {
    if (prevRawHashRef.current === route.rawHash) return;
    prevRawHashRef.current = route.rawHash;
    const fieldParam = route.query.get('field');
    setFieldFilter(isValidFieldId(fieldParam) ? fieldParam : '');
    setLocationFilter(route.query.get('loc') || '');
  }, [route.rawHash, route.query]);

  // Sync draft when workspace rate changes externally (e.g., workspace import/reset)
  useEffect(() => {
    setRateDraft(String(workspace.usdToEgpRate));
  }, [workspace.usdToEgpRate]);

  const handleRateChange = (raw: string) => {
    setRateDraft(raw);
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 500) {
      setUsdToEgpRate(parsed);
    }
  };

  const handleRateBlur = () => {
    const parsed = Number(rateDraft);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 500) {
      setRateDraft(String(workspace.usdToEgpRate));
    }
  };

  const verifiedGovernorates = useMemo(() => {
    const map = new Map<string, { en: string; ar: string }>();
    for (const u of catalog?.universities || []) {
      if (u.region === 'unverified' || !u.governorateEn) continue;
      if (!map.has(u.governorateEn)) {
        map.set(u.governorateEn, { en: u.governorateEn, ar: u.governorateAr || u.governorateEn });
      }
    }
    return [...map.values()].sort((a, b) =>
      pickText(lang, a.ar, a.en).localeCompare(
        pickText(lang, b.ar, b.en),
        lang === 'ar' ? 'ar' : 'en',
      ),
    );
  }, [catalog, lang]);

  const matchingUniversitiesCount = useMemo(() => {
    return (catalog?.universities || []).filter(
      (u) => matchesInstitutionType(u.kindEn, kindFilter) && matchesLocation(u, u.governorateEn, locationFilter),
    ).length;
  }, [catalog, kindFilter, locationFilter]);

  // Evaluate the 29+ researched fee & admission programs using estimateProgramAnnualCost + classifyBudget
  const researchedBuckets = useMemo(() => {
    const within: Array<{ program: ResearchedProgram; estimate: AnnualEstimateResult }> = [];
    const unknown: Array<{ program: ResearchedProgram; estimate: AnnualEstimateResult }> = [];
    const over: Array<{ program: ResearchedProgram; estimate: AnnualEstimateResult }> = [];

    for (const p of catalog?.researchedPrograms || []) {
      if (fieldFilter && p.fieldId !== fieldFilter) continue;
      const u = universityMap.get(p.universityId);
      if (!matchesInstitutionType(u?.kindEn, kindFilter)) continue;
      if (!matchesLocation(u, p.governorateEn, locationFilter)) continue;

      const estimate = estimateProgramAnnualCost(p, workspace.usdToEgpRate);
      const bucket = classifyBudget(estimate, budgetEgp, includeUsd);

      if (bucket === 'within') within.push({ program: p, estimate });
      else if (bucket === 'over') over.push({ program: p, estimate });
      else unknown.push({ program: p, estimate });
    }

    const sortByCost = (
      a: { program: ResearchedProgram; estimate: AnnualEstimateResult },
      b: { program: ResearchedProgram; estimate: AnnualEstimateResult },
    ) => {
      const valA = includeUsd ? a.estimate.combinedEstimateEgp : a.estimate.egpAnnual;
      const valB = includeUsd ? b.estimate.combinedEstimateEgp : b.estimate.egpAnnual;
      if (valA != null && valB != null && valA !== valB) return valA - valB;
      if (valA != null && valB == null) return -1;
      if (valA == null && valB != null) return 1;
      return pickText(lang, a.program.nameAr, a.program.nameEn).localeCompare(
        pickText(lang, b.program.nameAr, b.program.nameEn),
        lang === 'ar' ? 'ar' : 'en',
      );
    };

    within.sort(sortByCost);
    over.sort(sortByCost);
    return {
      within,
      unknown,
      over,
      total: within.length + unknown.length + over.length,
    };
  }, [catalog, fieldFilter, kindFilter, locationFilter, budgetEgp, includeUsd, workspace.usdToEgpRate, universityMap, lang]);

  // Evaluate the 3,524-entry sourced catalog across all 133 universities
  const matchingCatalogEntries = useMemo(() => {
    const entries = catalogPrograms || [];
    return entries.filter((entry) => {
      if (fieldFilter && entry.fieldId !== fieldFilter) return false;
      const u = universityMap.get(entry.universityId);
      if (!matchesInstitutionType(u?.kindEn, kindFilter)) return false;
      if (!matchesLocation(u, u?.governorateEn, locationFilter)) return false;
      return true;
    });
  }, [catalogPrograms, fieldFilter, kindFilter, locationFilter, universityMap]);

  const matchingCatalogUniCount = useMemo(() => {
    const ids = new Set<string>();
    for (const entry of matchingCatalogEntries) ids.add(entry.universityId);
    return ids.size;
  }, [matchingCatalogEntries]);

  const activeCertificate = useMemo(
    () => CERTIFICATE_GUIDES.find((c) => c.id === certificateId) || CERTIFICATE_GUIDES[0]!,
    [certificateId],
  );

  const researchedUniCount = useMemo(
    () => new Set((catalog?.researchedPrograms || []).map((p) => p.universityId)).size,
    [catalog],
  );

  const hasActiveFilters = Boolean(fieldFilter || locationFilter || kindFilter || budgetEgp > 0 || includeUsd);

  const resetFilters = () => {
    setFieldFilter('');
    setLocationFilter('');
    setKindFilter('');
    setBudgetEgp(0);
    setIncludeUsd(false);
  };

  if (catalogStatus === 'error') {
    return (
      <div className="wrap" style={{ paddingBlock: '48px' }}>
        <div className="empty-state" role="alert">
          <AlertTriangle size={34} strokeWidth={1.75} />
          <h3>{t('تعذر تحميل بيانات دليل الاختيار', 'Could not load Guided Finder data')}</h3>
          <p>{t('حاول إعادة التحميل مرة أخرى.', 'Please try reloading the directory index.')}</p>
          <button type="button" className="btn btn-primary" onClick={reloadCatalog}>
            <RotateCcw size={16} strokeWidth={1.8} />
            <span>{t('إعادة المحاولة', 'Retry')}</span>
          </button>
        </div>
      </div>
    );
  }

  if (catalogStatus === 'loading' || !catalog) {
    return (
      <div className="wrap" style={{ paddingBlock: '40px' }}>
        <div className="skeleton" style={{ height: '42px', width: '52%', marginBottom: '16px' }} />
        <div className="skeleton" style={{ height: '210px', marginBottom: '20px' }} />
        <div className="card-grid">
          <div className="skeleton" style={{ height: '240px' }} />
          <div className="skeleton" style={{ height: '240px' }} />
          <div className="skeleton" style={{ height: '240px' }} />
        </div>
      </div>
    );
  }

  const DirectionArrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const hasUsdInUnknown = researchedBuckets.unknown.some((item) => Boolean(item.estimate.usdAnnual));
  const majorsHref = useMemo(() => {
    const qs = new URLSearchParams();
    if (fieldFilter) qs.set('field', fieldFilter);
    if (locationFilter.startsWith('gov:')) qs.set('gov', locationFilter.slice(4));
    if (kindFilter && kindFilter !== 'Technological') qs.set('kind', kindFilter);
    const str = qs.toString();
    return str ? `#majors?${str}` : '#majors';
  }, [fieldFilter, locationFilter, kindFilter]);
  const catalogPreview = matchingCatalogEntries.slice(0, 24);

  return (
    <div className="wrap">
      <header className="page-header">
        <nav className="breadcrumbs" aria-label={t('مسار الصفحة', 'Breadcrumb')}>
          <a href="#home">{t('الرئيسية', 'Home')}</a>
          <span>/</span>
          <span aria-current="page">{t('دليلك للاختيار', 'Guided finder')}</span>
        </nav>
        <h1>{t('دليلك لاختيار الجامعة والبرنامج المناسب', 'Guided University & Program Finder')}</h1>
        <p>
          {t(
            'حدّد المجال الدراسي والمحافظة ونوع الجامعة وميزانيتك السنوية، وقارن في مكان واحد بين سجلات الرسوم الموثقة ودليل البرامج الشامل عبر كل الجامعات المصرية المعتمدة.',
            'Filter by study field, governorate or region, institution type, and annual EGP budget to compare verified fee schedules alongside the full Egyptian program catalog.',
          )}
        </p>
      </header>

      {/* Controls panel */}
      <section className="filter-panel" aria-label={t('معايير البحث في دليل الاختيار', 'Guided finder criteria')}>
        <div className="filter-grid">
          <div className="field">
            <label htmlFor="finder-field">{t('1. المجال الدراسي', '1. Study field')}</label>
            <select
              id="finder-field"
              value={fieldFilter}
              onChange={(e) => setFieldFilter(e.target.value as '' | StudyFieldId)}
            >
              <option value="">{t('كل المجالات الدراسية (10)', 'All study fields (10)')}</option>
              {STUDY_FIELDS.map((f) => (
                <option key={f.id} value={f.id}>
                  {t(f.ar, f.en)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="finder-location">{t('2. المحافظة أو الإقليم', '2. Governorate or region')}</label>
            <select
              id="finder-location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            >
              <option value="">{t('كل محافظات مصر', 'All of Egypt')}</option>
              <optgroup label={t('أقاليم مصر', 'Egypt regions')}>
                {REGIONS_ORDER.map((r) => (
                  <option key={r} value={`region:${r}`}>
                    {formatRegionName(r, lang)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t('المحافظات الموثقة', 'Verified governorates')}>
                {verifiedGovernorates.map((g) => (
                  <option key={g.en} value={`gov:${g.en}`}>
                    {pickText(lang, g.ar, g.en)}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="field">
            <label htmlFor="finder-kind">{t('3. نوع الجامعة', '3. Institution type')}</label>
            <select
              id="finder-kind"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as InstitutionFilter)}
            >
              {INSTITUTION_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {t(opt.ar, opt.en)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="finder-budget">{t('4. الميزانية السنوية بالجنيه (EGP)', '4. Annual tuition budget (EGP)')}</label>
            <select
              id="finder-budget"
              value={String(budgetEgp)}
              onChange={(e) => setBudgetEgp(Number(e.target.value))}
            >
              {BUDGET_OPTIONS.map((opt) => (
                <option key={opt.value} value={String(opt.value)}>
                  {t(opt.ar, opt.en)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* USD estimation controls + reset */}
        <div
          style={{
            marginTop: '16px',
            paddingTop: '16px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', flex: '1 1 420px' }}>
            <label
              htmlFor="finder-include-usd"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                minHeight: '44px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 700,
                color: 'var(--ink-primary)',
              }}
            >
              <input
                id="finder-include-usd"
                type="checkbox"
                checked={includeUsd}
                onChange={(e) => setIncludeUsd(e.target.checked)}
                style={{ width: '19px', height: '19px', accentColor: 'var(--ink-primary)' }}
              />
              <span>
                {t(
                  'تضمين الرسوم بالدولار باستخدام سعر الصرف المرجعي الخاص بي',
                  'Include USD estimates using my reference rate',
                )}
              </span>
            </label>

            <div className="field" style={{ maxWidth: '280px', flex: '1 1 210px' }}>
              <label htmlFor="finder-usd-rate" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Calculator size={14} strokeWidth={1.8} />
                <span>{t('سعر الدولار التقديري (ج.م / دولار)', 'Reference USD rate (EGP / USD)')}</span>
              </label>
              <input
                id="finder-usd-rate"
                type="number"
                inputMode="decimal"
                min={1}
                max={500}
                step="0.5"
                className="tabular"
                value={rateDraft}
                onChange={(e) => handleRateChange(e.target.value)}
                onBlur={handleRateBlur}
              />
              <small>
                {t(
                  'تقدير شخصي من المستخدم للمقارنة فقط — وليس سعر صرف رسمي أو بنكي.',
                  'User-entered reference estimate only — NOT an official or bank exchange rate.',
                )}
              </small>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
          >
            <RotateCcw size={15} strokeWidth={1.8} />
            <span>{t('إعادة ضبط الاختيارات', 'Reset choices')}</span>
          </button>
        </div>
      </section>

      {/* Summary metrics strip */}
      <div className="stats-grid" aria-label={t('ملخص النتائج المطابقة', 'Matching summary')}>
        <div className="stat-card">
          <strong className="tabular">{formatNumber(researchedBuckets.total, lang)}</strong>
          <span>
            {budgetEgp > 0
              ? t(
                  `سجلات رسوم موثقة (${formatNumber(researchedBuckets.within.length, lang)} ضمن الميزانية)`,
                  `Verified fee records (${formatNumber(researchedBuckets.within.length, lang)} within budget)`,
                )
              : t('سجلات رسوم وقبول موثقة مطابقة', 'Matching verified fee records')}
          </span>
        </div>
        <div className="stat-card">
          <strong className="tabular">
            {catalogPrograms ? formatNumber(matchingCatalogEntries.length, lang) : '…'}
          </strong>
          <span>{t('برامج منشورة في الدليل الشامل', 'Matching sourced catalog programs')}</span>
        </div>
        <div className="stat-card">
          <strong className="tabular">{formatNumber(matchingUniversitiesCount, lang)}</strong>
          <span>{t('جامعات مطابقة للموقع والنوع', 'Universities matching location & type')}</span>
        </div>
        <div className="stat-card">
          <strong className="tabular">
            {budgetEgp > 0 ? formatCurrency(budgetEgp, 'EGP', lang) : t('مفتوحة', 'Open')}
          </strong>
          <span>
            {includeUsd
              ? t(
                  `شاملة تقدير الدولار (${formatNumber(workspace.usdToEgpRate, lang)} ج.م)`,
                  `Includes USD at ${formatNumber(workspace.usdToEgpRate, lang)} EGP`,
                )
              : t('الميزانية السنوية بالجنيه فقط', 'EGP annual budget filter')}
          </span>
        </div>
      </div>

      {/* Section 5: Certificate Reference Guide */}
      <section className="section-block" aria-labelledby="certificate-guide-heading">
        <div className="section-head">
          <div>
            <h2 id="certificate-guide-heading" style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
              <FileCheck2 size={22} strokeWidth={1.8} style={{ color: 'var(--accent-clay)' }} />
              <span>{t('5. الدليل المرجعي للشهادات ومتطلبات القبول', '5. Certificate Reference Guide')}</span>
            </h2>
            <p>
              {t(
                'اختر شهادتك الثانوية لعرض قائمة مرجعية واضحة لما تطلبه الجامعات المصرية والمجلس الأعلى للجامعات عادةً.',
                'Select your secondary certificate to view a practical, source-grounded checklist of what Egyptian universities and the Supreme Council of Universities typically ask for.',
              )}
            </p>
          </div>
        </div>

        <div className="pill-strip" role="group" aria-label={t('اختر نوع الشهادة الثانوية', 'Select secondary certificate')}>
          {CERTIFICATE_GUIDES.map((cert) => {
            const active = cert.id === activeCertificate.id;
            return (
              <button
                key={cert.id}
                type="button"
                aria-pressed={active}
                className={`filter-pill ${active ? 'active' : ''}`}
                onClick={() => setCertificateId(cert.id)}
              >
                <span>{t(cert.ar, cert.en)}</span>
              </button>
            );
          })}
        </div>

        <article
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: '22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div>
            <h3 style={{ fontSize: '18px', marginBottom: '6px' }}>
              {t(activeCertificate.ar, activeCertificate.en)}
            </h3>
            <p style={{ color: 'var(--ink-secondary)', fontSize: '14.5px', lineHeight: 1.75 }}>
              {t(activeCertificate.summaryAr, activeCertificate.summaryEn)}
            </p>
          </div>

          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'grid',
              gap: '10px',
            }}
          >
            {(lang === 'ar' ? activeCertificate.checklistAr : activeCertificate.checklistEn).map((item, idx) => (
              <li
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  fontSize: '14px',
                  color: 'var(--ink-primary)',
                  lineHeight: 1.65,
                }}
              >
                <CheckCircle2
                  size={17}
                  strokeWidth={1.85}
                  style={{ color: 'var(--status-ok-ink)', flexShrink: 0, marginTop: '4px' }}
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', paddingTop: '4px' }}>
            {activeCertificate.officialLinks.map((lnk) => {
              const safeUrl = sanitizeHttpUrl(lnk.url);
              if (!safeUrl) return null;
              return (
                <a
                  key={safeUrl}
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-link"
                >
                  <span>{t(lnk.labelAr, lnk.labelEn)}</span>
                  <ExternalLink size={14} strokeWidth={1.8} />
                </a>
              );
            })}
          </div>

          <div className="notice-box warn" style={{ marginBlock: '4px 0' }}>
            <ShieldAlert size={19} strokeWidth={1.8} />
            <span>
              {t(
                'تنبيه مهم: هذه القائمة للإرشاد والتحضير فقط. موقع مدار لا يتوقع حدود التنسيق، ولا يحسب النسب المعادلة الرسمية، ولا يضمن القبول في أي جامعة — تحقّق دائمًا من قرارات المجلس الأعلى للجامعات ومكتب قبول الجامعة لعام تقديمك.',
                'Important honesty notice: This checklist is for preparation only. Madar does NOT predict annual Tansiq cutoffs, calculate official equivalency percentages, or guarantee admission — always verify current-year rules with the Supreme Council of Universities (scu.eg) and your target university.',
              )}
            </span>
          </div>
        </article>
      </section>

      {/* Section A: Verified Fee & Admission Matches */}
      <section className="section-block" aria-labelledby="finder-verified-heading">
        <div className="section-head">
          <div>
            <h2 id="finder-verified-heading">
              {t('مطابقات سجلات الرسوم والقبول الموثقة', 'Verified Fee & Admission Matches')}
            </h2>
            <p>
              {t(
                'تغطي هذه السجلات الجداول الرسمية التي راجعنا رسومها بالجنيه والدولار والرسوم الإضافية واختبارات اللغة.',
                'Individually researched official fee schedules showing EGP/USD tuition components, additional fees, and language test minimums.',
              )}
            </p>
          </div>
          <a href="#programs" className="inline-link">
            <span>{t('عرض كل السجلات الموثقة', 'View all verified records')}</span>
            <DirectionArrow size={15} strokeWidth={1.8} />
          </a>
        </div>

        {researchedBuckets.total === 0 ? (
          <div className="empty-state">
            <Info size={30} strokeWidth={1.75} />
            <h3>{t('لا توجد سجلات رسوم موثقة تطابق هذا الفلتر', 'No verified fee records match these criteria')}</h3>
            <p>
              {t(
                `سجلات الرسوم الموثقة (${formatNumber(catalog.researchedPrograms.length, lang)} سجلًا) تغطي حاليًا ${formatNumber(researchedUniCount, lang)} جامعات خاصة وأهلية ودولية فقط. تصفّح نتائج دليل البرامج الشامل بالأسفل لاكتشاف الجامعات الحكومية والأهلية والتكنولوجية المطابقة.`,
                `Our ${formatNumber(catalog.researchedPrograms.length, lang)} individually verified fee schedules currently cover ${formatNumber(researchedUniCount, lang)} private, national, and international universities. Check the matching sourced catalog programs below for Public, National, and Technological options.`,
              )}
            </p>
          </div>
        ) : budgetEgp === 0 ? (
          <div className="card-grid">
            {researchedBuckets.within.map(({ program }) => (
              <ProgramCard key={program.id} program={program} />
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            {/* Bucket 1: Within Budget */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                  marginBottom: '14px',
                }}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                  <h3 style={{ fontSize: '18px' }}>{t('ضمن ميزانيتك المحددة', 'Within your budget')}</h3>
                  <span className="badge badge-ok tabular">
                    {formatNumber(researchedBuckets.within.length, lang)}
                  </span>
                </div>
                <span style={{ fontSize: '13px', color: 'var(--ink-muted)' }} className="tabular">
                  ≤ {formatCurrency(budgetEgp, 'EGP', lang)}
                </span>
              </div>

              {researchedBuckets.within.length === 0 ? (
                <div className="notice-box" style={{ marginBlock: 0 }}>
                  <Info size={18} strokeWidth={1.8} />
                  <span>
                    {t(
                      'لا يوجد سجل رسوم موثق مؤكد ضمن هذا السقف المالي للاختيارات الحالية. راجع قسم «يحتاج تأكيدًا» أو ارفع الميزانية أو تصفّح الجامعات الحكومية والأهلية بالأسفل.',
                      'No verified fee schedule falls strictly within this EGP cap for your current filters. Check "Needs confirmation" below, raise the budget cap, or browse Public & National catalog programs below.',
                    )}
                  </span>
                </div>
              ) : (
                <div className="card-grid">
                  {researchedBuckets.within.map(({ program }) => (
                    <ProgramCard key={program.id} program={program} />
                  ))}
                </div>
              )}
            </div>

            {/* Bucket 2: Needs Confirmation */}
            {researchedBuckets.unknown.length > 0 && (
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                    marginBottom: '12px',
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                    <h3 style={{ fontSize: '18px' }}>{t('يحتاج تأكيدًا للتكلفة السنوية', 'Needs confirmation')}</h3>
                    <span className="badge badge-warn tabular">
                      {formatNumber(researchedBuckets.unknown.length, lang)}
                    </span>
                  </div>
                  {hasUsdInUnknown && !includeUsd && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setIncludeUsd(true)}
                    >
                      <Calculator size={15} strokeWidth={1.8} />
                      <span>
                        {t(
                          `احسب الجزء بالدولار بسعر ${formatNumber(workspace.usdToEgpRate, lang)} ج.م`,
                          `Estimate USD portion at ${formatNumber(workspace.usdToEgpRate, lang)} EGP`,
                        )}
                      </span>
                    </button>
                  )}
                </div>
                <p style={{ fontSize: '13.5px', color: 'var(--ink-secondary)', marginBottom: '14px' }}>
                  {t(
                    'تشمل هذه البرامج مكونًا بالدولار غير محوّل، أو تسعيرًا بالساعة المعتمدة، أو رسومًا غير رقمية بالمصدر.',
                    'These programs include an unconverted USD component, per-credit-hour billing, or non-numeric published schedules.',
                  )}
                </p>
                <div className="card-grid">
                  {researchedBuckets.unknown.map(({ program }) => (
                    <ProgramCard key={program.id} program={program} />
                  ))}
                </div>
              </div>
            )}

            {/* Bucket 3: Above Budget */}
            {researchedBuckets.over.length > 0 && (
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: '14px',
                  }}
                >
                  <h3 style={{ fontSize: '18px' }}>{t('أعلى من الميزانية المحددة', 'Above your budget')}</h3>
                  <span className="badge tabular">{formatNumber(researchedBuckets.over.length, lang)}</span>
                </div>
                <div className="card-grid">
                  {researchedBuckets.over.map(({ program }) => (
                    <ProgramCard key={program.id} program={program} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section B: Matching Sourced Catalog Programs across all 133 universities */}
      <section className="section-block" aria-labelledby="finder-catalog-heading">
        <div className="section-head">
          <div>
            <h2 id="finder-catalog-heading">
              {t('برامج مطابقة من الدليل الشامل عبر كل الجامعات المصرية', 'Matching Sourced Catalog Programs Across Egypt')}
            </h2>
            <p>
              {catalogPrograms
                ? t(
                    `وُجد ${formatNumber(matchingCatalogEntries.length, lang)} برنامجًا مصدريًا في ${formatNumber(matchingCatalogUniCount, lang)} جامعة مطابقة للمجال والموقع ونوع الجامعة.`,
                    `Found ${formatNumber(matchingCatalogEntries.length, lang)} source-linked programs across ${formatNumber(matchingCatalogUniCount, lang)} universities matching your field, location, and institution type.`,
                  )
                : t('جارٍ تحميل فهرس البرامج الشامل…', 'Loading full sourced program catalog…')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <a href={majorsHref} className="btn btn-primary btn-sm">
              <BookOpen size={15} strokeWidth={1.8} />
              <span>{t('عرض الكل في دليل البرامج', 'View all in Program Directory')}</span>
              <DirectionArrow size={15} strokeWidth={1.8} />
            </a>
            <a href="#map" className="btn btn-secondary btn-sm">
              <MapPin size={15} strokeWidth={1.8} />
              <span>{t('استكشف على الخريطة', 'Explore on map')}</span>
            </a>
          </div>
        </div>

        {budgetEgp > 0 && (
          <div className="notice-box" style={{ marginTop: 0 }}>
            <Sparkles size={18} strokeWidth={1.8} />
            <span>
              {t(
                'ملاحظة: فلتر الميزانية بالجنيه يُطبَّق فقط على سجلات الرسوم الموثقة بالأعلى. قوائم الدليل الشامل أدناه (الحكومية والأهلية وغيرها) لا تتضمن جداول رسوم مصرية مقروءة بعد — راجع موقع كل جامعة لتأكيد الرسوم الفعلية.',
                'Note: Your EGP budget filter applies only to the verified fee records above. Sourced catalog entries below (Public, National, Technological, and Private) do not carry verified EGP schedules yet — confirm tuition directly with each university.',
              )}
            </span>
          </div>
        )}

        {catalogProgramsStatus === 'error' ? (
          <div className="empty-state" role="alert">
            <AlertTriangle size={30} strokeWidth={1.75} />
            <h3>{t('تعذر تحميل فهرس البرامج الشامل', 'Could not load full program catalog')}</h3>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                void ensureCatalogPrograms();
              }}
            >
              <RotateCcw size={15} strokeWidth={1.8} />
              <span>{t('إعادة المحاولة', 'Retry')}</span>
            </button>
          </div>
        ) : catalogProgramsStatus === 'loading' || !catalogPrograms ? (
          <div className="catalog-list" aria-busy="true">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="skeleton" style={{ height: '146px' }} />
            ))}
          </div>
        ) : catalogPreview.length === 0 ? (
          <div className="empty-state">
            <BookOpen size={30} strokeWidth={1.75} />
            <h3>{t('لا توجد برامج مفهرسة تطابق كل الشروط معًا', 'No indexed catalog programs match all selected criteria')}</h3>
            <p>
              {t(
                `جرّب اختيار «كل المحافظات» أو «كل أنواع الجامعات»، أو تصفّح دليل الجامعات الكامل (${formatNumber(catalog.universities.length, lang)} جامعة معتمدة).`,
                `Try broadening the governorate or institution type, or browse all ${formatNumber(catalog.universities.length, lang)} accredited universities directly.`,
              )}
            </p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="btn btn-primary" onClick={resetFilters}>
                <RotateCcw size={15} strokeWidth={1.8} />
                <span>{t('إعادة ضبط الاختيارات', 'Reset choices')}</span>
              </button>
              <a href="#universities" className="btn btn-secondary">
                <span>
                  {t(
                    `تصفّح الـ ${formatNumber(catalog.universities.length, lang)} جامعة`,
                    `Browse all ${formatNumber(catalog.universities.length, lang)} universities`,
                  )}
                </span>
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="catalog-list">
              {catalogPreview.map((entry) => (
                <CatalogEntryCard key={entry.uid} entry={entry} />
              ))}
            </div>

            {matchingCatalogEntries.length > 24 && (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: '24px' }}>
                <a href={majorsHref} className="btn btn-secondary">
                  <span className="tabular">
                    {t(
                      `عرض كل ${formatNumber(matchingCatalogEntries.length, lang)} برنامج مطابق في دليل البرامج`,
                      `View all ${formatNumber(matchingCatalogEntries.length, lang)} matching programs in Program Directory`,
                    )}
                  </span>
                  <DirectionArrow size={16} strokeWidth={1.8} />
                </a>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};

export default FinderPage;
