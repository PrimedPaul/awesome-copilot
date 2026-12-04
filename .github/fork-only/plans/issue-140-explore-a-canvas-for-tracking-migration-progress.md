---
issue: 140
title: 'Explore a canvas for tracking migration progress'
scope: agent
status: approved
lifecycle:
  schema: 1
  planHash: 'sha256:06c2cfe3e73142b23cf9c377215f927319da005a6c613397fb01f5a2b73a0ee4'
  requirements:
    status: answered
  review:
    status: completed
    verdict: no-material-concerns
    evidence: 'https://github.com/PrimedPaul/awesome-copilot/pull/142#issuecomment-7365735315'
  approval:
    status: approved
    approver: 'PrimedPaul'
    evidence: 'https://github.com/PrimedPaul/awesome-copilot/pull/142#issuecomment-7365825615'
---

# Plan: Oracle-to-PostgreSQL migration progress canvas

## Prerequisite and scope

- **Blocked on [#144](https://github.com/PrimedPaul/awesome-copilot/issues/144):** the current fork lifecycle and orchestrator do not authorize extension source paths, and promotion does not include them. Do not start implementation until the required tooling changes are merged and this plan has been checked against them.
- Build a working, read-only canvas specifically for the Oracle-to-PostgreSQL Migration Expert and include it in that plugin. Do not build a generic workflow engine or a separate standalone canvas plugin.
- The canvas is a progress display, not a workflow controller or an authorization mechanism. Existing migration behavior, user confirmation gates, integration-test handoffs, and database safety rules remain unchanged.
- Fork tooling changes belong to #144, not this implementation.

## Decision record

All answers below are from the interactive maintainer session for issue #140, not the planner's recommendations.

1. **Target workflows (seed Q1):** Oracle-to-PostgreSQL Migration Expert only; bundle the canvas in its plugin.
2. **Deliverable (seed Q5):** a working canvas, rather than a design-only spike. Promotion tooling is separate.
3. **Interactivity (seed Q3):** read-only progress; migration decisions and confirmation gates remain in conversation.
4. **Progress source (seed Q2):** an agent-maintained progress file. Unconfirmed states must not be inferred as complete.
5. **Persistence (seed Q4):** store progress alongside migration reports so it survives sessions; the user decides whether to track it in Git.
6. **Phase detail:** show solution-wide discovery separately from per-project phases; expandable steps include skipped, blocked, and awaiting-user states.
7. **Refresh:** automatically reflect progress-file changes, with manual refresh as a fallback.
8. **Missing file:** inspect available artifacts, propose a snapshot, and write it only after user confirmation. File existence alone does not establish passing tests or completed handoffs.
9. **Update cadence:** record step start/completion, blockers, handoffs, skipped phases, and completed phases as they occur. Completion requires the relevant success criteria and confirmations.
10. **Displayed detail:** show blockers or handoffs, a short next-step explanation, and links to relevant reports. Do not store credentials or connection strings in progress data.
11. **Extension ID:** `oracle-to-postgres-migration-progress`.
12. **Preview:** use an actual screenshot of the completed canvas supplied by the maintainer, not a placeholder.
13. **Opening:** open the canvas on migration start or resume when canvas support is available; otherwise continue the migration normally.
14. **Errors:** warn when the progress file is missing, invalid, or unwritable; label any last known state as stale and continue without weakening gates. The maintainer clarified that regeneration is offered for a missing file as in decision 8; do not assume permission to regenerate or overwrite an invalid file.
15. **Invalid-file recovery question:** withdrawn after the clarification in decision 14; preserving or replacing an invalid file was not authorized.
16. **Promotion prerequisite:** address extension promotion separately in #144.
17. **Authority:** progress is a display aid, not proof of approval or test results; preserve existing gate checks.
18. **Development tooling prerequisite:** include lifecycle and orchestrator support in #144; keep fork-tooling changes separate.
19. **Shared understanding:** the maintainer confirmed the above working-canvas direction and separate prerequisite.

## Design and changes

### Persisted progress and agent instructions

- In `agents/oracle-to-postgres-migration-expert.agent.md`, add instructions to maintain `Reports/MigrationProgress.json` under the actual migration artifact root, including the user-supplied root when it differs from `.github/oracle-to-postgres-migration/`. Do not change the existing phase ordering, completion criteria, confirmation requirements, or database restrictions.
- In `skills/creating-oracle-to-postgres-master-migration-plan/SKILL.md`, make the DDL lookup and master-plan output honor the selected migration artifact root while retaining the current root as the default. This keeps the progress file alongside the reports when a custom root is selected; do not change the master-plan format or project classification behavior.
- Define a versioned JSON contract shared by the agent and canvas. Represent the solution-wide phase, eligible projects, per-project phases, and variable child steps; each entry has a stable identity, label, status, and optional concise blocker/next-step text and report references. Include an update timestamp. Support `unknown`, `not-started`, `in-progress`, `blocked`, `awaiting-user`, `skipped`, and `complete`; don't equate unchecked items or artifact presence with confirmed phase success.
- Document when and how the agent creates and updates this file, including the completion evidence and confirmation needed for each phase. Record only progress-relevant information, not secrets, connection strings, or report contents. A progress entry never replaces the existing user confirmation or test-result handoff.
- For an existing migration with no file, have the agent examine available artifacts, propose a snapshot with unsupported results marked unknown, and wait for confirmation before writing it. For a new migration, initialize the file as progress is established. Surface write failures and allow the migration to continue; do not silently claim the display is current.
- When a canvas is available, ask the runtime to open it at migration start/resume with the actual migration root; otherwise keep working without the canvas. Confirm supported discovery and opening APIs in the installed SDK before selecting the exact wiring; do not assume every client offers canvas tools.

### Canvas and plugin

- Add `extensions/oracle-to-postgres-migration-progress/extension.mjs` and minimal supporting modules for file loading, validation, watching, serving, and rendering. Follow the current extension SDK's documented API and existing canvas patterns; scope the canvas to the intended migration root, not the transient panel instance.
- Show solution discovery and a list of projects with expandable phases and steps. Expose status labels in text, blockers and next steps, and accessible report references. Use the host theme, support keyboard navigation and narrow panels, and distinguish loading, missing, invalid, and stale states.
- Automatically refresh on progress-file changes and provide manual refresh. Handle atomic file replacement and stop watchers and servers when the canvas closes. Invalid, missing, and unreadable files produce visible errors; a retained last-good view must be clearly marked stale. Never overwrite progress from the canvas.
- Treat paths and file content as untrusted: validate the contract, escape rendered values, restrict report links to the intended migration root, and expose no write endpoints. Read and display only progress data and safe report references, not credentials.
- Add `extensions/oracle-to-postgres-migration-progress/assets/preview.png` using the maintainer-supplied actual screenshot. Add the source path to `extensions.com.github.awesome-copilot.extensions` in `plugins/oracle-to-postgres-migration-expert/plugin.json`, and bump its minor version for the new capability. Do not add a standalone plugin manifest.
- Update the relevant plugin/extension documentation and generated marketplace or category outputs required by the repository build. Keep all other generated changes out of the implementation.

## Acceptance criteria

1. An installed plugin exposes the canvas in a supported canvas-capable client; it opens for the intended migration root on start/resume when supported and does not block migration when unavailable.
2. The canvas displays solution-wide discovery and independent project phases and child steps, including unknown, blocked, awaiting-user, skipped, and complete states, with safe report references and next-step context.
3. The agent persists progress across sessions, updates it at the agreed transitions, and does not mark a gate complete without the existing success criteria and user confirmations. Progress data is not treated as evidence of those confirmations.
4. A missing file triggers an explicit warning and an offered artifact-based reconstruction; no snapshot is saved until the user confirms it. Missing evidence remains unknown. Invalid or unwritable files are reported without silently replacing data; the migration continues and any last-good view is marked stale.
5. Changes to the file, including atomic replacement, appear automatically; manual refresh works; closing the canvas releases its resources. The canvas has no progress-editing or agent-driving actions.
6. The plugin materializes the extension and the screenshot is a real capture supplied by the maintainer. Plugin version and relevant generated outputs are updated.
7. The existing Oracle/PostgreSQL migration safety boundaries and phase gates remain intact. Issue #144 is merged before implementation and the resulting tooling permits and promotes the exact extension paths.
8. Tests cover multiple projects, optional/skipped phases, an unconfirmed user handoff, the default and a user-selected artifact root, missing/invalid/unwritable files, stale-state labeling, refresh and file replacement, unsafe report paths and text, and cleanup. Exercise the installed plugin and actual canvas in a supported client, including resume and unsupported-client fallback.

## Verification

- Run focused extension tests, including the state, refresh, rendering safety, and lifecycle cases above.
- Run `npm run skill:validate`, `npm run plugin:validate`, and `npm run build`; inspect generated outputs and materialized plugin contents.
- Run `bash eng/fix-line-endings.sh`.
- In a supported Copilot client, verify extension discovery, opening, live and manual refresh, resume, warning states, and a real screenshot. Verify the no-canvas fallback without bypassing a phase gate.
- Complete the migration-domain and prompt-safety self-review required by the development orchestrator.
