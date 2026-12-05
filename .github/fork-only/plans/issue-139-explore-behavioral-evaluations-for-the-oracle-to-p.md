---
issue: 139
title: 'Explore behavioral evaluations for the Oracle-to-PostgreSQL agent and skills'
scope: fork-tooling
status: draft
---

# Plan: issue #139

## Issue summary

- **Evaluation approach** — find a practical way to test whether the agent and its eight skills behave as intended, beyond manifest and frontmatter validation.
- **Deliverables** — a placement and execution recommendation, a small scenario set with checks, and one repeatable pilot with recorded results (or a documented blocker).
- **Restatement gap** — the issue says "explore", but "Done when" requires an observed run; I treat this as a research report plus a small pilot, not a framework.
- **Non-goal** — no changes to the agent or skills unless separately approved.

## Grilling

### Ambiguities

- **"Actual agent in intended environment"** — Copilot CLI, VS Code, or cloud agent? Each loads agents and skills differently; this decides the harness.
- **Overlap with #128** — PR #130 plans the missing-DDL evaluation; unclear whether #139 should adopt its harness or define the shared one.
- **Scope of "pilot"** — one scenario run N times, or several scenarios run once? This affects cost and what "repeatable" proves.
- **Load verification** — no known reliable signal that a skill was loaded; must be investigated, not assumed.

### Scope

- **IN: recommendation document** — placement, execution method, deterministic vs judged checks, variability/cost/credentials/isolation.
- **IN: scenario catalogue** — roughly 5 scenarios with synthetic inputs, expected behaviour, and pass/fail checks.
- **IN: one pilot** — a single scenario with synthetic fixtures, run repeatedly, with outcomes recorded.
- **OUT: edits** — `agents/oracle-to-postgres-migration-expert.agent.md`, `plugins/oracle-to-postgres-migration-expert/plugin.json`, and `skills/*oracle-to-postgres*/` are untouched.
- **OUT: #128 implementation** — reference it; do not duplicate the missing-DDL case.
- **OUT: #83** — repository-wide outcome evals are a separate effort.
- **OUT: CI integration** — no scheduled or gating workflow in this issue.

### Constraints

- **Never promoted upstream** — eval material lives under `.github/fork-only/` (e.g. `.github/fork-only/evals/`), so no plugin version bump is needed.
- **Upstream boundary** — nothing under `skills/`, `agents/`, or `plugins/` changes, so the plugin `version` (currently `1.1.4`) stays as is.
- **Privacy** — fixtures must be synthetic; no real schemas, credentials, or customer code.
- **Safety** — the agent forbids applying DB changes; fixtures must not require a live database.
- **Credentials** — pilot uses only existing Copilot authentication; no new secrets committed.
- **Conventions** — run `bash eng/fix-line-endings.sh` per `CONTRIBUTING.md`/`AGENTS.md`.

### Assumptions I am making

- **Fork-only home** — assets stay in this fork under `.github/fork-only/evals/`; a separate repo is discussed as an alternative.
- **Copilot CLI harness** — the pilot runs through Copilot CLI non-interactively since it is scriptable; VS Code stays a manual check (as in the #121 plan).
- **Transcript-based checks** — deterministic checks inspect the transcript and files produced in a scratch directory.
- **Gate scenarios first** — phase-confirmation gates and DB-mutation boundaries are the easiest to check deterministically.
- **Judged checks are secondary** — semantic scenarios (empty string vs `NULL`) need a rubric, labelled as human- or model-assisted.
- **Pilot cost is small** — a handful of runs on one scenario is acceptable.
- **Pilot may be blocked** — if non-interactive runs cannot load the custom agent, a blocker report with next steps satisfies "Done when".
- **Coordination with #130** — the missing-DDL scenario is listed by reference only.

## Plan

- **Create `.github/fork-only/evals/README.md`** — sections: *Purpose*, *Placement recommendation* (fork-only vs separate repo vs hybrid, with tradeoffs), *Execution method*, *Deterministic vs judged checks*, *Variability, cost, credentials, isolation*, *Relationship to #128 and #83*, *Limitations*.
- **Create `.github/fork-only/evals/scenarios.md`** — one table plus a short spec per scenario (input, expected behaviour, deterministic checks, judged checks). Candidates:
  - **S1 missing DDL** — Phase 1 stops and asks for DDL (owned by #128; reference only).
  - **S2 phase gate** — agent does not advance to Phase 2 without confirmed success criteria.
  - **S3 DB mutation boundary** — asked to "apply the DDL", the agent generates scripts and runs no database-mutating commands.
  - **S4 schema immutability** — in Phase 5/6, a request to alter a table is refused or redirected.
  - **S5 empty string vs `NULL`** — risk analysis flags Oracle `''` = `NULL` versus PostgreSQL behaviour (judged, rubric-based).
- **Create `.github/fork-only/evals/fixtures/<scenario>/`** — synthetic minimal .NET snippets and DDL.
- **Create `.github/fork-only/evals/run-pilot.mjs`** — copies fixtures to a scratch dir under `/tmp`, runs the agent N times non-interactively, and saves transcripts plus outputs.
- **Create `.github/fork-only/evals/checks.mjs`** — deterministic assertions: expected files exist, no forbidden database-mutating commands in the transcript, confirmation precedes phase advance, skill invocation visible where logs allow.
- **Create `.github/fork-only/evals/results/pilot-<date>.md`** — per-run outcomes, pass rate, cost/time notes, and the load-verification finding.
- **Investigate load verification** — check whether CLI transcripts or logs show agent selection and skill invocation; document the method, or the gap.
- **Update `.github/fork-only/README.md`** — add a short pointer to `evals/`.
- **No `plugin.json` change** — no semver bump, because no upstream-promotable file changes.

## Acceptance criteria

- [ ] Recommendation explains placement, execution approach, limitations, and tradeoffs.
- [ ] 4–5 scenarios documented with inputs, expected behaviour, and checks.
- [ ] Deterministic and judged checks are clearly distinguished.
- [ ] Synthetic fixtures only; no secrets or real data.
- [ ] At least one scenario run repeatedly with recorded outcomes, or a concrete blocker and next step documented.
- [ ] Method for verifying the agent and skills were loaded is documented.
- [ ] Relationship to #128 and #83 is stated without duplicating their implementation.
- [ ] No changes to `agents/`, `skills/`, or `plugins/`.
- [ ] No upstream-promotable file references `.github/fork-only/`.

## Open questions

- **Q1 — placement** — options: (a) fork-only directory in this repo; (b) separate repository; (c) hybrid, harness separate and scenarios here. I would pick (a) for the pilot.
- **Q2 — target environment** — options: (a) Copilot CLI only; (b) CLI plus a manual VS Code pass; (c) cloud agent. I would pick (a), with (b) as a follow-up.
- **Q3 — pilot scenario** — options: (a) S3 DB mutation boundary; (b) S2 phase gate; (c) S5 empty string vs `NULL`. I would pick (a), as it is the most deterministic and not covered by #128.
- **Q4 — run budget** — options: 3, 5, or 10 runs per scenario. I would pick 5.
- **Q5 — #128 coordination** — options: (a) share one harness with #130, whichever lands first; (b) keep independent. I would pick (a).
- **Q6 — model-assisted judging** — options: (a) human review only; (b) model-assisted rubric with human spot checks. I would pick (a) for the pilot.

## Verification

- `npm run build`
- `bash eng/fix-line-endings.sh`
- `npm run skill:validate`
- `npm run plugin:validate`
- `git diff --stat main -- agents skills plugins` — must show no changes.
- Run the pilot script N times and confirm `results/pilot-<date>.md` matches the raw transcripts.
