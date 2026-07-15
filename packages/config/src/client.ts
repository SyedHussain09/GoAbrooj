import { z } from "zod";

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalEnvironmentString = (schema: z.ZodType<string>) =>
  z.preprocess(emptyToUndefined, schema.optional());

function isLoopback(hostname: string): boolean {
  return (
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1"
  );
}

function isPlaceholder(value: string): boolean {
  const normalized = value.toLowerCase();
  return (
    normalized.includes("your-") ||
    normalized.includes("your_") ||
    normalized.includes("changeme") ||
    normalized.includes("replace-me") ||
    normalized.includes("<") ||
    normalized.includes(">")
  );
}

export const publicUrlSchema = z.url().superRefine((value, context) => {
  const url = new URL(value);
  if (
    url.protocol !== "https:" &&
    !(url.protocol === "http:" && isLoopback(url.hostname))
  ) {
    context.addIssue({
      code: "custom",
      message:
        "Public URLs must use HTTPS except on loopback development hosts.",
    });
  }
  if (url.username || url.password) {
    context.addIssue({
      code: "custom",
      message: "Public URLs cannot contain credentials.",
    });
  }
});

export const supabaseProjectUrlSchema = publicUrlSchema.superRefine(
  (value, context) => {
    const url = new URL(value);
    if (url.pathname !== "/" || url.search || url.hash) {
      context.addIssue({
        code: "custom",
        message:
          "The Supabase project URL must be an origin without a path, query, or fragment.",
      });
    }
    if (isPlaceholder(value)) {
      context.addIssue({
        code: "custom",
        message: "Placeholder Supabase project URLs are not accepted.",
      });
    }
  },
);

const jwtLikeKey = /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const publishableKey = /^sb_publishable_[A-Za-z0-9_-]{16,}$/;

export const supabasePublishableKeySchema = z
  .string()
  .trim()
  .superRefine((value, context) => {
    if (
      isPlaceholder(value) ||
      (!publishableKey.test(value) && !jwtLikeKey.test(value))
    ) {
      context.addIssue({
        code: "custom",
        message: "Use a Supabase publishable key or a local legacy anon JWT.",
      });
    }
  });

export const clientEnvironmentSchema = z
  .object({
    NEXT_PUBLIC_APP_NAME: z.string().trim().min(1).max(80).default("GoAbrooj"),
    NEXT_PUBLIC_APP_URL: publicUrlSchema.default("https://goabrooj.in"),
    NEXT_PUBLIC_SUPABASE_URL: optionalEnvironmentString(
      supabaseProjectUrlSchema,
    ),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: optionalEnvironmentString(
      supabasePublishableKeySchema,
    ),
    NEXT_PUBLIC_RAZORPAY_KEY_ID: optionalEnvironmentString(
      z.string().trim().min(1),
    ),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: optionalEnvironmentString(
      z.string().trim().min(1),
    ),
    NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: optionalEnvironmentString(
      z.string().trim().min(10).max(200),
    ),
  })
  .superRefine((environment, context) => {
    const hasUrl = Boolean(environment.NEXT_PUBLIC_SUPABASE_URL);
    const hasKey = Boolean(environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    if (hasUrl !== hasKey) {
      context.addIssue({
        code: "custom",
        path: [
          hasUrl
            ? "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
            : "NEXT_PUBLIC_SUPABASE_URL",
        ],
        message:
          "The Supabase project URL and publishable key must be configured together.",
      });
    }
  });

export type ClientEnvironment = z.infer<typeof clientEnvironmentSchema>;

export interface SafeConfigurationIssue {
  key: string;
  reason: string;
}

export type ClientEnvironmentInspection =
  | { success: true; environment: ClientEnvironment; issues: [] }
  | { success: false; issues: SafeConfigurationIssue[] };

function safeIssues(error: z.ZodError): SafeConfigurationIssue[] {
  return error.issues.map((issue) => ({
    key: issue.path.join(".") || "environment",
    reason: issue.code === "custom" ? issue.message : "Invalid value.",
  }));
}

export function inspectClientEnvironment(
  input: Record<string, string | undefined>,
): ClientEnvironmentInspection {
  const result = clientEnvironmentSchema.safeParse({
    NEXT_PUBLIC_APP_NAME: input.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_APP_URL: input.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: input.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      input.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_RAZORPAY_KEY_ID: input.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: input.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION:
      input.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  });
  return result.success
    ? { success: true, environment: result.data, issues: [] }
    : { success: false, issues: safeIssues(result.error) };
}

export function parseClientEnvironment(
  input: Record<string, string | undefined>,
): ClientEnvironment {
  return clientEnvironmentSchema.parse(input);
}

export function hasSupabasePublicConfiguration(
  environment: ClientEnvironment,
): boolean {
  return Boolean(
    environment.NEXT_PUBLIC_SUPABASE_URL &&
    environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
