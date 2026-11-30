---
issue: 132
title: 'Fix upstream bundler line-ending normalization after upstream checkout'
scope: fork-tooling
status: approved
lifecycle:
  schema: 1
  planHash: 'sha256:e3186b24fe1a71adce36547c2081b468b8d1d74705914dda29fd2fe46ce32a5f'
  requirements:
    status: answered
  review:
    status: completed
    verdict: no-material-concerns
    evidence: 'https://github.com/PrimedPaul/awesome-copilot/pull/133#issuecomment-7220175810'
  approval:
    status: approved
    approver: 'PrimedPaul'
    evidence: 'https://github.com/PrimedPaul/awesome-copilot/pull/133#issuecomment-7281079544'
---

# Plan: issue #132

## Context

The promotion branch is checked out from upstream `main` before the build step invokes `eng/fix-line-endings.sh`. The failed run reported that path missing. The script originated upstream; at upstream `93fc8b9ee3ef56b9b5e7261e6ce92d314cb2c1cf` it is `.github/scripts/maintenance/fix-line-endings.sh` (blob `de57f6673f08f4adef66559f66d3bac59d6bd2cc`). Its contents match the fork's `eng/fix-line-endings.sh`: it normalizes all `*.md` files found in the worktree. The exact upstream SHA in the failed run has not been established.

## Grilling summary

- The missing invocation path, not script ownership, caused the observed failure. An upstream path can change again; failure is intentional rather than silently using different logic.
- The upstream script operates on all Markdown files, including untracked files. The existing staging and promotion guards must continue to reject out-of-allowlist or untracked changes; normalization does not authorize them.
- In scope: the fork bundler workflow, its fork README description and focused fork tooling regression tests. Out of scope: upstream's script, promotion allowlists or guards, other workflows, plugin and agent resources.
- The build and normalization run before the same commit and guard for both dry and non-dry runs; only publishing is conditional. The actual Actions dry run needs a branch containing the revised workflow and an eligible fork `main` promotion delta with a version different from upstream.

## Decision record

All answers below are from this interactive session.

1. **Seed Q1, checklist wording:** Update the generated PR checklist and fork README to name the upstream script actually invoked, rather than keep the obsolete command or describe inline normalization. The maintainer agreed with this proposal.
2. **Seed Q2, normalization approach and script ownership:** Invoke the upstream checkout's relocated script directly. The maintainer directed that we preserve upstream intent, fix the invocation, and use no fallback or duplicated normalization logic to avoid drift.
3. **Seed Q3, normalization breadth:** Preserve the upstream script's existing all-Markdown behavior, rather than limit it to tracked or promoted paths. The maintainer agreed with preserving the script and its behavior.
4. **Seed Q4, test depth:** Add focused regression tests and run a real dry run of the updated workflow before merging the implementation, provided the required branch and eligible promotion delta exist. The maintainer agreed to both. If prerequisites or permissions prevent the run, report it as blocked; do not claim the dry-run criterion passed.
5. **Lifecycle gap:** The maintainer requested a separate issue before proceeding; #134 is now closed and its lifecycle changes are on `main`. Follow the updated lifecycle: merge the approved plan-only PR first, then use a separate implementation PR containing the approved plan snapshot.

## Implementation plan

1. In `.github/workflows/fork-bundle-upstream-pr.yml`, replace the command in the `Regenerate README and marketplace (npm run build)` step (around line 284) with `bash .github/scripts/maintenance/fix-line-endings.sh`. Keep `npm ci`, build, staging, and the final staged-path guard in their current order. Update the generated PR checklist around line 355 to show the same command. This is a plain YAML workflow, not a gh-aw source/lock pair.
2. Update the bundler row in `.github/fork-only/README.md` (around line 43) to describe the actual upstream script invocation.
3. Add `eng/fork-bundle-upstream-pr.test.mjs`, following the extracted-step and temporary Git fixture pattern in `eng/fork-sync-watchdog.test.mjs`. Execute the real workflow build and guard step scripts with stubbed `npm`, isolated temporary guard files, an upstream-based fixture that contains the relocated script but not the old path, and a fixture script reproducing the current upstream script's observable LF behavior. Cover:
   - Promoted and generated CRLF Markdown is normalized and staged; an allowed promotion passes the real guard.
   - A staged out-of-allowlist path and an untracked file are rejected by the real guard.
   - A missing relocated script fails the build step; no fallback to the old script or inline normalization succeeds.
   - The commit and final committed-path guard run after preparation, and push and PR steps remain guarded by `!inputs.dry_run`. Verify that preparation steps are unconditional for both modes.
4. No plugin version bump, generated category documentation, other workflow edits, or changed promotion paths are needed.

## Acceptance criteria

- The build step successfully invokes the script from the upstream-based checkout even when `eng/fix-line-endings.sh` is absent, preserves the upstream script's Markdown normalization, stages generated outputs, and retains both staged and committed path guards.
- The relocated script being absent fails visibly without a fallback; disallowed staged paths and untracked files fail closed in regression tests.
- The generated PR checklist and fork README name the actual command, and no fork script is copied into the promotion.
- The same preparation, commit, summary, and final guard apply in dry and non-dry modes; only push and upstream PR steps are skipped in dry-run mode.
- Before merging implementation, a real Actions run from the implementation branch with `dry_run: true` reaches commit, diff summary and final committed-path guard, with push and PR steps skipped. If the branch, eligible promotion delta or permissions are unavailable, record the blocker instead of claiming success. Do not open an actual upstream PR merely to test non-dry preparation.
- Changes stay within the workflow, fork README and focused fork test paths above; no agent, plugin, skill or unrelated generated output changes.

## Verification

- `node --test eng/fork-bundle-upstream-pr.test.mjs`
- `npm run fork:lifecycle:test`
- Validate the planning and implementation PRs using `npm run fork:lifecycle` with the appropriate GitHub event context or the corresponding CI check.
- Run the repository line-ending normalization command, `bash eng/fix-line-endings.sh`, and inspect the resulting diff for unrelated changes.
- Dispatch the updated workflow on the implementation branch with `dry_run: true`; inspect the run's commit, summary, final guard, and skipped push and PR steps.

The approved plan-only PR retains `Refs #132`. After it is merged, a separate implementation PR uses the exact approved plan snapshot and the `fork-workflow` category; it may be armed with `Fixes #132` only after implementation and validation pass.
