import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const defaultEnvironmentFile = resolve("apps", "web", ".env.local");
const expectedPrivateBuckets = [
  "generated-pdfs",
  "generated-resumes",
  "private-exports",
  "source-snapshots",
  "user-documents-approved",
  "user-documents-quarantine",
];

export function parseEnvironmentFile(contents) {
  const values = {};
  for (const rawLine of contents.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/u.exec(line);
    if (!match) throw new Error("Environment file contains an invalid line.");
    const [, name, rawValue] = match;
    let value = rawValue.trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[name] = value;
  }
  return values;
}

function requireValue(environment, name, errors) {
  const value = environment[name]?.trim();
  if (!value) errors.push(`${name} is missing.`);
  return value;
}

export function validateIntegrationEnvironment(environment, options = {}) {
  const errors = [];
  const supabaseOnly = options.supabaseOnly === true;
  const supabaseUrlValue = requireValue(
    environment,
    "NEXT_PUBLIC_SUPABASE_URL",
    errors,
  );
  const publishableKey = requireValue(
    environment,
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    errors,
  );
  const secretKey = requireValue(environment, "SUPABASE_SECRET_KEY", errors);
  const razorpayMode = environment.RAZORPAY_MODE || "test";
  const razorpayKeyId = supabaseOnly
    ? environment.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim()
    : requireValue(environment, "NEXT_PUBLIC_RAZORPAY_KEY_ID", errors);
  const razorpayKeySecret = supabaseOnly
    ? environment.RAZORPAY_KEY_SECRET?.trim()
    : requireValue(environment, "RAZORPAY_KEY_SECRET", errors);
  const razorpayWebhookSecret = supabaseOnly
    ? environment.RAZORPAY_WEBHOOK_SECRET?.trim()
    : requireValue(environment, "RAZORPAY_WEBHOOK_SECRET", errors);
  const planIds = [
    supabaseOnly
      ? environment.RAZORPAY_WEEKLY_PLAN_ID?.trim()
      : requireValue(environment, "RAZORPAY_WEEKLY_PLAN_ID", errors),
    supabaseOnly
      ? environment.RAZORPAY_MONTHLY_PLAN_ID?.trim()
      : requireValue(environment, "RAZORPAY_MONTHLY_PLAN_ID", errors),
  ].filter(Boolean);
  const totalCounts = [
    supabaseOnly
      ? environment.RAZORPAY_WEEKLY_TOTAL_COUNT?.trim()
      : requireValue(environment, "RAZORPAY_WEEKLY_TOTAL_COUNT", errors),
    supabaseOnly
      ? environment.RAZORPAY_MONTHLY_TOTAL_COUNT?.trim()
      : requireValue(environment, "RAZORPAY_MONTHLY_TOTAL_COUNT", errors),
  ].filter(Boolean);

  let supabaseUrl;
  if (supabaseUrlValue) {
    try {
      supabaseUrl = new URL(supabaseUrlValue);
      if (supabaseUrl.protocol !== "https:") {
        errors.push("NEXT_PUBLIC_SUPABASE_URL must use HTTPS.");
      }
    } catch {
      errors.push("NEXT_PUBLIC_SUPABASE_URL is not a valid URL.");
    }
  }

  if (publishableKey && publishableKey === secretKey) {
    errors.push("Supabase public and secret keys must be different.");
  }
  if (!supabaseOnly && !["test", "live"].includes(razorpayMode)) {
    errors.push("RAZORPAY_MODE must be test or live.");
  }
  if (
    !supabaseOnly &&
    razorpayKeyId &&
    !razorpayKeyId.startsWith(
      razorpayMode === "live" ? "rzp_live_" : "rzp_test_",
    )
  ) {
    errors.push("Razorpay key ID does not match RAZORPAY_MODE.");
  }
  if (!supabaseOnly && razorpayKeySecret && razorpayKeySecret.length < 16) {
    errors.push("RAZORPAY_KEY_SECRET is unexpectedly short.");
  }
  if (
    !supabaseOnly &&
    razorpayKeySecret &&
    razorpayWebhookSecret &&
    razorpayKeySecret === razorpayWebhookSecret
  ) {
    errors.push("Use a distinct Razorpay webhook secret.");
  }
  for (const planId of supabaseOnly ? [] : planIds) {
    if (!planId.startsWith("plan_")) {
      errors.push("Every Razorpay plan ID must start with plan_.");
      break;
    }
  }
  for (const totalCount of supabaseOnly ? [] : totalCounts) {
    if (
      !/^\d+$/u.test(totalCount) ||
      Number(totalCount) < 1 ||
      Number(totalCount) > 1_000
    ) {
      errors.push(
        "Every Razorpay total count must be an integer from 1 to 1000.",
      );
      break;
    }
  }
  const databaseUrl = environment.SUPABASE_DB_URL?.trim();
  if (databaseUrl && !/^postgres(?:ql)?:\/\//u.test(databaseUrl)) {
    errors.push("SUPABASE_DB_URL must be a PostgreSQL connection URL.");
  }

  return {
    errors,
    config: {
      supabaseUrl,
      publishableKey,
      secretKey,
      razorpayMode,
      razorpayKeyId,
      razorpayKeySecret,
      planIds,
    },
  };
}

async function boundedFetch(url, init = {}) {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  return response;
}

async function check(name, operation) {
  try {
    const detail = await operation();
    return { name, status: "passed", detail };
  } catch (error) {
    return {
      name,
      status: "failed",
      detail: error instanceof Error ? error.message : "Unknown failure",
    };
  }
}

function requireSuccessfulResponse(response, service) {
  if (!response.ok) {
    throw new Error(`${service} returned HTTP ${response.status}.`);
  }
}

export async function verifyLiveIntegrations(config, options = {}) {
  const supabaseHeaders = {
    apikey: config.secretKey,
  };
  const publicSupabaseHeaders = {
    apikey: config.publishableKey,
    authorization: `Bearer ${config.publishableKey}`,
  };
  const checks = [
    await check("supabase-auth", async () => {
      const response = await boundedFetch(
        new URL("/auth/v1/health", config.supabaseUrl),
        { headers: { apikey: config.publishableKey } },
      );
      requireSuccessfulResponse(response, "Supabase Auth");
      return "reachable";
    }),
    await check("supabase-schema", async () => {
      const url = new URL("/rest/v1/countries", config.supabaseUrl);
      url.searchParams.set("select", "code");
      url.searchParams.set("limit", "1");
      const response = await boundedFetch(url, {
        headers: publicSupabaseHeaders,
      });
      requireSuccessfulResponse(response, "Supabase REST schema probe");
      return "countries table reachable through the public Data API";
    }),
    await check("supabase-storage", async () => {
      const response = await boundedFetch(
        new URL("/storage/v1/bucket", config.supabaseUrl),
        { headers: supabaseHeaders },
      );
      requireSuccessfulResponse(response, "Supabase Storage");
      const buckets = await response.json();
      if (!Array.isArray(buckets)) {
        throw new Error("Supabase Storage returned an unexpected payload.");
      }
      const missing = expectedPrivateBuckets.filter(
        (expected) => !buckets.some((bucket) => bucket?.name === expected),
      );
      const publicBucket = buckets.find(
        (bucket) =>
          expectedPrivateBuckets.includes(bucket?.name) && bucket?.public,
      );
      if (missing.length > 0) {
        throw new Error(
          `Required private buckets are missing: ${missing.join(", ")}.`,
        );
      }
      if (publicBucket) {
        throw new Error("A required private bucket is configured as public.");
      }
      return `${expectedPrivateBuckets.length} private buckets verified`;
    }),
    await check("supabase-ai-rag-schema", async () => {
      for (const table of [
        "ai_daily_usage",
        "ai_user_daily_usage",
        "ai_usage_events",
        "fact_embeddings",
      ]) {
        const url = new URL(`/rest/v1/${table}`, config.supabaseUrl);
        url.searchParams.set("select", "*");
        url.searchParams.set("limit", "0");
        const privileged = await boundedFetch(url, {
          headers: supabaseHeaders,
        });
        requireSuccessfulResponse(privileged, `Private AI table ${table}`);
        const publicAttempt = await boundedFetch(url, {
          headers: publicSupabaseHeaders,
        });
        if (publicAttempt.ok) {
          throw new Error(`Private AI table ${table} is publicly readable.`);
        }
      }
      return "4 private AI/RAG tables reachable only with server credentials";
    }),
    await check("supabase-roadmap-schema", async () => {
      for (const table of [
        "roadmap_versions",
        "roadmap_steps",
        "roadmap_step_progress",
      ]) {
        const url = new URL(`/rest/v1/${table}`, config.supabaseUrl);
        url.searchParams.set("select", "*");
        url.searchParams.set("limit", "0");
        const privileged = await boundedFetch(url, {
          headers: supabaseHeaders,
        });
        requireSuccessfulResponse(privileged, `Private roadmap table ${table}`);
        const publicAttempt = await boundedFetch(url, {
          headers: publicSupabaseHeaders,
        });
        if (publicAttempt.ok) {
          throw new Error(
            `Private roadmap table ${table} is publicly readable.`,
          );
        }
      }
      return "3 private roadmap tables reachable only with server credentials";
    }),
  ];

  if (options.supabaseOnly === true) return checks;

  if (config.razorpayMode === "live" && !options.allowLive) {
    checks.push({
      name: "razorpay-plans",
      status: "failed",
      detail: "Live-mode verification requires the explicit --allow-live flag.",
    });
    return checks;
  }

  checks.push(
    ...(await Promise.all(
      config.planIds.map((planId, index) =>
        check(
          `razorpay-${index === 0 ? "weekly" : "monthly"}-plan`,
          async () => {
            const authorization = Buffer.from(
              `${config.razorpayKeyId}:${config.razorpayKeySecret}`,
            ).toString("base64");
            const response = await boundedFetch(
              `https://api.razorpay.com/v1/plans/${encodeURIComponent(planId)}`,
              { headers: { authorization: `Basic ${authorization}` } },
            );
            requireSuccessfulResponse(response, "Razorpay plan lookup");
            const plan = await response.json();
            if (plan?.id !== planId || !plan?.item?.currency) {
              throw new Error("Razorpay returned an unexpected plan payload.");
            }
            return `${plan.item.currency} plan reachable in ${config.razorpayMode} mode`;
          },
        ),
      ),
    )),
  );
  return checks;
}

async function main() {
  const args = process.argv.slice(2);
  const environmentFileArgument = args.find((argument) =>
    argument.startsWith("--env-file="),
  );
  const environmentFile = environmentFileArgument
    ? resolve(environmentFileArgument.slice("--env-file=".length))
    : defaultEnvironmentFile;
  let contents;
  try {
    contents = await readFile(environmentFile, "utf8");
  } catch {
    console.error(
      "Integration environment is missing. Create apps/web/.env.local from .env.example; never commit it.",
    );
    process.exitCode = 1;
    return;
  }

  const supabaseOnly = args.includes("--supabase-only");
  const result = validateIntegrationEnvironment(
    parseEnvironmentFile(contents),
    {
      supabaseOnly,
    },
  );
  if (result.errors.length > 0) {
    console.error("Integration configuration is invalid:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
    return;
  }

  if (args.includes("--offline")) {
    console.log(
      "Integration configuration shape is valid; no network calls were made.",
    );
    return;
  }

  const checks = await verifyLiveIntegrations(result.config, {
    allowLive: args.includes("--allow-live"),
    supabaseOnly,
  });
  for (const item of checks) {
    console.log(
      `${item.status === "passed" ? "PASS" : "FAIL"} ${item.name}: ${item.detail}`,
    );
  }
  if (checks.some((item) => item.status !== "passed")) process.exitCode = 1;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main();
}
