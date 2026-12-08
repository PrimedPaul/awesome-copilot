# Oracle-to-PostgreSQL Migration Progress

A read-only canvas bundled with the Oracle-to-PostgreSQL Migration Expert plugin. It displays the solution-wide discovery phase and per-project phases, steps, blockers, user handoffs, and report links.

The migration agent maintains `Reports/MigrationProgress.json` under the selected migration artifact root. The canvas refreshes automatically and provides a manual refresh; it does not change progress or advance migration gates. When the file is missing, invalid, or unreadable, it shows a warning and labels any last-known progress as stale.

Project and phase sections start expanded. Select a section title to collapse or expand it; the canvas preserves those choices when progress refreshes.

The canvas ID is `oracle-to-postgres-migration-progress`. When opening it, pass the absolute migration artifact root as `migrationRoot`; otherwise it uses the default `.github/oracle-to-postgres-migration/` under the current workspace.

Run the focused checks with `node --test extensions/oracle-to-postgres-migration-progress/test/progress.test.mjs`.
