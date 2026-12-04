---
issue: 144
title: 'Include bundled canvas extension sources in migration plugin promotion'
scope: fork-tooling
status: approved
lifecycle:
  schema: 1
  planHash: 'sha256:f6d9998cdfa9d770c17703dbe622ce334c537861c88e656d02bb915ec79cd47a'
  requirements:
    status: answered
  review:
    status: completed
    verdict: no-material-concerns
    evidence: 'https://github.com/PrimedPaul/awesome-copilot/pull/146'
  approval:
    status: approved
    approver: PrimedPaul
    evidence: 'https://github.com/PrimedPaul/awesome-copilot/pull/146#issuecomment-7397924156'
---

## Issue summary

- **Core ask** — support the fork's Oracle-to-PostgreSQL plugin canvas extension from planning through upstream promotion.
- **Failure mode** — the promotion workflow currently derives its paths from the plugin's agent and skills, so a declared canvas source could be omitted.
- **Separate work** — issue [#140](https://github.com/PrimedPaul/awesome-copilot/issues/140) authors the canvas; this issue changes fork tooling only.
- **Extension identity** — the canvas planned in [PR #142](https://github.com/PrimedPaul/awesome-copilot/pull/142) is `oracle-to-postgres-migration-progress`.

## Grilling summary

### Ambiguities resolved

- **Promotion contents** — include the reusable `extensions/<name>/` source directory only; do not include a companion `plugins/<extension-id>/plugin.json`.
- **Missing source** — check the required `extension.mjs` in the fork's `main` tree when promotion runs, after the canvas PR has merged.
- **Supported identifier** — this change supports only `oracle-to-postgres-migration-progress`; other extension IDs are rejected until separately approved and supported.
- **Optional declaration** — a plugin manifest without an `extensions[]` entry remains valid and preserves current promotion behavior.
- **Lifecycle separation** — this tooling change and its required lifecycle support ship together in one issue #144 PR, with a plan-gated, exact-path exception rather than a general maintenance bypass.

### Scope

- **IN** — update the promotion workflow and tests to validate and include the exact canvas source declared by the Oracle-to-PostgreSQL plugin.
- **IN** — update the planner, orchestrator, plan reviewer, lifecycle validator/tests/workflow, and fork README so later canvas work stays within the approved plugin boundary.
- **IN** — permit the exact lifecycle-support files in issue #144's tooling PR only when its matching approved plan authorizes the work.
- **OUT** — authoring the canvas, changing plugin or extension content, including a companion extension plugin manifest, or promoting unrelated extensions.
- **OUT** — widening generated-file promotion allowlists or weakening maintenance controls for other issues.

### Constraints

- **Fork-only** — fork workflows, agents, lifecycle code, and this plan remain in the fork and are never promoted upstream.
- **Promotion target** — `extensions/oracle-to-postgres-migration-progress/` is derived only from the Oracle-to-PostgreSQL plugin manifest and only when its exact supported entry is declared.
- **Source timing** — issue #144 merges before the canvas PR; source existence is checked when promotion is run, not when this tooling PR is merged.
- **Workflow pair** — `.github/workflows/fork-issue-planner.md` and its compiled `.lock.yml` must change together and be validated with `gh aw compile --validate`.
- **Lifecycle boundary** — preserve the existing separate maintenance mode; authorize only the required exact maintenance files for issue #144's approved tooling plan.
- **No semver bump** — no promoted agent, plugin, skill, or extension content changes in this fork-tooling issue.

## Decision record

All answers below were provided by the maintainer in this interactive session; no answers are attributed to PR comments. The parent canvas plan in [PR #142](https://github.com/PrimedPaul/awesome-copilot/pull/142#issuecomment-7332221983) identifies the intended extension ID.

1. **Seed Q1 — Companion plugin manifest:** Promote only `extensions/<name>/`; do not promote `plugins/<extension-id>/plugin.json`. Source: maintainer's “lgtm” in this session, confirming the recommendation.
2. **Seed Q2 — Missing source:** Fail early when the declared `extension.mjs` is absent from fork `main` at promotion time. The promotion check runs after the canvas PR is merged. Source: maintainer's clarification and “Yes it should” in this session.
3. **Seed Q3 — Name charset:** Require a lowercase, single-segment `[a-z0-9-]+` extension name. Source: maintainer's “lgtm” in this session, confirming the recommendation.
4. **New Q4 — Extension scope:** Support the exact ID `oracle-to-postgres-migration-progress`, not arbitrary declared extensions. Source: maintainer's “lgtm” in this session after identifying #140 as the related canvas; the parent plan names this ID.
5. **New Q5 — Source-check timing and tree:** Check `extensions/oracle-to-postgres-migration-progress/extension.mjs` in fork `main` when promotion runs; do not require it to exist before the following canvas PR. Source: maintainer's “Yes it should” in this session after clarifying PR order.
6. **New Q6 — Missing extension field:** A manifest without an `extensions[]` entry remains valid and behaves as before. Source: maintainer's “lgtm” in this session.
7. **New Q7 — Same-PR lifecycle support:** Ship the promotion and lifecycle changes together in the issue #144 tooling PR. Authorize only the exact required maintenance paths when that PR includes the matching approved issue #144 plan; do not broadly permit maintenance files in tooling PRs. Source: maintainer's “y” in this session.

## Plan

### Promotion workflow and tests

- **Workflow source** — `.github/workflows/fork-bundle-upstream-pr.yml`, “Compute unpromoted delta”: read `extensions["com.github.awesome-copilot"].extensions[]` from the Oracle-to-PostgreSQL plugin manifest. Accept only the exact `./extensions/oracle-to-postgres-migration-progress` form, with an optional trailing slash; reject malformed paths, traversal, nested paths, wrong prefixes, and any other extension ID with an `::error` annotation.
- **Source existence** — before adding `extensions/oracle-to-postgres-migration-progress` as a typed directory path, verify `extensions/oracle-to-postgres-migration-progress/extension.mjs` exists in `origin/main`; fail with a manifest- and path-specific error if absent.
- **Optional field** — treat an absent or empty extension array as no additional promotion path; retain current agent, plugin, and skill behavior.
- **Typed allowlist** — add only the exact extension directory as a `d` entry in `PATHS`/`TYPES`; the promotion path guard must continue rejecting undeclared extension directories and must not add extension paths to generated-output literals.
- **Workflow header** — update the opening comment to include declared canvas source directories.
- **Focused tests** — `eng/fork-bundle-upstream-pr.test.mjs`: cover the declared extension typed path; missing fork-main `extension.mjs`; malformed, traversal, nested, wrong-prefix, and other-ID entries; absence of `extensions[]`; and the guard allowing only the declared extension directory while rejecting another extension path.

### Planning and implementation guidance

- **Planner source and lock** — `.github/workflows/fork-issue-planner.md` and `.github/workflows/fork-issue-planner.lock.yml`: describe a bundled extension declared by the migration plugin as an in-scope agent/plugin resource, while keeping planner writes restricted to the matching plan file. Compile and validate the source/lock pair.
- **Development orchestrator** — `.github/agents/dev-orchestrator.agent.md`: include the exact declared extension source in the migration plugin context, approved implementation scope, validation/self-review guidance, and promotion checklist; keep fork-tooling and plugin implementation scopes separate.
- **Plan reviewer** — `.github/agents/plan-reviewer.agent.md`: require reviewing extension path identity, lifecycle classification, promotion inclusion, and exclusion of unrelated extension sources when a plan covers canvas work.

### Lifecycle classification and enforcement

- **Implementation classification** — `eng/validate-fork-plan-lifecycle.mjs`: classify only `extensions/oracle-to-postgres-migration-progress/**` as an Oracle-to-PostgreSQL plugin implementation path. Do not classify arbitrary `extensions/**` as implementation.
- **Issue-scoped tooling exception** — in the same validator, permit only these maintenance paths in a tooling PR when it contains the matching approved issue #144 plan: `.github/agents/dev-orchestrator.agent.md`, `.github/agents/plan-reviewer.agent.md`, `.github/workflows/fork-issue-planner.md`, `.github/workflows/fork-issue-planner.lock.yml`, `.github/workflows/fork-plan-lifecycle-check.yml`, `eng/validate-fork-plan-lifecycle.mjs`, and `eng/validate-fork-plan-lifecycle.test.mjs`. Keep the normal maintenance mode and all other tooling PR restrictions intact.
- **Lifecycle regression tests** — `eng/validate-fork-plan-lifecycle.test.mjs`: verify that the exact extension path is accepted as implementation, unrelated extension paths are rejected, issue #144's approved plan permits only the listed lifecycle paths in its tooling PR, and other issue tooling PRs still reject maintenance paths.
- **Lifecycle trigger** — `.github/workflows/fork-plan-lifecycle-check.yml`: include only `extensions/oracle-to-postgres-migration-progress/**` in the pull-request path filters so extension implementation PRs receive lifecycle validation.

### Documentation

- **Fork README** — `.github/fork-only/README.md`: update the bundler table row, migration resource scope, development flow, and promotion notes to state that the exact declared canvas source is included and must exist on fork `main` at promotion time; explain the issue #144 lifecycle exception is exact and plan-gated.

## Acceptance criteria

- [ ] A declared `./extensions/oracle-to-postgres-migration-progress` entry adds exactly `d extensions/oracle-to-postgres-migration-progress` to the promotion paths.
- [ ] Promotion fails clearly if the declared extension's `extension.mjs` is missing from fork `main` when promotion runs.
- [ ] Missing/empty extension declarations preserve current behavior; malformed, unsafe, wrong-prefix, nested, and unsupported extension IDs fail closed.
- [ ] The guard allows changes only within the declared extension directory and continues rejecting undeclared extension paths and generated-output allowlist expansion.
- [ ] The lifecycle validator accepts only the exact canvas directory as a plugin implementation path and rejects unrelated extension paths.
- [ ] Issue #144's approved tooling plan allows the enumerated lifecycle-support paths in its tooling PR, while other tooling PRs remain barred from maintenance paths.
- [ ] Planner, orchestrator, reviewer, and lifecycle workflow recognize the supported extension path without broadening planner file writes or promotion scope.
- [ ] `.github/fork-only/README.md` documents the supported workflow, path scope, and ordering prerequisite.
- [ ] No canvas source, plugin manifest, unrelated extension, or generated upstream resource output is changed by this tooling work.

## Verification

- `node --test eng/fork-bundle-upstream-pr.test.mjs`
- `npm run fork:lifecycle:test`
- `npm run fork:lifecycle` (or confirm the lifecycle workflow result if local GitHub event context is unavailable)
- `gh aw compile --validate fork-issue-planner`, then inspect and commit only its source/lock pair; revert unrelated compiler metadata.
- `bash eng/fix-line-endings.sh`
- Review the diff to confirm the issue-scoped maintenance exception is exact, the canvas source path is not widened, and no unrelated generated files are included.
