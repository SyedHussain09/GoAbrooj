import { NextResponse } from "next/server";

import { probeSupabaseReadiness } from "@/lib/health/supabase-readiness";
import { inspectCurrentServerEnvironment } from "@/lib/server-environment";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const readyRequested = new URL(request.url).searchParams.get("ready") === "1";
  const inspection = inspectCurrentServerEnvironment();
  const supabaseConfigured =
    inspection.success &&
    Boolean(
      inspection.environment.NEXT_PUBLIC_SUPABASE_URL &&
      inspection.environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    );

  const supabase =
    readyRequested && supabaseConfigured && inspection.success
      ? await probeSupabaseReadiness({
          url: inspection.environment.NEXT_PUBLIC_SUPABASE_URL!,
          publishableKey:
            inspection.environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
          timeoutMs: inspection.environment.SUPABASE_HEALTH_TIMEOUT_MS,
        })
      : {
          status: supabaseConfigured ? "configured_not_probed" : "unconfigured",
        };

  const ready =
    readyRequested && inspection.success && supabase.status === "reachable";
  const configurationStatus = inspection.success ? "valid" : "invalid";
  const integrationStatus = inspection.success
    ? {
        ai: inspection.environment.AI_ENABLED
          ? "configured_not_probed"
          : "disabled",
        rag: inspection.environment.RAG_ENABLED
          ? "configured_not_exercised"
          : "disabled",
        uploads: inspection.environment.UPLOADS_ENABLED
          ? ready
            ? "configured_not_exercised"
            : "blocked"
          : "disabled",
      }
    : { ai: "blocked", rag: "blocked", uploads: "blocked" };

  return NextResponse.json(
    {
      status: readyRequested ? (ready ? "ready" : "not_ready") : "alive",
      service: "goabrooj-web",
      checks: {
        application: "reachable",
        configuration: configurationStatus,
        supabase,
        ...integrationStatus,
      },
      ...(inspection.success
        ? {}
        : {
            configurationIssueKeys: inspection.issues.map((issue) => issue.key),
          }),
      timestamp: new Date().toISOString(),
    },
    {
      status: readyRequested && !ready ? 503 : 200,
      headers: {
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    },
  );
}
