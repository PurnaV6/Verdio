# Verd.io design rules: the "looks vibecoded" checklist

Source: the user's list of 30 tells (October 2026). `developer` builds against it, `tester` checks every UI PR against it, `cto` and `hr` use it when reviewing or documenting design.

How to use it:
- A rule marked **Ban** is never shipped. A rule marked **Check** needs a conscious decision written in the PR.
- These rules are about taste. They never override accessibility (contrast 4.5:1, keyboard, text alternatives) or the decisions the user already made: **light mode only, blue accent, IBM Plex fonts, Verd.io name**.
- Apply to user-visible UI and copy. Code comments and internal docs are exempt.
- Status column is the audit of `origin/main` (commit d6413e3) on 2026-12-08, done by grepping `src/`, `api/`, `public/` and `index.html`. Re-run it when a PR touches that area.

## User decisions that override the table (October 2026)
- **Look:** the original Verd.io look is restored, blue and white only (navy ink `#102a43`, blue `#0a66c2`, pale blue canvas `#f3f7fb`, white cards). The user chose it over the console look.
- **Fonts:** IBM Plex Sans and Mono only, self-hosted. No Manrope, DM Sans or any new font.
- **Cards and radius (rules 5 and 19, relaxed for cards only):** 12 to 16px radius and one very light card shadow are allowed because they are part of the original look. Popovers, dialogs and tooltips keep their shadow. No gradients, no left stripes, no glass.
- **Icons (rule 2, relaxed):** the nav and tile icon chips of the original may use the existing Lucide icons. No sparkle icons, no new icon libraries.
- **Slicers:** sparingly. Keep the "View this chart as a table" disclosure as it is. Add slicers only where the data is large (long tables) or where a chart can be cut by a real column in the file (product, region, category, month). Never on a chart or table with little data. A slicer never changes forecast maths, only which actuals are shown.
- **Ring and pie charts:** only for share-of-a-whole data (category share, customer segments, risks by level). Never for time series, never above 6 slices (group the rest as "Other"), never with negative values.

| # | Tell | Rule | Verd.io status |
|---|---|---|---|
| 1 | Harsh gradients | Ban. Flat fills from `--vc-*` tokens. | OK. No `linearGradient`, `linear-gradient`, `radial-gradient` or `conic-gradient` anywhere in `src/`. `ChartRenderer.tsx` bars use the flat `theme.accent`. |
| 2 | Lucide icons | Ban new use. Prefer text labels, the existing glyph + word `StateMark`, or a small bespoke inline SVG set. | Still present: `lucide-react` is imported in 8 files (`App.tsx`, `ErrorBoundary.tsx`, `Sidebar.tsx`, `ExecutiveRevenue.tsx`, `GovernancePages.tsx`, `OperationalPages.tsx`, `LandingPage.tsx`, `PageAdvisor.tsx`). Allowed for nav and tile chips by the user's October relaxation. Replacing it is its own PR, the user decides when. |
| 3 | Pure white background | Page background is never `#FFFFFF`. Use `--vc-bg`. | Page and body background is `--vc-bg` `#F3F7FB` (ok). Cards use `--vc-panel` `#FFFFFF`, which is the user's chosen white card. No literal `white` left in the app CSS. The downloadable report HTML (`src/lib/export/reportGenerator.ts`) still uses literal `color:white` on dark badges. |
| 4 | Rainbow colouring | One accent plus the ok/watch/risk state colours. Nothing else. | OK. Charts take tokens from `useChartTheme()`. Palette is one accent plus `--vc-ok`, `--vc-watch`, `--vc-risk`. The exported report (`reportGenerator.ts`) has its own hex colours, not tokens. |
| 5 | Drop shadows | Ban decorative shadows. Borders (`--vc-line`) carry structure. Focus rings and tooltips excepted. | 23 rules use `--vc-card-shadow` (one 5%-ink shadow, 6px 20px), the user's allowed card shadow. 3 use `--vc-pop-shadow` (user popover, dialog panel, chart tooltip), acceptable. Slider thumb `box-shadow` rings are focus and outline rings. No other decorative shadow found. |
| 6 | 3 feature cards in a row | Ban. Use a ledger, a table, or a real product figure. | OK. Landing product section is a numbered or labelled ledger. The 3-column grids (`.v2-mock-kpis`, `.v2-ov-tiles`, `.v2-entry-datasets`) hold real figures or real datasets, not feature cards. |
| 7 | Emojis | Ban in UI and copy. | No emoji in rendered UI. Emoji strings exist in the `icon` field of risk objects (`src/lib/calculateMetrics.ts`, `src/lib/decision/riskEngine.ts`) but nothing in `src/` renders `.icon`. Remove the field when that code is next touched. `✓ ● ▲` in `status.ts` are state glyphs paired with a word, allowed. |
| 8 | Liquid glass | Ban blur and translucent panels. | OK. No `backdrop-filter` or `blur(` in `src/`. |
| 9 | Em dashes | Ban in user-visible copy. Use a comma, colon, full stop or the word "to". | One real hit in user-visible copy: `api/scheduled-reports.js` line 15 puts ` — ` between risk title and description in the report email (twice). Also `'—'` is the empty-value placeholder in `ChartRenderer.tsx` and `charts/kit/format.ts` (3 places); a placeholder, not prose, so left for the user to decide. Other em dashes are in code comments only (exempt), or in `calculateMetrics.ts` strings that are never rendered (`calculateMetrics()` has no caller in `src/`). The landing lede is fixed. |
| 10 | Inter, Geist, Space Grotesk | Ban. IBM Plex Sans and Mono only, self-hosted. | App is OK: IBM Plex Sans and Mono self-hosted in `public/fonts`. Two leftovers outside the app: `reportGenerator.ts` line 31 sets the report font to `Inter, system-ui`, and `public/verdio-logo.svg` text uses `Manrope,Inter,Arial`. |
| 11 | Coloured left stripe | Ban `border-left` accents on cards and callouts. | One hit: the exported report (`reportGenerator.ts` line 40) has `.risk { border-left: 4px solid #DC2626 }`, a coloured stripe. In the app, the only `border-left` rules are two 1px neutral dividers (`.v2-rev-move`, `.v2-ov-story-ring`), not accents. |
| 12 | Fake testimonials | Ban. Never invent customers, quotes, logos or numbers. | OK. No testimonials, customer quotes or logos in `LandingPage.tsx`. Figures are labelled as the sample business file. |
| 13 | Bento grids | Ban. | OK. No bento layout found. |
| 14 | Terminal window | Ban decorative terminals. | OK. No terminal-style block found. |
| 15 | "It's not X, it's Y" copy | Ban the pattern. State what the product does. | No match for the pattern by grep over `src/`. Landing copy read on 2026-12-08 states what the product does. Copy review stays a per-PR check. |
| 16 | Checkmark bullets | Ban `✓` or check icons as list bullets. Plain list or numbered. A check beside a real state ("Strong") is fine because it carries meaning with a word. | OK. Landing lists (`.v2-assure`) use a 6px accent dot via CSS, not checkmarks. `✓` appears only in the state legend beside the word "ok" (allowed). |
| 17 | 3 pricing tiers | Ban the Free/Pro/Enterprise triple. Only show pricing when it is real. | OK. One "Early access plan" panel showing Free, no tier triple. |
| 18 | No real product demos | Landing must show the real product: a working demo and real figures from the demo file. | Present. Hero `v2-mock` shows a sample workspace with figures the code comment says come from the built-in sample file (720 rows), plus "View live demo". Not re-checked here against the demo data. |
| 19 | Soft corner radius | Radius scale is 2px, 4px, 6px at most. No pills except status tags. | Partly fixed. Radius is tokenised (`--vc-r-card` 16px, `--vc-r-inner` 12px, `--vc-r-ctl` 10px, pill 999px); cards at 16px are the user's allowed relaxation. Still literal: 9 rules at 6px, 2 at 8px, 1 at 9px, 1 at 14px (user popover), two chat-bubble corner mixes, and bar radii `[6,6,2,2]` and `[0,7,7,0]` in `ChartRenderer.tsx`. `.v2-pill`, `.v2-entry-count` and `.v2-skel` use the pill radius although they are not status tags. |
| 20 | Purple and black | Ban. Violet is only an option the user picks, never a default, and never paired with black. | `data-accent="violet"` is an option in `theme.ts`; the default is blue. No black-and-violet pairing was looked for beyond that. |
| 21 | No skeleton loaders | Required. Any async region shows `Skeleton`. | Partial. `Skeleton.tsx` is used in `PageOverview`, `PageAnalyses`, `PageRecs` and `PageRisks`. `PageAdvisor` shows a text line ("AI is analysing..."), and the upload busy state and lazy-page fallback use `v2-spinner`. Review each async region on new pages. |
| 22 | Radial orbs | Ban. | OK. No radial gradients or orb shapes. |
| 23 | Dot grids | Ban decorative dot or grid backgrounds. Chart gridlines are fine. | OK. No `background-image`, `background-size` or repeating patterns in the CSS. |
| 24 | Sparkle icons | Ban. AI features are labelled "AI" in text. | OK. No `Sparkles` import or sparkle glyph left in `src/` or `public/`. |
| 25 | Animated arrows | Ban. | OK. Arrows (`ArrowRight`, `ChevronRight`) are static; no hover transform or keyframe on them. The only `@keyframes` is the `v2-spin` spinner. |
| 26 | No Terms of Service | Required before launch. | **Missing.** No terms page or link in `src/`, `public/` or `index.html`. Needs the user's legal text. Do not invent it. |
| 27 | No Privacy Policy | Required before launch. | **Missing.** Landing has a "Private by design" statement but no policy page or link. Needs the user's input. |
| 28 | Hover animations | Ban movement, scale and glow on hover. A colour change under 150ms is fine. Nothing animates under `prefers-reduced-motion`. | OK. Every `transition` is `.15s` on colour, border or background only; no hover transform, scale or shadow rule. `prefers-reduced-motion` blocks turn transitions and animations off. The mobile sidebar slide (`translateX`) is a layout state, not a hover. |
| 29 | Neon colours | Ban. Accents stay at the token values. | OK. Accent `#0A66C2`, lighter `#3D8FE6`; state colours `#17803D`, `#9A5B00`, `#C0352B`. None are neon. |
| 30 | Basic pastel colours | Ban washed-out tint-only palettes. Tints exist only to separate a fill from its panel. | OK. Accent tint `--vc-accent-tint` `#EAF3FF` sits behind blue marks only, and the accent itself is a saturated blue. |

## What to do when the rules collide with other goals
- Accessibility wins: never remove a focus ring or a text alternative to satisfy a taste rule.
- If a rule conflicts with a decision the user already made, follow the user's decision and note the conflict in the PR.
- Rule 19 and rule 5 are about the whole look, so don't fix them with one-off edits. Raise them with the page rebuild they belong to.
