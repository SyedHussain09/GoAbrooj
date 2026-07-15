import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { auditProductionEnvironment } from "./check-production-config.mjs";

function addIssue(issues, key, reason) {
  issues.push({ key, reason });
}

function isNetlifyPreviewOrigin(value) {
  if (typeof value !== "string" || value.trim() === "") return false;

  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".netlify.app") &&
      url.hostname !== "netlify.app" &&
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

export function auditNetlifyBuildEnvironment(environment, now = new Date()) {
  if (environment.APP_ENV === "production") {
    return auditProductionEnvironment(environment, now);
  }

  const issues = [];
  if (environment.APP_ENV !== "preview") {
    addIssue(
      issues,
      "APP_ENV",
      "Use APP_ENV=preview for a safe test deployment or APP_ENV=production for an approved live deployment.",
    );
  }

  if (!isNetlifyPreviewOrigin(environment.NEXT_PUBLIC_APP_URL)) {
    addIssue(
      issues,
      "NEXT_PUBLIC_APP_URL",
      "Preview deployments must use their exact HTTPS netlify.app origin.",
    );
  }

  if (environment.RAZORPAY_MODE === "live") {
    addIssue(
      issues,
      "RAZORPAY_MODE",
      "Live Razorpay mode is not permitted in a preview deployment.",
    );
  }
  if (environment.NEXT_PUBLIC_RAZORPAY_KEY_ID?.startsWith("rzp_live_")) {
    addIssue(
      issues,
      "NEXT_PUBLIC_RAZORPAY_KEY_ID",
      "A live Razorpay key is not permitted in a preview deployment.",
    );
  }

  return issues;
}

function printAudit(environment) {
  const issues = auditNetlifyBuildEnvironment(environment);
  if (issues.length === 0) {
    console.log(`Netlify ${environment.APP_ENV} configuration gate passed.`);
    return 0;
  }

  console.error("Netlify configuration gate failed:");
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
