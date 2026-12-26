export type RoutePage =
  | 'home'
  | 'designs'
  | 'finder'
  | 'majors'
  | 'programs'
  | 'universities'
  | 'university'
  | 'map'
  | 'compare'
  | 'shortlist'
  | 'shared'
  | 'interests'
  | 'data';

const KNOWN_PAGES = new Set<RoutePage>([
  'home',
  'designs',
  'finder',
  'majors',
  'programs',
  'universities',
  'university',
  'map',
  'compare',
  'shortlist',
  'shared',
  'interests',
  'data',
]);

export interface ParsedRoute {
  page: RoutePage;
  param: string;
  query: URLSearchParams;
  rawHash: string;
}

export function parseHashRoute(rawHash: string): ParsedRoute {
  const cleaned = rawHash.replace(/^#/, '');
  const qIndex = cleaned.indexOf('?');
  const pathPart = qIndex >= 0 ? cleaned.slice(0, qIndex) : cleaned;
  const queryPart = qIndex >= 0 ? cleaned.slice(qIndex + 1) : '';
  const segments = pathPart.split('/').filter(Boolean);
  const rawPage = (segments[0] || 'home').toLowerCase() as RoutePage;
  const page: RoutePage = KNOWN_PAGES.has(rawPage) ? rawPage : 'home';

  let param = '';
  if (segments[1]) {
    try {
      param = decodeURIComponent(segments[1]);
    } catch {
      param = segments[1];
    }
  }

  return {
    page,
    param,
    query: new URLSearchParams(queryPart),
    rawHash,
  };
}

export function navigateTo(hash: string): void {
  const target = hash.startsWith('#') ? hash : `#${hash}`;
  if (window.location.hash === target) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  window.location.hash = target;
}
