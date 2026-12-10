# Verdio development backlog

Drafted 2026-12-08 as the CEO's task-assignment plan. **Nothing is dispatched until the user approves it** (see README, gate 1). Every code change ships as an `agent/*` PR against `main`; the user merges (gate 2).

## Where the app stands (verified against `origin/main`, 2026-12-08)

Built: CSV/XLSX/XLS/TSV/JSON upload, semantic column detection, data-quality scoring, dataset status with reasons, cleaning report, health score, forecast and seasonality pages, demo dataset, saved history, AI Advisor (sign-in required, per-user and global daily limits via `consume_ai_quota`), scheduled email reports (cron `0 8 * * *`, Resend), organizations and shared projects, CI (lint, test, build), Excel library on 0.20.3.

Not found on `main`: delete-my-data, privacy and terms pages, error monitoring, onboarding questions, upload template, feedback button, billing or plan entitlements, competitor research, a row cap. (Keyword and file search; an agent should confirm before building.)

Unconfirmed: whether the AI Advisor works for a signed-in user in production. The earlier 502 was against an older API that no longer exists.

Deploy flow: push to `main` auto-deploys Vercel project `verdio1/verdio` (https://verdio-seven.vercel.app). Supabase migrations are applied by the user in the SQL editor. Never put keys in chat, commits or PR text.

## Phase 0: sync and baseline (all four are independent, run at the same time)

| # | Task | Agent | Done when |
|---|---|---|---|
| 0.1 | Put the Terms and Privacy pages on `main`. Branch `agent/legal-pages` off current `main`; port `public/terms.html` and `public/privacy.html` from the stale branch `agent/verdio-redesign-full` and link them from the footer and the sign-in screen. Check whether the other 7 commits on that branch (export escaping, dead engine removal, sparkle icon, npm audit) still apply to `main`; port only those that do, as separate small PRs. Do not merge the old branch. | developer | PR open, lint, test and build green |
| 0.2 | Read-only review of the AI path: `api/chat.js`, the authenticated health response and its AI setup checklist, the required env vars, and the browser's error handling. List exactly what must be true in Vercel for the Advisor to work, and what a signed-in user sees on each failure code. | cto | One-page note, no code changes |
| 0.3 | Baseline on `main`: `npm run lint`, `npm run test`, `npm run build`, `npm run smoke`. Report counts and anything red. | tester | Pass/fail report |
| 0.4 | Commit the roster to the repo: `.claude/agents/*` (not `settings.local.json`), add a `CLAUDE.md` with commands, branch and PR rules and the deploy flow above, refresh `design-rules.md` against current UI. | hr | PR open, docs only |

**User step with 0.2:** sign in at the live site, open the AI Advisor, ask one question, and tell us the exact message shown. That settles the AI question.

## Phase 1: Free launch blockers

| # | Task | Agent | Depends on | Done when |
|---|---|---|---|---|
| 1.1 | Architecture note for delete-my-data: which tables, shared and org projects, audit rows, storage. | cto | none | Written recommendation |
| 1.2 | Implement delete-my-data (button, confirmation, server-side delete, audit entry). | developer | 1.1 | Works on a test account; PR open |
| 1.3 | Verify 1.2, including that shared projects and other members are not affected. | tester | 1.2 | Report plus tests |
| 1.4 | Spec the Free limits. Recommendation to evaluate: analyses uncapped (they run in the browser, so they cost nothing); cap AI calls; row cap about 20,000 with a clear message; count only completed analyses. | business-manager | none | One-page spec |
| 1.5 | Cost model for the Free limits from the real AI usage settings. | cfo | none | Cost per active user per month |
| 1.6 | Implement the row cap and the limit messages. | developer | 1.4, 1.5 | PR open |
| 1.7 | Upload template download and the exact-columns hint before upload. | developer | none | PR open |
| 1.8 | Feedback button and basic event analytics (sign-ups, uploads, decisions viewed). Check what the existing analytics code already does first. | developer | none | PR open |
| 1.9 | Golden test set: 10 datasets (public samples plus owner files), each with expected column roles, status and headline numbers, as vitest cases in the style of `demoGolden.test.ts`. | tester | none (owner files from user) | 10 passing cases, wrong outputs filed as bugs |
| 1.10 | Error monitoring (Sentry or similar). | developer | **User supplies the account and DSN** | PR open |
| 1.11 | Create a real report schedule and confirm the email arrives. | tester | User signs in | Email received, or the failure diagnosed |

## Phase 2: Plus (start only after Free has real users and a pay signal)

2.1 cto: plan and entitlement model (where a user's plan lives, how limits read it). 2.2 cto and cfo: risk and cost review of competitor research with sourced claims. 2.3 developer: Stripe subscriptions in test mode first. 2.4 developer: PDF report and the 30/60/90 day action plan. 2.5 business-manager: onboarding questions and business profile, after the niche is chosen.

## Decisions only the user can make

1. Approve, edit or reject this plan.
2. Choose the launch niche (cafes, online shops, salons, or another). It gates 2.5 and shapes the golden set.
3. Sign off the Free limits after 1.4 and 1.5.
4. Provide the monitoring account (1.10) and, later, a Stripe account (2.3).
5. Re-run the Vercel CLI login when needed (device code) so agents can read logs.
6. Review and merge every PR on GitHub.
