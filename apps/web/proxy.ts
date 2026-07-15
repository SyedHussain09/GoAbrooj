import { createServerClient } from "@supabase/ssr";
import { inspectClientEnvironment } from "@goabrooj/config/client";
import { type NextRequest, NextResponse } from "next/server";

import { createFetchWithTimeout } from "@/lib/supabase/fetch";

export async function proxy(request: NextRequest) {
  const inspection = inspectClientEnvironment({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (
    !inspection.success ||
    !inspection.environment.NEXT_PUBLIC_SUPABASE_URL ||
    !inspection.environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    inspection.environment.NEXT_PUBLIC_SUPABASE_URL,
    inspection.environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
      global: { fetch: createFetchWithTimeout(8_000) },
    },
  );

  try {
    await supabase.auth.getClaims();
  } catch {
    // The protected layout reports a safe connection failure. Middleware must
    // not turn a provider outage into an application-wide 500 response.
  }
  return response;
}

export const config = {
  matcher: ["/app/:path*", "/admin/:path*", "/auth/:path*"],
};
