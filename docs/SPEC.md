# Madar (مدار) — Final Product Specification (`SPEC.md`)

## 1. Mission & Product Integrity
Madar (مدار) is an Arabic-first, bilingual (AR/EN) web application helping students and families in Egypt explore accredited universities, compare programs and published costs, map campuses nationwide, and manage a portable application shortlist.

**Non-negotiable Data Honesty Rule:**
- Every university, program, fee, admission note, photo, and coordinate links to its official source.
- Unknown fees, requirements, or cutoffs remain transparently marked as unavailable — never guessed or fabricated.
- Study in Egypt USD figures always disclose that billing period and applicant category are unspecified by the source.
- Fee/scholarship tiers are never presented as admission cutoffs.

## 2. Architecture
- **Frontend:** React 19 + TypeScript (strict) + Vite 6 static SPA/PWA (`base: './'`, outputs to `dist/`).
- **Routing:** Clean hash routing (`#home`, `#finder`, `#majors`, `#programs`, `#universities`, `#university/:id`, `#map`, `#compare`, `#shortlist`, `#shared`, `#interests`, `#data`) for 100% compatibility with GitHub Pages and static file servers, plus backward compatibility with every existing MVP URL and shared shortlist link (`#shared?p=...&u=...&c=...`).
- **Catalog Build Pipeline (`scripts/build-catalog.mjs`):**
  - Reads canonical `data/university-catalog.json` + verified enrichment patches (`data/enrichment.json`).
  - Validates schema, URLs (HTTPS/HTTP only), coordinates, uniqueness, and coverage stats.
  - Cleans leading/trailing whitespace, invisible Unicode chars (`\u2060`), broken `cityAr`/`cityEn` values, multi-phone strings (`phones[]`), and mixed-content issues.
  - Classifies all 3,524+ programs into 10 canonical study fields (`cs`, `engineering`, `health`, `business`, `design`, `law`, `sciences`, `humanities`, `agriculture`, `education`).
  - Emits code-split static JSON into `public/data/`:
    1. `index.json` (~200 KB raw): metadata, 8 SCU directory sources, 133 clean university summaries (with `governorate`, `city`, `institutionLogo`, `photo`, `coverage`, `counts`), and all 29+ detailed `programRecords`.
    2. `programs-search.json` (~550 KB raw, lazy-loaded): deduplicated searchable index of all 3,524+ programs with compact unique IDs (`uid`), study field tag, degree type, faculty, USD fee, and source URL.
    3. `universities/<id>.json` (133 files, lazy-loaded per profile): full descriptions, facilities, gallery photos, full faculty list, full program catalog with descriptions, fee records, admission records, and additional costs.

## 3. Core User Flows
1. **Home (`#home`) & Global Command Search (`Ctrl+K` / `/`):** Instant bilingual search across all 133 universities (including acronyms AUC/GUC/BUE/NGU/FUE/E-JUST/AASTMT/Zewail/EUI), 3,524 programs, 804 faculties, and 27 governorates; curated entry points to Study Fields, Guided Finder, Interactive Egypt Map, and Data Coverage transparency.
2. **Guided Decision Finder (`#finder`):** Multi-step filter over BOTH detailed fee records AND the full 3,524-program catalog by Study Field, Governorate/Region, Institution Type, Budget (transparently comparing EGP annual + semester×2 + optional user-editable USD→EGP estimator rate), and Certificate guide (Thanaweya Amma, IGCSE, American Diploma, STEM, Al-Azhar, Arab Equivalent).
3. **Interactive Egypt Campus Map (`#map`):** Leaflet + OpenStreetMap explorer showing all geocoded Egyptian campuses color-coded by institution type, filterable by type/governorate/programs/search, with safe DOM-constructed popups, campus quick-card, directions link, and searchable fallback list for campuses without verified GPS pins.
4. **Universities Directory (`#universities`) & Deep Profiles (`#university/:id`):** Faceted filtering (type pills with counts, governorate, has programs/fees/map), sorting, lazy `<img loading="lazy">` campus photos + real 132 institution logos + graceful fallback artwork. Profiles feature Leaflet campus map, photo lightbox gallery, interactive First-Year Cost Estimator (for universities with verified fees/extras), searchable/filterable in-profile program catalog with expandable descriptions (2,720+ descriptions) and direct Save/Compare actions, clickable multi-phone links, and Compare/Correction actions.
5. **Majors & Unified Program Directory (`#majors`, `#programs`):** 10 Study Fields with custom SVG art & guides; unified search across both verified fee records and all 3,524 catalog programs with sort, filters, program detail modal, Save, and Compare.
6. **Multi-Entity Comparison (`#compare` + floating Compare Dock):** Side-by-side comparison of up to 4 Universities AND up to 4 Programs (both verified records and catalog listings), with difference highlighting, proper bilingual fee-basis formatting, and print support.
7. **Student Shortlist Workspace (`#shortlist`, `#shared`):** Saved universities, researched programs, and catalog listings; personal notes on ANY saved university or program; per-university application checklist; compact shareable links (plus legacy URL compatibility); formula-injection-safe CSV export; portable JSON backup export/import; clean Print/PDF including notes.
8. **Interest Discovery (`#interests`):** Interactive 10-signal interest explorer mapping interests to all 10 study fields with real program counts.
9. **Data Policy, Privacy & Correction Channel (`#data`):** Live dynamic coverage dashboard, 8 SCU source links, complete third-party privacy disclosure, custom confirmation modal to clear local data, and working correction submission (pre-filled GitHub Issue link + copyable report + downloadable JSON patch).
10. **Local Catalog Studio (`tools/admin.html`):** Schema-validated local authoring tool for `data/university-catalog.json` with search, validation, diff preview, and export.

## 4. Security, Accessibility & PWA Requirements
- Zero raw `innerHTML` with catalog/user data; URL sanitizer enforces `https://` or `http://` only; Leaflet popups use safe DOM nodes (`textContent`).
- CSV export neutralizes leading `=`, `+`, `-`, `@`, `\t`, `\r` (spreadsheet formula injection defense).
- Strict CSP meta tag, `rel="noopener noreferrer"` on external links, no undisclosed third-party hotlinks (Unsplash fallback removed).
- Full Light + Dark themes with WCAG 2.1 AA contrast (>= 4.5:1), >= 44px touch targets, ARIA modals with focus management, `<noscript>` fallback.
- Web App Manifest, custom SVG icons, Service Worker caching app shell & data chunks for offline browsing.
