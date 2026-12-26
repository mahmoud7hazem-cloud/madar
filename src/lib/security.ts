/**
 * Security utilities for URL validation, safe external linking,
 * phone sanitization, and spreadsheet formula injection defense.
 */

export function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Allow safe local relative asset paths (e.g. assets/new-salhia-campus.jpg)
  if (/^(?:\.\/)?assets\/[a-zA-Z0-9._/-]+$/.test(trimmed) && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeImageUrl(raw: unknown): string {
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return '';
  // Never allow mixed-content plaintext http images in HTTPS apps
  if (safe.startsWith('http://')) return '';
  return safe;
}

export function sanitizeTelHref(raw: string): string {
  // Strip parenthetical text annotations containing letters (e.g. "(16FUE )", "(10 lines)")
  // while preserving numeric area/country codes like "+2(02)19195" or "(+2) 26831231".
  const withoutLabels = String(raw || '').replace(/\([^)]*[A-Za-z\u0600-\u06FF][^)]*\)/g, '');
  const cleaned = withoutLabels.replace(/[^\d+]/g, '');
  if (!cleaned || cleaned.length < 4 || cleaned.length > 20) return '';
  return `tel:${cleaned}`;
}

export function sanitizeMailtoHref(raw: string): string {
  const trimmed = raw.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return '';
  return `mailto:${trimmed}`;
}

/**
 * Neutralize spreadsheet formula injection (CWE-1236) in CSV exports.
 * Any cell whose trimmed value starts with =, +, -, @, tab, or CR is prefixed
 * with a single quote so Excel / LibreOffice / Google Sheets treat it as literal text.
 */
export function safeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmedStart = str.replace(/^[\uFEFF\s]+/, '');
  const dangerous = /^[=+\-@\t\r]/.test(trimmedStart) || /^[\t\r]/.test(str);
  const safe = dangerous ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function isValidCoordinate(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= 20 &&
    lat <= 33 &&
    lon >= 24 &&
    lon <= 38
  );
}
