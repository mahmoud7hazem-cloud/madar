export type Language = 'ar' | 'en';
export type ThemePreference = 'system' | 'light' | 'dark';
export type DesignId = 'al-masar' | 'alexandria' | 'daftar' | 'bawsala';

export type StudyFieldId =
  | 'cs'
  | 'engineering'
  | 'health'
  | 'business'
  | 'design'
  | 'law'
  | 'sciences'
  | 'humanities'
  | 'agriculture'
  | 'education';

export type EgyptRegion =
  | 'greater-cairo'
  | 'alexandria-west'
  | 'delta'
  | 'canal-sinai'
  | 'upper-egypt'
  | 'unverified';

export interface CoverageFlags {
  photo: boolean;
  gps: boolean;
  faculties: boolean;
  fees: boolean;
  admissions: boolean;
  programs: boolean;
}

export interface DirectorySource {
  category: string;
  categoryAr: string;
  source: string;
  listedCount: number;
}

export interface CatalogMeta {
  catalogYear: string;
  coverageNote: string;
  registrySource: string;
  lastReviewedAt: string | null;
  institutionCount: number;
  facultyCount: number;
  sourcedMajorEntryCount: number;
  sourcedMajorProfileCount: number;
  studyInEgyptProgramCount: number;
  studyInEgyptProgramsWithPublishedUSDPrice: number;
  officialUniversityProgramProfiles: number;
  officialUniversityProgramEntries: number;
  programRecordsCount: number;
  profilesWithCampusPhoto: number;
  profilesWithGps: number;
  profilesWithSourcedGps: number;
  profilesWithLogo: number;
  profilesWithVerifiedCity: number;
  kindCounts: Record<string, number>;
}

export interface UniversitySummary {
  id: string;
  nameAr: string;
  nameEn: string;
  aliases: string[];
  kindAr: string;
  kindEn: string;
  governorateAr: string;
  governorateEn: string;
  region: EgyptRegion;
  cityAr: string;
  cityEn: string;
  cityVerified: boolean;
  addressAr: string;
  addressEn: string;
  website: string;
  institutionLogo: string;
  logoCredit: string;
  photo: string;
  photoSource: string;
  photoCredit: string;
  photoAltAr: string;
  photoAltEn: string;
  latitude: number | null;
  longitude: number | null;
  coordinateSource: string;
  coordinatePrecisionAr: string;
  coordinatePrecisionEn: string;
  establishedYear: string;
  verifiedAt: string;
  dataYear: string;
  registrySource: string;
  directorySource: string;
  facultyCount: number;
  catalogProgramCount: number;
  verifiedProgramCount: number;
  hasPublishedFees: boolean;
  hasAdmissions: boolean;
  programSourceType: '' | 'study-in-egypt' | 'university-official';
  coverage: {
    complete: number;
    total: number;
    flags: CoverageFlags;
  };
}

export interface CampusPhotoItem {
  url: string;
  altAr: string;
  altEn: string;
}

export interface FacultyRecord {
  nameAr: string;
  nameEn: string;
  source: string;
}

export interface UniversityFeeRecord {
  year: string;
  applicant: string;
  amount: number | null;
  currency: string;
  basis: string;
  source: string;
}

export interface UniversityAdmissionRecord {
  certificate: string;
  minimum: number | string | null;
  unit?: string;
  meaning?: string;
  source: string;
}

export interface AdditionalCostRecord {
  titleAr: string;
  titleEn: string;
  detailAr: string;
  detailEn: string;
  source?: string;
  mandatory?: boolean;
  appliesWhen?: string;
  amountEGP?: number;
}

export interface DetailedCatalogProgram {
  uid: string;
  legacyId: string;
  nameAr: string;
  nameEn: string;
  facultyAr: string;
  facultyEn: string;
  fieldId: StudyFieldId;
  descriptionAr: string;
  descriptionEn: string;
  type: string;
  feeUSD: number | null;
  availability: string;
  creditHours: string;
  minYears: string;
  maxYears: string;
  semesters: string;
  source: string;
}

export interface UniversityProgramCatalog {
  source: string;
  sourceName: string;
  sourceType: 'study-in-egypt' | 'university-official';
  checkedAt: string;
  sourceUpdatedAt: string;
  programCount: number;
  feeCount: number;
  feeNoteAr: string;
  feeNoteEn: string;
  admissionNoteAr: string;
  admissionNoteEn: string;
  coverageNoteAr: string;
  coverageNoteEn: string;
  programs: DetailedCatalogProgram[];
}

export interface UniversityDetail extends UniversitySummary {
  descriptionAr: string;
  descriptionEn: string;
  campusFacilitiesAr: string;
  campusFacilitiesEn: string;
  phones: string[];
  email: string;
  profileSource: string;
  locationSource: string;
  campusPinAr: string;
  campusPinEn: string;
  campusPhotos: CampusPhotoItem[];
  faculties: FacultyRecord[];
  feeRecords: UniversityFeeRecord[];
  admissionRecords: UniversityAdmissionRecord[];
  additionalCosts: AdditionalCostRecord[];
  feeAr: string;
  feeEn: string;
  hiddenAr: string;
  hiddenEn: string;
  admitAr: string;
  admitEn: string;
  feeSource: string;
  admSource: string;
  facultySource: string;
  dataStatus: string;
  programCatalog: UniversityProgramCatalog | null;
}

export interface FeeComponent {
  labelAr: string;
  labelEn: string;
  amount: number;
  currency: 'EGP' | 'USD' | string;
  basis: string;
}

export interface AdmissionScore {
  name: string;
  minimum: string;
  labelAr?: string;
  labelEn?: string;
}

export interface ResearchedProgram {
  id: string;
  universityId: string;
  fieldId: StudyFieldId;
  nameAr: string;
  nameEn: string;
  cityAr: string;
  cityEn: string;
  governorateAr: string;
  governorateEn: string;
  language: 'ar' | 'en' | '';
  years: number | null;
  academicYear: string;
  certificateRoute: string;
  fee: {
    value: number | null;
    currency: string;
    basis: string;
    categories: Record<string, number>;
    categoryThresholds: Record<string, number>;
    components: FeeComponent[];
    labelAr: string;
    labelEn: string;
    extraAr: string;
    extraEn: string;
    source: string;
  } | null;
  additionalCosts: AdditionalCostRecord[];
  admission: {
    labelAr: string;
    labelEn: string;
    source: string;
  } | null;
  admissionScores: AdmissionScore[];
  source: string;
  admissionsSource: string;
  sourceLabel: string;
  updated: string;
}

export interface CatalogProgramEntry {
  uid: string;
  legacyId: string;
  universityId: string;
  nameAr: string;
  nameEn: string;
  facultyAr: string;
  facultyEn: string;
  fieldId: StudyFieldId;
  type: string;
  feeUSD: number | null;
  availability: string;
  source: string;
  sourceType: 'study-in-egypt' | 'university-official';
  sourceName: string;
  creditHours: string;
  minYears: string;
  maxYears: string;
  hasDescription: boolean;
}

export interface CatalogIndexPayload {
  version: string;
  meta: CatalogMeta;
  directorySources: DirectorySource[];
  universities: UniversitySummary[];
  researchedPrograms: ResearchedProgram[];
}

export interface CatalogSearchPayload {
  version: string;
  entries: CatalogProgramEntry[];
}

export interface StudyFieldGuide {
  id: StudyFieldId;
  ar: string;
  en: string;
  shortAr: string;
  shortEn: string;
  descAr: string;
  descEn: string;
  introAr: string;
  introEn: string;
  subjectsAr: string[];
  subjectsEn: string[];
  careersAr: string;
  careersEn: string;
  demandsAr: string;
  demandsEn: string;
  interestAr: string;
  interestEn: string;
  interestWhyAr: string;
  interestWhyEn: string;
  tone: string;
}

export type ChecklistKey = 'fees' | 'requirements' | 'deadlines' | 'campus' | 'contacted';

export interface UserWorkspaceState {
  lang: Language;
  theme: ThemePreference;
  design: DesignId;
  savedUniversities: string[];
  savedPrograms: string[];
  savedCatalog: string[];
  comparedUniversities: string[];
  comparedPrograms: string[];
  notes: Record<string, string>;
  checklists: Record<string, Partial<Record<ChecklistKey, boolean>>>;
  usdToEgpRate: number;
}
