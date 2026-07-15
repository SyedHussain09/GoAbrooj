begin;

set local search_path = public, extensions;

create table public.ai_daily_usage (
  usage_date date primary key,
  request_count integer not null default 0 check (request_count >= 0),
  reserved_output_tokens bigint not null default 0 check (reserved_output_tokens >= 0),
  actual_input_tokens bigint not null default 0 check (actual_input_tokens >= 0),
  actual_output_tokens bigint not null default 0 check (actual_output_tokens >= 0),
  reserved_cost_microusd bigint not null default 0 check (reserved_cost_microusd >= 0),
  actual_cost_microusd bigint not null default 0 check (actual_cost_microusd >= 0),
  succeeded_count integer not null default 0 check (succeeded_count >= 0),
  failed_count integer not null default 0 check (failed_count >= 0),
  updated_at timestamptz not null default now()
);

create table public.ai_user_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);

create table public.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  request_id text not null unique check (request_id ~ '^[A-Za-z0-9._:-]{12,120}$'),
  task text not null check (task in ('classify','extract','answer','roadmap','embedding','rerank')),
  privacy_class text not null check (privacy_class in ('public','profile','sensitive-document')),
  provider text check (provider is null or provider in ('nvidia','groq','openrouter')),
  model text check (model is null or char_length(model) between 1 and 160),
  outcome text not null default 'reserved' check (outcome in ('reserved','succeeded','failed')),
  requested_output_tokens integer not null check (requested_output_tokens between 1 and 4096),
  reserved_cost_microusd bigint not null check (reserved_cost_microusd >= 0),
  input_tokens integer check (input_tokens is null or input_tokens >= 0),
  output_tokens integer check (output_tokens is null or output_tokens >= 0),
  latency_ms integer check (latency_ms is null or latency_ms between 0 and 300000),
  actual_cost_microusd bigint check (actual_cost_microusd is null or actual_cost_microusd >= 0),
  finish_reason text check (finish_reason is null or char_length(finish_reason) <= 80),
  error_category text check (error_category is null or char_length(error_category) <= 80),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index ai_usage_events_time_idx on public.ai_usage_events(created_at desc);
create index ai_usage_events_provider_model_idx
  on public.ai_usage_events(provider, model, created_at desc);
create index ai_usage_events_user_time_idx
  on public.ai_usage_events(user_id, created_at desc);

create table public.fact_embeddings (
  fact_id uuid primary key references public.facts(id) on delete cascade,
  model text not null check (char_length(model) between 1 and 160),
  dimensions integer not null default 2048 check (dimensions = 2048),
  content_hash text not null check (content_hash ~ '^[a-f0-9]{64}$'),
  embedding halfvec(2048) not null,
  embedded_at timestamptz not null default now()
);

create index fact_embeddings_model_idx on public.fact_embeddings(model);
create index fact_embeddings_hnsw_cosine_idx
  on public.fact_embeddings
  using hnsw (embedding halfvec_cosine_ops)
  with (m = 16, ef_construction = 64);

alter table public.ai_daily_usage enable row level security;
alter table public.ai_user_daily_usage enable row level security;
alter table public.ai_usage_events enable row level security;
alter table public.fact_embeddings enable row level security;

revoke all on public.ai_daily_usage, public.ai_user_daily_usage, public.ai_usage_events,
  public.fact_embeddings from public, anon, authenticated;
grant all on public.ai_daily_usage, public.ai_user_daily_usage, public.ai_usage_events,
  public.fact_embeddings to service_role;

create or replace function public.reserve_ai_usage(
  p_request_id text,
  p_user_id uuid,
  p_task text,
  p_privacy_class text,
  p_requested_output_tokens integer,
  p_reserved_cost_microusd bigint,
  p_daily_request_limit integer,
  p_user_daily_request_limit integer,
  p_daily_output_token_limit bigint,
  p_daily_cost_limit_microusd bigint
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  reservation_id uuid;
  daily public.ai_daily_usage%rowtype;
  user_daily public.ai_user_daily_usage%rowtype;
begin
  if p_request_id !~ '^[A-Za-z0-9._:-]{12,120}$'
    or p_task not in ('classify','extract','answer','roadmap','embedding','rerank')
    or p_privacy_class not in ('public','profile','sensitive-document')
    or p_requested_output_tokens not between 1 and 4096
    or p_reserved_cost_microusd < 0
    or p_daily_request_limit not between 1 and 10000
    or p_user_daily_request_limit not between 1 and 1000
    or p_daily_output_token_limit not between 100 and 10000000
    or p_daily_cost_limit_microusd < 1 then
    raise exception 'invalid ai budget reservation' using errcode = '22023';
  end if;

  insert into public.ai_daily_usage (usage_date)
  values (current_date)
  on conflict (usage_date) do nothing;

  select * into daily
  from public.ai_daily_usage
  where usage_date = current_date
  for update;

  if p_user_id is not null then
    insert into public.ai_user_daily_usage (user_id, usage_date)
    values (p_user_id, current_date)
    on conflict (user_id, usage_date) do nothing;

    select * into user_daily
    from public.ai_user_daily_usage
    where user_id = p_user_id and usage_date = current_date
    for update;

    if user_daily.request_count + 1 > p_user_daily_request_limit then
      raise exception 'ai user daily limit exceeded' using errcode = 'P0001';
    end if;
  end if;

  if daily.request_count + 1 > p_daily_request_limit
    or daily.actual_output_tokens + daily.reserved_output_tokens + p_requested_output_tokens
      > p_daily_output_token_limit
    or daily.actual_cost_microusd + daily.reserved_cost_microusd + p_reserved_cost_microusd
      > p_daily_cost_limit_microusd then
    raise exception 'ai daily budget exceeded' using errcode = 'P0001';
  end if;

  insert into public.ai_usage_events (
    request_id, user_id, task, privacy_class, requested_output_tokens, reserved_cost_microusd
  ) values (
    p_request_id, p_user_id, p_task, p_privacy_class, p_requested_output_tokens, p_reserved_cost_microusd
  ) returning id into reservation_id;

  update public.ai_daily_usage
  set request_count = request_count + 1,
      reserved_output_tokens = reserved_output_tokens + p_requested_output_tokens,
      reserved_cost_microusd = reserved_cost_microusd + p_reserved_cost_microusd,
      updated_at = now()
  where usage_date = current_date;

  if p_user_id is not null then
    update public.ai_user_daily_usage
    set request_count = request_count + 1,
        updated_at = now()
    where user_id = p_user_id and usage_date = current_date;
  end if;

  return reservation_id;
end;
$$;

create or replace function public.finalize_ai_usage(
  p_reservation_id uuid,
  p_outcome text,
  p_provider text,
  p_model text,
  p_input_tokens integer,
  p_output_tokens integer,
  p_latency_ms integer,
  p_actual_cost_microusd bigint,
  p_finish_reason text default null,
  p_error_category text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  event_record public.ai_usage_events%rowtype;
begin
  if p_outcome not in ('succeeded','failed')
    or p_provider not in ('nvidia','groq','openrouter')
    or p_model is null or char_length(p_model) not between 1 and 160
    or p_input_tokens < 0 or p_output_tokens < 0
    or p_latency_ms not between 0 and 300000
    or p_actual_cost_microusd < 0
    or char_length(coalesce(p_finish_reason, '')) > 80
    or char_length(coalesce(p_error_category, '')) > 80 then
    raise exception 'invalid ai usage finalization' using errcode = '22023';
  end if;

  select * into event_record
  from public.ai_usage_events
  where id = p_reservation_id
  for update;

  if not found or event_record.outcome <> 'reserved' then
    raise exception 'ai usage reservation is unavailable' using errcode = 'P0001';
  end if;

  update public.ai_usage_events
  set provider = p_provider,
      model = p_model,
      outcome = p_outcome,
      input_tokens = p_input_tokens,
      output_tokens = p_output_tokens,
      latency_ms = p_latency_ms,
      actual_cost_microusd = p_actual_cost_microusd,
      finish_reason = nullif(p_finish_reason, ''),
      error_category = nullif(p_error_category, ''),
      completed_at = now()
  where id = p_reservation_id;

  update public.ai_daily_usage
  set reserved_output_tokens = greatest(0, reserved_output_tokens - event_record.requested_output_tokens),
      reserved_cost_microusd = greatest(0, reserved_cost_microusd - event_record.reserved_cost_microusd),
      actual_input_tokens = actual_input_tokens + p_input_tokens,
      actual_output_tokens = actual_output_tokens + p_output_tokens,
      actual_cost_microusd = actual_cost_microusd + p_actual_cost_microusd,
      succeeded_count = succeeded_count + case when p_outcome = 'succeeded' then 1 else 0 end,
      failed_count = failed_count + case when p_outcome = 'failed' then 1 else 0 end,
      updated_at = now()
  where usage_date = event_record.created_at::date;
end;
$$;

create or replace function public.invalidate_fact_embedding()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.normalized_claim is distinct from old.normalized_claim
    or new.status is distinct from old.status then
    delete from public.fact_embeddings where fact_id = new.id;
  end if;
  return new;
end;
$$;

create trigger facts_invalidate_embedding
after update of normalized_claim, status on public.facts
for each row execute function public.invalidate_fact_embedding();

create or replace function public.match_published_facts(
  p_jurisdiction_code text,
  p_query_text text,
  p_query_embedding halfvec(2048),
  p_embedding_model text,
  p_match_count integer default 8
)
returns table (
  fact_id uuid,
  jurisdiction_code text,
  claim text,
  risk_level text,
  semantic_score double precision,
  lexical_score real,
  hybrid_score double precision,
  sources jsonb
)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  with candidates as (
    select
      f.id as fact_id,
      j.code as jurisdiction_code,
      f.normalized_claim as claim,
      f.risk_level,
      greatest(0::double precision, 1 - (fe.embedding <=> p_query_embedding)) as semantic_score,
      ts_rank_cd(
        to_tsvector('simple', f.normalized_claim),
        plainto_tsquery('simple', p_query_text),
        32
      ) as lexical_score,
      jsonb_agg(
        distinct jsonb_build_object(
          'sourceId', s.id,
          'sourceVersionId', sv.id,
          'title', s.title,
          'authority', s.authority_name,
          'officialUrl', sv.canonical_url,
          'jurisdiction', j.code,
          'tier', s.tier,
          'publishedAt', sv.publication_date,
          'effectiveAt', sv.effective_from,
          'lastCheckedAt', coalesce(s.last_checked_at, sv.fetched_at),
          'freshness', sv.freshness,
          'minimalExcerpt', fs.minimal_excerpt
        )
      ) as sources
    from public.facts f
    join public.jurisdictions j on j.id = f.jurisdiction_id
    join public.countries c on c.code = j.country_code
    join public.fact_embeddings fe on fe.fact_id = f.id
    join public.fact_sources fs on fs.fact_id = f.id
    join public.source_versions sv on sv.id = fs.source_version_id
    join public.sources s on s.id = sv.source_id
    where j.code = p_jurisdiction_code
      and c.launch_status = 'published'
      and f.status = 'published'
      and fe.model = p_embedding_model
      and fe.content_hash = encode(digest(f.normalized_claim, 'sha256'), 'hex')
      and s.status = 'approved'
      and s.collection_mode <> 'link_only'
      and sv.freshness in ('current','review_due')
      and (f.effective_from is null or f.effective_from <= current_date)
      and (f.effective_to is null or f.effective_to >= current_date)
      and (f.risk_level = 'low' or s.tier in ('A','B'))
      and not exists (
        select 1
        from public.fact_conflicts conflict
        where conflict.status = 'open'
          and (conflict.left_fact_id = f.id or conflict.right_fact_id = f.id)
      )
    group by f.id, j.code, f.normalized_claim, f.risk_level, fe.embedding
  )
  select
    candidates.fact_id,
    candidates.jurisdiction_code,
    candidates.claim,
    candidates.risk_level,
    candidates.semantic_score,
    candidates.lexical_score,
    candidates.semantic_score * 0.75 + least(candidates.lexical_score, 1::real) * 0.25 as hybrid_score,
    candidates.sources
  from candidates
  order by hybrid_score desc, candidates.fact_id
  limit least(greatest(p_match_count, 1), 30);
$$;

revoke execute on function public.reserve_ai_usage(text,uuid,text,text,integer,bigint,integer,integer,bigint,bigint)
  from public, anon, authenticated;
revoke execute on function public.finalize_ai_usage(uuid,text,text,text,integer,integer,integer,bigint,text,text)
  from public, anon, authenticated;
revoke execute on function public.invalidate_fact_embedding()
  from public, anon, authenticated;
revoke execute on function public.match_published_facts(text,text,halfvec,text,integer)
  from public, anon, authenticated;

grant execute on function public.reserve_ai_usage(text,uuid,text,text,integer,bigint,integer,integer,bigint,bigint)
  to service_role;
grant execute on function public.finalize_ai_usage(uuid,text,text,text,integer,integer,integer,bigint,text,text)
  to service_role;
grant execute on function public.match_published_facts(text,text,halfvec,text,integer)
  to service_role;

commit;
