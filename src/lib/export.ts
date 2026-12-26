import type {
  CatalogProgramEntry,
  Language,
  ResearchedProgram,
  UniversitySummary,
  UserWorkspaceState,
} from '../types/catalog';
import { safeCsvCell } from './security';
import { formatResearchedFee } from './pricing';
import { pickText } from './text';

export function buildShortlistCsv(params: {
  lang: Language;
  catalogYear: string;
  universities: UniversitySummary[];
  researchedPrograms: ResearchedProgram[];
  catalogEntries: CatalogProgramEntry[];
  universityMap: Map<string, UniversitySummary>;
  notes: Record<string, string>;
}): string {
  const { lang, catalogYear, universities, researchedPrograms, catalogEntries, universityMap, notes } = params;
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);

  const rows: string[][] = [
    [
      t('النوع', 'Type'),
      t('الجامعة', 'University'),
      t('البرنامج', 'Program'),
      t('المحافظة والمدينة', 'Governorate & City'),
      t('الرسوم المنشورة', 'Published tuition'),
      t('السنة', 'Academic year'),
      t('المصدر', 'Source'),
      t('ملاحظتي', 'My note'),
    ],
  ];

  for (const u of universities) {
    rows.push([
      t('جامعة', 'University'),
      pickText(lang, u.nameAr, u.nameEn),
      '',
      [pickText(lang, u.governorateAr, u.governorateEn), pickText(lang, u.cityAr, u.cityEn)]
        .filter(Boolean)
        .join(' · '),
      '',
      u.dataYear || catalogYear,
      u.website || u.directorySource || u.registrySource,
      notes[`uni:${u.id}`] || '',
    ]);
  }

  for (const p of researchedPrograms) {
    const u = universityMap.get(p.universityId);
    rows.push([
      t('برنامج موثق', 'Verified program'),
      u ? pickText(lang, u.nameAr, u.nameEn) : p.universityId,
      pickText(lang, p.nameAr, p.nameEn),
      pickText(lang, p.cityAr, p.cityEn),
      formatResearchedFee(p, lang),
      p.academicYear || catalogYear,
      p.source,
      notes[p.id] || '',
    ]);
  }

  for (const c of catalogEntries) {
    const u = universityMap.get(c.universityId);
    rows.push([
      t('دليل البرامج', 'Catalog listing'),
      u ? pickText(lang, u.nameAr, u.nameEn) : c.universityId,
      pickText(lang, c.nameAr, c.nameEn),
      u ? pickText(lang, u.cityAr, u.cityEn) : '',
      c.feeUSD != null
        ? `USD ${c.feeUSD} · ${t('أساس السداد غير محدد', 'basis not stated')}`
        : t('غير مذكورة', 'Not listed'),
      catalogYear,
      c.source,
      notes[`cat:${c.uid}`] || '',
    ]);
  }

  return '\uFEFF' + rows.map((r) => r.map(safeCsvCell).join(',')).join('\r\n');
}

export function buildShortlistShareHash(params: {
  universities: string[];
  programs: string[];
  catalogUids: string[];
}): string {
  const qs = new URLSearchParams();
  if (params.universities.length) qs.set('u', params.universities.join(','));
  if (params.programs.length) qs.set('p', params.programs.join(','));
  if (params.catalogUids.length) qs.set('k', params.catalogUids.join(','));
  return `#shared?${qs.toString()}`;
}

export function parseSharedShortlistParams(search: string): {
  universityIds: string[];
  programIds: string[];
  catalogUids: string[];
  legacyCatalogIds: string[];
} {
  const params = new URLSearchParams(search);
  const universityIds = (params.get('u') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const programIds = (params.get('p') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const catalogUids = (params.get('k') || '').split(',').map((s) => s.trim()).filter(Boolean);
  let legacyCatalogIds: string[] = [];
  const rawC = params.get('c');
  if (rawC) {
    try {
      const parsed = JSON.parse(rawC);
      if (Array.isArray(parsed)) {
        legacyCatalogIds = parsed.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      legacyCatalogIds = [];
    }
  }
  return { universityIds, programIds, catalogUids, legacyCatalogIds };
}

export function serializeWorkspaceBackup(state: UserWorkspaceState): string {
  return JSON.stringify(
    {
      format: 'madar-workspace-v1',
      exportedAt: new Date().toISOString(),
      data: {
        savedUniversities: state.savedUniversities,
        savedPrograms: state.savedPrograms,
        savedCatalog: state.savedCatalog,
        comparedUniversities: state.comparedUniversities,
        comparedPrograms: state.comparedPrograms,
        notes: state.notes,
        checklists: state.checklists,
        usdToEgpRate: state.usdToEgpRate,
      },
    },
    null,
    2,
  );
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VALID_CHECKLIST_KEYS = new Set(['fees', 'requirements', 'deadlines', 'campus', 'contacted']);

export function parseWorkspaceBackup(raw: string): Partial<UserWorkspaceState> | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const d =
      (parsed.format === 'madar-workspace-v1' || parsed.format === 'tbn-workspace-v1') && parsed.data
        ? parsed.data
        : parsed;
    if (!d || typeof d !== 'object' || Array.isArray(d)) return null;

    const strArr = (v: unknown, max = 500): string[] | undefined => {
      if (!Array.isArray(v)) return undefined;
      return [...new Set(v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0 && x.length < 280))].slice(0, max);
    };

    const result: Partial<UserWorkspaceState> = {};

    const savedUniversities = strArr(d.savedUniversities);
    if (savedUniversities) result.savedUniversities = savedUniversities;

    const savedPrograms = strArr(d.savedPrograms);
    if (savedPrograms) result.savedPrograms = savedPrograms;

    const savedCatalog = strArr(d.savedCatalog);
    if (savedCatalog) result.savedCatalog = savedCatalog;

    const comparedUniversities = strArr(d.comparedUniversities, 4);
    if (comparedUniversities) result.comparedUniversities = comparedUniversities;

    const comparedPrograms = strArr(d.comparedPrograms, 4);
    if (comparedPrograms) result.comparedPrograms = comparedPrograms;

    if (d.notes && typeof d.notes === 'object' && !Array.isArray(d.notes)) {
      const notesObj: Record<string, string> = Object.create(null);
      let count = 0;
      for (const [k, v] of Object.entries(d.notes)) {
        if (count >= 500) break;
        if (FORBIDDEN_KEYS.has(k) || k.length >= 280 || typeof v !== 'string') continue;
        notesObj[k] = v.slice(0, 4000);
        count += 1;
      }
      result.notes = { ...notesObj };
    }

    if (d.checklists && typeof d.checklists === 'object' && !Array.isArray(d.checklists)) {
      const checklistsObj: UserWorkspaceState['checklists'] = Object.create(null);
      let count = 0;
      for (const [k, v] of Object.entries(d.checklists)) {
        if (count >= 500) break;
        if (FORBIDDEN_KEYS.has(k) || k.length >= 280 || !v || typeof v !== 'object' || Array.isArray(v)) continue;
        const cleanChecklist: UserWorkspaceState['checklists'][string] = {};
        for (const [ck, cv] of Object.entries(v as Record<string, unknown>)) {
          if (VALID_CHECKLIST_KEYS.has(ck) && typeof cv === 'boolean') {
            cleanChecklist[ck as keyof typeof cleanChecklist] = cv;
          }
        }
        checklistsObj[k] = cleanChecklist;
        count += 1;
      }
      result.checklists = { ...checklistsObj };
    }

    if (typeof d.usdToEgpRate === 'number' && Number.isFinite(d.usdToEgpRate) && d.usdToEgpRate > 1 && d.usdToEgpRate < 500) {
      result.usdToEgpRate = d.usdToEgpRate;
    }

    return result;
  } catch {
    return null;
  }
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
