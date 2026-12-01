---
issue: 140
title: 'Explore a canvas for tracking migration progress'
scope: agent
status: draft
---

# Plan: Explore a canvas for tracking migration progress

## Scope classification

- **Agent change** — touches the Oracle-to-PostgreSQL plugin and a new reusable canvas extension; no fork tooling.

## Issue summary

- **Core ask** — explore a canvas that shows a migration's progress through phases and subphases.
- **Adaptive** — it must adapt to each migration's own workflow, not a fixed phase list.
- **Deliverable is a decision** — "Done when" requires agreed workflows/behaviour plus a feasible design and implementation scope, not a shipped canvas.
- **Gap from literal text** — the issue says "explore", so this plan produces a design spike, not an implementation.

## Grilling

### Ambiguities

- **Target workflows** — the issue asks whether it is only for the Oracle-to-PostgreSQL Migration Expert; this decides generic vs. specific design.
- **Progress source** — unspecified; options are the `Reports/` files, a dedicated state file, or agent-pushed events.
- **Persistence** — unclear whether state survives sessions or lives in the repo.
- **Interactivity** — "see or do" is open; read-only vs. editable (check off items, advance phases).
- **Variable phases** — the agent file hardcodes six phases, with Phase 4 skippable per project; the canvas must model skipped and per-project phases.

### Scope

- **IN** — a design document: workflows supported, progress sources, persistence, canvas UI, state model.
- **IN** — a feasibility check against existing canvas extensions (e.g. `extensions/modernization-workflow`, `extensions/work-hub`).
- **IN** — an implementation scope estimate, including which files would change.
- **OUT** — building `extension.mjs`, the preview asset, or a plugin manifest for the canvas.
- **OUT** — changes to the agent's phase definitions or skills, unless the design shows they are needed (listed as follow-up).

### Constraints

- **Extension layout** — a canvas extension needs `extensions/<id>/extension.mjs`, `assets/preview.png`, and a matching `plugins/<id>/plugin.json`.
- **Plugin version** — if the Oracle plugin later bundles the extension, `plugins/oracle-to-postgres-migration-expert/plugin.json` (currently `1.1.4`) needs a bump.
- **Existing artifacts** — progress is derivable from files the agent already writes under `.github/oracle-to-postgres-migration/` (`Reports/MasterMigrationPlan.md`, `Reports/{ProjectName}/MigrationChecklist.md`, `PostgresTestMigrationPlan.md`).
- **Upstream promotion** — the design file under `.github/fork-only/plans/` is never promoted.

### Assumptions I am making

- **Spike first** — a design doc in this plan is enough to close the issue.
- **Oracle-first, generic-ready** — design for the Oracle agent, with a pluggable phase model for other workflows.
- **File-derived state** — progress is parsed from the agent's Markdown artifacts (checkbox counts, file existence), so no new agent behaviour is required.
- **Read-mostly canvas** — v1 displays progress and links to artifacts; it does not drive the agent.
- **Per-project rows** — phases 2–6 repeat per project, so the canvas shows a project × phase matrix.

## Plan

- **Study precedent** — read `extensions/modernization-workflow/extension.mjs` and `extensions/work-hub/` to learn the canvas API, state/persistence patterns, and preview requirements.
- **Define state model** — document a JSON shape: workflow → phases → subphases → status (`not-started|in-progress|blocked|skipped|done`), with per-project instances.
- **Phase mapping** — map the agent's *Migration Phases* 1–6 to signals: `Reports/MasterMigrationPlan.md` exists (Phase 1), `OracleRiskAnalysis.md` plus `MigrationChecklist.md` (Phase 2), checked boxes in `MigrationChecklist.md` (Phase 5), `PostgresTestMigrationPlan.md` (Phase 6), and `DDL/Postgres/{ProjectName}/` presence or the external-tool flag in the master plan (Phase 4 skipped).
- **Adaptive workflows** — define a small workflow-definition file (phases, subphases, detection rules) so other migrations can supply their own; the Oracle definition is the default.
- **Refresh and persistence** — compare file watching vs. an explicit refresh vs. agent-written `progress.json`; recommend file-derived state with an optional cache.
- **UI sketch** — describe a project × phase matrix, phase detail with subphase checklist, blockers (e.g. hand-off waits on the user), and links to reports.
- **Scope estimate** — list the files a v1 would add: `extensions/oracle-to-postgres-migration-progress/extension.mjs`, `assets/preview.png`, `plugins/<id>/plugin.json`, plus a patch/minor bump of the Oracle plugin if bundled.
- **Semver level** — no `plugin.json` change in this spike; a future bundling is **minor** (new capability).
- **Output location** — record the final design under a new `## Design` section in this plan file.

## Acceptance criteria

- [ ] Target workflows are decided (Oracle-only vs. generic).
- [ ] Progress source and persistence are decided.
- [ ] Canvas visibility and actions for v1 are decided.
- [ ] State model covers variable, skipped, and per-project phases.
- [ ] Feasibility against the existing canvas API is confirmed.
- [ ] A follow-up implementation issue with scope and file list is identified.

## Open questions

- **Q1 — target workflows** — options: (a) Oracle-to-PostgreSQL only, (b) generic with Oracle as the default definition, (c) any agent workflow. I would pick (b).
- **Q2 — progress source** — options: (a) parse existing `Reports/` artifacts, (b) agent-written `progress.json`, (c) both. I would pick (a) for v1.
- **Q3 — interactivity** — options: (a) read-only, (b) allow marking items or phases manually, (c) drive the agent from the canvas. I would pick (a).
- **Q4 — persistence** — options: (a) none, derived on open, (b) cached state in the repo, (c) session-only. I would pick (a).
- **Q5 — deliverable** — options: (a) design only, (b) design plus a prototype extension. I would pick (a).

## Verification

- `npm run build`
- `bash eng/fix-line-endings.sh`
- `npm run skill:validate`
- `npm run plugin:validate`
- **Spike check** — confirm the design's phase signals match headings and paths in `agents/oracle-to-postgres-migration-expert.agent.md`.
