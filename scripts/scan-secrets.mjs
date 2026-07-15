import { spawnSync } from "node:child_process";
import { readdir, readFile, stat } from "node:fs/promises";
import { extname, join, relative } from "node:path";

const root = process.cwd();
const ignoredDirectories = new Set([
  ".git",
  ".next",
  ".netlify",
  ".pnpm-store",
  "coverage",
  "dist",
  "node_modules",
  "playwright-report",
  "test-results",
]);
const ignoredRoots = new Set(["docs"]);
const allowedExtensions = new Set([
  ".cjs",
  ".css",
  ".html",
  ".js",
  ".json",
  ".jsx",
  ".md",
  ".mjs",
  ".sql",
  ".toml",
  ".ts",
  ".tsx",
  ".txt",
  ".yaml",
  ".yml",
]);
const patterns = [
  {
    id: "private-key",
    expression: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/u,
  },
  { id: "supabase-secret", expression: /\bsb_secret_[A-Za-z0-9_-]{16,}\b/u },
  { id: "openai-key", expression: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/u },
  {
    id: "github-token",
    expression: /\b(?:ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{20,}\b/u,
  },
  { id: "google-api-key", expression: /\bAIza[A-Za-z0-9_-]{25,}\b/u },
  { id: "aws-access-key", expression: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/u },
  { id: "slack-token", expression: /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/u },
  {
    id: "public-server-secret",
    expression:
      /NEXT_PUBLIC_[A-Z0-9_]*(?:SECRET|PRIVATE|SERVICE_ROLE|DB_URL|ENCRYPTION_KEY|INTERNAL_JOB)[A-Z0-9_]*\s*=\s*[^\s#]+/u,
  },
];

function isIgnoredFile(path) {
  const normalized = path.replaceAll("\\", "/");
  const name = normalized.split("/").at(-1) ?? "";
  if (name === ".env.example") return false;
  if (name === ".env" || name.startsWith(".env.")) return true;
  if (normalized === "pnpm-lock.yaml") return true;
  return ignoredRoots.has(normalized.split("/")[0]);
}

async function collectFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
    const absolute = join(directory, entry.name);
    const path = relative(root, absolute);
    if (isIgnoredFile(path)) continue;
    if (entry.isDirectory()) files.push(...(await collectFiles(absolute)));
    else if (entry.isFile() && allowedExtensions.has(extname(entry.name))) {
      files.push({ absolute, path });
    }
  }
  return files;
}

function runGitleaksWhenAvailable() {
  const binary = process.platform === "win32" ? "gitleaks.exe" : "gitleaks";
  const version = spawnSync(binary, ["version"], {
    encoding: "utf8",
  });
  if (version.error || version.status !== 0) return false;
  const scan = spawnSync(
    binary,
    ["dir", "--redact", "--config", ".gitleaks.toml", "."],
    { stdio: "inherit" },
  );
  process.exitCode = scan.status ?? 1;
  return true;
}

async function runFallbackScan() {
  const findings = [];
  for (const file of await collectFiles(root)) {
    if ((await stat(file.absolute)).size > 2_000_000) continue;
    const contents = await readFile(file.absolute, "utf8");
    for (const pattern of patterns) {
      const match = pattern.expression.exec(contents);
      if (!match) continue;
      const prefix = contents.slice(0, match.index);
      findings.push({
        path: file.path.replaceAll("\\", "/"),
        line: prefix.split(/\r?\n/u).length,
        rule: pattern.id,
      });
    }
  }

  if (findings.length > 0) {
    console.error("Potential credentials found (values are redacted):");
    for (const finding of findings) {
      console.error(`${finding.path}:${finding.line} [${finding.rule}]`);
    }
    process.exitCode = 1;
    return;
  }
  console.log(
    "Fallback credential scan passed. CI still runs the pinned Gitleaks scanner against Git history.",
  );
}

if (!runGitleaksWhenAvailable()) await runFallbackScan();
