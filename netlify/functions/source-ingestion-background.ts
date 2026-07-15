import type { Config } from "@netlify/functions";
import { createClient } from "@supabase/supabase-js";
import {
  redactForLog,
  secureFetchApprovedResource,
  timingSafeTextEqual,
} from "@goabrooj/security";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function sourceIngestionBackground(request: Request) {
  const expectedSecret = process.env.INTERNAL_JOB_SECRET;
  const providedSecret = request.headers.get("x-goabrooj-internal") ?? "";
  if (!expectedSecret || !timingSafeTextEqual(providedSecret, expectedSecret)) {
    return new Response(null, { status: 401 });
  }

  const payload = (await request.json().catch(() => null)) as {
    jobId?: unknown;
  } | null;
  if (
    !payload ||
    typeof payload.jobId !== "string" ||
    !uuidPattern.test(payload.jobId)
  ) {
    return new Response(null, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) return new Response(null, { status: 503 });

  const supabase = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const leaseOwner = `netlify:${crypto.randomUUID()}`;
  const { data: claimed, error: claimError } = await supabase.rpc(
    "claim_ingestion_job",
    {
      p_job_id: payload.jobId,
      p_lease_owner: leaseOwner,
      p_lease_seconds: 600,
    },
  );
  if (claimError || !claimed)
    return new Response(null, { status: claimError ? 500 : 202 });

  try {
    const { data: job, error: jobError } = await supabase
      .from("ingestion_jobs")
      .update({ status: "running" })
      .select("source_id, attempt_count")
      .eq("id", payload.jobId)
      .eq("lease_owner", leaseOwner)
      .single();
    if (jobError || !job)
      throw new Error("Leased job could not be fenced and loaded.");

    const { data: source, error: sourceError } = await supabase
      .from("sources")
      .select("id, canonical_url, status, collection_mode")
      .eq("id", job.source_id)
      .single();
    if (sourceError || !source)
      throw new Error("Approved source could not be loaded.");
    if (
      source.status !== "approved" ||
      source.collection_mode !== "approved_fetch"
    ) {
      throw new Error("Source is not approved for bounded fetching.");
    }

    const { data: domains, error: domainError } = await supabase
      .from("source_domains")
      .select("hostname")
      .eq("source_id", source.id)
      .eq("active", true);
    if (domainError || !domains?.length)
      throw new Error("Source has no active approved domain.");

    const result = await secureFetchApprovedResource(source.canonical_url, {
      allowedHosts: new Set(domains.map((domain) => domain.hostname)),
      timeoutMs: Math.min(
        Math.max(Number(process.env.SOURCE_FETCH_TIMEOUT_MS ?? 12_000), 1_000),
        25_000,
      ),
      maxBytes: Math.min(
        Math.max(
          Number(process.env.SOURCE_MAX_RESPONSE_BYTES ?? 2_000_000),
          1_024,
        ),
        5_000_000,
      ),
      maxRedirects: 3,
    });

    const { error: versionError } = await supabase
      .from("source_versions")
      .upsert(
        {
          source_id: source.id,
          canonical_url: result.finalUrl,
          content_hash: result.contentHash,
          fetched_at: new Date().toISOString(),
          parser_version: "bounded-fetch-v1",
          redirect_history: result.redirectHistory,
          freshness: "current",
          immutable_metadata: {
            contentType: result.contentType,
            byteLength: result.bytes.byteLength,
            etag: result.etag,
            lastModified: result.lastModified,
          },
        },
        { onConflict: "source_id,content_hash", ignoreDuplicates: true },
      );
    if (versionError) throw new Error("Source version could not be recorded.");

    const { data: sourceVersion, error: sourceVersionError } = await supabase
      .from("source_versions")
      .select("id")
      .eq("source_id", source.id)
      .eq("content_hash", result.contentHash)
      .single();
    if (sourceVersionError || !sourceVersion) {
      throw new Error("Recorded source version could not be resolved.");
    }

    const snapshotPath = `${source.id}/${result.contentHash.slice(0, 2)}/${result.contentHash}`;
    const { error: snapshotError } = await supabase.storage
      .from("source-snapshots")
      .upload(snapshotPath, result.bytes, {
        contentType: result.contentType,
        cacheControl: "0",
        upsert: true,
      });
    if (snapshotError)
      throw new Error("Immutable source snapshot could not be stored.");

    const { data: artifact, error: artifactError } = await supabase
      .from("source_artifacts")
      .upsert(
        {
          source_version_id: sourceVersion.id,
          ingestion_job_id: payload.jobId,
          storage_path: snapshotPath,
          content_type: result.contentType,
          byte_length: result.bytes.byteLength,
          content_hash: result.contentHash,
          malware_scan_status: "not_applicable",
        },
        { onConflict: "storage_path" },
      )
      .select("id")
      .single();
    if (artifactError || !artifact) {
      throw new Error("Source artifact lineage could not be recorded.");
    }

    const { error: qualityError } = await supabase
      .from("data_quality_results")
      .upsert(
        [
          {
            ingestion_job_id: payload.jobId,
            source_version_id: sourceVersion.id,
            check_name: "bounded_content_type",
            check_version: "v1",
            status: "passed",
            observed_value: { contentType: result.contentType },
          },
          {
            ingestion_job_id: payload.jobId,
            source_version_id: sourceVersion.id,
            check_name: "bounded_content_length",
            check_version: "v1",
            status: "passed",
            observed_value: { byteLength: result.bytes.byteLength },
          },
        ],
        { onConflict: "ingestion_job_id,check_name,check_version" },
      );
    if (qualityError)
      throw new Error("Source quality checks could not be recorded.");

    const { error: lineageError } = await supabase.from("lineage_edges").upsert(
      {
        parent_type: "source_version",
        parent_id: sourceVersion.id,
        child_type: "artifact",
        child_id: artifact.id,
        relationship: "materialized_as",
      },
      { onConflict: "parent_type,parent_id,child_type,child_id,relationship" },
    );
    if (lineageError) throw new Error("Source lineage could not be recorded.");

    await supabase.from("ingestion_job_steps").upsert({
      job_id: payload.jobId,
      step_name: "bounded_fetch",
      status: "succeeded",
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
      metadata: {
        contentHash: result.contentHash,
        byteLength: result.bytes.byteLength,
      },
    });
    const { data: completedJob, error: completionError } = await supabase
      .from("ingestion_jobs")
      .update({
        status: "succeeded",
        lease_owner: null,
        lease_expires_at: null,
      })
      .eq("id", payload.jobId)
      .eq("lease_owner", leaseOwner)
      .select("id")
      .single();
    if (completionError || !completedJob) {
      throw new Error("Job lease was lost before completion.");
    }
    return new Response(null, { status: 202 });
  } catch (error) {
    const redacted = redactForLog(
      error instanceof Error ? error.message : error,
    );
    await supabase.from("ingestion_errors").insert({
      job_id: payload.jobId,
      error_category: "bounded_ingestion",
      redacted_message: String(redacted).slice(0, 500),
      retryable: true,
    });
    await supabase
      .from("ingestion_jobs")
      .update({
        status: "failed",
        lease_owner: null,
        lease_expires_at: null,
        available_at: new Date(Date.now() + 60_000).toISOString(),
      })
      .eq("id", payload.jobId)
      .eq("lease_owner", leaseOwner);
    console.error(
      JSON.stringify({
        event: "source_ingestion_failed",
        jobId: payload.jobId,
        error: redacted,
      }),
    );
    throw error;
  }
}

export const config: Config = { background: true };
