import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const REQUIRED_PRODUCTION_VALUES = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "NEXT_PUBLIC_RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "RAZORPAY_WEEKLY_PLAN_ID",
  "RAZORPAY_MONTHLY_PLAN_ID",
  "RAZORPAY_WEEKLY_TOTAL_COUNT",
  "RAZORPAY_MONTHLY_TOTAL_COUNT",
];

const REQUIRED_APPROVALS = [
  "PRODUCTION_COUNTRY_PACKS_APPROVED",
  "PRODUCTION_LEGAL_APPROVED",
  "PRODUCTION_PAYMENTS_APPROVED",
  "PRODUCTION_SECURITY_APPROVED",
  "PRODUCTION_OPERATIONS_APPROVED",
];

const isEnabled = (value) => value === "true";
const isPresent = (value) => typeof value === "string" && value.trim() !== "";

function addIssue(issues, key, reason) {
  issues.push({ key, reason });
}

function inspectHttpsOrigin(value, expectedHostname) {
  if (!isPresent(value)) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === expectedHostname &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function inspectRotationDate(value, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? "")) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp)) return false;
  const ageInDays = (now.getTime() - timestamp) / 86_400_000;
  return ageInDays >= -1 && ageInDays <= 90;
}

export function auditProductionEnvironment(environment, now = new Date()) {
  const issues = [];

  if (environment.APP_ENV !== "production") {
    addIssue(
      issues,
      "APP_ENV",
      "Production deploys must explicitly use APP_ENV=production.",
    );
  }

  if (!inspectHttpsOrigin(environment.NEXT_PUBLIC_APP_URL, "goabrooj.in")) {
    addIssue(
      issues,
      "NEXT_PUBLIC_APP_URL",
      "Use the exact HTTPS production origin https://goabrooj.in.",
    );
  }

  for (const key of REQUIRED_PRODUCTION_VALUES) {
    if (!isPresent(environment[key])) {
      addIssue(issues, key, "A production value is required.");
    }
  }

  if (environment.RAZORPAY_MODE !== "live") {
    addIssue(
      issues,
      "RAZORPAY_MODE",
      "Production billing must use separately generated live-mode credentials.",
    );
  }
  if (!environment.NEXT_PUBLIC_RAZORPAY_KEY_ID?.startsWith("rzp_live_")) {
    addIssue(
      issues,
      "NEXT_PUBLIC_RAZORPAY_KEY_ID",
      "The production Razorpay key ID must be a live-mode key.",
    );
  }
  if (environment.APP_DEFAULT_CURRENCY !== "INR") {
    addIssue(
      issues,
      "APP_DEFAULT_CURRENCY",
      "The approved launch billing currency is INR.",
    );
  }
  if (!isEnabled(environment.BILLING_RECONCILIATION_ENABLED)) {
    addIssue(
      issues,
      "BILLING_RECONCILIATION_ENABLED",
      "Production billing requires scheduled reconciliation.",
    );
  }

  const distinctSecrets = [
    environment.SUPABASE_SECRET_KEY,
    environment.RAZORPAY_KEY_SECRET,
    environment.RAZORPAY_WEBHOOK_SECRET,
    environment.INTERNAL_JOB_SECRET,
  ].filter(isPresent);
  if (new Set(distinctSecrets).size !== distinctSecrets.length) {
    addIssue(
      issues,
      "server_secret_separation",
      "Server credentials and signing secrets must all be distinct.",
    );
  }

  if (!inspectRotationDate(environment.PRODUCTION_SECRETS_ROTATED_AT, now)) {
    addIssue(
      issues,
      "PRODUCTION_SECRETS_ROTATED_AT",
      "Record a YYYY-MM-DD rotation date from the last 90 days after revoking every exposed credential.",
    );
  }

  for (const key of REQUIRED_APPROVALS) {
    if (!isEnabled(environment[key])) {
      addIssue(
        issues,
        key,
        "The named owner must record this production approval.",
      );
    }
  }

  if (!isEnabled(environment.OBSERVABILITY_ENABLED)) {
    addIssue(
      issues,
      "OBSERVABILITY_ENABLED",
      "Monitoring, alert routing, and retention must be configured before launch.",
    );
  }
  if (environment.LOG_LEVEL === "debug") {
    addIssue(
      issues,
      "LOG_LEVEL",
      "Debug logging is not permitted for the production launch.",
    );
  }
  if (isEnabled(environment.AI_ALLOW_SENSITIVE_DOCUMENTS)) {
    addIssue(
      issues,
      "AI_ALLOW_SENSITIVE_DOCUMENTS",
      "Sensitive-document AI processing must remain disabled for launch.",
    );
  }

  const featureApprovals = [
    ["AI_ENABLED", "PRODUCTION_AI_APPROVED"],
    ["RAG_ENABLED", "PRODUCTION_AI_APPROVED"],
    ["UPLOADS_ENABLED", "PRODUCTION_UPLOADS_APPROVED"],
    ["SOURCE_REFRESH_ENABLED", "PRODUCTION_SOURCE_PIPELINE_APPROVED"],
  ];
  for (const [featureKey, approvalKey] of featureApprovals) {
    if (
      isEnabled(environment[featureKey]) &&
      !isEnabled(environment[approvalKey])
    ) {
      addIssue(
        issues,
        approvalKey,
        `${featureKey} cannot be enabled without its production approval.`,
      );
    }
  }

  return issues;
}

function printAudit(environment) {
  const issues = auditProductionEnvironment(environment);
  if (issues.length === 0) {
    console.log("Production configuration gate passed.");
    return 0;
  }

  console.error("Production configuration gate failed:");
  for (const issue of issues) {
    console.error(`- ${issue.key}: ${issue.reason}`);
  }
  console.error("No credential values were printed.");
  return 1;
}

const isMain =
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isMain) process.exitCode = printAudit(process.env);
