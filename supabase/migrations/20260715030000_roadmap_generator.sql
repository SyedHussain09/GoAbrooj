begin;

set local search_path = public, extensions;

create table public.roadmap_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid references public.career_goals(id) on delete set null,
  version_number integer not null check (version_number > 0),
  status text not null default 'active' check (status in ('active','archived')),
  title text not null check (char_length(title) between 3 and 160),
  subtitle text not null check (char_length(subtitle) between 3 and 500),
  jurisdiction_code char(2) not null references public.countries(code),
  target_days integer not null check (target_days between 7 and 730),
  earliest_completion_days integer not null check (earliest_completion_days between 0 and 5000),
  latest_completion_days integer not null check (latest_completion_days between earliest_completion_days and 5000),
  feasible boolean not null,
  evidence_status text not null check (evidence_status in ('profile_based','framework','verified')),
  warnings text[] not null default '{}',
  generator_version text not null check (char_length(generator_version) between 3 and 80),
  created_at timestamptz not null default now(),
  unique (user_id, version_number)
);

create unique index one_active_roadmap_per_user
  on public.roadmap_versions(user_id)
  where status = 'active';
create index roadmap_versions_user_time_idx
  on public.roadmap_versions(user_id, created_at desc);

create table public.roadmap_steps (
  id uuid primary key default gen_random_uuid(),
  roadmap_id uuid not null references public.roadmap_versions(id) on delete cascade,
  step_key text not null check (step_key ~ '^[a-z][a-z0-9-]{1,60}$'),
  sequence integer not null check (sequence between 0 and 29),
  phase text not null check (phase in ('direction','capability','proof','opportunity','transition')),
  title text not null check (char_length(title) between 3 and 140),
  description text not null check (char_length(description) between 10 and 1000),
  outcome text not null check (char_length(outcome) between 10 and 500),
  checklist text[] not null check (cardinality(checklist) between 1 and 8),
  minimum_days integer not null check (minimum_days between 0 and 730),
  maximum_days integer not null check (maximum_days between minimum_days and 1000),
  earliest_start_day integer not null check (earliest_start_day between 0 and 5000),
  earliest_end_day integer not null check (earliest_end_day between earliest_start_day and 5000),
  latest_start_day integer not null check (latest_start_day between 0 and 5000),
  latest_end_day integer not null check (latest_end_day between latest_start_day and 5000),
  dependencies text[] not null default '{}' check (cardinality(dependencies) <= 10),
  external_wait boolean not null default false,
  evidence_status text not null check (evidence_status in ('profile_based','framework','verified')),
  unique (roadmap_id, step_key),
  unique (roadmap_id, sequence)
);
create index roadmap_steps_roadmap_sequence_idx
  on public.roadmap_steps(roadmap_id, sequence);

create table public.roadmap_step_progress (
  roadmap_id uuid not null references public.roadmap_versions(id) on delete cascade,
  step_id uuid not null references public.roadmap_steps(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'not_started' check (status in ('not_started','in_progress','completed','blocked')),
  note text check (note is null or char_length(note) <= 500),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (roadmap_id, step_id),
  constraint roadmap_completion_timestamp check (
    (status = 'completed' and completed_at is not null)
    or (status <> 'completed' and completed_at is null)
  )
);
create index roadmap_progress_user_status_idx
  on public.roadmap_step_progress(user_id, status, updated_at desc);

create trigger roadmap_progress_updated_at
before update on public.roadmap_step_progress
for each row execute function public.set_updated_at();

alter table public.roadmap_versions enable row level security;
alter table public.roadmap_steps enable row level security;
alter table public.roadmap_step_progress enable row level security;

revoke all on public.roadmap_versions, public.roadmap_steps,
  public.roadmap_step_progress from public, anon, authenticated;
grant select on public.roadmap_versions, public.roadmap_steps,
  public.roadmap_step_progress to authenticated;
grant update (status, note, completed_at) on public.roadmap_step_progress to authenticated;

create policy roadmap_versions_own_read
on public.roadmap_versions for select to authenticated
using (user_id = (select auth.uid()));

create policy roadmap_steps_own_read
on public.roadmap_steps for select to authenticated
using (exists (
  select 1 from public.roadmap_versions roadmap
  where roadmap.id = roadmap_id and roadmap.user_id = (select auth.uid())
));

create policy roadmap_progress_own_read
on public.roadmap_step_progress for select to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.roadmap_versions roadmap
    where roadmap.id = roadmap_id and roadmap.user_id = (select auth.uid())
  )
);

create policy roadmap_progress_own_update
on public.roadmap_step_progress for update to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.roadmap_versions roadmap
    where roadmap.id = roadmap_id and roadmap.user_id = (select auth.uid())
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.roadmap_versions roadmap
    where roadmap.id = roadmap_id and roadmap.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.roadmap_steps step
    where step.id = step_id and step.roadmap_id = roadmap_id
  )
);

create or replace function public.create_roadmap_version(
  p_goal_id uuid,
  p_title text,
  p_subtitle text,
  p_jurisdiction_code text,
  p_target_days integer,
  p_earliest_completion_days integer,
  p_latest_completion_days integer,
  p_feasible boolean,
  p_evidence_status text,
  p_warnings text[],
  p_generator_version text,
  p_steps jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_user_id uuid := auth.uid();
  new_roadmap_id uuid;
  next_version integer;
  inserted_steps integer;
begin
  if current_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_goal_id is not null and not exists (
    select 1 from public.career_goals goal
    where goal.id = p_goal_id and goal.user_id = current_user_id and goal.active
  ) then
    raise exception 'active goal is unavailable' using errcode = '42501';
  end if;
  if char_length(btrim(p_title)) not between 3 and 160
    or char_length(btrim(p_subtitle)) not between 3 and 500
    or p_jurisdiction_code !~ '^[A-Z]{2}$'
    or not exists (select 1 from public.countries where code = p_jurisdiction_code)
    or p_target_days not between 7 and 730
    or p_earliest_completion_days not between 0 and 5000
    or p_latest_completion_days not between p_earliest_completion_days and 5000
    or p_evidence_status not in ('profile_based','framework','verified')
    or char_length(btrim(p_generator_version)) not between 3 and 80
    or jsonb_typeof(p_steps) <> 'array'
    or jsonb_array_length(p_steps) not between 1 and 30
    or cardinality(coalesce(p_warnings, '{}')) > 10 then
    raise exception 'invalid roadmap version' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(current_user_id::text, 0));
  select coalesce(max(version_number), 0) + 1 into next_version
  from public.roadmap_versions where user_id = current_user_id;

  update public.roadmap_versions
  set status = 'archived'
  where user_id = current_user_id and status = 'active';

  insert into public.roadmap_versions (
    user_id, goal_id, version_number, title, subtitle, jurisdiction_code,
    target_days, earliest_completion_days, latest_completion_days, feasible,
    evidence_status, warnings, generator_version
  ) values (
    current_user_id, p_goal_id, next_version, btrim(p_title), btrim(p_subtitle),
    p_jurisdiction_code, p_target_days, p_earliest_completion_days,
    p_latest_completion_days, p_feasible, p_evidence_status,
    coalesce(p_warnings, '{}'), btrim(p_generator_version)
  ) returning id into new_roadmap_id;

  insert into public.roadmap_steps (
    roadmap_id, step_key, sequence, phase, title, description, outcome,
    checklist, minimum_days, maximum_days, earliest_start_day,
    earliest_end_day, latest_start_day, latest_end_day, dependencies,
    external_wait, evidence_status
  )
  select
    new_roadmap_id, step.step_key, step.sequence, step.phase, step.title,
    step.description, step.outcome, step.checklist, step.minimum_days,
    step.maximum_days, step.earliest_start_day, step.earliest_end_day,
    step.latest_start_day, step.latest_end_day, coalesce(step.dependencies, '{}'),
    coalesce(step.external_wait, false), step.evidence_status
  from jsonb_to_recordset(p_steps) as step(
    step_key text,
    sequence integer,
    phase text,
    title text,
    description text,
    outcome text,
    checklist text[],
    minimum_days integer,
    maximum_days integer,
    earliest_start_day integer,
    earliest_end_day integer,
    latest_start_day integer,
    latest_end_day integer,
    dependencies text[],
    external_wait boolean,
    evidence_status text
  );

  get diagnostics inserted_steps = row_count;
  if inserted_steps <> jsonb_array_length(p_steps) then
    raise exception 'invalid roadmap step payload' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.roadmap_steps step
    cross join lateral unnest(step.dependencies) dependency(step_key)
    left join public.roadmap_steps required
      on required.roadmap_id = step.roadmap_id
      and required.step_key = dependency.step_key
    where step.roadmap_id = new_roadmap_id
      and (required.id is null or required.sequence >= step.sequence)
  ) then
    raise exception 'invalid roadmap dependency graph' using errcode = '22023';
  end if;

  insert into public.roadmap_step_progress (roadmap_id, step_id, user_id)
  select new_roadmap_id, step.id, current_user_id
  from public.roadmap_steps step where step.roadmap_id = new_roadmap_id;

  return new_roadmap_id;
end;
$$;

revoke all on function public.create_roadmap_version(
  uuid, text, text, text, integer, integer, integer, boolean, text, text[], text, jsonb
) from public, anon;
grant execute on function public.create_roadmap_version(
  uuid, text, text, text, integer, integer, integer, boolean, text, text[], text, jsonb
) to authenticated;

commit;
