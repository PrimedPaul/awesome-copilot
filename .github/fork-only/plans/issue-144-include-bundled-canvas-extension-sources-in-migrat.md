---
issue: 144
title: 'Include bundled canvas extension sources in migration plugin promotion'
scope: fork-tooling
status: draft
---

## Issue summary

- **Core ask** — make `.github/workflows/fork-bundle-upstream-pr.yml` include extension sources declared in the plugin's `extensions["com.github.awesome-copilot"].extensions` array in the promotion path set.
- **Failure mode** — a manifest referencing `./extensions/<name>` could be promoted without `extensions/<name>/`, because the "Compute unpromoted delta" step only derives paths from `agents[]` and `skills[]`.
- **Separate from #140** — this is promotion tooling only; no canvas extension is authored here.
- **Restatement gap** — the issue says "fail closed without broadening the allowlist"; I read this as the same exact-shape, non-empty-name checks already applied to skills.

## Grilling

### Ambiguities

- **Extension directory contents** — "extension sources" could mean only `extensions/<name>/`; the plugin's `assets/preview.png` lives inside it, so a directory entry covers it.
- **Companion plugin manifest** — a canvas extension may also need `plugins/<extension-id>/plugin.json`; the issue does not say whether that is promoted.
- **Missing source semantics** — "invalid or missing references" could mean a manifest entry whose directory is absent on fork `main`; unclear whether the bundler or `plugin:validate` should reject it.

### Scope

- **IN** — parse `extensions[]` in the "Compute unpromoted delta" step with fail-closed shape checks; add `d` typed paths `extensions/<name>`.
- **IN** — tests in `eng/fork-bundle-upstream-pr.test.mjs` for inclusion, invalid shapes, empty name, traversal, and unchanged agent/skill behavior.
- **IN** — update `.github/fork-only/README.md` (bundler table row, agent-tooling paragraph, "Promote to upstream" section).
- **OUT** — creating any canvas extension (#140), changing `plugin.json` contents, editing `eng/validate-plugins.mjs`.
- **OUT** — widening the guard's generated-file allowlist (`README.md`, `docs/README.*.md`, marketplace) beyond its current literals.

### Constraints

- **Fork-only** — `.github/workflows/fork-*` and `.github/fork-only/` are never promoted upstream.
- **No plugin bump** — the agent, plugin, and skills are untouched, so no `plugin.json` version bump is required for this change.
- **Upstream rule parity** — `eng/validate-plugins.mjs` requires `./extensions/<name>` entries, sorted, with `extensions/<name>/extension.mjs` present; the bundler should be at least as strict on shape.
- **Typed paths** — `PATHS`/`TYPES` are built in lockstep; extension entries must be tagged `d`.

### Assumptions I am making

- **Directory promotion** — the whole `extensions/<name>/` directory is promoted, since it is the reusable source.
- **Shape** — entries must match `./extensions/<name>` (optional trailing `/`), with `<name>` a single segment of `[a-z0-9-]+`; anything else (`..`, nested slashes, empty, absolute) exits 1.
- **Optional field** — an absent or empty `extensions[]` array is valid, preserving current behavior.
- **Missing sources** — the existing "No unpromoted changes" and apply steps handle absent dirs; I will not add a separate existence check unless Q2 says so.
- **Test approach** — tests extract the step script like the existing `stepScript()` helper rather than running Actions.

## Plan

- **`.github/workflows/fork-bundle-upstream-pr.yml`** — in "Compute unpromoted delta", after the skills loop and before `printf '%s\n' "${PATHS[@]}" > /tmp/promote-paths.txt`, add a loop over `jq -r '.extensions["com.github.awesome-copilot"].extensions[]?'`.
- **Loop logic** — `case` on `./extensions/*/` and `./extensions/*`, strip prefix and trailing slash, reject empty names, reject names containing `/` or `.` segments or characters outside `[a-z0-9-]`, emit `::error file=$PLUGIN_MANIFEST::` messages, then `PATHS+=("extensions/${ext}")` and `TYPES+=("d")`.
- **Header comment** — update the first comment (agent file, plugin, skills) to mention extensions.
- **`eng/fork-bundle-upstream-pr.test.mjs`** — add tests: valid extension appears in `/tmp/promote-paths-typed.txt` as `d extensions/<name>`; bad entries (`./extensions/`, `./extensions/../x`, `./extensions/a/b`, `extensions/a`, `./agents/x`) fail with an error; guard allows `extensions/<name>/extension.mjs` and rejects an undeclared `extensions/other/extension.mjs`; manifests without `extensions[]` yield identical paths to today.
- **`.github/fork-only/README.md`** — add extensions to the `fork-bundle-upstream-pr.yml` table row, the tooling paragraph ("skills from its `skills[]` entries"), the line "Only the agent file, its plugin, and its skills are promoted", and the "Promote to upstream" notes.
- **Semver** — no `plugin.json` change, so none.

## Acceptance criteria

- [ ] Declared `./extensions/<name>` entries become typed `d extensions/<name>` promotion paths alongside agent, plugin, and skill paths.
- [ ] Invalid, empty, traversal, nested, or wrongly prefixed extension entries exit non-zero with a `::error` annotation.
- [ ] The path guard still rejects undeclared `extensions/*` paths and adds no new literals to the generated-file allowlist.
- [ ] Manifests with no `extensions[]` behave exactly as before.
- [ ] Focused tests cover inclusion, invalid references, and preserved behavior.
- [ ] `.github/fork-only/README.md` lists extensions as promotable paths.

## Open questions

- **Q1 — companion plugin manifests** — options: (a) only `extensions/<name>/` (b) also `plugins/<extension-id>/plugin.json`; I would pick (a), since upstream only requires the source directory for bundling.
- **Q2 — missing source on fork main** — options: (a) rely on existing diff/guard behavior (b) fail early if `extensions/<name>/extension.mjs` is absent in `origin/main`; I would pick (b) for a clearer failure.
- **Q3 — name charset** — options: (a) strict `[a-z0-9-]+` (b) permit any single non-dot segment; I would pick (a), matching repo naming conventions.

## Verification

- `node --test eng/fork-bundle-upstream-pr.test.mjs`
- `npm run build`
- `bash eng/fix-line-endings.sh`
- `npm run skill:validate`
- `npm run plugin:validate`
- `gh aw compile --validate` is not needed (plain YAML workflow).
- Manual: dispatch **Fork Bundle Upstream PR** with `dry_run` and inspect the promotable paths output.
