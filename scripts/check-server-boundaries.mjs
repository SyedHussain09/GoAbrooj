import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";

const root = process.cwd();
const sourceRoot = join(root, "apps", "web");
const allowedExtensions = new Set([".ts", ".tsx", ".js", ".mjs"]);
const ignoredDirectories = new Set(["node_modules", ".next", "coverage"]);
const forbiddenClientImports = [
  "@/lib/supabase/server",
  "@goabrooj/config/server",
  "@goabrooj/ai",
  "@goabrooj/database",
  "@goabrooj/payments",
  "@goabrooj/security",
  "server-only",
];
const forbiddenPublicNames =
  /NEXT_PUBLIC_[A-Z0-9_]*(?:SECRET|SERVICE_ROLE|PRIVATE_KEY|DB_URL|ENCRYPTION_KEY|INTERNAL_JOB)/g;

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await filesIn(path)));
    else if (allowedExtensions.has(extname(entry.name))) files.push(path);
  }
  return files;
}

const violations = [];
for (const file of await filesIn(sourceRoot)) {
  const source = await readFile(file, "utf8");
  const displayPath = relative(root, file);
  if (forbiddenPublicNames.test(source))
    violations.push(`${displayPath}: forbidden public secret variable name`);
  forbiddenPublicNames.lastIndex = 0;
  if (!/^\s*["']use client["'];?/m.test(source)) continue;
  for (const moduleName of forbiddenClientImports) {
    if (
      source.includes(`from "${moduleName}`) ||
      source.includes(`from '${moduleName}`)
    ) {
      violations.push(
        `${displayPath}: client module imports server-only boundary ${moduleName}`,
      );
    }
  }
}

if (violations.length > 0) {
  console.error(violations.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Client/server import boundaries passed.");
}
