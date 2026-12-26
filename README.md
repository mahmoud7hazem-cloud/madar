# مدار · Madar — Egyptian University & Program Discovery Guide

**Live Site:** https://mahmoud7hazem-cloud.github.io/madar/

An Arabic-first, bilingual (AR/EN, RTL/LTR) progressive web application helping students and families in Egypt explore accredited universities, search source-linked programs, inspect interactive campus maps, compare options side-by-side, estimate first-year costs, switch between 4 distinct UX designs, and organize a private, portable shortlist.

## What’s Inside

- **133 accredited Egyptian university & branch profiles** reconciled against Supreme Council of Universities (SCU) registries and the Ministry of Higher Education list — with **133/133 verified cities & canonical governorates**, **111/133 verified GPS campus pins**, and **132 institution logos**.
- **3,524 source-linked program entries** across 81 university profiles (3,105 Study in Egypt entries + 419 entries from 24 official university program catalogs), deduplicated with unique compact IDs, 10-field bilingual classification, and expandable descriptions.
- **29 individually researched tuition & admissions records** with source links, verification dates, published extra charges, English test minimums, and an **Interactive First-Year Cost Estimator** (tier selection, semester×2 transparency, optional user-entered USD→EGP reference rate, and toggleable extra costs).
- **4 Distinct Live-Switchable UX Designs (`#designs` or header Design switcher):**
  1. **Al-Masar (المسار)** — Cairo Metro Civic Wayfinding (`Tajawal` + `Rubik`)
  2. **Alexandria (إسكندرية)** — Mediterranean Coastal Editorial (`Alexandria` + `Bricolage Grotesque`)
  3. **Daftar (دفتر)** — Tactile Student Desk with 3-step onboarding (`Readex Pro` + `Manrope`)
  4. **Bawsala (بوصلة)** — Quiet Minimalist precision (`Almarai` + `Sora`)
- **Interactive Egypt Campus Map (`#map`)** powered by Leaflet + OpenStreetMap with color-coded institution markers, governorate/type filtering, directions links, and searchable fallback for campuses without verified GPS pins.
- **Guided Decision Finder (`#finder`)** spanning both verified fee records and the full 3,524-program catalog, plus a 6-certificate Reference Guide (Thanaweya Amma, IGCSE, American Diploma, STEM, Al-Azhar, Arab Equivalent).
- **Multi-Entity Comparison (`#compare`)**: compare up to 4 universities AND up to 4 programs side-by-side with difference highlighting, one-click presets, and print support.
- **Private Student Workspace (`#shortlist` & `#shared`)**: browser-local shortlists, personal notes on universities & programs, per-university 5-item application checklists, compact shareable links (notes excluded), formula-injection-safe CSV export, portable JSON backup export/import, and print/PDF layout that preserves personal notes.
- **Instant Bilingual Command Search (`Ctrl+K` / `/`)**: Arabic-normalized search (`أإآ`, `ة`, `ى`, diacritics, Arabic-Indic numerals) plus common university acronyms (`AUC`, `GUC`, `BUE`, `FUE`, `NGU`, `PUA`, `AASTMT`, `E-JUST`, `Zewail`, `GIU`, `EUI`, etc.).
- **Light & Dark Themes, WCAG 2.1 AA Contrast, and Offline PWA**: responsive desktop/mobile design, strict production CSP, and versioned Service Worker caching.

## Development & Build Commands

Requires **Node.js 20+**.

```bash
npm install           # Install dependencies
npm run build:data    # Generate split JSON bundles from data/ into public/data/
npm run validate:data # Run strict schema, URL, coordinate, and alias checks
npm run dev           # Start local Vite dev server (HMR)
npm run typecheck     # Strict TypeScript check (tsc --noEmit)
npm test              # Run Vitest unit, catalog-invariant, and UI integration tests
npm run build         # Build data + typecheck + production Vite bundle in dist/
npm run preview       # Preview production dist/ locally at http://127.0.0.1:4174/
```

## Deployment

`.github/workflows/pages.yml` automatically validates catalog integrity, runs the test suite, builds `dist/` with relative asset paths (`base: './'`), injects the production Content Security Policy, stamps the Service Worker cache version, and deploys `dist/` to GitHub Pages on every push to `main`.

## Data Honesty & Limits

- Madar is an exploration guide, not an admissions office or ranking service.
- Unknown fees, requirements, and cutoffs remain explicitly marked unavailable — never inferred or invented.
- Study in Egypt USD figures always disclose that applicant category and billing period are not specified by the source.
- Shortlists, notes, and checklists stay strictly on the user's device; there are no accounts or backend tracking.
