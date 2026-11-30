import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const workflow = fs.readFileSync(
  new URL("../.github/workflows/fork-bundle-upstream-pr.yml", import.meta.url),
  "utf8"
);
const readme = fs.readFileSync(
  new URL("../.github/fork-only/README.md", import.meta.url),
  "utf8"
);

function stepScript(name) {
  const section = workflow.split(`      - name: ${name}\n`)[1];
  assert.ok(section, `missing workflow step: ${name}`);
  const block = section.split("        run: |\n")[1];
  if (block) {
    return block
      .split(/\n      - name:|\n  agent:/)[0]
      .replace(/^          /gm, "");
  }
  const scalar = section.match(/^        run: (.+)$/m);
  assert.ok(scalar, `missing run command for workflow step: ${name}`);
  return scalar[1];
}

function shellPath(value) {
  const normalized = value.replaceAll("\\", "/");
  return process.platform === "win32"
    ? normalized.replace(/^([A-Za-z]):/, (_, drive) => `/${drive.toLowerCase()}`)
    : normalized;
}

function fixture(t, { includeScript = true } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fork-bundle-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const repo = path.join(root, "repo");
  const gitConfig = path.join(root, "empty-gitconfig");
  fs.writeFileSync(gitConfig, "");
  fs.mkdirSync(repo);
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: repo,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      env: {
        ...process.env,
        GIT_CONFIG_COUNT: "0",
        GIT_CONFIG_GLOBAL: gitConfig,
        GIT_CONFIG_NOSYSTEM: "1",
      },
    }).trim();
  const write = (file, contents) => {
    const target = path.join(repo, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
  };

  git("init", "-b", "main");
  git("config", "core.fsmonitor", "false");
  git("config", "user.name", "Fork Bundle Test");
  git("config", "user.email", "fork-bundle-test@example.com");
  write("README.md", "old readme\n");
  write("docs/README.agents.md", "old docs\n");
  write(".github/plugin/marketplace.json", "{}\n");
  write("agents/oracle-to-postgres-migration-expert.agent.md", "agent\n");
  if (includeScript) {
    write(
      ".github/scripts/maintenance/fix-line-endings.sh",
      `#!/usr/bin/env bash
find . -name "*.md" -type f -exec sed -i 's/\\r$//' {} \\;
`
    );
  }
  git("add", "-A");
  git("commit", "-m", "upstream baseline");
  git("update-ref", "refs/remotes/upstream/main", "HEAD");

  const promotionTypedPaths = path.join(root, "promote-paths-typed.txt");
  fs.writeFileSync(
    promotionTypedPaths,
    "f agents/oracle-to-postgres-migration-expert.agent.md\n"
  );
  const guardPathFile = path.join(root, "validate-promotion-paths.sh");
  const guardPath = shellPath(guardPathFile);
  const rootPath = shellPath(root);
  const installGuard = stepScript("Install promotion path guard")
    .replaceAll("/tmp/validate-promotion-paths.sh", guardPath)
    .replaceAll("/tmp/promote-paths-typed.txt", shellPath(promotionTypedPaths));
  const buildStep = stepScript("Regenerate README and marketplace (npm run build)")
    .replaceAll("/tmp/validate-promotion-paths.sh", guardPath);
  const generatedBuild = `
npm() {
  if [[ "$*" == "run build" ]]; then
    printf 'generated readme\\r\\n' > README.md
    printf 'generated docs\\r\\n' > docs/README.agents.md
    printf '{\\r\\n  "plugins": []\\r\\n}\\r\\n' > .github/plugin/marketplace.json
  fi
}
`;
  const run = (script, env = {}) =>
    spawnSync(
      "bash",
      [
        "-e",
        "-c",
        `git() { command git -c core.fsmonitor=false "$@"; }\n${script}`,
      ],
      {
        cwd: repo,
        encoding: "utf8",
        env: {
          ...process.env,
          GIT_CONFIG_COUNT: "0",
          GIT_CONFIG_GLOBAL: gitConfig,
          GIT_CONFIG_NOSYSTEM: "1",
          TMPDIR: rootPath,
          ...env,
        },
      }
    );

  const installed = run(installGuard);
  assert.equal(installed.status, 0, installed.stdout + installed.stderr);

  return {
    git,
    repo,
    root,
    write,
    build: (env = {}) => run(generatedBuild + buildStep, env),
    guard: (...args) => run(`${guardPath} ${args.join(" ")}`),
  };
}

test("uses the upstream normalizer and keeps promotion guards around generated outputs", (t) => {
  const f = fixture(t);
  f.write(
    "agents/oracle-to-postgres-migration-expert.agent.md",
    "changed agent\r\n"
  );

  const result = f.build();
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /Promotion path guard passed/);
  assert.equal(
    fs.readFileSync(path.join(f.repo, "README.md"), "utf8"),
    "generated readme\n"
  );
  assert.equal(
    fs.readFileSync(path.join(f.repo, "docs/README.agents.md"), "utf8"),
    "generated docs\n"
  );
  assert.equal(
    fs.readFileSync(
      path.join(f.repo, "agents/oracle-to-postgres-migration-expert.agent.md"),
      "utf8"
    ),
    "changed agent\n"
  );
  assert.match(f.git("diff", "--cached", "--name-only"), /README\.md/);
});

test("fails closed for staged out-of-allowlist paths and untracked files", (t) => {
  const outOfAllowlist = fixture(t);
  outOfAllowlist.write(".github/fork-only/extra.md", "unexpected\n");
  outOfAllowlist.git("add", "-A");
  const stagedGuard = outOfAllowlist.guard("upstream/main");
  assert.equal(stagedGuard.status, 1, stagedGuard.stdout + stagedGuard.stderr);
  assert.match(stagedGuard.stdout, /outside the allowlist/);

  const untracked = fixture(t);
  untracked.write(
    "agents/oracle-to-postgres-migration-expert.agent.md",
    "changed\n"
  );
  untracked.git("add", "-A");
  untracked.write("untracked.txt", "untracked\n");
  const untrackedGuard = untracked.guard("upstream/main");
  assert.equal(untrackedGuard.status, 1, untrackedGuard.stdout + untrackedGuard.stderr);
  assert.match(untrackedGuard.stdout, /contains untracked files/);
});

test("fails visibly when the upstream normalizer is absent without using a fallback", (t) => {
  const f = fixture(t, { includeScript: false });
  const result = f.build();
  assert.equal(result.status, 127, result.stdout + result.stderr);
  assert.match(result.stderr, /maintenance\/fix-line-endings\.sh/);
  assert.equal(
    fs.existsSync(path.join(f.repo, "eng/fix-line-endings.sh")),
    false
  );
});

test("documents the upstream invocation and preserves dry-run publishing gates", () => {
  assert.match(
    workflow,
    /bash \.github\/scripts\/maintenance\/fix-line-endings\.sh/
  );
  assert.doesNotMatch(workflow, /bash eng\/fix-line-endings\.sh/);
  assert.ok(
    workflow
      .split(/\r?\n/)
      .some((line) =>
        line.includes("[x]") &&
        line.includes("bash .github/scripts/maintenance/fix-line-endings.sh") &&
        line.includes("executed")
      )
  );
  assert.match(
    readme,
    /`npm run build` \+ `bash \.github\/scripts\/maintenance\/fix-line-endings\.sh`/
  );

  for (const name of [
    "Push promotion branch to fork",
    "Open or refresh draft PR against upstream",
  ]) {
    const section = workflow.split(`      - name: ${name}\n`)[1];
    assert.ok(section, `missing workflow step: ${name}`);
    assert.match(section.split("\n")[0], /if: \$\{\{ !inputs\.dry_run \}\}/);
  }
  for (const name of [
    "Regenerate README and marketplace (npm run build)",
    "Commit",
    "Verify committed promotion paths",
  ]) {
    const section = workflow.split(`      - name: ${name}\n`)[1];
    assert.ok(section, `missing workflow step: ${name}`);
    assert.doesNotMatch(section.split("\n")[0], /^\s+if:/);
  }
  const preparationIndex = workflow.indexOf(
    "      - name: Regenerate README and marketplace (npm run build)"
  );
  const commitIndex = workflow.indexOf("      - name: Commit", preparationIndex);
  const committedGuardIndex = workflow.indexOf(
    "      - name: Verify committed promotion paths",
    commitIndex
  );
  assert.ok(preparationIndex < commitIndex && commitIndex < committedGuardIndex);
  assert.match(
    workflow.slice(committedGuardIndex),
    /run: \/tmp\/validate-promotion-paths\.sh upstream\/main HEAD/
  );
});
