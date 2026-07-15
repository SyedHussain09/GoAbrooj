"use client";

import { createBrowserClient } from "@supabase/ssr";

import { isSupabaseConfigured, publicEnvironment } from "@/lib/environment";
import { createFetchWithTimeout } from "@/lib/supabase/fetch";

export function createClient() {
  if (!isSupabaseConfigured) return null;
  return createBrowserClient(
    publicEnvironment.NEXT_PUBLIC_SUPABASE_URL!,
    publicEnvironment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { global: { fetch: createFetchWithTimeout(8_000) } },
  );
}
