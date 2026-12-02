---
issue: 147
title: 'Add optional product-owner testing after solution migration'
scope: agent
status: draft
---

# Plan — Issue #147: optional product-owner testing after solution migration

## Issue summary

- **Optional final phase** — add a solution-wide manual acceptance-testing phase, offered only after the user confirms the whole solution's migration is complete.
- **Single deliverable** — one Markdown test pack under `Reports/`, organised by affected business area, for product owners to execute by hand.
- **Evidence-bound content** — only business-facing journeys affected by migration; ask the user rather than invent journeys or expected behaviour.
- **Traceability appendix** — technical mapping of journeys to code, gaps, and integration-test coverage, separating inferred from confirmed paths.
- **Interpretation note** — the issue says "phase" loosely; I read it as a new Phase 7 in `## Migration Phases`, not a skill-only addition.

## Grilling

### Ambiguities

- **"Migration complete" signal** — no existing artifact records it; the agent must ask the user explicitly, since Phase 6 criteria are per project.
- **Pack file name/location** — "under the existing `Reports/` directory" does not fix a name; solution-wide, so likely directly in `Reports/`.
- **Evidence sources** — what counts as establishing a user-facing journey (UI code, routes, docs, user input) is unspecified.
- **Pack vs. skill** — whether guidance lives in the agent body, a new skill, or both affects the plugin `skills` list and version level.
- **Sign-off section** — the issue suggests one but also says the pack is not proof of acceptance; wording must avoid implying acceptance.

### Scope

- **IN** — new Phase 7 in `agents/oracle-to-postgres-migration-expert.agent.md`.
- **IN** — new skill `skills/creating-oracle-to-postgres-migration-acceptance-test-pack/` with a SKILL.md and a pack template reference.
- **IN** — register the skill in `plugins/oracle-to-postgres-migration-expert/plugin.json` and bump the version.
- **IN** — add the pack to the agent's `## Working Directory` list.
- **OUT** — executing tests, developer-run API checks, full business regression suites, changes to Phases 1–6 behaviour.
- **OUT** — fork tooling (`.github/fork-only/`, `.github/workflows/fork-*`).

### Constraints

- **Confirmation gates** — Phase 7 must be offered, never auto-started, consistent with `## Your Approach` "Confirm at gates".
- **Schema immutability** — Phase 7 writes only a report; no code, DDL or DB changes.
- **No false claims** — pack must not state execution, coverage, or acceptance without evidence.
- **Upstream promotion** — `plugin.json` version (currently `1.1.4`) must be bumped.
- **Conventions** — skill folder name lowercase-hyphenated and matching `name`; description 10–1024 chars; follow `CONTRIBUTING.md`.
- **Plugin agent path** — keep the existing agent entry in `plugin.json` untouched.

### Assumptions I am making

- **New Phase 7** — numbered after Phase 6, marked *(solution-wide, optional)*.
- **New skill** — logic is large enough for a dedicated skill, matching the existing one-skill-per-artifact pattern.
- **File name** — `Reports/ProductOwnerAcceptanceTestPack.md`.
- **Inputs** — the agent reuses `MasterMigrationPlan.md`, per-project `OracleRiskAnalysis.md`, `MigrationChecklist.md`, `Integration Testing Plan.md` and bug reports as evidence.
- **"Confirmed" meaning** — "confirmed during testing" means confirmed by the user or recorded test results, not by the agent running anything.
- **Audience** — product owners are non-developers, so the pack uses plain language and no code.

## Plan

- **Agent: phase text** — in `agents/oracle-to-postgres-migration-expert.agent.md`, add `7. **Product-Owner Acceptance Testing** *(solution-wide, optional)*` after Phase 6 in `## Migration Phases`.
  - Offer only after the user confirms the whole solution is migrated; never generate a partial pack.
  - Invoke the new skill; ask the user when a journey or expected behaviour is not evidenced.
  - Add success criteria: pack exists, is handoff-only, and states it is not proof of success or acceptance.
- **Agent: working directory** — add a `Reports/ProductOwnerAcceptanceTestPack.md` bullet under `## Working Directory`.
- **Agent: Phase 6 pointer** — mention Phase 7 as an optional follow-up after Phase 6 success criteria; no auto-advance.
- **New skill: SKILL.md** — `skills/creating-oracle-to-postgres-migration-acceptance-test-pack/SKILL.md` with frontmatter `name`/`description`, sections *When to Use*, *Preconditions*, *Evidence Gathering*, *Journey Selection Rules*, *Pack Structure*, *Traceability Appendix*, *Guardrails*.
- **New skill: template** — `references/ACCEPTANCE-TEST-PACK-TEMPLATE.md` containing:
  - Purpose and disclaimer, environment and account/role prerequisites, test-data conditions and cleanup.
  - Per business area: journeys with steps, expected result, result status (Pass / Fail / Blocked / Not run), and failure recording.
  - Baseline labels: confirmed baseline, known defect, unresolved question.
  - Sign-off section worded as a record of human execution, not agent verification.
  - Appendix: journey → code mapping, *Inferred* vs *Confirmed in testing*, functionality without a journey, integration-test coverage ("unknown" when not known).
- **Plugin manifest** — in `plugins/oracle-to-postgres-migration-expert/plugin.json`, add the skill to `skills` (alphabetical order) and bump `1.1.4` → `1.2.0`.
  - **Semver level** — minor: new optional capability and new skill, no behaviour break.
- **Docs** — regenerate `docs/README.*.md` and marketplace via `npm run build`.

## Acceptance criteria

- [ ] Agent lists an optional Phase 7 offered only after user-confirmed solution-wide completion.
- [ ] No partial pack is generated; the confirmation gate is explicit.
- [ ] Pack is a single Markdown file under `Reports/`, grouped by business area.
- [ ] Pack contains only affected business-facing journeys plus setup; no API-only developer checks.
- [ ] Agent asks the user when a journey or expected behaviour is not evidenced.
- [ ] Appendix separates inferred from confirmed paths, lists gaps, and references integration tests without assuming coverage.
- [ ] Pack and agent state generation is a handoff, not proof of success or acceptance.
- [ ] Skill registered in `plugin.json`; version bumped to `1.2.0`.
- [ ] Build and validators pass.

## Open questions

- **Q1 — Phase numbering** — options: (a) Phase 7; (b) unnumbered optional follow-up. I would pick (a).
- **Q2 — Skill vs. agent-only** — options: (a) new skill plus template; (b) inline in agent. I would pick (a).
- **Q3 — Pack file name** — options: (a) `Reports/ProductOwnerAcceptanceTestPack.md`; (b) other. I would pick (a).
- **Q4 — Completion signal** — options: (a) ask in chat at the Phase 6 gate; (b) require a recorded line in `MasterMigrationPlan.md`. I would pick (a).
- **Q5 — Sign-off section** — options: (a) include with "recorded by people" wording; (b) omit. I would pick (a).
- **Q6 — Supplied manual test guide** — options: (a) share it for format reference; (b) design from the issue text alone. I would pick (a), since I could not see it.
- **Q7 — UI discovery hints** — options: (a) stay generic; (b) add web/desktop-specific hints. I would pick (a).

## Verification

- `npm run skill:validate`
- `npm run plugin:validate`
- `npm run build`
- `bash eng/fix-line-endings.sh`
- **Manual check** — confirm the agent text never auto-advances into Phase 7 and the template carries the non-proof disclaimer.
