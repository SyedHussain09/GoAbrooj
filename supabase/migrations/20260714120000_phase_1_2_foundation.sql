begin;

create extension if not exists pgcrypto with schema extensions;
create extension if not exists vector with schema extensions;

create type public.app_role as enum ('admin', 'reviewer', 'support', 'billing');
create type public.goal_mode as enum (
  'career-india', 'work-abroad', 'study-abroad', 'career-change', 'skills-to-job',
  'compare-countries', 'improve-resume', 'verify-opportunity', 'learn-skills', 'ai-career-tools'
);
create type public.source_tier as enum ('A', 'B', 'C', 'D', 'E');
create type public.source_status as enum (
  'discovered', 'pending_terms_review', 'pending_security_review', 'pending_content_review',
  'approved', 'approved_link_only', 'warning', 'stale', 'superseded', 'blocked', 'retired'
);
create type public.fact_status as enum (
  'extracted', 'validation_pending', 'reviewer_approved', 'published', 'disputed',
  'stale', 'superseded', 'rejected'
);
create type public.collection_mode as enum ('api', 'licensed_dataset', 'approved_fetch', 'link_only');
create type public.freshness_status as enum ('current', 'review_due', 'stale', 'superseded', 'conflicting');
create type public.review_task_status as enum ('queued', 'in_review', 'approved', 'rejected', 'cancelled');
create type public.job_status as enum ('queued', 'leased', 'running', 'succeeded', 'failed', 'quarantined', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) between 2 and 80),
  citizenship char(2),
  current_country char(2),
  city text check (city is null or char_length(city) <= 80),
  education_level text,
  experience_years numeric(4,1) not null default 0 check (experience_years between 0 and 60),
  current_role_title text check (
    current_role_title is null or char_length(current_role_title) <= 120
  ),
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.user_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('service_processing', 'ai_processing', 'marketing')),
  granted boolean not null,
  policy_version text not null,
  recorded_at timestamptz not null default now(),
  request_id text
);

create table public.age_attestations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  is_18_or_older boolean not null check (is_18_or_older),
  attested_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferred_language text not null default 'en',
  reduced_motion boolean not null default false,
  email_service_messages boolean not null default true,
  email_marketing boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.user_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  skill_name text not null check (char_length(skill_name) between 1 and 80),
  normalized_skill_name text generated always as (lower(trim(skill_name))) stored,
  evidence_status text not null default 'self_reported' check (evidence_status in ('self_reported', 'documented', 'assessed')),
  created_at timestamptz not null default now(),
  unique (user_id, normalized_skill_name)
);

create table public.career_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode public.goal_mode not null,
  target_role text,
  timeline_days integer not null check (timeline_days between 7 and 730),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index one_active_career_goal_per_user on public.career_goals(user_id) where active;

create table public.mobility_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  origin_country char(2) not null,
  destination_country char(2) not null,
  route_type text not null check (route_type in ('work', 'study', 'comparison')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index one_active_mobility_goal_per_user on public.mobility_goals(user_id) where active;

create table public.destination_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  country_code char(2) not null,
  priority smallint not null default 1 check (priority between 1 and 20),
  created_at timestamptz not null default now(),
  primary key (user_id, country_code)
);

create table public.user_constraints (
  user_id uuid primary key references auth.users(id) on delete cascade,
  budget_range text not null check (budget_range in ('minimal', 'moderate', 'flexible', 'unknown')),
  weekly_learning_hours smallint not null check (weekly_learning_hours between 0 and 80),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  updated_at timestamptz not null default now()
);

create table public.countries (
  code char(2) primary key,
  name text not null unique,
  launch_status text not null check (launch_status in ('framework_only', 'in_validation', 'published', 'suspended')),
  publication_gate_score numeric(5,2) not null default 0 check (publication_gate_score between 0 and 100),
  updated_at timestamptz not null default now()
);

create table public.jurisdictions (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references public.countries(code),
  code text not null unique,
  name text not null,
  level text not null check (level in ('country', 'state', 'province', 'emirate', 'free_zone', 'supranational')),
  parent_id uuid references public.jurisdictions(id),
  active boolean not null default true
);

create table public.source_licenses (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  license_url text,
  commercial_reuse boolean,
  derivative_use boolean,
  attribution_required boolean,
  review_notes text not null,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  authority_name text not null,
  title text not null,
  canonical_url text not null unique check (canonical_url ~ '^https://'),
  country_code char(2) not null references public.countries(code),
  jurisdiction_id uuid not null references public.jurisdictions(id),
  tier public.source_tier not null,
  status public.source_status not null default 'discovered',
  collection_mode public.collection_mode not null default 'link_only',
  license_id uuid references public.source_licenses(id),
  source_category text not null,
  internal_review_owner text not null,
  last_checked_at timestamptz,
  next_review_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references auth.users(id),
  constraint source_approval_requires_reviewer check (
    status not in ('approved', 'approved_link_only') or (approved_at is not null and approved_by is not null)
  ),
  constraint source_approval_mode_consistent check (
    status not in ('approved', 'approved_link_only')
    or (status = 'approved_link_only' and collection_mode = 'link_only')
    or (status = 'approved' and collection_mode <> 'link_only')
  )
);

create table public.source_domains (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources(id) on delete cascade,
  hostname text not null,
  allow_subdomains boolean not null default false,
  active boolean not null default true,
  verified_at timestamptz,
  unique (source_id, hostname)
);

create table public.source_versions (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources(id),
  canonical_url text not null check (canonical_url ~ '^https://'),
  content_hash text not null,
  fetched_at timestamptz not null,
  publication_date date,
  effective_from date,
  effective_to date,
  parser_version text not null,
  license_snapshot jsonb not null default '{}'::jsonb,
  redirect_history jsonb not null default '[]'::jsonb,
  freshness public.freshness_status not null default 'current',
  immutable_metadata jsonb not null default '{}'::jsonb,
  unique (source_id, content_hash),
  check (effective_to is null or effective_from is null or effective_to >= effective_from)
);

create table public.facts (
  id uuid primary key default gen_random_uuid(),
  jurisdiction_id uuid not null references public.jurisdictions(id),
  normalized_claim text not null,
  structured_value jsonb,
  risk_level text not null check (risk_level in ('low', 'high')),
  status public.fact_status not null default 'extracted',
  effective_from date,
  effective_to date,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint fact_publication_requires_reviewer check (
    status not in ('reviewer_approved', 'published') or (reviewed_at is not null and reviewed_by is not null)
  )
);

create table public.fact_sources (
  fact_id uuid not null references public.facts(id) on delete cascade,
  source_version_id uuid not null references public.source_versions(id),
  locator text,
  minimal_excerpt text check (minimal_excerpt is null or char_length(minimal_excerpt) <= 2000),
  primary key (fact_id, source_version_id)
);

create table public.fact_conflicts (
  id uuid primary key default gen_random_uuid(),
  left_fact_id uuid not null references public.facts(id),
  right_fact_id uuid not null references public.facts(id),
  status text not null default 'open' check (status in ('open', 'resolved', 'accepted_difference')),
  reviewer_notes text,
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id),
  check (left_fact_id <> right_fact_id)
);

create table public.occupations (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  taxonomy text not null,
  title text not null,
  career_family text not null,
  description text,
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published', 'retired')),
  unique (taxonomy, code)
);

create table public.occupation_skills (
  occupation_id uuid not null references public.occupations(id) on delete cascade,
  skill_name text not null,
  importance numeric(4,3) not null check (importance between 0 and 1),
  source_version_id uuid references public.source_versions(id),
  primary key (occupation_id, skill_name)
);

create table public.recommendation_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid references public.career_goals(id) on delete set null,
  feature_version text not null,
  model_version text not null,
  jurisdiction_code text not null,
  status text not null check (status in ('queued', 'running', 'completed', 'failed', 'insufficient_evidence')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.recommendation_candidates (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.recommendation_runs(id) on delete cascade,
  occupation_id uuid not null references public.occupations(id),
  rank integer check (rank > 0),
  score numeric(5,2) check (score between 0 and 100),
  eligible boolean not null,
  hard_constraint_failures text[] not null default '{}',
  unique (run_id, occupation_id)
);

create table public.recommendation_scores (
  candidate_id uuid not null references public.recommendation_candidates(id) on delete cascade,
  feature_name text not null,
  normalized_value numeric(6,5) not null check (normalized_value between 0 and 1),
  weight numeric(7,5) not null,
  contribution numeric(7,5) not null,
  primary key (candidate_id, feature_name)
);

create table public.recommendation_explanations (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.recommendation_candidates(id) on delete cascade,
  explanation_type text not null,
  explanation text not null,
  sequence integer not null check (sequence >= 0),
  unique (candidate_id, explanation_type, sequence)
);

create table public.recommendation_evidence (
  candidate_id uuid not null references public.recommendation_candidates(id) on delete cascade,
  fact_id uuid not null references public.facts(id),
  purpose text not null,
  primary key (candidate_id, fact_id, purpose)
);

create table public.ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources(id),
  status public.job_status not null default 'queued',
  idempotency_key text not null unique,
  attempt_count smallint not null default 0 check (attempt_count between 0 and 10),
  available_at timestamptz not null default now(),
  lease_owner text,
  lease_expires_at timestamptz,
  checkpoint jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ingestion_job_steps (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.ingestion_jobs(id) on delete cascade,
  step_name text not null,
  status public.job_status not null,
  started_at timestamptz,
  completed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  unique (job_id, step_name)
);

create table public.ingestion_errors (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.ingestion_jobs(id) on delete cascade,
  error_category text not null,
  redacted_message text not null,
  retryable boolean not null,
  created_at timestamptz not null default now()
);

create table public.review_tasks (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('source', 'source_version', 'fact', 'conflict', 'country_pack')),
  entity_id uuid not null,
  status public.review_task_status not null default 'queued',
  risk_level text not null check (risk_level in ('low', 'high')),
  assigned_to uuid references auth.users(id),
  decision_notes text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  request_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index profiles_country_idx on public.profiles(current_country);
create index user_consents_user_time_idx on public.user_consents(user_id, recorded_at desc);
create index sources_country_status_idx on public.sources(country_code, status);
create index sources_jurisdiction_idx on public.sources(jurisdiction_id, tier, status);
create index source_versions_source_time_idx on public.source_versions(source_id, fetched_at desc);
create index facts_jurisdiction_status_idx on public.facts(jurisdiction_id, status, effective_from);
create index facts_claim_fts_idx on public.facts using gin (to_tsvector('english', normalized_claim));
create index recommendation_runs_user_time_idx on public.recommendation_runs(user_id, created_at desc);
create index ingestion_jobs_claim_idx on public.ingestion_jobs(status, available_at, lease_expires_at)
where status in ('queued', 'failed', 'leased', 'running');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger preferences_updated_at before update on public.user_preferences for each row execute function public.set_updated_at();
create trigger career_goals_updated_at before update on public.career_goals for each row execute function public.set_updated_at();
create trigger constraints_updated_at before update on public.user_constraints for each row execute function public.set_updated_at();
create trigger sources_updated_at before update on public.sources for each row execute function public.set_updated_at();
create trigger ingestion_jobs_updated_at before update on public.ingestion_jobs for each row execute function public.set_updated_at();

create or replace function public.has_role(required_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = required_role
  );
$$;

create or replace function public.is_reviewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role('reviewer') or public.has_role('admin');
$$;

create or replace function public.stamp_source_approval()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  reviewer_id uuid;
  entering_approved_state boolean;
begin
  if tg_op = 'INSERT' then
    entering_approved_state := new.status in ('approved', 'approved_link_only');
  else
    entering_approved_state := new.status in ('approved', 'approved_link_only')
      and old.status not in ('approved', 'approved_link_only');
  end if;

  if entering_approved_state then
    reviewer_id := auth.uid();
    if reviewer_id is null or not public.is_reviewer() then
      raise exception 'reviewer authentication required for source approval' using errcode = '42501';
    end if;
    new.approved_by := reviewer_id;
    new.approved_at := now();
  elsif tg_op = 'INSERT' then
    if new.approved_by is not null or new.approved_at is not null then
      raise exception 'source approval metadata requires an approved status' using errcode = '23514';
    end if;
  elsif new.approved_by is distinct from old.approved_by
    or new.approved_at is distinct from old.approved_at then
    raise exception 'source approval metadata is immutable' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger sources_stamp_approval
before insert or update on public.sources
for each row execute function public.stamp_source_approval();

create or replace function public.stamp_fact_review()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  reviewer_id uuid;
  entering_reviewed_state boolean;
begin
  if tg_op = 'INSERT' then
    entering_reviewed_state := new.status in ('reviewer_approved', 'published');
  else
    entering_reviewed_state := new.status in ('reviewer_approved', 'published')
      and old.status not in ('reviewer_approved', 'published');
  end if;

  if entering_reviewed_state then
    reviewer_id := auth.uid();
    if reviewer_id is null or not public.is_reviewer() then
      raise exception 'reviewer authentication required for fact review' using errcode = '42501';
    end if;
    new.reviewed_by := reviewer_id;
    new.reviewed_at := now();
  elsif tg_op = 'INSERT' then
    if new.reviewed_by is not null or new.reviewed_at is not null then
      raise exception 'fact review metadata requires a reviewed status' using errcode = '23514';
    end if;
  elsif new.reviewed_by is distinct from old.reviewed_by
    or new.reviewed_at is distinct from old.reviewed_at then
    raise exception 'fact review metadata is immutable' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger facts_stamp_review
before insert or update on public.facts
for each row execute function public.stamp_fact_review();

create or replace function public.is_fact_publicly_supported(p_fact_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.facts as fact
    join public.fact_sources as fact_source on fact_source.fact_id = fact.id
    join public.source_versions as source_version on source_version.id = fact_source.source_version_id
    join public.sources as source on source.id = source_version.source_id
    where fact.id = p_fact_id
      and fact.status = 'published'
      and source.status = 'approved'
      and source.collection_mode <> 'link_only'
      and source_version.freshness in ('current', 'review_due')
  );
$$;

create or replace function public.is_fact_source_publicly_supported(
  p_fact_id uuid,
  p_source_version_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.facts as fact
    join public.fact_sources as fact_source on fact_source.fact_id = fact.id
    join public.source_versions as source_version on source_version.id = fact_source.source_version_id
    join public.sources as source on source.id = source_version.source_id
    where fact.id = p_fact_id
      and fact_source.source_version_id = p_source_version_id
      and fact.status = 'published'
      and source.status = 'approved'
      and source.collection_mode <> 'link_only'
      and source_version.freshness in ('current', 'review_due')
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.complete_onboarding(
  p_display_name text,
  p_age_confirmed boolean,
  p_goal_mode text,
  p_citizenship text,
  p_current_country text,
  p_city text,
  p_education_level text,
  p_experience_years numeric,
  p_current_role text,
  p_skills text[],
  p_destination_country text,
  p_budget_range text,
  p_timeline_days integer,
  p_weekly_learning_hours integer,
  p_service_consent boolean,
  p_ai_consent boolean
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  current_user_id uuid := auth.uid();
  normalized_mode public.goal_mode;
begin
  if current_user_id is null then raise exception 'authentication required'; end if;
  if p_age_confirmed is not true or p_service_consent is not true then
    raise exception 'required attestations missing';
  end if;
  if p_citizenship is null or p_current_country is null
    or p_citizenship !~ '^[A-Z]{2}$' or p_current_country !~ '^[A-Z]{2}$' then
    raise exception 'invalid country';
  end if;
  normalized_mode := p_goal_mode::public.goal_mode;

  insert into public.profiles (
    id, display_name, citizenship, current_country, city, education_level,
    experience_years, current_role_title, onboarding_complete
  ) values (
    current_user_id, trim(p_display_name), p_citizenship, p_current_country, nullif(trim(p_city), ''),
    p_education_level, p_experience_years, trim(p_current_role), true
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    citizenship = excluded.citizenship,
    current_country = excluded.current_country,
    city = excluded.city,
    education_level = excluded.education_level,
    experience_years = excluded.experience_years,
    current_role_title = excluded.current_role_title,
    onboarding_complete = true;

  insert into public.age_attestations (user_id, is_18_or_older)
  values (current_user_id, true)
  on conflict (user_id) do update set is_18_or_older = true, attested_at = now();

  insert into public.user_consents (user_id, purpose, granted, policy_version)
  values
    (current_user_id, 'service_processing', true, 'prelaunch-2026-07-14'),
    (current_user_id, 'ai_processing', coalesce(p_ai_consent, false), 'prelaunch-2026-07-14');

  delete from public.user_skills where user_id = current_user_id;
  insert into public.user_skills (user_id, skill_name)
  select current_user_id, min(trim(skill))
  from unnest(p_skills) skill
  where char_length(trim(skill)) between 1 and 80
  group by lower(trim(skill));

  update public.career_goals set active = false where user_id = current_user_id and active;
  insert into public.career_goals (user_id, mode, target_role, timeline_days)
  values (current_user_id, normalized_mode, trim(p_current_role), p_timeline_days);

  update public.mobility_goals set active = false where user_id = current_user_id and active;
  delete from public.destination_preferences where user_id = current_user_id;
  if p_destination_country is not null then
    if p_destination_country !~ '^[A-Z]{2}$' then raise exception 'invalid destination country'; end if;
    insert into public.mobility_goals (user_id, origin_country, destination_country, route_type)
    values (
      current_user_id, p_current_country, p_destination_country,
      case when normalized_mode = 'study-abroad' then 'study'
           when normalized_mode = 'compare-countries' then 'comparison' else 'work' end
    );
    insert into public.destination_preferences (user_id, country_code, priority)
    values (current_user_id, p_destination_country, 1);
  end if;

  insert into public.user_constraints (user_id, budget_range, weekly_learning_hours)
  values (current_user_id, p_budget_range, p_weekly_learning_hours)
  on conflict (user_id) do update set
    budget_range = excluded.budget_range,
    weekly_learning_hours = excluded.weekly_learning_hours;
end;
$$;

create or replace function public.claim_ingestion_job(
  p_job_id uuid,
  p_lease_owner text,
  p_lease_seconds integer default 600
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  claimed_count integer;
begin
  if p_lease_owner is null or char_length(btrim(p_lease_owner)) not between 1 and 200 then
    raise exception 'invalid lease owner' using errcode = '22023';
  end if;

  update public.ingestion_jobs as job
  set status = 'leased',
      lease_owner = btrim(p_lease_owner),
      lease_expires_at = now() + make_interval(secs => least(greatest(coalesce(p_lease_seconds, 600), 30), 900)),
      attempt_count = attempt_count + 1
  where job.id = p_job_id
    and job.available_at <= now()
    and job.attempt_count < 10
    and (
      (job.status in ('queued', 'failed') and (job.lease_expires_at is null or job.lease_expires_at < now()))
      or (job.status in ('leased', 'running') and job.lease_expires_at < now())
    )
    and exists (
      select 1
      from public.sources as source
      where source.id = job.source_id
        and source.status = 'approved'
        and source.collection_mode = 'approved_fetch'
    );
  get diagnostics claimed_count = row_count;
  return claimed_count = 1;
end;
$$;

insert into public.countries (code, name, launch_status, publication_gate_score) values
  ('IN', 'India', 'in_validation', 0),
  ('AE', 'United Arab Emirates', 'in_validation', 0)
on conflict (code) do nothing;

insert into public.jurisdictions (id, country_code, code, name, level) values
  ('11000000-0000-4000-8000-000000000001', 'IN', 'IN', 'India', 'country'),
  ('11000000-0000-4000-8000-000000000002', 'AE', 'AE', 'United Arab Emirates', 'country')
on conflict (code) do nothing;

insert into public.source_licenses (id, name, license_url, commercial_reuse, derivative_use, attribution_required, review_notes) values
  ('12000000-0000-4000-8000-000000000001', 'Unconfirmed website terms', null, null, null, null, 'Link-only until terms and authority permission are reviewed by a named human owner.'),
  ('12000000-0000-4000-8000-000000000002', 'MOHRE Open Data Policy', 'https://mohre.gov.ae/en/about-us/policies-and-conditions/open-data-policy', true, true, true, 'Applies only to datasets published in the MOHRE open-data section; ordinary website content is excluded.')
on conflict (name) do nothing;

insert into public.sources (
  id, authority_name, title, canonical_url, country_code, jurisdiction_id, tier, status,
  collection_mode, license_id, source_category, internal_review_owner, last_checked_at, next_review_at
) values
  ('13000000-0000-4000-8000-000000000001', 'National Career Service', 'National Career Service', 'https://www.ncs.gov.in/', 'IN', '11000000-0000-4000-8000-000000000001', 'B', 'pending_content_review', 'link_only', '12000000-0000-4000-8000-000000000001', 'public_employment_service', 'data-governance', '2026-07-14T00:00:00Z', '2026-08-14T00:00:00Z'),
  ('13000000-0000-4000-8000-000000000002', 'Ministry of External Affairs', 'Issues of intending emigrants', 'https://www.mea.gov.in/issues-of-intending-emigrants.htm', 'IN', '11000000-0000-4000-8000-000000000001', 'A', 'pending_content_review', 'link_only', '12000000-0000-4000-8000-000000000001', 'emigration_safety', 'legal-and-data-review', '2026-07-14T00:00:00Z', '2026-08-14T00:00:00Z'),
  ('13000000-0000-4000-8000-000000000003', 'Ministry of Human Resources and Emiratisation', 'MOHRE official portal', 'https://www.mohre.gov.ae/en/', 'AE', '11000000-0000-4000-8000-000000000002', 'A', 'pending_content_review', 'link_only', '12000000-0000-4000-8000-000000000002', 'labour_authority', 'legal-and-data-review', '2026-07-14T00:00:00Z', '2026-08-14T00:00:00Z'),
  ('13000000-0000-4000-8000-000000000004', 'UAE Government', 'Tips to avoid labour and visa fraud', 'https://u.ae/en/information-and-services/visa-and-emirates-id/tips-to-avoid-labour-and-visa-fraud', 'AE', '11000000-0000-4000-8000-000000000002', 'A', 'pending_content_review', 'link_only', '12000000-0000-4000-8000-000000000001', 'fraud_and_complaints', 'legal-and-data-review', '2026-07-14T00:00:00Z', '2026-08-14T00:00:00Z')
on conflict (canonical_url) do nothing;

insert into public.source_domains (source_id, hostname, verified_at) values
  ('13000000-0000-4000-8000-000000000001', 'www.ncs.gov.in', '2026-07-14T00:00:00Z'),
  ('13000000-0000-4000-8000-000000000002', 'www.mea.gov.in', '2026-07-14T00:00:00Z'),
  ('13000000-0000-4000-8000-000000000003', 'www.mohre.gov.ae', '2026-07-14T00:00:00Z'),
  ('13000000-0000-4000-8000-000000000004', 'u.ae', '2026-07-14T00:00:00Z')
on conflict (source_id, hostname) do nothing;

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'profiles','user_roles','user_consents','age_attestations','user_preferences','user_skills',
    'career_goals','mobility_goals','destination_preferences','user_constraints','countries',
    'jurisdictions','source_licenses','sources','source_domains','source_versions','facts','fact_sources',
    'fact_conflicts','occupations','occupation_skills','recommendation_runs','recommendation_candidates',
    'recommendation_scores','recommendation_explanations','recommendation_evidence','ingestion_jobs',
    'ingestion_job_steps','ingestion_errors','review_tasks','audit_logs'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
  end loop;
end $$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant select, insert on public.user_consents to authenticated;
grant select, insert, update on public.age_attestations to authenticated;
grant select, insert, update on public.user_preferences to authenticated;
grant select, insert, update, delete on public.user_skills to authenticated;
grant select, insert, update, delete on public.career_goals to authenticated;
grant select, insert, update, delete on public.mobility_goals to authenticated;
grant select, insert, update, delete on public.destination_preferences to authenticated;
grant select, insert, update on public.user_constraints to authenticated;
grant select on public.countries, public.jurisdictions to anon, authenticated;
grant select on public.sources, public.source_domains, public.source_versions, public.facts, public.fact_sources, public.occupations, public.occupation_skills to anon, authenticated;
grant select on public.recommendation_runs, public.recommendation_candidates, public.recommendation_scores, public.recommendation_explanations, public.recommendation_evidence to authenticated;
grant select, insert, update, delete on public.source_licenses, public.sources, public.source_domains, public.facts, public.fact_sources, public.fact_conflicts, public.review_tasks to authenticated;
grant insert on public.source_versions to authenticated;
grant usage, select on all sequences in schema public to authenticated;

create policy profiles_own_select on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_own_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_own_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy roles_own_select on public.user_roles for select to authenticated using (user_id = (select auth.uid()));
create policy consents_own_select on public.user_consents for select to authenticated using (user_id = (select auth.uid()));
create policy consents_own_insert on public.user_consents for insert to authenticated with check (user_id = (select auth.uid()));
create policy age_own_select on public.age_attestations for select to authenticated using (user_id = (select auth.uid()));
create policy age_own_insert on public.age_attestations for insert to authenticated with check (user_id = (select auth.uid()));
create policy age_own_update on public.age_attestations for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy preferences_own_all on public.user_preferences for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy skills_own_all on public.user_skills for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy career_goals_own_all on public.career_goals for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy mobility_goals_own_all on public.mobility_goals for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy destinations_own_all on public.destination_preferences for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy constraints_own_all on public.user_constraints for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy countries_public_read on public.countries for select to anon, authenticated using (true);
create policy jurisdictions_public_read on public.jurisdictions for select to anon, authenticated using (active);
create policy sources_public_approved_read on public.sources for select to anon, authenticated using (status in ('approved', 'approved_link_only'));
create policy source_domains_public_approved_read on public.source_domains for select to anon, authenticated using (
  active and exists (select 1 from public.sources s where s.id = source_id and s.status in ('approved','approved_link_only'))
);
create policy source_versions_public_approved_read on public.source_versions for select to anon, authenticated using (
  exists (select 1 from public.sources s where s.id = source_id and s.status = 'approved')
);
create policy facts_public_published_read on public.facts for select to anon, authenticated using (
  public.is_fact_publicly_supported(id)
);
create policy fact_sources_public_published_read on public.fact_sources for select to anon, authenticated using (
  public.is_fact_source_publicly_supported(fact_id, source_version_id)
);
create policy occupations_public_published_read on public.occupations for select to anon, authenticated using (publication_status = 'published');
create policy occupation_skills_public_published_read on public.occupation_skills for select to anon, authenticated using (
  exists (select 1 from public.occupations o where o.id = occupation_id and o.publication_status = 'published')
);

create policy recommendation_runs_own_read on public.recommendation_runs for select to authenticated using (user_id = (select auth.uid()));
create policy recommendation_candidates_own_read on public.recommendation_candidates for select to authenticated using (
  exists (select 1 from public.recommendation_runs r where r.id = run_id and r.user_id = (select auth.uid()))
);
create policy recommendation_scores_own_read on public.recommendation_scores for select to authenticated using (
  exists (select 1 from public.recommendation_candidates c join public.recommendation_runs r on r.id = c.run_id where c.id = candidate_id and r.user_id = (select auth.uid()))
);
create policy recommendation_explanations_own_read on public.recommendation_explanations for select to authenticated using (
  exists (select 1 from public.recommendation_candidates c join public.recommendation_runs r on r.id = c.run_id where c.id = candidate_id and r.user_id = (select auth.uid()))
);
create policy recommendation_evidence_own_read on public.recommendation_evidence for select to authenticated using (
  exists (select 1 from public.recommendation_candidates c join public.recommendation_runs r on r.id = c.run_id where c.id = candidate_id and r.user_id = (select auth.uid()))
);

create policy reviewers_source_licenses on public.source_licenses for all to authenticated using (public.is_reviewer()) with check (public.is_reviewer());
create policy reviewers_sources on public.sources for all to authenticated using (public.is_reviewer()) with check (public.is_reviewer());
create policy reviewers_source_domains on public.source_domains for all to authenticated using (public.is_reviewer()) with check (public.is_reviewer());
create policy reviewers_source_versions_read on public.source_versions for select to authenticated using (public.is_reviewer());
create policy reviewers_source_versions_insert on public.source_versions for insert to authenticated with check (public.is_reviewer());
create policy reviewers_facts on public.facts for all to authenticated using (public.is_reviewer()) with check (public.is_reviewer());
create policy reviewers_fact_sources on public.fact_sources for all to authenticated using (public.is_reviewer()) with check (public.is_reviewer());
create policy reviewers_conflicts on public.fact_conflicts for all to authenticated using (public.is_reviewer()) with check (public.is_reviewer());
create policy reviewers_review_tasks on public.review_tasks for all to authenticated using (public.is_reviewer()) with check (public.is_reviewer());

revoke execute on function public.complete_onboarding(text, boolean, text, text, text, text, text, numeric, text, text[], text, text, integer, integer, boolean, boolean) from public, anon;
grant execute on function public.complete_onboarding(text, boolean, text, text, text, text, text, numeric, text, text[], text, text, integer, integer, boolean, boolean) to authenticated;
revoke execute on function public.has_role(public.app_role) from public, anon, authenticated;
revoke execute on function public.is_reviewer() from public, anon, authenticated;
grant execute on function public.is_reviewer() to authenticated;
revoke execute on function public.stamp_source_approval() from public, anon, authenticated;
revoke execute on function public.stamp_fact_review() from public, anon, authenticated;
revoke execute on function public.is_fact_publicly_supported(uuid) from public, anon, authenticated;
grant execute on function public.is_fact_publicly_supported(uuid) to anon, authenticated;
revoke execute on function public.is_fact_source_publicly_supported(uuid, uuid) from public, anon, authenticated;
grant execute on function public.is_fact_source_publicly_supported(uuid, uuid) to anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.claim_ingestion_job(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.claim_ingestion_job(uuid, text, integer) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('user-documents-quarantine', 'user-documents-quarantine', false, 10485760, array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/png','image/jpeg']),
  ('user-documents-approved', 'user-documents-approved', false, 10485760, array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/png','image/jpeg']),
  ('generated-pdfs', 'generated-pdfs', false, 15728640, array['application/pdf']),
  ('generated-resumes', 'generated-resumes', false, 15728640, array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('private-exports', 'private-exports', false, 52428800, array['application/zip','application/json'])
on conflict (id) do update set public = false;

create policy quarantine_owner_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'user-documents-quarantine' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy private_objects_owner_read on storage.objects for select to authenticated using (
  bucket_id in ('user-documents-quarantine','user-documents-approved','generated-pdfs','generated-resumes','private-exports')
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (bucket_id <> 'user-documents-quarantine' or owner_id = (select auth.uid())::text)
);
create policy quarantine_owner_delete on storage.objects for delete to authenticated using (
  bucket_id = 'user-documents-quarantine' and (storage.foldername(name))[1] = (select auth.uid())::text
  and owner_id = (select auth.uid())::text
);

commit;
