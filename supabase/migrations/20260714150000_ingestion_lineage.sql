begin;

create table public.source_artifacts (
  id uuid primary key default gen_random_uuid(),
  source_version_id uuid not null references public.source_versions(id) on delete cascade,
  ingestion_job_id uuid references public.ingestion_jobs(id) on delete set null,
  storage_bucket text not null default 'source-snapshots' check (storage_bucket = 'source-snapshots'),
  storage_path text not null unique,
  content_type text not null check (content_type in ('text/html','text/plain','application/json','application/pdf')),
  byte_length integer not null check (byte_length between 0 and 5000000),
  content_hash text not null check (content_hash ~ '^[a-f0-9]{64}$'),
  malware_scan_status text not null default 'not_applicable' check (malware_scan_status in ('not_applicable','pending','clean','blocked')),
  created_at timestamptz not null default now(),
  unique (source_version_id, content_hash)
);

create table public.extracted_fact_candidates (
  id uuid primary key default gen_random_uuid(),
  source_version_id uuid not null references public.source_versions(id) on delete cascade,
  ingestion_job_id uuid references public.ingestion_jobs(id) on delete set null,
  jurisdiction_id uuid not null references public.jurisdictions(id),
  normalized_claim text not null check (char_length(normalized_claim) between 3 and 2000),
  structured_value jsonb not null default '{}'::jsonb check (jsonb_typeof(structured_value) = 'object'),
  source_locator jsonb not null default '{}'::jsonb check (jsonb_typeof(source_locator) = 'object'),
  extractor_version text not null,
  extraction_confidence numeric(5,4) not null check (extraction_confidence between 0 and 1),
  risk_level text not null check (risk_level in ('low','high')),
  status text not null default 'pending_review' check (status in ('pending_review','approved','rejected','superseded')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  constraint candidate_review_is_attributed check (
    status = 'pending_review' or (reviewed_by is not null and reviewed_at is not null)
  )
);

create table public.data_quality_results (
  id uuid primary key default gen_random_uuid(),
  ingestion_job_id uuid not null references public.ingestion_jobs(id) on delete cascade,
  source_version_id uuid references public.source_versions(id) on delete cascade,
  check_name text not null,
  check_version text not null,
  status text not null check (status in ('passed','warning','failed')),
  observed_value jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (ingestion_job_id, check_name, check_version)
);

create table public.lineage_edges (
  id uuid primary key default gen_random_uuid(),
  parent_type text not null check (parent_type in ('source','source_version','artifact','fact_candidate','fact','model','recommendation')),
  parent_id text not null,
  child_type text not null check (child_type in ('source_version','artifact','fact_candidate','fact','model','recommendation')),
  child_id text not null,
  relationship text not null,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  unique (parent_type, parent_id, child_type, child_id, relationship)
);

alter table public.review_tasks drop constraint if exists review_tasks_entity_type_check;
alter table public.review_tasks add constraint review_tasks_entity_type_check check (
  entity_type in ('source','source_version','fact_candidate','fact','conflict','country_pack','model')
);

create index source_artifacts_source_version_idx on public.source_artifacts(source_version_id);
create index fact_candidates_review_queue_idx on public.extracted_fact_candidates(status, risk_level, created_at);
create index data_quality_results_job_idx on public.data_quality_results(ingestion_job_id, status);
create index lineage_edges_parent_idx on public.lineage_edges(parent_type, parent_id);
create index lineage_edges_child_idx on public.lineage_edges(child_type, child_id);

alter table public.source_artifacts enable row level security;
alter table public.extracted_fact_candidates enable row level security;
alter table public.data_quality_results enable row level security;
alter table public.lineage_edges enable row level security;

revoke all on public.source_artifacts, public.extracted_fact_candidates, public.data_quality_results, public.lineage_edges from anon, authenticated;
grant select, insert, update, delete on public.extracted_fact_candidates to authenticated;
grant select on public.source_artifacts, public.data_quality_results, public.lineage_edges to authenticated;

create policy reviewers_source_artifacts on public.source_artifacts for select to authenticated
using (public.is_reviewer());
create policy reviewers_fact_candidates on public.extracted_fact_candidates for all to authenticated
using (public.is_reviewer()) with check (public.is_reviewer());
create policy reviewers_data_quality on public.data_quality_results for select to authenticated
using (public.is_reviewer());
create policy reviewers_lineage on public.lineage_edges for select to authenticated
using (public.is_reviewer());

create or replace function public.approve_fact_candidate(
  p_candidate_id uuid,
  p_review_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  reviewer_id uuid := auth.uid();
  candidate public.extracted_fact_candidates%rowtype;
  source_record public.sources%rowtype;
  created_fact_id uuid;
begin
  if reviewer_id is null or not public.is_reviewer() then raise exception 'reviewer role required'; end if;
  if nullif(trim(p_review_notes), '') is null then raise exception 'review notes required'; end if;

  select * into candidate from public.extracted_fact_candidates
  where id = p_candidate_id and status = 'pending_review' for update;
  if not found then raise exception 'pending candidate not found'; end if;

  select s.* into source_record
  from public.source_versions sv
  join public.sources s on s.id = sv.source_id
  where sv.id = candidate.source_version_id
    and sv.freshness = 'current'
    and s.status = 'approved';
  if not found then raise exception 'candidate source is not approved and current'; end if;

  insert into public.facts (
    jurisdiction_id, normalized_claim, structured_value, status, risk_level,
    effective_from, reviewed_at, reviewed_by
  )
  values (
    candidate.jurisdiction_id, candidate.normalized_claim, candidate.structured_value,
    'reviewer_approved', candidate.risk_level, now()::date, now(), reviewer_id
  )
  returning id into created_fact_id;

  insert into public.fact_sources (fact_id, source_version_id, locator)
  values (created_fact_id, candidate.source_version_id, candidate.source_locator::text);

  update public.extracted_fact_candidates
  set status = 'approved', reviewed_by = reviewer_id, reviewed_at = now(), review_notes = trim(p_review_notes)
  where id = candidate.id;

  insert into public.lineage_edges (parent_type, parent_id, child_type, child_id, relationship)
  values ('fact_candidate', candidate.id::text, 'fact', created_fact_id::text, 'reviewer_approved_as');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (reviewer_id, 'approve_fact_candidate', 'fact', created_fact_id, jsonb_build_object('candidate_id', candidate.id));

  return created_fact_id;
end;
$$;

revoke execute on function public.approve_fact_candidate(uuid, text) from public, anon;
grant execute on function public.approve_fact_candidate(uuid, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'source-snapshots',
  'source-snapshots',
  false,
  5000000,
  array['text/html','text/plain','application/json','application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

commit;
