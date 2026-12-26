import { describe, expect, it } from 'vitest';
import {
  isValidCoordinate,
  safeCsvCell,
  sanitizeHttpUrl,
  sanitizeImageUrl,
  sanitizeMailtoHref,
  sanitizeTelHref,
} from '../security';

describe('security utilities', () => {
  it('allows only https/http URLs and safe local assets', () => {
    expect(sanitizeHttpUrl('https://www.aucegypt.edu/')).toBe('https://www.aucegypt.edu/');
    expect(sanitizeHttpUrl('http://usc.edu.eg/')).toBe('http://usc.edu.eg/');
    expect(sanitizeHttpUrl('assets/new-salhia-campus.jpg')).toBe('assets/new-salhia-campus.jpg');
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeHttpUrl('assets/../../etc/passwd')).toBe('');
    expect(sanitizeHttpUrl('')).toBe('');
  });

  it('rejects mixed-content http:// image URLs while allowing https:// and local assets', () => {
    expect(sanitizeImageUrl('https://scu.eg/logo.png')).toBe('https://scu.eg/logo.png');
    expect(sanitizeImageUrl('assets/new-salhia-campus.jpg')).toBe('assets/new-salhia-campus.jpg');
    expect(sanitizeImageUrl('http://insecure.edu.eg/photo.jpg')).toBe('');
    expect(sanitizeImageUrl('javascript:evil()')).toBe('');
  });

  it('sanitizes phone and email hrefs safely while stripping text labels and keeping numeric area codes', () => {
    expect(sanitizeTelHref('+20 2 2615 1000')).toBe('tel:+20226151000');
    expect(sanitizeTelHref('16383 (16FUE )')).toBe('tel:16383');
    expect(sanitizeTelHref('+202 26186100 (10 lines)')).toBe('tel:+20226186100');
    expect(sanitizeTelHref('+2(02)19195')).toBe('tel:+20219195');
    expect(sanitizeTelHref('(+2) 26831231')).toBe('tel:+226831231');
    expect(sanitizeTelHref('12')).toBe('');
    expect(sanitizeTelHref('013323101101332310120133213514')).toBe('');
    expect(sanitizeMailtoHref('admissions@aucegypt.edu')).toBe('mailto:admissions@aucegypt.edu');
    expect(sanitizeMailtoHref('not-an-email')).toBe('');
  });

  it('neutralizes CSV spreadsheet formula injection vectors (CWE-1236)', () => {
    expect(safeCsvCell('=HYPERLINK("http://evil.com","click")')).toBe(
      `"'=HYPERLINK(""http://evil.com"",""click"")"`,
    );
    expect(safeCsvCell('+cmd|"/c calc"!A0')).toBe(`"'+cmd|""/c calc""!A0"`);
    expect(safeCsvCell('-2+3')).toBe(`"'-2+3"`);
    expect(safeCsvCell('@SUM(A1:A5)')).toBe(`"'@SUM(A1:A5)"`);
    expect(safeCsvCell('\t=1+1')).toBe(`"'\t=1+1"`);
    expect(safeCsvCell('Normal note with "quotes"')).toBe(`"Normal note with ""quotes"""`);
  });

  it('validates coordinates within Egypt geographic bounding box', () => {
    expect(isValidCoordinate(30.0444, 31.2357)).toBe(true);
    expect(isValidCoordinate(51.5074, -0.1278)).toBe(false);
    expect(isValidCoordinate(NaN, 31.2)).toBe(false);
    expect(isValidCoordinate(null, null)).toBe(false);
  });
});
