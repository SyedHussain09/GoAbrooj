import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const countryPackRoot = join(root, "country-packs");
const migration = await readFile(
  join(
    root,
    "supabase",
    "migrations",
    "20260714120000_phase_1_2_foundation.sql",
  ),
  "utf8",
);
const directoryEntries = await readdir(countryPackRoot, {
  withFileTypes: true,
});
const errors = [];
const registryIds = new Set();

for (const entry of directoryEntries.filter((candidate) =>
  candidate.isDirectory(),
)) {
  const path = join(countryPackRoot, entry.name, "manifest.json");
  const pack = JSON.parse(await readFile(path, "utf8"));
  if (pack.schemaVersion !== "1.0.0")
    errors.push(`${entry.name}: unsupported schema version`);
  if (pack.countryCode !== entry.name || !/^[A-Z]{2}$/.test(pack.countryCode)) {
    errors.push(
      `${entry.name}: directory and country code must be the same ISO alpha-2 code`,
    );
  }
  const gates = pack.publicationGate ?? {};
  const allGatesApproved = [
    gates.legalReviewApproved,
    gates.sourceCoverageApproved,
    gates.freshnessApproved,
    gates.evaluationApproved,
  ].every(Boolean);
  if (
    pack.status === "published" &&
    (!allGatesApproved || !gates.namedApprover)
  ) {
    errors.push(
      `${entry.name}: published pack is missing a complete named approval gate`,
    );
  }
  if (!Array.isArray(pack.limitations) || pack.limitations.length === 0) {
    errors.push(`${entry.name}: limitations are required`);
  }
  for (const source of pack.sources ?? []) {
    if (!/^https:\/\//.test(source.url))
      errors.push(`${entry.name}: source URL must use HTTPS`);
    if (registryIds.has(source.registryId))
      errors.push(`${entry.name}: duplicate registry source ID`);
    registryIds.add(source.registryId);
    if (
      !migration.includes(source.registryId) ||
      !migration.includes(source.url)
    ) {
      errors.push(
        `${entry.name}: source ${source.registryId} is not synchronized with the migration registry`,
      );
    }
    if (source.collectionMode === "link_only" && source.status === "approved") {
      errors.push(
        `${entry.name}: a link-only source cannot be approved for fetching`,
      );
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(
    `Validated ${directoryEntries.filter((entry) => entry.isDirectory()).length} fail-closed country packs.`,
  );
}
