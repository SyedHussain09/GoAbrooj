import {
  hasSupabasePublicConfiguration,
  inspectClientEnvironment,
  parseClientEnvironment,
} from "@goabrooj/config/client";

const rawPublicEnvironment = {
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_RAZORPAY_KEY_ID: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION:
    process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
};

export const publicEnvironmentInspection =
  inspectClientEnvironment(rawPublicEnvironment);

export const publicEnvironment = publicEnvironmentInspection.success
  ? publicEnvironmentInspection.environment
  : parseClientEnvironment({});

export const publicEnvironmentStatus = !publicEnvironmentInspection.success
  ? ("invalid" as const)
  : hasSupabasePublicConfiguration(publicEnvironmentInspection.environment)
    ? ("configured" as const)
    : ("unconfigured" as const);

export const isSupabaseConfigured = publicEnvironmentStatus === "configured";
