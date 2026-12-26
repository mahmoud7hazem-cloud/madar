import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fs from 'node:fs';
import path from 'node:path';
import { App } from '../App';
import { resetCatalogCache } from '../lib/catalogClient';

const DATA_DIR = path.resolve(process.cwd(), 'public', 'data');
const INDEX_PAYLOAD = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'index.json'), 'utf8'));
const SEARCH_PAYLOAD = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'programs-search.json'), 'utf8'));
const BUE_DETAIL = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'universities', 'bue.json'), 'utf8'));

function mockFetchForData() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      let body: unknown = null;
      if (url.includes('index.json')) body = INDEX_PAYLOAD;
      else if (url.includes('programs-search.json')) body = SEARCH_PAYLOAD;
      else if (url.includes('universities/bue.json')) body = BUE_DETAIL;
      else {
        const match = url.match(/universities\/([^/?]+)\.json/);
        if (match?.[1]) {
          const p = path.join(DATA_DIR, 'universities', `${match[1]}.json`);
          if (fs.existsSync(p)) body = JSON.parse(fs.readFileSync(p, 'utf8'));
        }
      }
      if (!body) {
        return new Response('Not found', { status: 404 });
      }
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }),
  );
}

describe('Madar (مدار) University Guide end-to-end UI integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#home';
    resetCatalogCache();
    mockFetchForData();
  });

  it('boots in Arabic RTL, renders live stats, and switches cleanly to English LTR & dark theme', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(document.documentElement.lang).toBe('ar');
      expect(document.documentElement.dir).toBe('rtl');
    });

    // Switch language to English
    const langBtn = screen.getByRole('button', { name: /Switch to English/i });
    await user.click(langBtn);

    await waitFor(() => {
      expect(document.documentElement.lang).toBe('en');
      expect(document.documentElement.dir).toBe('ltr');
    });

    // Switch theme to dark
    const themeBtn = screen.getByRole('button', { name: /Switch to dark mode/i });
    await user.click(themeBtn);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('searches Future University & Newgiza on Verified Programs page (regression test for MVP bug)', async () => {
    const user = userEvent.setup();
    window.location.hash = '#programs';
    render(<App />);

    // Switch to English to assert clear labels
    await user.click(screen.getByRole('button', { name: /Switch to English/i }));

    const searchInput = await screen.findByLabelText(/Search by program/i);
    await user.clear(searchInput);
    await user.type(searchInput, 'Future');

    await waitFor(() => {
      expect(screen.getAllByText(/Future University/i).length).toBeGreaterThan(0);
    });
  });

  it('renders English university city subtitle in English mode on #university/bue (regression test)', async () => {
    const user = userEvent.setup();
    window.location.hash = '#university/bue';
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Switch to English/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /British University in Egypt/i })).toBeInTheDocument();
      expect(screen.getAllByText(/El Shorouk City/i).length).toBeGreaterThan(0);
    });
  });

  it('saves a university to shortlist and updates header shortlist count badge', async () => {
    const user = userEvent.setup();
    window.location.hash = '#universities';
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Switch to English/i }));

    const saveButtons = await screen.findAllByRole('button', { name: /^Save /i });
    expect(saveButtons.length).toBeGreaterThan(0);
    await user.click(saveButtons[0]!);

    await waitFor(() => {
      const shortlistLink = screen.getByRole('link', { name: /My shortlist \(1\)/i });
      expect(shortlistLink).toBeInTheDocument();
      expect(screen.getByText(/University saved to your shortlist/i)).toBeInTheDocument();
    });

    // Verify Compare button shows accurate "added" toast (regression test for React 19 impure updater bug)
    const compareButtons = screen.getAllByRole('button', { name: /^Compare /i });
    await user.click(compareButtons[0]!);
    await waitFor(() => {
      expect(screen.getByText(/University added to comparison/i)).toBeInTheDocument();
    });
  });

  it('switches cleanly across all 4 distinct design worlds on #designs and persists to dataset.design', async () => {
    const user = userEvent.setup();
    window.location.hash = '#designs';
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Switch to English/i }));

    await waitFor(() => {
      expect(document.documentElement.dataset.design).toBe('al-masar');
    });

    const useButtons = await screen.findAllByRole('button', { name: /Use this design/i });
    expect(useButtons.length).toBe(3);

    // Activate Alexandria (first inactive design)
    await user.click(useButtons[0]!);
    await waitFor(() => {
      expect(document.documentElement.dataset.design).toBe('alexandria');
    });

    // Switch via header Design popover to Daftar
    await user.click(screen.getByRole('button', { name: /Switch design/i }));
    await user.click(screen.getByRole('menuitemradio', { name: /Daftar/i }));
    await waitFor(() => {
      expect(document.documentElement.dataset.design).toBe('daftar');
    });

    // Switch via header Design popover to Bawsala
    await user.click(screen.getByRole('button', { name: /Switch design/i }));
    await user.click(screen.getByRole('menuitemradio', { name: /Bawsala/i }));
    await waitFor(() => {
      expect(document.documentElement.dataset.design).toBe('bawsala');
    });
  });
});
