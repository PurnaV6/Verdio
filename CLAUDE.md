# Verdio (Verd.io)

Business decision workspace: a user uploads sales, stock, customer or finance files (CSV, XLSX, XLS, TSV, JSON) and gets cleaned data, health and data-quality scores, forecasts, risks, recommended actions and an AI Advisor. Light mode, blue accent, IBM Plex fonts.

Stack: React 19, TypeScript, Vite 6, Tailwind 4, Recharts, PapaParse and a vendored `xlsx` (`vendor/`). Supabase (auth, Postgres, row-level security). Vercel hosts the static app and the serverless functions in `api/`. Tests use Vitest.

## Commands

| Script | Does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run lint` | `eslint .` |
| `npm run test` | `vitest run` (covers `src/` and `api/*.test.js`) |
| `npm run build` | `vite build` |
| `npm run smoke -- <url>` | `scripts/smoke-production.mjs` against a deployment (also reads `VERDIO_BASE_URL`): checks `/`, `/app` and `/api/health` |

CI (`.github/workflows/ci.yml`) runs on every push and PR to `main`: Node 22, `npm ci`, `npm run lint`, `npm run test`, `npm run build`. Run those three yourself before committing.

## Branches and PRs

- Never commit to or push `main`. Start from up-to-date `main` on a branch named `agent/<short-kebab-description>`.
- Push only `agent/*` branches, never force-push, then open a PR against `main` with `gh pr create`.
- The user reviews and merges on GitHub. Agents never merge.
- Keep diffs small and scoped; no unrelated refactors.

## Deploy

- A push to `main` auto-deploys the Vercel project `verdio1/verdio` at https://verdio-seven.vercel.app.
- Database changes are SQL files in `supabase/migrations/`. The owner applies them in the Supabase SQL editor. Write them idempotent (`if not exists`, `create or replace`, `drop policy if exists`); see `docs/production-health.md`.
- Runbooks: `docs/production-health.md` (health checks, Supabase verification), `docs/ai-setup.md` (AI proxy setup and limits).

## Environment variable names (names only, values live in Vercel and local `.env*`, which are gitignored)

- Browser (`VITE_` prefix, public by design): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- Server (`api/`): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_ORIGINS`, `GROQ_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `AI_PROVIDER`, `AI_MODEL`, `AI_MODELS`, `AI_MOCK_MODE`, `AI_ADVISOR_DAILY_LIMIT`, `AI_INSIGHTS_DAILY_LIMIT`, `AI_GLOBAL_ADVISOR_DAILY_LIMIT`, `AI_GLOBAL_INSIGHTS_DAILY_LIMIT`, `AI_BURST_GAP_MS`, `CRON_SECRET`, `HEALTH_CHECK_SECRET`, `RESEND_API_KEY`, `REPORT_FROM_EMAIL`.
- Platform and scripts: `VERCEL_ENV`, `VERCEL_PROJECT_PRODUCTION_URL`, `VERDIO_BASE_URL`.
- Never prefix a server secret with `VITE_`.

## Where things live

- `src/app/` app shell (`App.tsx`, `index.css` holds all design tokens as `--vc-*`).
- `src/lib/dataPipeline/` parse, clean, profile, detect columns, data-quality and dataset status (`runDataPipeline.ts` is the entry). Dataset status drives the headline Health and Data quality scores.
- `src/lib/decision/` decision engine: health score, risks, recommendations.
- `src/lib/ml/`, `src/lib/analysis/`, `src/lib/story/` forecasts, charts-from-data and the narrative.
- `src/components/` UI by area; `src/components/charts/kit/` is the chart kit. `src/types/` shared types. `src/services/ai.ts` is the browser side of the AI call.
- `api/chat.js` is the only route that talks to the AI provider (auth, request shape checks, per-user and global daily quota, provider adapter in `api/_lib/aiProvider.js`, output scrub). Other functions: `api/health.js`, `api/invitations.js`, `api/scheduled-reports.js` (daily cron from `vercel.json`).
- `supabase/migrations/` schema and policies. `public/` static assets and self-hosted fonts.

## Agent roster and design rules

- Roster: `.claude/agents/` (`ceo`, `business-manager`, `cto`, `developer`, `tester`, `cfo`, `hr`). `README.md` there explains the two approval gates (plan approval, then the user merging the PR). `BACKLOG.md` is the task plan and `status.json` the status dashboard data. `hr` has no Bash or Write tools, so docs tasks needing git or new files go to `developer`.
- Design: `DESIGN.md` is the design system. `.claude/agents/design-rules.md` is the 30-tell "looks vibecoded" checklist with the current audit. Build UI with tokens only (no hex in components), no Lucide in new code, and say in the PR which Check rules you made a decision on.
- `.claude/settings.local.json` and `.claude/worktrees/` are local and gitignored.

## Security

- Never paste, print, log or commit a key, token or secret: not in chat, commit messages, PR text or docs. Names only.
- The AI provider key (`GROQ_API_KEY` or `OPENAI_API_KEY`) is server-side only, set in Vercel. The browser never sees it and never sends a system prompt.
- The service-role key is used only by other server functions (`health`, `invitations`, `scheduled-reports`), never on the `/api/chat` path.
- Auth and organisation access, the decision engine and the data pipeline are cross-cutting: state a plan and get `cto` input before editing them.
- Never kill processes by name (`pkill -f`, `killall`); stop only PIDs you started.
