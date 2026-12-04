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

function fixture(
  t,
  {
    includeScript = true,
    typedPaths = ["f agents/oracle-to-postgres-migration-expert.agent.md"],
  } = {}
) {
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
  fs.writeFileSync(promotionTypedPaths, `${typedPaths.join("\n")}\n`);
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

function deltaFixture(
  t,
  { extensionEntry, extensionsValue, includeExtensionSource = true } = {}
) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fork-bundle-delta-"));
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
  const manifest = (version, extension) => JSON.stringify({
    version,
    extensions: {
      "com.github.awesome-copilot": {
        agents: ["./agents/oracle-to-postgres-migration-expert.md"],
        skills: [],
        ...(extensionsValue !== undefined
          ? { extensions: extensionsValue }
          : extension === undefined
            ? {}
            : { extensions: [extension] }),
      },
    },
  });

  git("init", "-b", "main");
  git("config", "core.fsmonitor", "false");
  git("config", "user.name", "Fork Bundle Test");
  git("config", "user.email", "fork-bundle-test@example.com");
  write(
    "plugins/oracle-to-postgres-migration-expert/plugin.json",
    manifest("1.0.0")
  );
  write("agents/oracle-to-postgres-migration-expert.agent.md", "agent\n");
  git("add", "-A");
  git("commit", "-m", "upstream baseline");
  git("update-ref", "refs/remotes/upstream/main", "HEAD");

  write(
    "plugins/oracle-to-postgres-migration-expert/plugin.json",
    manifest("1.1.0", extensionEntry)
  );
  if (includeExtensionSource) {
    write(
      "extensions/oracle-to-postgres-migration-progress/extension.mjs",
      "export default {};\n"
    );
  }
  git("add", "-A");
  git("commit", "-m", "fork plugin changes");
  git("update-ref", "refs/remotes/origin/main", "HEAD");

  const envFile = path.join(root, "github-env");
  const outputFile = path.join(root, "github-output");
  const bin = path.join(root, "bin");
  fs.mkdirSync(bin);
  fs.writeFileSync(
    path.join(bin, "jq"),
    `#!/usr/bin/env node
const fs = require("node:fs");
const args = process.argv.slice(2).filter((arg) => arg !== "-r");
const filter = args[0];
const source = args[1] ? fs.readFileSync(args[1], "utf8") : fs.readFileSync(0, "utf8");
const data = JSON.parse(source);
let values;
if (filter.includes(".agents[]?")) values = data.extensions?.["com.github.awesome-copilot"]?.agents ?? [];
else if (filter.includes(".skills[]?")) values = data.extensions?.["com.github.awesome-copilot"]?.skills ?? [];
else if (filter.includes("extensions // []")) {
  values = data.extensions?.["com.github.awesome-copilot"]?.extensions ?? [];
  if (!Array.isArray(values)) throw new Error("extensions must be an array");
}
else if (filter === ".version") values = [data.version];
else throw new Error("Unsupported test jq filter: " + filter);
for (const value of values) console.log(value);
`
  );
  fs.writeFileSync(envFile, "");
  fs.writeFileSync(outputFile, "");
  const script = stepScript("Compute unpromoted delta")
    .replaceAll("/tmp/promote-paths.txt", shellPath(path.join(root, "promote-paths.txt")))
    .replaceAll("/tmp/promote-paths-typed.txt", shellPath(path.join(root, "promote-paths-typed.txt")));
  const result = spawnSync(
    "bash",
    [
      "-e",
      "-c",
      `export PATH="${shellPath(bin)}:$PATH"\ngit() { command git -c core.fsmonitor=false "$@"; }\n${script}`,
    ],
    {
      cwd: repo,
      encoding: "utf8",
      env: {
        ...process.env,
        GIT_CONFIG_COUNT: "0",
        GIT_CONFIG_GLOBAL: gitConfig,
        GIT_CONFIG_NOSYSTEM: "1",
        PLUGIN_MANIFEST: "plugins/oracle-to-postgres-migration-expert/plugin.json",
        PROMOTION_BRANCH_PREFIX: "upstream-promotion/oracle-to-postgres-migration-expert",
        GITHUB_ENV: envFile,
        GITHUB_OUTPUT: outputFile,
      },
    }
  );
  return {
    result,
    typedPaths: fs.existsSync(path.join(root, "promote-paths-typed.txt"))
      ? fs.readFileSync(path.join(root, "promote-paths-typed.txt"), "utf8")
      : "",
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

test("derives the exact declared canvas source as a typed promotion directory", (t) => {
  const { result, typedPaths } = deltaFixture(t, {
    extensionEntry: "./extensions/oracle-to-postgres-migration-progress/",
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(typedPaths, /^d extensions\/oracle-to-postgres-migration-progress$/m);
});

test("accepts the exact canvas source without a trailing slash", (t) => {
  const { result, typedPaths } = deltaFixture(t, {
    extensionEntry: "./extensions/oracle-to-postgres-migration-progress",
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(typedPaths, /^d extensions\/oracle-to-postgres-migration-progress$/m);
});

test("fails if the declared canvas entrypoint is absent from fork main", (t) => {
  const { result } = deltaFixture(t, {
    extensionEntry: "./extensions/oracle-to-postgres-migration-progress",
    includeExtensionSource: false,
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /missing extensions\/oracle-to-postgres-migration-progress\/extension\.mjs from fork main/);
});

test("fails closed for malformed and unsupported extension entries", (t) => {
  for (const extensionEntry of [
    "",
    "./extensions/",
    "./extensions/../other",
    "./extensions/a/b",
    "extensions/oracle-to-postgres-migration-progress",
    "./extensions/other-canvas",
  ]) {
    const { result } = deltaFixture(t, { extensionEntry });
    assert.equal(result.status, 1, `${extensionEntry}\n${result.stdout}${result.stderr}`);
    assert.match(result.stdout, /Unexpected extensions\[\] entry/);
  }
});

test("fails if the declared extensions field is not an array", (t) => {
  const { result } = deltaFixture(t, { extensionsValue: "not-an-array" });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Could not read the declared extensions\[\] array/);
});

test("keeps the extension list optional", (t) => {
  const { result, typedPaths } = deltaFixture(t);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.doesNotMatch(typedPaths, /extensions\/oracle-to-postgres-migration-progress/);
  assert.match(typedPaths, /^f agents\/oracle-to-postgres-migration-expert\.agent\.md$/m);
  assert.match(typedPaths, /^d plugins\/oracle-to-postgres-migration-expert$/m);
});

test("promotion guard allows only the declared canvas directory", (t) => {
  const f = fixture(t, {
    typedPaths: [
      "f agents/oracle-to-postgres-migration-expert.agent.md",
      "d extensions/oracle-to-postgres-migration-progress",
    ],
  });
  f.write(
    "extensions/oracle-to-postgres-migration-progress/extension.mjs",
    "export default {};\n"
  );
  f.git("add", "-A");
  const declared = f.guard("upstream/main");
  assert.equal(declared.status, 0, declared.stdout + declared.stderr);

  const undeclared = fixture(t, {
    typedPaths: [
      "f agents/oracle-to-postgres-migration-expert.agent.md",
      "d extensions/oracle-to-postgres-migration-progress",
    ],
  });
  undeclared.write("extensions/other-canvas/extension.mjs", "export default {};\n");
  undeclared.git("add", "-A");
  const rejected = undeclared.guard("upstream/main");
  assert.equal(rejected.status, 1, rejected.stdout + rejected.stderr);
  assert.match(rejected.stdout, /outside the allowlist/);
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
