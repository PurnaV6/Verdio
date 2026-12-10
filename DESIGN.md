# Verd.io design system

Describes the system as built. Source of truth: `src/app/index.css` (tokens and `.v2-*`
rules) and `src/components/marketing/landing.css` (public landing page).

Black, white and grey, with copper `#D98B5F` as the one brand colour, mostly on the "io".
The owner chose this ("Monolith, white and copper", December 2026) and asked for a light and
a dark mode. Both modes must stay clearly
readable. It should read as a considered product site, not a dashboard template.

## Modes

Pages follow the device. The round switch (`src/components/ThemeToggle.tsx`) overrides it and
is remembered; `initTheme` in `src/lib/theme.ts` applies the choice before the first render,
because the Content-Security-Policy forbids an inline script. `<html data-theme>` holds it.
Only tokens change between modes: the two dark blocks (device setting and visitor choice) must
stay identical.

## Colors

Tokens are defined on `:root` in `src/app/index.css`. Use tokens, not hex literals.

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--vc-bg` (`--v-paper`) | `#F5F5F7` | `#000000` | Sidebar, and the landing canvas |
| `--vc-panel` (`--v-sheet`) | `#FFFFFF` | `#121214` | The app page and its top bar |
| `--vc-line` (`--v-rule`) | `#E8E8ED` | `#2C2C31` | Borders and row rules |
| `--vc-ink` (`--v-ink`) | `#1D1D1F` | `#F5F5F7` | Text and headings |
| `--vc-muted` (`--v-muted`) | `#6E6E73` | `#A1A1A6` | Secondary text |
| `--vc-accent` | `#1D1D1F` | `#F5F5F7` | Primary action, focus ring, first chart series |
| `--vc-accent-2` | `#B4582A` | `#D98B5F` | Copper: secondary chart marks |
| `--vc-ok` / `--vc-watch` / `--vc-risk` | `#17803D` `#9A5B00` `#C0352B` | `#6FCF97` `#E8B04B` `#FF8A80` | States |

The wordmark's "io" stays `#D98B5F` in both modes; small copper text uses `--v-copper-text`.
The landing page defines its own light and dark tokens under `.lp`.

State colours carry meaning and never change with the accent. A state is always a word
plus a shape plus a colour (`src/components/workspace/StateMark.tsx`).

## Typography

| Where | Family |
| --- | --- |
| Workspace and auth | IBM Plex Sans 400/500/600, self-hosted from `public/fonts` |
| Source names and technical detail | IBM Plex Mono 400/500 |
| Landing page | System stack (`--f` in `landing.css`): SF Pro on Apple devices |

Page titles are 600 with tight tracking. Figures use `tabular-nums`. Do not add a font
without its licence file in `public/fonts`.

The logo (`src/components/BrandMark.tsx`, same shapes in `public/favicon.svg`) is a white V on a
near-black tile, its right arm rising to a copper dot. It sits before the wordmark: "Verd." and
"io" in two colours, styled by `.v2-rail-mark`, `.v2-entry-mark` and `.lp-mark`.

## Components (in the app)

The app is flat and document-like (the owner chose "Briefing", December 2026). The landing page keeps its own glass style.

- **Shell:** 232px sidebar (`src/components/workspace/Sidebar.tsx`) with the entries in `SECTIONS` (`navigation.ts`), no icons; the selected one is copper. A header button closes it on desktop; it is a drawer below 1024px. Pages in the same section show as underlined tabs.
- **Surfaces:** white page, grey sidebar, hairlines between blocks. No floating cards, shadows, glass or background glows.
- **First page:** a plain sentence (`headline` in `overviewModel.ts`), a hairline strip of figures, the "What to do next" table, then charts and evidence.
- **Radii:** buttons and controls 8px.
- **Tables:** real tables; numbers right aligned with `tabular-nums`.
- **Charts:** the kit in `src/components/charts/kit`; colours are read from the tokens by `useChartTheme`.
- **Source tags:** `.v2-tag` next to a figure names a real source. Never invent one.
- **Labels:** sentence case. No tracked capitals.

## Motion

In the app, only the sidebar slide and hover states. The landing page keeps its reveal, line-draw and scroll effects.
Everything honours `prefers-reduced-motion`.

## Accessibility

Text contrast 4.5:1, marks and control borders 3:1. Visible `:focus-visible` on every
control. Touch targets 44px on touch devices for entry and auth text buttons. No horizontal
page scroll at 375px.

## Rules and pitfalls

- `.v2-*` rules are mostly unscoped: search `src/app/index.css` for a class name before adding it.
- Landing classes are `lp-` prefixed and scoped under `.lp`; keep its resets inside `:where()`.
- No gradient text, left colour stripes, emojis, sparkle icons or new icon libraries.
- The exported report (`src/lib/export/reportGenerator.ts`) is a light printable document with its own inline styles.
- The deployed Content-Security-Policy (`vercel.json`) allows no inline script except the
  report's `window.print()` handler, and no third-party hosts except Supabase.
