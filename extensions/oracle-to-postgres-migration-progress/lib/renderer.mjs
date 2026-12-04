export function renderHtml(base) {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Migration progress</title>
<style>
:root { color-scheme: light dark; --status-bar-color: var(--background-color-default, #ffffff); }
* { box-sizing: border-box; }
body { margin: 0; background: var(--background-color-default, #ffffff); color: var(--text-color-default, #1f2328); font: var(--text-body-medium, 14px)/var(--leading-body-medium, 20px) var(--font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif); }
main { max-width: 880px; padding: 24px clamp(16px, 4vw, 36px) 48px; margin: auto; }
header { display: flex; justify-content: space-between; gap: 20px; align-items: start; padding-bottom: 20px; border-bottom: 1px solid var(--border-color-default, #d0d7de); }
h1 { margin: 0 0 6px; font-size: 24px; line-height: 1.25; letter-spacing: -.025em; }
h2 { font-size: 17px; margin: 30px 0 12px; }
p { margin: 0; }
.subtitle, .meta, .empty, .note-label { color: var(--text-color-muted, #57606a); }
.subtitle { max-width: 60ch; }
button { font: inherit; color: inherit; background: var(--background-color-default, #fff); border: 1px solid var(--border-color-default, #8c959f); border-radius: 6px; padding: 7px 12px; cursor: pointer; white-space: nowrap; }
button:hover { background: var(--background-color-muted, #f6f8fa); }
button:focus-visible, summary:focus-visible, a:focus-visible { outline: 2px solid var(--color-focus-outline, #0969da); outline-offset: 3px; }
.notice { margin-top: 20px; padding: 12px 14px; border: 1px solid var(--border-color-default, #8c959f); border-radius: 6px; }
.notice strong { display: block; margin-bottom: 3px; }
.meta { margin-top: 16px; font-size: 12px; }
.project, .phase { border-top: 1px solid var(--border-color-default, #d0d7de); }
.project:last-child, .phase:last-child { border-bottom: 1px solid var(--border-color-default, #d0d7de); }
summary { cursor: pointer; padding: 13px 2px; }
.project > summary { font-weight: 600; }
.project-body { padding: 0 0 14px 18px; }
.phase > summary { font-weight: 600; }
.phase-body { padding: 0 0 15px 20px; }
.row { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; }
.summary-label { overflow-wrap: anywhere; }
.status { flex: 0 0 auto; border: 1px solid var(--border-color-default, #8c959f); border-radius: 4px; padding: 1px 6px; font-size: 12px; font-weight: 500; text-transform: none; }
.status.complete { color: var(--true-color-green, #1a7f37); }
.status.blocked, .status.awaiting-user { color: var(--true-color-orange, #9a6700); }
.status.unknown, .status.skipped { color: var(--text-color-muted, #57606a); }
.step { padding: 10px 0; border-top: 1px solid var(--border-color-default, #d0d7de); }
.step-children { margin-left: 18px; }
.note { margin-top: 7px; overflow-wrap: anywhere; }
.note-label { font-weight: 600; }
.reports { list-style: none; padding: 0; margin: 8px 0 0; }
.reports li { margin-top: 4px; overflow-wrap: anywhere; }
a { color: var(--true-color-blue, #0969da); }
.empty { padding: 12px 0; }
@media (max-width: 420px) { header { flex-wrap: wrap; } .row { flex-wrap: wrap; gap: 5px 12px; } .project-body { padding-left: 10px; } }
</style>
</head>
<body>
<main>
  <header>
    <div><h1>Migration progress</h1><p class="subtitle">Oracle to PostgreSQL · progress is a display aid, not proof of a completed gate.</p></div>
    <button id="refresh" type="button">Refresh</button>
  </header>
  <div id="notice" class="notice" role="status" aria-live="polite"><strong>Loading progress</strong><span>Reading the migration progress file.</span></div>
  <p id="updated" class="meta"></p>
  <div id="content"></div>
</main>
<script>
const base = ${JSON.stringify(base)};
const notice = document.getElementById("notice");
const content = document.getElementById("content");
const updated = document.getElementById("updated");
let previous = "";
let loading = false;
let displayingProgress = false;

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}

function status(value) {
  return node("span", "status " + value, value.replaceAll("-", " "));
}

function addNotes(parent, entry, key) {
  for (const [key, label] of [["blocker", "Blocker"], ["nextStep", "Next step"]]) {
    if (!entry[key]) continue;
    const paragraph = node("p", "note");
    paragraph.append(node("span", "note-label", label + ": "), document.createTextNode(entry[key]));
    parent.append(paragraph);
  }
  if (entry.reports && entry.reports.length) {
    const list = node("ul", "reports");
    for (const path of entry.reports) {
      const item = node("li");
      const link = node("a", "", path);
      link.dataset.focusKey = JSON.stringify([key, "report", path]);
      link.href = base + "/report?path=" + encodeURIComponent(path);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      item.append(link);
      list.append(item);
    }
    parent.append(list);
  }
}

function step(entry, key) {
  const element = node("div", "step");
  const row = node("div", "row");
  row.append(node("span", "summary-label", entry.label), status(entry.status));
  element.append(row);
  addNotes(element, entry, key);
  if (entry.steps && entry.steps.length) {
    const children = node("div", "step-children");
    for (const child of entry.steps) children.append(step(child, JSON.stringify([key, "step", child.id])));
    element.append(children);
  }
  return element;
}

function phase(entry, key) {
  const details = node("details", "phase");
  const summary = node("summary");
  summary.dataset.focusKey = JSON.stringify([key, "summary"]);
  const row = node("span", "row");
  row.append(node("span", "summary-label", entry.label), status(entry.status));
  summary.append(row);
  const body = node("div", "phase-body");
  addNotes(body, entry, key);
  for (const child of entry.steps || []) body.append(step(child, JSON.stringify([key, "step", child.id])));
  details.append(summary, body);
  return details;
}

function render(result) {
  const open = new Set(Array.from(content.querySelectorAll("details[open]"), (item) => item.dataset.key));
  const active = document.activeElement;
  const focusKey = content.contains(active) ? active.dataset.focusKey : undefined;
  displayingProgress = Boolean(result.progress);
  notice.replaceChildren();
  if (result.state === "current") {
    notice.hidden = true;
  } else {
    notice.hidden = false;
    notice.append(node("strong", "", result.state === "stale" ? "Showing last known progress · stale" : "Progress unavailable"));
    notice.append(node("span", "", result.message));
  }
  content.replaceChildren();
  updated.textContent = "";
  if (!result.progress) return;
  updated.textContent = "Last recorded: " + result.progress.updatedAt;
  const solution = phase(result.progress.solution, "solution");
  solution.dataset.key = "solution";
  content.append(node("h2", "", "Solution-wide discovery"), solution);
  content.append(node("h2", "", "Projects"));
  if (!result.progress.projects.length) content.append(node("p", "empty", "No projects recorded yet."));
  for (const project of result.progress.projects) {
    const details = node("details", "project");
    details.dataset.key = "project:" + project.id;
    const summary = node("summary", "", project.name);
    summary.dataset.focusKey = JSON.stringify(["project", project.id, "summary"]);
    const body = node("div", "project-body");
    if (!project.phases.length) body.append(node("p", "empty", "No phases recorded yet."));
    for (const item of project.phases) {
      const itemElement = phase(item, JSON.stringify(["project", project.id, "phase", item.id]));
      itemElement.dataset.key = JSON.stringify([project.id, item.id]);
      body.append(itemElement);
    }
    details.append(summary, body);
    content.append(details);
  }
  for (const item of content.querySelectorAll("details")) item.open = open.has(item.dataset.key);
  if (focusKey) {
    const target = Array.from(content.querySelectorAll("[data-focus-key]")).find((item) => item.dataset.focusKey === focusKey);
    if (target) target.focus({ preventScroll: true });
  }
}

async function refresh(force) {
  if (loading) return;
  loading = true;
  try {
    const response = await fetch(base + "/state", { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const result = await response.json();
    const next = JSON.stringify(result);
    if (force || next !== previous) {
      render(result);
      previous = next;
    }
  } catch (error) {
    notice.hidden = false;
    notice.replaceChildren(node("strong", "", "Unable to refresh progress"), node("span", "", String(error.message)));
    if (displayingProgress) notice.prepend(node("strong", "", "Showing last known progress · stale"));
    previous = "";
  } finally {
    loading = false;
  }
}
document.getElementById("refresh").addEventListener("click", () => refresh(true));
refresh(false);
setInterval(() => refresh(false), 2000);
</script>
</body>
</html>`;
}
