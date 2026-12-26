# Madar Design System (`DESIGN.md`)

## Brand Identity & Visual Direction
- **Product:** Madar (مدار) — Arabic-first, bilingual (AR/EN, RTL/LTR) Egyptian university & program decision guide.
- **Voice:** Warm, honest, editorial Egyptian academic clarity — confident without corporate bloat, calm without academic dryness.
- **Mode:** Operate + Read hybrid on inner views (scanability, precision, trustworthy source badges); Persuade/Editorial warmth on Home hero.

## Color System (WCAG 2.1 AA Verified >= 4.5:1 for text)
### Light Theme (Default — Warm Limestone & Deep Nile Teal)
- `--bg-canvas`: `#f7f6ee` (warm limestone paper)
- `--bg-surface`: `#fffef9` (elevated card/panel surface)
- `--bg-subtle`: `#eaeedf` (soft sage tint for filters, panels, table headers)
- `--bg-subtle-2`: `#e0e6d5` (interactive hover/pill background)
- `--ink-primary`: `#133833` (deep Nile teal — primary text & primary CTA fill; 12.1:1 on canvas)
- `--ink-secondary`: `#3b5550` (muted teal-slate — secondary text; 7.5:1 on canvas, 6.7:1 on subtle)
- `--ink-muted`: `#4a605b` (metadata/placeholders; 6.0:1 on canvas, 5.4:1 on subtle — passes AA everywhere)
- `--border-subtle`: `#d3dacd` (1px hairline borders)
- `--border-strong`: `#9fb0a4` (interactive/focused boundaries)
- `--accent-clay`: `#c8431e` (terracotta clay — primary accent links, highlights, focus rings; 5.0:1 on white, 4.7:1 on canvas)
- `--accent-clay-bright`: `#e45932` (decorative strokes, dots, icons on large targets)
- `--accent-lime`: `#e8ed8e` (sunlit lime — active selections, badge counts, dark-surface highlight)
- `--accent-lime-ink`: `#133833` (always dark teal ink on sunlit lime)
- `--status-ok-bg`: `#dff0e6` / `--status-ok-ink`: `#164b36`
- `--status-warn-bg`: `#f8ead8` / `--status-warn-ink`: `#6f3714`
- `--status-danger-bg`: `#fae2dc` / `--status-danger-ink`: `#8c2414`

### Dark Theme (`[data-theme="dark"]` — Deep Delta Night)
- `--bg-canvas`: `#0d1d1b`
- `--bg-surface`: `#132825`
- `--bg-subtle`: `#193430`
- `--bg-subtle-2`: `#21423d`
- `--ink-primary`: `#f3f1e7` (14.4:1 on canvas)
- `--ink-secondary`: `#bfd0c9` (9.2:1 on canvas)
- `--ink-muted`: `#9ab1a8` (6.3:1 on canvas)
- `--border-subtle`: `#264641`
- `--border-strong`: `#3e6961`
- `--accent-clay`: `#f27c57` (5.9:1 on dark surface)
- `--accent-clay-bright`: `#f48a68`
- `--accent-lime`: `#e5eb80`
- `--accent-lime-ink`: `#0d1d1b`
- `--status-ok-bg`: `#153b2c` / `--status-ok-ink`: `#9ce2be`
- `--status-warn-bg`: `#3d2817` / `--status-warn-ink`: `#f8c493`
- `--status-danger-bg`: `#441c17` / `--status-danger-ink`: `#f7aaa0`

## Typography
- **Arabic (RTL default):** `'Cairo', 'Noto Sans Arabic', system-ui, sans-serif` — clean geometric-humanist Egyptian legibility at both display and dense UI sizes; **`letter-spacing: 0` strictly enforced on all RTL text** so Arabic ligatures never break.
- **English (LTR):** `'DM Sans', 'Noto Sans Arabic', system-ui, sans-serif` (weights 400, 500, 600, 700, 800 — zero faux-bold).
- **Scale:** Minimum body/metadata size `12px` (0.75rem); body default `15px` (0.9375rem); clear heading hierarchy (`h1: clamp(2rem, 4.5vw, 3.5rem)`, `h2: clamp(1.375rem, 2.4vw, 1.875rem)`, `h3: 1.125rem`).
- **Tabular numerals:** `font-variant-numeric: tabular-nums` on all fees, counts, scores, coordinates, and years.
- **Bidi isolation:** Any English university/program name inside Arabic UI wraps in `<span lang="en" dir="ltr">`.

## Craft Rules (No AI Slop)
- No ALL-CAPS eyebrow kickers above headings — let headings carry their own weight.
- No one-sided accent bars on rounded cards — use full borders, subtle background tints, or leading stroke icons.
- No hard offset zero-blur block shadows — use soft elevation shadows (`0 8px 24px -12px rgba(19, 56, 51, 0.14)`).
- Consistent `lucide-react` stroke icons (`strokeWidth={1.75}`) — zero Unicode glyphs (`✳`, `↗`) standing in for icons.
- Custom browser surfaces themed to palette: `::selection`, `caret-color`, thin scrollbars, high-contrast `:focus-visible` outlines (`2px solid var(--accent-clay)` with `outline-offset: 2px`).
- Touch targets >= 44×44px on mobile interactive controls.
- Full RTL/LTR logical CSS (`margin-inline`, `padding-inline`, `inset-inline-start`, directional hero scrims flipping via `[dir="rtl"]` / `[dir="ltr"]`).
