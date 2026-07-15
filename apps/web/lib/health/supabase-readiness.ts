import { createFetchWithTimeout } from "@/lib/supabase/fetch";

export type SupabaseReadinessResult =
  | { status: "reachable"; latencyMs: number }
  | {
      status: "unreachable";
      latencyMs: number;
      reason:
        "timeout_or_network" | "authentication_rejected" | "data_api_rejected";
    };

export async function probeSupabaseReadiness(
  configuration: {
    publishableKey: string;
    timeoutMs: number;
    url: string;
  },
  baseFetch: typeof fetch = fetch,
): Promise<SupabaseReadinessResult> {
  const startedAt = performance.now();
  try {
    const endpoint = new URL("/rest/v1/countries", configuration.url);
    endpoint.searchParams.set("select", "code");
    endpoint.searchParams.set("limit", "1");
    const response = await createFetchWithTimeout(
      configuration.timeoutMs,
      baseFetch,
    )(endpoint, {
      cache: "no-store",
      headers: {
        accept: "application/json",
        apikey: configuration.publishableKey,
      },
    });
    const latencyMs = Math.round(performance.now() - startedAt);
    if (response.ok) return { status: "reachable", latencyMs };
    return {
      status: "unreachable",
      latencyMs,
      reason:
        response.status === 401 || response.status === 403
          ? "authentication_rejected"
          : "data_api_rejected",
    };
  } catch {
    return {
      status: "unreachable",
      latencyMs: Math.round(performance.now() - startedAt),
      reason: "timeout_or_network",
    };
  }
}
