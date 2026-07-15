import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import {
  isSupabaseConfigured,
  publicEnvironment,
  publicEnvironmentStatus,
} from "@/lib/environment";
import { classifyAuthFailure } from "@/lib/supabase/auth-errors";
import { createFetchWithTimeout } from "@/lib/supabase/fetch";

export async function createServerSupabaseClient() {
  if (!isSupabaseConfigured) return null;
  const cookieStore = await cookies();
  return createServerClient(
    publicEnvironment.NEXT_PUBLIC_SUPABASE_URL!,
    publicEnvironment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Components cannot always write cookies. proxy.ts refreshes them.
          }
        },
      },
      global: { fetch: createFetchWithTimeout(8_000) },
    },
  );
}

export type AuthContext =
  | { status: "unconfigured" }
  | { status: "anonymous" }
  | { status: "unavailable"; reason: "configuration" | "connection" }
  | { status: "authenticated"; userId: string; email?: string };

export async function getAuthContext(): Promise<AuthContext> {
  if (publicEnvironmentStatus === "invalid") {
    return { status: "unavailable", reason: "configuration" };
  }
  const client = await createServerSupabaseClient();
  if (!client) return { status: "unconfigured" };
  try {
    const { data, error } = await client.auth.getClaims();
    if (error) {
      return classifyAuthFailure(error) === "unavailable"
        ? { status: "unavailable", reason: "connection" }
        : { status: "anonymous" };
    }
    const claims = data?.claims;
    const subject = claims?.sub;
    if (typeof subject !== "string") return { status: "anonymous" };
    const email = claims?.email;
    return {
      status: "authenticated",
      userId: subject,
      ...(typeof email === "string" ? { email } : {}),
    };
  } catch {
    return { status: "unavailable", reason: "connection" };
  }
}
