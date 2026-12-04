import assert from "node:assert/strict";
import { mkdtemp, mkdir, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, test } from "node:test";
import { createInstanceServer } from "../lib/server.mjs";
import { createProgressReader, validateProgress } from "../lib/state.mjs";

const directories = [];
afterEach(async () => {
    for (const dir of directories.splice(0)) await rm(dir, { recursive: true, force: true });
});

async function root() {
    const dir = await mkdtemp(join(tmpdir(), "migration-progress-test-"));
    directories.push(dir);
    await mkdir(join(dir, "Reports"));
    return dir;
}

function entry(id, status, extra = {}) {
    return { id, label: id, status, ...extra };
}

function progress() {
    return {
        version: 1,
        updatedAt: "2026-01-01T00:00:00.000Z",
        solution: entry("discovery", "complete"),
        projects: [
            { id: "one", name: "One", phases: [
                entry("schema", "skipped"),
                entry("tests", "awaiting-user", { steps: [entry("baseline", "unknown")] }),
            ] },
            { id: "two", name: "Two", phases: [entry("schema", "blocked", { blocker: "DDL missing" })] },
        ],
    };
}

test("validates distinct projects, statuses and variable child steps without accepting unsafe data", () => {
    const data = progress();
    assert.equal(validateProgress(data), true);
    data.projects[0].phases[0].reports = ["Reports/../secret.md"];
    assert.equal(validateProgress(data), false);
    data.projects[0].phases[0].reports = ["Reports/one.md"];
    data.projects[1].id = "one";
    assert.equal(validateProgress(data), false);
    data.projects[1].id = "two";
    data.password = "unexpected";
    assert.equal(validateProgress(data), false);
});

test("reports missing and invalid files and labels retained progress as stale", async () => {
    const dir = await root();
    const path = join(dir, "Reports", "MigrationProgress.json");
    const reader = createProgressReader(dir);
    assert.match((await reader.refresh()).message, /missing/i);
    await writeFile(path, JSON.stringify(progress()));
    assert.equal((await reader.refresh()).state, "current");
    await writeFile(path, "{");
    const invalid = await reader.refresh();
    assert.equal(invalid.state, "stale");
    assert.match(invalid.message, /invalid/i);
    assert.equal(invalid.progress.projects[0].phases[1].status, "awaiting-user");
    await rm(path);
    assert.equal((await reader.refresh()).state, "stale");
});

test("refresh reads atomically replaced files and exposes non-missing I/O errors", async () => {
    const dir = await root();
    const path = join(dir, "Reports", "MigrationProgress.json");
    const data = progress();
    await writeFile(path, JSON.stringify(data));
    const reader = createProgressReader(dir);
    assert.equal((await reader.refresh()).progress.projects[0].phases[0].status, "skipped");
    data.projects[0].phases[0].status = "in-progress";
    const replacement = join(dir, "Reports", "replacement.json");
    await writeFile(replacement, JSON.stringify(data));
    await rename(replacement, path);
    assert.equal((await reader.refresh()).progress.projects[0].phases[0].status, "in-progress");
    await rm(path);
    await mkdir(path);
    assert.equal((await reader.refresh()).state, "stale");
    assert.match((await reader.refresh()).message, /invalid/i);
});

test("serves only referenced reports inside the migration root and closes the server", async () => {
    const dir = await root();
    const data = progress();
    data.projects[0].phases[0].reports = ["Reports/test.md"];
    await writeFile(join(dir, "Reports", "test.md"), "Report content");
    await writeFile(join(dir, "Reports", "MigrationProgress.json"), JSON.stringify(data));
    const instance = await createInstanceServer(dir);
    try {
        const page = await fetch(instance.url);
        assert.equal(page.status, 200);
        const html = await page.text();
        assert.match(html, /textContent/);
        assert.doesNotMatch(html, /innerHTML/);
        const state = await fetch(new URL("state", instance.url));
        assert.equal((await state.json()).state, "current");
        data.projects[0].name = "<script>alert(1)</script>";
        data.projects[0].phases[1].status = "complete";
        const replacement = join(dir, "Reports", "next.json");
        await writeFile(replacement, JSON.stringify(data));
        await rename(replacement, join(dir, "Reports", "MigrationProgress.json"));
        const refreshed = await (await fetch(new URL("state", instance.url))).json();
        assert.equal(refreshed.progress.projects[0].name, "<script>alert(1)</script>");
        assert.equal(refreshed.progress.projects[0].phases[1].status, "complete");
        assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
        const report = new URL("report", instance.url);
        report.searchParams.set("path", "Reports/test.md");
        const response = await fetch(report);
        assert.equal(await response.text(), "Report content");
        assert.match(response.headers.get("content-type"), /^text\/plain/);
        report.searchParams.set("path", "Reports/../secret.md");
        assert.equal((await fetch(report)).status, 403);
        report.searchParams.set("path", "Reports/not-listed.md");
        assert.equal((await fetch(report)).status, 403);
        assert.equal((await fetch(instance.url, { method: "POST" })).status, 405);
    } finally {
        await instance.close();
    }
    assert.equal(instance.server.listening, false);
});

test("refuses a referenced report that is a symlink outside the migration root", async (t) => {
    const dir = await root();
    const outside = await root();
    await writeFile(join(outside, "secret.md"), "secret");
    try {
        await symlink(outside, join(dir, "Reports", "linked"), process.platform === "win32" ? "junction" : "dir");
    } catch (error) {
        if (error.code === "EPERM" || error.code === "EACCES") {
            t.skip("Creating symlinks requires privileges on this system.");
            return;
        }
        throw error;
    }
    const data = progress();
    data.solution.reports = ["Reports/linked/secret.md"];
    await writeFile(join(dir, "Reports", "MigrationProgress.json"), JSON.stringify(data));
    const reader = createProgressReader(dir);
    await reader.refresh();
    await assert.rejects(reader.readReport("Reports/linked/secret.md"), { code: "INVALID_REPORT" });
});
