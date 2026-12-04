import { readFile, realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";

const STATUSES = new Set([
    "unknown", "not-started", "in-progress", "blocked",
    "awaiting-user", "skipped", "complete",
]);
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_ENTRIES = 10000;

function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value, max = 500) {
    return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

function onlyKeys(value, keys) {
    return Object.keys(value).every((key) => keys.includes(key));
}

export function validReportPath(value) {
    return text(value, 1024)
        && !isAbsolute(value)
        && !value.includes("\\")
        && !value.includes("\0")
        && !/^[a-z]:/i.test(value)
        && value.split("/").every((part) => part !== "" && part !== "." && part !== "..")
        && value.startsWith("Reports/")
        && /\.md$/i.test(value);
}

function validateEntries(entries, depth, counter) {
    if (!Array.isArray(entries) || depth > 8) return false;
    const ids = new Set();
    return entries.every((entry) => {
        counter.count += 1;
        if (counter.count > MAX_ENTRIES || !isObject(entry) ||
            !onlyKeys(entry, ["id", "label", "status", "blocker", "nextStep", "reports", "steps"]) ||
            !text(entry.id, 128) || ids.has(entry.id) ||
            !text(entry.label, 256) || !STATUSES.has(entry.status)) return false;
        ids.add(entry.id);
        if (entry.blocker !== undefined && !text(entry.blocker, 1000)) return false;
        if (entry.nextStep !== undefined && !text(entry.nextStep, 1000)) return false;
        if (entry.reports !== undefined &&
            (!Array.isArray(entry.reports) || !entry.reports.every(validReportPath))) return false;
        return entry.steps === undefined || validateEntries(entry.steps, depth + 1, counter);
    });
}

export function validateProgress(data) {
    if (!isObject(data) || !onlyKeys(data, ["version", "updatedAt", "solution", "projects"]) || data.version !== 1 ||
        typeof data.updatedAt !== "string" ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(data.updatedAt) ||
        !Number.isFinite(Date.parse(data.updatedAt)) ||
        !Array.isArray(data.projects)) return false;

    const counter = { count: 0 };
    if (!validateEntries([data.solution], 0, counter)) return false;
    const projectIds = new Set();
    return data.projects.every((project) => {
        counter.count += 1;
        if (counter.count > MAX_ENTRIES || !isObject(project) ||
            !onlyKeys(project, ["id", "name", "phases"]) || !text(project.id, 128) ||
            projectIds.has(project.id) || !text(project.name, 256) ||
            !validateEntries(project.phases, 0, counter)) return false;
        projectIds.add(project.id);
        return true;
    });
}

function reportPaths(data) {
    const paths = new Set();
    function visit(entry) {
        for (const path of entry.reports ?? []) paths.add(path);
        for (const child of entry.steps ?? []) visit(child);
    }
    visit(data.solution);
    for (const project of data.projects) {
        for (const phase of project.phases) visit(phase);
    }
    return paths;
}

function failure(error) {
    if (error.code === "ENOENT") {
        return "Progress file is missing. Ask the migration agent to inspect the work and propose a snapshot.";
    }
    if (error.code === "INVALID_PROGRESS" || error instanceof SyntaxError) {
        return "Progress file is invalid. The agent will not silently replace it.";
    }
    return `Progress file could not be read${error.code ? ` (${error.code})` : ""}.`;
}

export function createProgressReader(root) {
    const migrationRoot = resolve(root);
    const progressPath = resolve(migrationRoot, "Reports", "MigrationProgress.json");
    let lastGood = null;

    async function refresh() {
        try {
            const info = await stat(progressPath);
            if (!info.isFile() || info.size > MAX_FILE_BYTES) {
                throw Object.assign(new Error("Invalid progress file size."), { code: "INVALID_PROGRESS" });
            }
            const content = await readFile(progressPath, "utf8");
            if (Buffer.byteLength(content) > MAX_FILE_BYTES) {
                throw Object.assign(new Error("Invalid progress file size."), { code: "INVALID_PROGRESS" });
            }
            const data = JSON.parse(content);
            if (!validateProgress(data)) {
                throw Object.assign(new Error("Invalid progress structure."), { code: "INVALID_PROGRESS" });
            }
            lastGood = data;
            return { state: "current", progress: data };
        } catch (error) {
            return {
                state: lastGood ? "stale" : "error",
                message: failure(error),
                progress: lastGood,
            };
        }
    }

    async function readReport(path) {
        if (!validReportPath(path) || !lastGood || !reportPaths(lastGood).has(path)) {
            throw Object.assign(new Error("Report is not referenced by the progress file."), { code: "INVALID_REPORT" });
        }
        const realRoot = await realpath(migrationRoot);
        const realFile = await realpath(resolve(migrationRoot, ...path.split("/")));
        const remainder = relative(realRoot, realFile);
        if (!remainder || remainder === ".." || remainder.startsWith(`..${sep}`) || isAbsolute(remainder)) {
            throw Object.assign(new Error("Report is outside the migration root."), { code: "INVALID_REPORT" });
        }
        const info = await stat(realFile);
        if (!info.isFile() || info.size > MAX_FILE_BYTES) {
            throw Object.assign(new Error("Report is not a readable file of supported size."), { code: "INVALID_REPORT" });
        }
        const content = await readFile(realFile, "utf8");
        if (Buffer.byteLength(content) > MAX_FILE_BYTES) {
            throw Object.assign(new Error("Report is too large."), { code: "INVALID_REPORT" });
        }
        return content;
    }

    return { root: migrationRoot, refresh, readReport };
}
