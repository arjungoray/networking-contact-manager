import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { orbitLinearTasks } from "../linear/orbit-linear-tasks.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const linearDir = path.resolve(__dirname, "../linear");
const csvPath = path.join(linearDir, "orbit-linear-import.csv");
const summaryPath = path.join(linearDir, "orbit-linear-summary.md");

const headers = [
  "Title",
  "Description",
  "Priority",
  "Status",
  "Assignee",
  "Labels",
  "Estimate",
  "Created",
  "Completed",
];

function toBullets(items) {
  return items.map((item) => `- ${item}`).join("\n");
}

function buildDescription(task) {
  const parts = [];

  if (task.goal) {
    parts.push(`Outcome\n${task.goal}`);
  }

  if (task.scope.length > 0) {
    parts.push(`Scope\n${toBullets(task.scope)}`);
  }

  if (task.acceptance.length > 0) {
    parts.push(`Acceptance Criteria\n${toBullets(task.acceptance)}`);
  }

  return parts.join("\n\n");
}

function csvEscape(value) {
  const stringValue = value == null ? "" : String(value);
  if (/[",\n]/.test(stringValue)) {
    return `"${stringValue.replaceAll('"', '""')}"`;
  }
  return stringValue;
}

function groupByPhase(tasks) {
  const groups = new Map();

  for (const task of tasks) {
    const phase =
      task.labels.find((label) => /^(M\d|Phase \d|MVP)/.test(label)) ?? "Other";
    const existing = groups.get(phase) ?? [];
    existing.push(task);
    groups.set(phase, existing);
  }

  return groups;
}

function buildSummary(tasks) {
  const grouped = groupByPhase(tasks);
  const lines = [
    "# Orbit Linear Import",
    "",
    "Generated from `tooling/linear/orbit-linear-tasks.mjs`.",
    "",
    `Total issues: ${tasks.length}`,
    "",
    "## Buckets",
  ];

  for (const [phase, phaseTasks] of grouped) {
    lines.push(`- ${phase}: ${phaseTasks.length}`);
  }

  lines.push("", "## Issues");

  for (const [phase, phaseTasks] of grouped) {
    lines.push("", `### ${phase}`, "");
    for (const task of phaseTasks) {
      const area = task.labels.find((label) => label.startsWith("Area: "));
      lines.push(`- ${task.title} (${area ?? "Area: Unspecified"})`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

function validateTasks(tasks) {
  const seenTitles = new Set();

  for (const task of tasks) {
    if (seenTitles.has(task.title)) {
      throw new Error(`Duplicate task title detected: ${task.title}`);
    }
    seenTitles.add(task.title);
  }
}

async function main() {
  validateTasks(orbitLinearTasks);

  const csvRows = [
    headers.join(","),
    ...orbitLinearTasks.map((task) =>
      [
        task.title,
        buildDescription(task),
        task.priority,
        task.status,
        "",
        task.labels.join(", "),
        task.estimate,
        "",
        "",
      ]
        .map(csvEscape)
        .join(","),
    ),
  ];

  await fs.mkdir(linearDir, { recursive: true });
  await fs.writeFile(csvPath, `${csvRows.join("\n")}\n`, "utf8");
  await fs.writeFile(summaryPath, buildSummary(orbitLinearTasks), "utf8");

  console.log(`Wrote ${orbitLinearTasks.length} issues to ${csvPath}`);
  console.log(`Wrote summary to ${summaryPath}`);
}

await main();
