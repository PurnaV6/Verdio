# Verdio agent roster

Custom subagents for managing this project. Invoke one directly by name, or just describe what you need and Claude will route to the right one(s).

| Agent | Role | Can edit code? |
|---|---|---|
| `ceo` | Breaks a high-level goal into a task-assignment plan across the roster. Plans only — never dispatches | No |
| `business-manager` | Turns goals/feature ideas into scoped specs, prioritizes work | No |
| `cto` | Architecture/tech-strategy review, sanity-checks risky plans | No |
| `developer` | Implements features and fixes | Yes |
| `tester` | Writes/runs tests, verifies fixes, checks regressions | Test files only |
| `cfo` | Cost oversight (API/infra/dependency spend) — pre-launch scope, expands once there's real billing data | No |
| `hr` | Docs/process/conventions upkeep — pre-launch scope, expands once there's a real team | Docs only |

Note: `hr` currently has no Bash or Write tools, so it cannot run git or create new files. Docs tasks that need git, a branch, a PR or a new file go to `developer`; `hr` can still review and recommend wording.

Project-wide conventions (stack, scripts, branch and PR rules, deploy flow, env var names, security rules) live in the root `CLAUDE.md`. This roster is committed to the repo, except `settings.local.json` (machine-specific permissions, gitignored).

## Design rules

`design-rules.md` is the shared checklist of 30 "looks vibecoded" tells, with the current audit of the app. `developer` builds against it and `tester` checks every UI PR against it.

## How approval works

Two gates, not one:

1. **Task assignment gate.** For any multi-step ask, `ceo` drafts who-does-what and stops, marking each task **independent** (no dependency on another task's output) or **dependent** (genuinely needs another task's result first). Nothing is dispatched to `business-manager`/`cto`/`developer`/`tester`/`cfo`/`hr` until you approve that plan (as-is, or edited).

   Once approved: **independent tasks run at the same time** — e.g. `cto` reviewing architecture and `cfo` checking a dependency don't wait on each other just because they're in the same plan. Only genuinely **dependent** tasks are sequenced (e.g. `tester` waits for `developer`'s actual code to exist). And within any single agent's assignment, if it has more than one discrete task, it works through them **one at a time** — finishes and reports on task 1 before starting task 2 — never grabbing the whole list and rushing it as one blob. This isn't a second approval gate — the single plan approval covers the whole thing — but you always see what ran in parallel, what was sequenced and why, and what each agent found.
2. **Merge gate — this is the one that matters most.** `developer` never commits to `main` and never merges anything. Every change lands on its own `agent/<description>` branch (matching this repo's existing convention), gets pushed, and opened as a PR against `main` automatically once it's been reviewed/tested. You review and merge the PR on GitHub — that's the actual approval point for anything reaching `main`.

Within that: `git add`/`git commit` on the working branch, and `git push` + `gh pr create` for `agent/*` branches, are all pre-allowed (see `.claude/settings.local.json`) once a change has actually been reviewed and tested — `developer` doesn't stop to ask for any of that. Pushing to `main` directly, force-pushing, or pushing anything outside `agent/*` is *not* pre-allowed — `developer` always asks first for those, every time.

Advisory roles (`business-manager`, `cto`, `cfo`, `hr`) don't touch code at all, so their output is just a recommendation for you, `ceo`, or `developer` to act on.

## Typical flow

1. `ceo` — turns your ask into a numbered task-assignment plan, marking what's independent vs dependent. **Stops for your approval.**
2. `business-manager` (scoping) and `cto` (architecture review, if the change is risky/cross-cutting) — usually independent of each other, so these run **at the same time**.
3. `developer` — implements on a fresh `agent/*` branch, scoped to the spec. Waits on `cto`'s review only if `cto` flagged something that changes the approach.
4. `tester` — waits on `developer`'s actual code (a real dependency), then verifies it works and checks for regressions.
5. `developer` — commits, pushes the branch, opens a PR against `main`, and gives you the link. **You review and merge on GitHub.**
6. `cfo` / `hr` — independent of the above, pulled in on-demand for cost or docs/process questions, not on every task; can run in parallel with everything else.

Any agent handed more than one discrete task within its own assignment works through them one at a time, reporting after each — not all of them in one uncontrolled pass.

For a trivial, single-step ask, `ceo` will say so rather than manufacture a multi-agent plan — you can also just talk to the relevant agent directly and skip `ceo` entirely. Either way, code changes still go out as a PR, not a direct commit to `main`.

## Status dashboard

`status.json` in this directory is the source of truth for "what is each agent doing right now." It's rendered as a published Artifact page with a stable URL. It is **not** auto-refreshing — there is no live backend behind it — it gets redeployed (same URL) whenever an agent's status changes, so revisit the same link rather than expecting it to update itself between updates.
