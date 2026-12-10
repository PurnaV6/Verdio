# Verd.io design system

Describes the system as built. Source of truth: `src/app/index.css` (tokens and `.v2-*`
rules) and `src/components/marketing/landing.css` (public landing page).

Black, white and grey, with copper `#D98B5F` as the one brand colour, mostly on the "io".
The owner chose this ("Monolith, white and copper", December 2026). Landing page, sign-in
and workspace are all dark. It should read as a considered product site, not a dashboard
template: large type, plenty of space, one accent used sparingly.

## Colors

Tokens are defined on `:root` in `src/app/index.css`. Use tokens, not hex literals.

| Token | Value | Role |
| --- | --- | --- |
| `--vc-bg` (`--v-paper`) | `#000000` | Page canvas |
| `--vc-panel` (`--v-sheet`) | `#0E0E10` | Cards, rail, top bar |
| `--vc-line` (`--v-rule`) | `#29292D` | Borders and row rules |
| `--vc-ink` (`--v-ink`) | `#F5F5F7` | Text and headings |
| `--vc-muted` (`--v-muted`) | `#A1A1A6` | Secondary text |
| `--vc-accent` (`--v-verd`, `--v-tide`) | `#F5F5F7` | Primary action (black text on it), focus ring, primary chart series |
| `--vc-accent-2` | `#D98B5F` | Copper: secondary chart marks |
| `--vc-accent-tint` | `#1C1C1F` | Active and tinted fills |
| `--v-verd-ink` | `#000000` | Text on an accent fill |
| `--vc-ok` | `#6FCF97` | State "ok" |
| `--vc-watch` | `#E8B04B` | State "watch" |
| `--vc-risk` (`--v-oxide`) | `#FF8A80` | State "risk" and errors |
| `--v-mark-a` / `--v-mark-b` | `#FFFFFF` / `#D98B5F` | Wordmark pair; also eyebrows and title highlights |

The landing page defines its own `--m1`, `--m2`, `--ink` and `--mute` under `.lp`, with
one light grey section for contrast.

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

The wordmark is "Verd." and "io" in two colours with no chip, styled by `.v2-rail-mark`,
`.v2-entry-mark` and `.lp-mark`.

## Components

- **Shell:** 232px rail (`src/components/workspace/Sidebar.tsx`), a drawer below 1024px. Pages are listed in `src/components/workspace/navigation.ts`.
- **Cards:** panel fill, 1px line border, 16px radius, no shadow.
- **Radii:** cards 16px, inner boxes 12px, controls 10px, pills round.
- **Buttons:** `.v2-btn` (accent fill), `.is-quiet`, `.is-small`, `.is-large`, `.is-block`. Landing uses `.lp-pill`.
- **Tabs:** `.v2-tabs` is a capsule that scrolls sideways on narrow screens.
- **Tables:** real tables inside `.v2-table-wrap`.
- **Charts:** the kit in `src/components/charts/kit`; colours are read from the tokens by `useChartTheme`.
- **Source tags:** `.v2-tag` next to a figure names a real source. Never invent one.

## Motion

Workspace: colour changes on hover only. Landing: reveal, line-draw and scroll effects with
`cubic-bezier(0.16,1,0.3,1)`; content is visible without them. Both honour
`prefers-reduced-motion`.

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
