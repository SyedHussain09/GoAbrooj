import { z } from "zod";

import {
  supabaseProjectUrlSchema,
  supabasePublishableKeySchema,
  type SafeConfigurationIssue,
} from "./client";

const MAX_PRIVATE_UPLOAD_BYTES = 10 * 1024 * 1024;

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalEnvironmentString = (schema: z.ZodType<string>) =>
  z.preprocess(emptyToUndefined, schema.optional());

const booleanFromEnvironment = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

const optionalPositiveInteger = z.preprocess(
  emptyToUndefined,
  z.coerce.number().int().positive().optional(),
);

const optionalPositiveNumber = z.preprocess(
  emptyToUndefined,
  z.coerce.number().positive().finite().optional(),
);

const boundedInteger = (minimum: number, maximum: number, fallback: number) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(minimum).max(maximum).default(fallback),
  );

const legacyJwt = /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const secretKey = /^sb_secret_[A-Za-z0-9_-]{16,}$/;

const supabaseSecretKeySchema = z
  .string()
  .trim()
  .superRefine((value, context) => {
    if (!secretKey.test(value) && !legacyJwt.test(value)) {
      context.addIssue({
        code: "custom",
        message:
          "Use a Supabase secret key or a local legacy service-role JWT.",
      });
    }
  });

const postgresUrlSchema = z
  .string()
  .trim()
  .superRefine((value, context) => {
    try {
      const url = new URL(value);
      if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
        context.addIssue({
          code: "custom",
          message: "Database URLs must use PostgreSQL.",
        });
      }
    } catch {
      context.addIssue({ code: "custom", message: "Database URL is invalid." });
    }
  });

export const serverEnvironmentSchema = z
  .object({
    APP_ENV: z
      .enum(["development", "test", "preview", "production"])
      .default("development"),
    APP_DEFAULT_COUNTRY: z.string().length(2).default("IN"),
    APP_DEFAULT_CURRENCY: z.string().length(3).default("INR"),
    BUDGET_MODE: z.enum(["free", "controlled", "standard"]).default("free"),
    NEXT_PUBLIC_SUPABASE_URL: optionalEnvironmentString(
      supabaseProjectUrlSchema,
    ),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: optionalEnvironmentString(
      supabasePublishableKeySchema,
    ),
    SUPABASE_SECRET_KEY: optionalEnvironmentString(supabaseSecretKeySchema),
    SUPABASE_DB_URL: optionalEnvironmentString(postgresUrlSchema),
    SUPABASE_HEALTH_TIMEOUT_MS: boundedInteger(500, 10_000, 3_000),
    GOOGLE_OAUTH_ENABLED: booleanFromEnvironment.default(false),
    AI_ENABLED: booleanFromEnvironment.default(false),
    AI_PRIMARY_PROVIDER: z.enum(["nvidia", "groq"]).default("groq"),
    AI_FALLBACK_PROVIDERS: z.string().default(""),
    AI_DAILY_BUDGET_INR: optionalPositiveInteger,
    AI_DAILY_BUDGET_USD: optionalPositiveNumber,
    AI_DAILY_REQUEST_LIMIT: boundedInteger(1, 10_000, 100),
    AI_USER_DAILY_REQUEST_LIMIT: boundedInteger(1, 1_000, 20),
    AI_DAILY_OUTPUT_TOKEN_LIMIT: boundedInteger(100, 10_000_000, 50_000),
    AI_DEFAULT_TIMEOUT_MS: boundedInteger(1_000, 60_000, 12_000),
    AI_MAX_RETRIES: boundedInteger(0, 2, 1),
    AI_MAX_INPUT_CHARACTERS: boundedInteger(256, 50_000, 12_000),
    AI_MAX_OUTPUT_TOKENS: boundedInteger(16, 4_096, 512),
    AI_ALLOWED_TASKS: z
      .string()
      .default("classify,extract,answer,roadmap,embedding,rerank"),
    AI_ALLOW_SENSITIVE_DOCUMENTS: booleanFromEnvironment.default(false),
    NVIDIA_ENABLED: booleanFromEnvironment.default(false),
    NVIDIA_API_KEY: optionalEnvironmentString(z.string().trim().min(1)),
    NVIDIA_BASE_URL: optionalEnvironmentString(z.url()),
    NVIDIA_PRIMARY_MODEL: optionalEnvironmentString(z.string().trim().min(1)),
    NVIDIA_FAST_MODEL: optionalEnvironmentString(z.string().trim().min(1)),
    NVIDIA_INPUT_USD_PER_MILLION: optionalPositiveNumber,
    NVIDIA_OUTPUT_USD_PER_MILLION: optionalPositiveNumber,
    NVIDIA_EMBEDDING_MODEL: optionalEnvironmentString(z.string().trim().min(1)),
    NVIDIA_EMBEDDING_DIMENSIONS: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number()
        .int()
        .refine((value) => [384, 512, 768, 1_024, 2_048].includes(value))
        .default(2_048),
    ),
    NVIDIA_EMBEDDING_MAX_BATCH_SIZE: boundedInteger(1, 64, 16),
    GROQ_ENABLED: booleanFromEnvironment.default(false),
    GROQ_API_KEY: optionalEnvironmentString(z.string().trim().min(1)),
    GROQ_BASE_URL: optionalEnvironmentString(z.url()),
    GROQ_PRIMARY_MODEL: optionalEnvironmentString(z.string().trim().min(1)),
    GROQ_FAST_MODEL: optionalEnvironmentString(z.string().trim().min(1)),
    GROQ_INPUT_USD_PER_MILLION: z.preprocess(
      emptyToUndefined,
      z.coerce.number().positive().finite().default(0.075),
    ),
    GROQ_OUTPUT_USD_PER_MILLION: z.preprocess(
      emptyToUndefined,
      z.coerce.number().positive().finite().default(0.3),
    ),
    RAG_ENABLED: booleanFromEnvironment.default(false),
    RAG_TOP_K: boundedInteger(1, 30, 8),
    RAG_RERANK_TOP_K: boundedInteger(1, 15, 4),
    RAZORPAY_MODE: z.enum(["test", "live"]).default("test"),
    NEXT_PUBLIC_RAZORPAY_KEY_ID: optionalEnvironmentString(
      z
        .string()
        .trim()
        .regex(/^rzp_(test|live)_[A-Za-z0-9]+$/),
    ),
    RAZORPAY_KEY_SECRET: optionalEnvironmentString(z.string().trim().min(16)),
    RAZORPAY_WEBHOOK_SECRET: optionalEnvironmentString(
      z.string().trim().min(16),
    ),
    RAZORPAY_PREVIOUS_WEBHOOK_SECRET: optionalEnvironmentString(
      z.string().trim().min(16),
    ),
    RAZORPAY_WEEKLY_PLAN_ID: optionalEnvironmentString(
      z
        .string()
        .trim()
        .regex(/^plan_[A-Za-z0-9]+$/),
    ),
    RAZORPAY_MONTHLY_PLAN_ID: optionalEnvironmentString(
      z
        .string()
        .trim()
        .regex(/^plan_[A-Za-z0-9]+$/),
    ),
    RAZORPAY_WEEKLY_TOTAL_COUNT: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(1000).optional(),
    ),
    RAZORPAY_MONTHLY_TOTAL_COUNT: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(1000).optional(),
    ),
    RAZORPAY_API_TIMEOUT_MS: boundedInteger(1_000, 25_000, 10_000),
    BILLING_RECONCILIATION_ENABLED: booleanFromEnvironment.default(false),
    BILLING_RECONCILIATION_BATCH_SIZE: boundedInteger(1, 50, 20),
    BILLING_RECONCILIATION_STALE_MINUTES: boundedInteger(15, 1_440, 360),
    TRIAL_DURATION_DAYS: boundedInteger(0, 30, 3),
    TRIAL_REQUIRES_MANDATE: booleanFromEnvironment.default(false),
    COUPON_HUSSAINAROOJ_ENABLED: booleanFromEnvironment.default(false),
    COUPON_MATCHING_SECRET: optionalEnvironmentString(z.string().trim().min(1)),
    SOURCE_REFRESH_ENABLED: booleanFromEnvironment.default(false),
    SOURCE_REFRESH_BATCH_SIZE: optionalPositiveInteger,
    SOURCE_FETCH_TIMEOUT_MS: optionalPositiveInteger,
    SOURCE_MAX_RESPONSE_BYTES: optionalPositiveInteger,
    INTERNAL_JOB_SECRET: optionalEnvironmentString(z.string().trim().min(16)),
    UPLOADS_ENABLED: booleanFromEnvironment.default(false),
    MAX_UPLOAD_BYTES: boundedInteger(
      1,
      MAX_PRIVATE_UPLOAD_BYTES,
      MAX_PRIVATE_UPLOAD_BYTES,
    ),
    OBSERVABILITY_ENABLED: booleanFromEnvironment.default(false),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  })
  .superRefine((environment, context) => {
    const hasSupabaseUrl = Boolean(environment.NEXT_PUBLIC_SUPABASE_URL);
    const hasPublishableKey = Boolean(
      environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    );
    if (hasSupabaseUrl !== hasPublishableKey) {
      context.addIssue({
        code: "custom",
        path: [
          hasSupabaseUrl
            ? "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
            : "NEXT_PUBLIC_SUPABASE_URL",
        ],
        message:
          "The Supabase project URL and publishable key must be configured together.",
      });
    }

    if (environment.SUPABASE_SECRET_KEY && !hasSupabaseUrl) {
      context.addIssue({
        code: "custom",
        path: ["NEXT_PUBLIC_SUPABASE_URL"],
        message: "A Supabase secret key requires the matching project URL.",
      });
    }

    if (
      environment.UPLOADS_ENABLED &&
      (!hasSupabaseUrl || !hasPublishableKey)
    ) {
      context.addIssue({
        code: "custom",
        path: ["UPLOADS_ENABLED"],
        message: "Uploads require complete public Supabase configuration.",
      });
    }

    if (
      environment.GOOGLE_OAUTH_ENABLED &&
      (!hasSupabaseUrl || !hasPublishableKey)
    ) {
      context.addIssue({
        code: "custom",
        path: ["GOOGLE_OAUTH_ENABLED"],
        message:
          "Google OAuth requires complete public Supabase configuration.",
      });
    }

    if (
      environment.SOURCE_REFRESH_ENABLED &&
      (!hasSupabaseUrl ||
        !environment.SUPABASE_SECRET_KEY ||
        !environment.INTERNAL_JOB_SECRET)
    ) {
      context.addIssue({
        code: "custom",
        path: ["SOURCE_REFRESH_ENABLED"],
        message:
          "Source refresh requires the project URL and both server-only worker secrets.",
      });
    }

    const aiTasks = new Set(
      environment.AI_ALLOWED_TASKS.split(",")
        .map((task) => task.trim())
        .filter(Boolean),
    );
    const allowedAiTasks = new Set([
      "classify",
      "extract",
      "answer",
      "roadmap",
      "embedding",
      "rerank",
    ]);
    if ([...aiTasks].some((task) => !allowedAiTasks.has(task))) {
      context.addIssue({
        code: "custom",
        path: ["AI_ALLOWED_TASKS"],
        message: "AI task allowlist contains an unsupported task.",
      });
    }
    const aiFallbackProviders = environment.AI_FALLBACK_PROVIDERS.split(",")
      .map((provider) => provider.trim())
      .filter(Boolean);
    if (
      aiFallbackProviders.some(
        (provider) => !["nvidia", "groq"].includes(provider),
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["AI_FALLBACK_PROVIDERS"],
        message: "AI fallbacks are limited to NVIDIA and Groq.",
      });
    }
    if (
      environment.NVIDIA_ENABLED &&
      (!environment.NVIDIA_API_KEY ||
        !environment.NVIDIA_BASE_URL ||
        !environment.NVIDIA_PRIMARY_MODEL ||
        !environment.NVIDIA_INPUT_USD_PER_MILLION ||
        !environment.NVIDIA_OUTPUT_USD_PER_MILLION)
    ) {
      context.addIssue({
        code: "custom",
        path: ["NVIDIA_API_KEY"],
        message:
          "Enabled NVIDIA routing requires a key, pinned base URL, and evaluated model.",
      });
    }
    if (
      environment.GROQ_ENABLED &&
      (!environment.GROQ_API_KEY ||
        !environment.GROQ_BASE_URL ||
        !environment.GROQ_PRIMARY_MODEL)
    ) {
      context.addIssue({
        code: "custom",
        path: ["GROQ_API_KEY"],
        message:
          "Enabled Groq routing requires a key, pinned base URL, and evaluated model.",
      });
    }
    if (
      environment.AI_ENABLED &&
      !environment.NVIDIA_ENABLED &&
      !environment.GROQ_ENABLED
    ) {
      context.addIssue({
        code: "custom",
        path: ["AI_ENABLED"],
        message: "AI requires at least one explicitly enabled provider.",
      });
    }
    if (environment.AI_ENABLED && !environment.AI_DAILY_BUDGET_USD) {
      context.addIssue({
        code: "custom",
        path: ["AI_DAILY_BUDGET_USD"],
        message: "Enabled AI requires an explicit daily USD spending ceiling.",
      });
    }
    if (
      environment.AI_ENABLED &&
      ((environment.AI_PRIMARY_PROVIDER === "nvidia" &&
        !environment.NVIDIA_ENABLED) ||
        (environment.AI_PRIMARY_PROVIDER === "groq" &&
          !environment.GROQ_ENABLED))
    ) {
      context.addIssue({
        code: "custom",
        path: ["AI_PRIMARY_PROVIDER"],
        message: "The primary AI provider must be explicitly enabled.",
      });
    }
    if (
      environment.RAG_ENABLED &&
      (!environment.AI_ENABLED ||
        !environment.NVIDIA_API_KEY ||
        !environment.NVIDIA_BASE_URL ||
        !environment.NVIDIA_EMBEDDING_MODEL ||
        !environment.NEXT_PUBLIC_SUPABASE_URL ||
        !environment.SUPABASE_SECRET_KEY)
    ) {
      context.addIssue({
        code: "custom",
        path: ["RAG_ENABLED"],
        message:
          "RAG requires AI, NVIDIA embeddings, and complete server-side Supabase configuration.",
      });
    }
    if (environment.RAG_RERANK_TOP_K > environment.RAG_TOP_K) {
      context.addIssue({
        code: "custom",
        path: ["RAG_RERANK_TOP_K"],
        message: "RAG rerank count cannot exceed retrieval count.",
      });
    }

    const razorpayFields = [
      environment.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      environment.RAZORPAY_KEY_SECRET,
      environment.RAZORPAY_WEBHOOK_SECRET,
      environment.RAZORPAY_PREVIOUS_WEBHOOK_SECRET,
      environment.RAZORPAY_WEEKLY_PLAN_ID,
      environment.RAZORPAY_MONTHLY_PLAN_ID,
      environment.RAZORPAY_WEEKLY_TOTAL_COUNT,
      environment.RAZORPAY_MONTHLY_TOTAL_COUNT,
    ];
    if (
      razorpayFields.some((value) => value !== undefined) ||
      environment.RAZORPAY_MODE === "live" ||
      environment.BILLING_RECONCILIATION_ENABLED
    ) {
      const required = [
        [
          "NEXT_PUBLIC_RAZORPAY_KEY_ID",
          environment.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        ],
        ["RAZORPAY_KEY_SECRET", environment.RAZORPAY_KEY_SECRET],
        ["RAZORPAY_WEBHOOK_SECRET", environment.RAZORPAY_WEBHOOK_SECRET],
        ["RAZORPAY_WEEKLY_PLAN_ID", environment.RAZORPAY_WEEKLY_PLAN_ID],
        ["RAZORPAY_MONTHLY_PLAN_ID", environment.RAZORPAY_MONTHLY_PLAN_ID],
        [
          "RAZORPAY_WEEKLY_TOTAL_COUNT",
          environment.RAZORPAY_WEEKLY_TOTAL_COUNT,
        ],
        [
          "RAZORPAY_MONTHLY_TOTAL_COUNT",
          environment.RAZORPAY_MONTHLY_TOTAL_COUNT,
        ],
        ["NEXT_PUBLIC_SUPABASE_URL", environment.NEXT_PUBLIC_SUPABASE_URL],
        [
          "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
          environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        ],
        ["SUPABASE_SECRET_KEY", environment.SUPABASE_SECRET_KEY],
      ] as const;
      for (const [key, value] of required) {
        if (value === undefined) {
          context.addIssue({
            code: "custom",
            path: [key],
            message: "Complete Razorpay billing configuration is required.",
          });
        }
      }

      const expectedPrefix = `rzp_${environment.RAZORPAY_MODE}_`;
      if (
        environment.NEXT_PUBLIC_RAZORPAY_KEY_ID &&
        !environment.NEXT_PUBLIC_RAZORPAY_KEY_ID.startsWith(expectedPrefix)
      ) {
        context.addIssue({
          code: "custom",
          path: ["NEXT_PUBLIC_RAZORPAY_KEY_ID"],
          message: "Razorpay key mode does not match RAZORPAY_MODE.",
        });
      }
      if (environment.APP_DEFAULT_CURRENCY.toUpperCase() !== "INR") {
        context.addIssue({
          code: "custom",
          path: ["APP_DEFAULT_CURRENCY"],
          message: "Launch Razorpay subscriptions must use INR.",
        });
      }
      if (
        environment.RAZORPAY_KEY_SECRET &&
        environment.RAZORPAY_WEBHOOK_SECRET &&
        environment.RAZORPAY_KEY_SECRET === environment.RAZORPAY_WEBHOOK_SECRET
      ) {
        context.addIssue({
          code: "custom",
          path: ["RAZORPAY_WEBHOOK_SECRET"],
          message: "Use a distinct Razorpay webhook signing secret.",
        });
      }
      if (
        environment.RAZORPAY_PREVIOUS_WEBHOOK_SECRET &&
        (environment.RAZORPAY_PREVIOUS_WEBHOOK_SECRET ===
          environment.RAZORPAY_WEBHOOK_SECRET ||
          environment.RAZORPAY_PREVIOUS_WEBHOOK_SECRET ===
            environment.RAZORPAY_KEY_SECRET)
      ) {
        context.addIssue({
          code: "custom",
          path: ["RAZORPAY_PREVIOUS_WEBHOOK_SECRET"],
          message: "The previous webhook secret must be distinct.",
        });
      }
    }
  });

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;

const forbiddenPublicFragments = [
  "SECRET",
  "SERVICE_ROLE",
  "PRIVATE_KEY",
  "DB_URL",
  "ENCRYPTION_KEY",
  "INTERNAL_JOB",
  "COUPON_MATCHING",
] as const;

export function assertNoPublicServerSecrets(
  input: Record<string, string | undefined>,
): void {
  const unsafeKey = Object.keys(input).find(
    (key) =>
      key.startsWith("NEXT_PUBLIC_") &&
      forbiddenPublicFragments.some((fragment) => key.includes(fragment)) &&
      Boolean(input[key]),
  );

  if (unsafeKey) {
    throw new Error(`Unsafe public environment variable name: ${unsafeKey}`);
  }

  const publicValues = new Set(
    Object.entries(input)
      .filter(
        ([key, value]) => key.startsWith("NEXT_PUBLIC_") && Boolean(value),
      )
      .map(([, value]) => value),
  );

  const duplicatedSecret = Object.entries(input).find(
    ([key, value]) =>
      !key.startsWith("NEXT_PUBLIC_") &&
      forbiddenPublicFragments.some((fragment) => key.includes(fragment)) &&
      Boolean(value) &&
      publicValues.has(value),
  );

  if (duplicatedSecret) {
    throw new Error(
      `Server secret is duplicated in a public environment variable: ${duplicatedSecret[0]}`,
    );
  }
}

export type ServerEnvironmentInspection =
  | { success: true; environment: ServerEnvironment; issues: [] }
  | { success: false; issues: SafeConfigurationIssue[] };

export function inspectServerEnvironment(
  input: Record<string, string | undefined>,
): ServerEnvironmentInspection {
  try {
    assertNoPublicServerSecrets(input);
  } catch {
    return {
      success: false,
      issues: [
        {
          key: "public_environment_boundary",
          reason:
            "A server-only value is exposed through public configuration.",
        },
      ],
    };
  }

  const result = serverEnvironmentSchema.safeParse(input);
  if (result.success) {
    return { success: true, environment: result.data, issues: [] };
  }
  return {
    success: false,
    issues: result.error.issues.map((issue) => ({
      key: issue.path.join(".") || "environment",
      reason: issue.code === "custom" ? issue.message : "Invalid value.",
    })),
  };
}

export function parseServerEnvironment(
  input: Record<string, string | undefined>,
): ServerEnvironment {
  assertNoPublicServerSecrets(input);
  return serverEnvironmentSchema.parse(input);
}
