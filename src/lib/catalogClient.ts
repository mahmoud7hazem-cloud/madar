import type {
  CatalogIndexPayload,
  CatalogSearchPayload,
  UniversityDetail,
} from '../types/catalog';

let indexPromise: Promise<CatalogIndexPayload> | null = null;
let searchPromise: Promise<CatalogSearchPayload> | null = null;
const detailCache = new Map<string, Promise<UniversityDetail>>();

function dataUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}data/${relativePath}`;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load ${url} (${res.status})`);
  }
  return (await res.json()) as T;
}

export function fetchCatalogIndex(): Promise<CatalogIndexPayload> {
  if (!indexPromise) {
    indexPromise = fetchJson<CatalogIndexPayload>(dataUrl('index.json')).catch((err) => {
      indexPromise = null;
      throw err;
    });
  }
  return indexPromise;
}

export function fetchProgramSearchIndex(): Promise<CatalogSearchPayload> {
  if (!searchPromise) {
    searchPromise = fetchJson<CatalogSearchPayload>(dataUrl('programs-search.json')).catch((err) => {
      searchPromise = null;
      throw err;
    });
  }
  return searchPromise;
}

export function fetchUniversityDetail(id: string): Promise<UniversityDetail> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) {
    return Promise.reject(new Error('Invalid university id'));
  }
  const existing = detailCache.get(safeId);
  if (existing) return existing;
  const p = fetchJson<UniversityDetail>(dataUrl(`universities/${encodeURIComponent(safeId)}.json`)).catch(
    (err) => {
      detailCache.delete(safeId);
      throw err;
    },
  );
  detailCache.set(safeId, p);
  return p;
}

export function resetCatalogCache(): void {
  indexPromise = null;
  searchPromise = null;
  detailCache.clear();
}
