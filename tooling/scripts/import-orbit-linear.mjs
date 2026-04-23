import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "../..");
const linearDir = path.resolve(__dirname, "../linear");
const csvFile = "orbit-linear-import.csv";
const csvPath = path.join(linearDir, csvFile);
const linearImportBin = path.join(
  repoRoot,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "linear-import.cmd" : "linear-import",
);

if (!fs.existsSync(csvPath)) {
  console.error(
    `Missing ${csvPath}. Run "pnpm linear:generate:orbit" before importing.`,
  );
  process.exit(1);
}

const args = ["--importer", "linearCsv"];

if (process.env.LINEAR_TEAM) {
  args.push("--team", process.env.LINEAR_TEAM);
}

if (process.env.LINEAR_PROJECT) {
  args.push("--project", process.env.LINEAR_PROJECT);
}

if (process.env.LINEAR_SELF_ASSIGN === "1") {
  args.push("--self-assign");
}

const canAutoSelectFile = Boolean(
  process.env.LINEAR_API_KEY && process.env.LINEAR_TEAM,
);
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "orbit-linear-import-"));
const tempCsvPath = path.join(tempDir, csvFile);

fs.copyFileSync(csvPath, tempCsvPath);

if (!canAutoSelectFile) {
  console.log(`Running interactive Linear import from ${tempDir}`);
  console.log(`Select ${csvFile} when the file picker opens.`);
  console.log(
    "Set LINEAR_API_KEY and LINEAR_TEAM to skip the API key, team, and file-selection prompts.",
  );
}

const child = spawn(linearImportBin, args, {
  cwd: tempDir,
  env: process.env,
  stdio: canAutoSelectFile ? ["pipe", "inherit", "inherit"] : "inherit",
});

if (canAutoSelectFile) {
  child.stdin.write(`${csvFile}\n`);
  child.stdin.end();
}

child.on("exit", (code) => {
  fs.rmSync(tempDir, { recursive: true, force: true });
  process.exit(code ?? 1);
});
