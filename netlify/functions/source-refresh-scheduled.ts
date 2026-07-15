import type { Config } from "@netlify/functions";
import { createClient } from "@supabase/supabase-js";

export default async function sourceRefreshScheduled() {
  if (process.env.SOURCE_REFRESH_ENABLED !== "true") {
    return Response.json({ status: "disabled" });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const internalSecret = process.env.INTERNAL_JOB_SECRET;
  const siteUrl = process.env.URL;
  if (!url || !secretKey || !internalSecret || !siteUrl) {
    return Response.json({ status: "misconfigured" }, { status: 503 });
  }

  const batchSize = Math.min(
    Math.max(Number(process.env.SOURCE_REFRESH_BATCH_SIZE ?? 3), 1),
    10,
  );
  const supabase = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: sources, error } = await supabase
    .from("sources")
    .select("id")
    .eq("status", "approved")
    .eq("collection_mode", "approved_fetch")
    .lte("next_review_at", new Date().toISOString())
    .limit(batchSize);
  if (error) return Response.json({ status: "query_failed" }, { status: 500 });

  const windowKey = new Date().toISOString().slice(0, 13);
  const jobs = (sources ?? []).map((source) => ({
    source_id: source.id,
    idempotency_key: `refresh:${source.id}:${windowKey}`,
    status: "queued",
  }));
  if (jobs.length === 0) return Response.json({ status: "idle", enqueued: 0 });

  const { data: inserted, error: insertError } = await supabase
    .from("ingestion_jobs")
    .upsert(jobs, { onConflict: "idempotency_key", ignoreDuplicates: true })
    .select("id");
  if (insertError)
    return Response.json({ status: "enqueue_failed" }, { status: 500 });

  await Promise.allSettled(
    (inserted ?? []).map((job) =>
      fetch(`${siteUrl}/.netlify/functions/source-ingestion-background`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goabrooj-internal": internalSecret,
        },
        body: JSON.stringify({ jobId: job.id }),
      }),
    ),
  );

  return Response.json({ status: "enqueued", enqueued: inserted?.length ?? 0 });
}

export const config: Config = { schedule: "17 2 * * *" };
