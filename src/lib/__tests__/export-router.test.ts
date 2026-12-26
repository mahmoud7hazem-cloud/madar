import { describe, expect, it } from 'vitest';
import {
  buildShortlistCsv,
  buildShortlistShareHash,
  parseSharedShortlistParams,
  parseWorkspaceBackup,
  serializeWorkspaceBackup,
} from '../export';
import { parseHashRoute } from '../router';
import { DEFAULT_WORKSPACE } from '../storage';

describe('hash router', () => {
  it('parses deep-linked university routes with query params and URI encoding', () => {
    const parsed = parseHashRoute('#university/ain-shams?ref=share&lang=en');
    expect(parsed.page).toBe('university');
    expect(parsed.param).toBe('ain-shams');
    expect(parsed.query.get('ref')).toBe('share');
  });

  it('falls back safely to home for unknown routes', () => {
    expect(parseHashRoute('#nonexistent-route').page).toBe('home');
    expect(parseHashRoute('').page).toBe('home');
  });
});

describe('shortlist sharing, backup, and CSV export', () => {
  it('encodes compact share hashes and parses both new compact k= and legacy c= links', () => {
    const hash = buildShortlistShareHash({
      universities: ['auc', 'guc'],
      programs: ['bue-engineering'],
      catalogUids: ['sadat-city~1', 'cairo~14'],
    });
    expect(hash.length).toBeLessThan(80);
    const parsed = parseSharedShortlistParams(hash.split('?')[1]!);
    expect(parsed.universityIds).toEqual(['auc', 'guc']);
    expect(parsed.programIds).toEqual(['bue-engineering']);
    expect(parsed.catalogUids).toEqual(['sadat-city~1', 'cairo~14']);

    const legacy = parseSharedShortlistParams(
      `u=auc&c=${encodeURIComponent(JSON.stringify(['sadat-city::Accounting::Commerce::https://example.com']))}`,
    );
    expect(legacy.universityIds).toEqual(['auc']);
    expect(legacy.legacyCatalogIds).toEqual(['sadat-city::Accounting::Commerce::https://example.com']);
  });

  it('round-trips workspace JSON backup safely and ignores invalid inputs', () => {
    const raw = serializeWorkspaceBackup({
      ...DEFAULT_WORKSPACE,
      savedUniversities: ['auc', 'cairo'],
      notes: { 'uni:auc': 'Check financial aid deadline' },
      usdToEgpRate: 49.5,
    });
    const restored = parseWorkspaceBackup(raw);
    expect(restored?.savedUniversities).toEqual(['auc', 'cairo']);
    expect(restored?.notes?.['uni:auc']).toBe('Check financial aid deadline');
    expect(restored?.usdToEgpRate).toBe(49.5);
    expect(parseWorkspaceBackup('not json')).toBeNull();
  });

  it('defends against prototype pollution, validates checklist keys, and preserves omitted fields on partial backup', () => {
    const malicious = JSON.stringify({
      savedUniversities: ['auc'],
      notes: { __proto__: 'polluted', 'uni:auc': 'valid' },
      checklists: {
        __proto__: { polluted: true, fees: true },
        auc: { fees: true, invalidKey: true, deadlines: 'not-boolean' },
      },
    });
    const parsed = parseWorkspaceBackup(malicious);
    expect(parsed).not.toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(parsed?.checklists && Object.prototype.hasOwnProperty.call(parsed.checklists, '__proto__')).toBe(false);
    expect(parsed?.checklists?.auc).toEqual({ fees: true });
    // Partial backup must leave omitted optional keys undefined so existing compare lists & FX rate aren't wiped
    expect(parsed?.comparedUniversities).toBeUndefined();
    expect(parsed?.comparedPrograms).toBeUndefined();
    expect(parsed?.usdToEgpRate).toBeUndefined();
  });

  it('neutralizes formula injection in exported CSV notes', () => {
    const csv = buildShortlistCsv({
      lang: 'en',
      catalogYear: '2026-2027',
      universities: [
        {
          id: 'auc',
          nameAr: 'الجامعة الأمريكية بالقاهرة',
          nameEn: 'The American University in Cairo',
          aliases: ['AUC'],
          kindAr: 'اتفاق دولي',
          kindEn: 'International agreement',
          governorateAr: 'القاهرة',
          governorateEn: 'Cairo',
          region: 'greater-cairo',
          cityAr: 'القاهرة الجديدة',
          cityEn: 'New Cairo',
          cityVerified: true,
          addressAr: '',
          addressEn: '',
          website: 'https://www.aucegypt.edu/',
          institutionLogo: '',
          logoCredit: '',
          photo: '',
          photoSource: '',
          photoCredit: '',
          photoAltAr: '',
          photoAltEn: '',
          latitude: 30.02,
          longitude: 31.5,
          coordinateSource: '',
          coordinatePrecisionAr: '',
          coordinatePrecisionEn: '',
          establishedYear: '1919',
          verifiedAt: '2026-11-03',
          dataYear: '2026-2027',
          registrySource: '',
          directorySource: '',
          facultyCount: 6,
          catalogProgramCount: 0,
          verifiedProgramCount: 1,
          hasPublishedFees: true,
          hasAdmissions: true,
          programSourceType: '',
          coverage: {
            complete: 6,
            total: 6,
            flags: { photo: true, gps: true, faculties: true, fees: true, admissions: true, programs: true },
          },
        },
      ],
      researchedPrograms: [],
      catalogEntries: [],
      universityMap: new Map(),
      notes: { 'uni:auc': '=CMD("calc")' },
    });
    expect(csv).toContain(`"'=CMD(""calc"")"`);
  });
});
