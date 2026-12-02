---
issue: 143
title: 'Support fork-only evaluation artifacts in lifecycle and promotion checks'
scope: fork-tooling
status: draft
---

# Plan: Support fork-only evaluation artifacts in lifecycle and promotion checks

## Issue summary

- **Allow evals path** — teach the lifecycle validator that `.github/fork-only/evals/**` is fork tooling, so a #139 tooling PR is not rejected.
- **Keep gates intact** — approved plan, category label, and `Fixes` gates must still apply to such PRs.
- **Prove promotion boundary** — confirm the bundler never promotes evals files; change it only if needed.
- **Restated differently** — the issue says "tooling path allowlist"; in code there are two lists (`TOOLING_PATH_PATTERNS` and `MAINTENANCE_PATHS`) in `eng/validate-fork-plan-lifecycle.mjs`, and only the first is the real target.

## Scope classification

- **Fork tooling change** — touches `eng/validate-fork-plan-lifecycle*.mjs`, `.github/workflows/fork-*`, and `.github/fork-only/README.md`.
- **Never promote upstream** — none of these files may reach `github/awesome-copilot`.

## Grilling

### Ambiguities

- **Evals glob depth** — "under `.github/fork-only/evals/`" could mean any depth or a fixed layout; #139 fixtures may be nested JSON/Markdown.
- **Which PR mode** — "tooling implementation" (needs a matching approved plan) vs "maintenance" (label-gated allowlist); the issue implies tooling mode for #139.
- **This PR's own mode** — editing the validator, its tests, and the README is maintenance-only, but editing `fork-bundle-upstream-pr.yml` or its test is not on `MAINTENANCE_PATHS`.
- **"Promotion actions"** — could mean the bundler workflow, its path guard, or both.

### Scope

- **IN: validator pattern** — add a `TOOLING_PATH_PATTERNS` entry for `^\.github/fork-only/evals/.+` in `eng/validate-fork-plan-lifecycle.mjs`.
- **IN: trigger paths** — add `.github/fork-only/evals/**` to the `pull_request.paths` list in `.github/workflows/fork-plan-lifecycle-check.yml`, otherwise the check never runs for evals-only changes.
- **IN: tests** — extend `eng/validate-fork-plan-lifecycle.test.mjs` and `eng/fork-bundle-upstream-pr.test.mjs`.
- **IN: docs** — update `.github/fork-only/README.md` (and `.github/fork-only/plans/README.md` if it lists tooling paths).
- **OUT: harness** — no eval harness, fixtures, or pilot (that is #139).
- **OUT: agent/plugin/skills** — no changes, so no `plugin.json` bump.

### Constraints

- **Fork-only** — nothing here is promoted; no `plugin.json` version bump is needed.
- **Mixed-mode rejection** — the `forkToolingLeaks` check rejects any `.github/fork-only/*` path other than the matching plan on implementation PRs; evals must keep failing there.
- **Maintenance label** — this PR edits `MAINTENANCE_PATHS` files, so it needs `fork-lifecycle-maintenance` and must not bundle non-allowlisted files.
- **Lock files** — no `fork-*.md` agentic source is touched, so no `.lock.yml` recompilation.
- **Line endings** — run `bash eng/fix-line-endings.sh` before committing.

### Assumptions I am making

- **Pattern is a regex** — `TOOLING_PATH_PATTERNS` entries are regexes, so one entry covers all depths.
- **Bundler is already safe** — the bundler derives promotion paths from `plugin.json` and its guard rejects anything outside the allowlist; I have not run it against an evals path.
- **README is shared** — `.github/fork-only/README.md` is in both tooling patterns and `MAINTENANCE_PATHS`, so README-only edits stay maintenance.
- **Evals has no special files** — no executable or non-text assets that need extra handling.
- **Bundler files stay out of the PR** — I assume tests for the boundary can live in the existing test files without touching the bundler workflow.

## Plan

- **`eng/validate-fork-plan-lifecycle.mjs`** — in `TOOLING_PATH_PATTERNS` (near the top, after `IMPLEMENTATION_PATH_PATTERNS`) add `/^\.github\/fork-only\/evals\/.+/`.
- **`eng/validate-fork-plan-lifecycle.mjs` leak check** — in `classifyChangedPaths`, `forkToolingLeaks` still applies to implementation mode, so evals paths stay rejected there; verify and leave as is.
- **`eng/validate-fork-plan-lifecycle.mjs` header comment** — update the "fork tooling" comment to name evals.
- **`.github/workflows/fork-plan-lifecycle-check.yml`** — add `".github/fork-only/evals/**"` to `on.pull_request.paths`.
- **`eng/validate-fork-plan-lifecycle.test.mjs`** — add tests near "classifyChangedPaths detects a tooling implementation PR with a matching plan":
  - **Allowed** — plan + `.github/fork-only/evals/cases/a.json` + `.github/fork-only/README.md` classify as `tooling` with no errors.
  - **Needs plan** — evals file without a matching plan yields the "exactly one matching plan" error.
  - **Rejects unrelated** — evals + `docs/other.md` yields the "also found changes to" error.
  - **Rejects mixed maintenance** — evals + `eng/validate-fork-plan-lifecycle.mjs` yields the maintenance-bundling error.
  - **Rejects implementation mix** — evals + `skills/oracle-to-postgres-x/SKILL.md` yields errors.
  - **Lookalike paths** — `.github/fork-only/evalsx/a.json` and `.github/fork-only/eval/a.json` are not accepted.
  - **Workflow trigger** — assert the workflow YAML `paths` contains the evals glob.
- **`eng/fork-bundle-upstream-pr.test.mjs`** — add a test using the existing `fixture` helper: stage `.github/fork-only/evals/a.json` and assert `guard("upstream/main")` exits 1 with "outside the allowlist".
- **`.github/fork-only/README.md`** — in the `fork-plan-lifecycle-check.yml` table row and the *Editing fork-only tooling* section, document that `.github/fork-only/evals/**` is tooling and never promoted.
- **`.github/fork-only/plans/README.md`** — update only if it enumerates tooling paths.
- **Version bump** — none; no `plugin.json` change.
- **PR labels** — `fork-workflow` plus `fork-lifecycle-maintenance`; the PR must use a native `Fixes #143` only after plan approval.

## Acceptance criteria

- [ ] A PR with the approved #143-style plan shape for #139 plus `.github/fork-only/evals/**` classifies as `tooling` with no errors.
- [ ] Evals files plus unrelated paths, maintenance paths, or implementation paths are rejected.
- [ ] Evals files without an approved matching plan are still rejected.
- [ ] The lifecycle workflow triggers on evals-only changes.
- [ ] The promotion guard test shows an evals path is rejected.
- [ ] `.github/fork-only/README.md` documents the behavior.
- [ ] No agent, plugin, or skill files changed.

## Open questions

- **Q1 — evals glob shape** — options: (a) any depth under `evals/`; (b) fixed subdirectories; I would pick (a).
- **Q2 — bundler workflow changes** — options: (a) tests only, no bundler edits; (b) also add an explicit evals exclusion comment or guard in `fork-bundle-upstream-pr.yml`; I would pick (a) unless the test shows a gap, since bundler edits are not on `MAINTENANCE_PATHS` and would force a split PR.
- **Q3 — test placement** — options: (a) extend existing test files; (b) a new `eng/fork-*.test.mjs` file; I would pick (a).

## Verification

- `npm run fork:lifecycle:test`
- `node --test ./eng/fork-bundle-upstream-pr.test.mjs`
- `npm run fork:lifecycle`
- `npm run build`
- `bash eng/fix-line-endings.sh`
- `npm run skill:validate`
- `npm run plugin:validate`
