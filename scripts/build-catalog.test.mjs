import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const DATA_DIR = path.resolve(process.cwd(), 'public', 'data');

describe('built catalog data invariants', () => {
  it('emits clean, deduplicated, security-validated split JSON artifacts', () => {
    const indexPath = path.join(DATA_DIR, 'index.json');
    const searchPath = path.join(DATA_DIR, 'programs-search.json');
    expect(fs.existsSync(indexPath)).toBe(true);
    expect(fs.existsSync(searchPath)).toBe(true);

    const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
    const search = JSON.parse(fs.readFileSync(searchPath, 'utf8'));

    expect(index.universities.length).toBe(133);
    expect(index.researchedPrograms.length).toBeGreaterThanOrEqual(29);
    expect(search.entries.length).toBe(index.meta.sourcedMajorEntryCount);

    // Every catalog program UID must be globally unique (fixes the 176-collision MVP bug)
    const uids = new Set(search.entries.map((e) => e.uid));
    expect(uids.size).toBe(search.entries.length);

    // Zero untrimmed university names, zero invisible control chars, zero mixed-content http images
    for (const u of index.universities) {
      expect(u.nameEn).toBe(u.nameEn.trim());
      expect(u.nameAr).toBe(u.nameAr.trim());
      expect(u.nameAr).not.toMatch(/[\u200B-\u200F\u2060\uFEFF]/);
      expect(u.photo.startsWith('http://')).toBe(false);
      expect(u.institutionLogo.startsWith('http://')).toBe(false);
      expect(fs.existsSync(path.join(DATA_DIR, 'universities', `${u.id}.json`))).toBe(true);
    }

    // Verify per-university detail splits multi-phone strings cleanly (e.g. Banha and ERU space-separated)
    const banha = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'universities', 'banha.json'), 'utf8'));
    expect(Array.isArray(banha.phones)).toBe(true);
    expect(banha.phones.length).toBeGreaterThan(1);
    for (const p of banha.phones) {
      expect(p.replace(/[^\d+]/g, '').length).toBeLessThanOrEqual(20);
    }

    // Verify acronym aliases attach to real IDs (AASTMT, PUA, Helwan/Capital, Galala)
    const byId = new Map(index.universities.map((u) => [u.id, u]));
    expect(byId.get('pharos')?.aliases).toContain('PUA');
    expect(byId.get('capital')?.aliases).toContain('Helwan University');
    expect(byId.get('arabacademyforsciencetechnologyandmaritimetransport')?.aliases).toContain('AASTMT');
    expect(byId.get('galalauniversitygu')?.aliases).toContain('GU');

    // Verify study-field classification precision (zero leaks of GIS/Accounting into CS or Al-Alsun/Archaeology into Engineering)
    const csEntries = search.entries.filter((e) => e.fieldId === 'cs');
    expect(csEntries.some((e) => /geographic information/i.test(e.nameEn))).toBe(false);
    expect(csEntries.some((e) => /^accounting$/i.test(e.nameEn))).toBe(false);

    const engEntries = search.entries.filter((e) => e.fieldId === 'engineering');
    expect(engEntries.some((e) => /al-alsun|archaeology/i.test(e.nameEn))).toBe(false);
  });
});
