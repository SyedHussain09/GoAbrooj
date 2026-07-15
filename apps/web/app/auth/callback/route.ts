import { NextResponse } from "next/server";

import { classifyAuthFailure } from "@/lib/supabase/auth-errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next");
  const safeNext =
    next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\")
      ? next
      : "/app";
  const client = await createServerSupabaseClient();
  if (!code || !client) {
    return NextResponse.redirect(
      new URL("/auth/sign-in?error=verification", requestUrl.origin),
    );
  }
  try {
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error)
      return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
    const failure = classifyAuthFailure(error);
    const reason =
      failure === "unavailable" || failure === "rate_limited"
        ? "service"
        : "verification";
    return NextResponse.redirect(
      new URL(`/auth/sign-in?error=${reason}`, requestUrl.origin),
    );
  } catch {
    return NextResponse.redirect(
      new URL("/auth/sign-in?error=service", requestUrl.origin),
    );
  }
}
