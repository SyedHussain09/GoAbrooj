begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(17);

select has_table('public', 'ai_daily_usage', 'Global AI budget table exists');
select has_table('public', 'ai_user_daily_usage', 'Per-user AI limit table exists');
select has_table('public', 'ai_usage_events', 'Redacted AI audit table exists');
select has_table('public', 'fact_embeddings', 'Private fact embedding table exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.ai_daily_usage'::regclass),
  'Global AI budget table has RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.ai_user_daily_usage'::regclass),
  'Per-user AI limit table has RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.ai_usage_events'::regclass),
  'AI audit table has RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.fact_embeddings'::regclass),
  'Fact embeddings table has RLS enabled'
);

select is(
  (
    select count(*)
    from information_schema.table_privileges
    where table_schema = 'public'
      and table_name in ('ai_daily_usage','ai_user_daily_usage','ai_usage_events','fact_embeddings')
      and grantee in ('anon','authenticated')
  ),
  0::bigint,
  'Browser roles have no AI/RAG table grants'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.reserve_ai_usage(text,uuid,text,text,integer,bigint,integer,integer,bigint,bigint)',
    'EXECUTE'
  ),
  'Authenticated users cannot reserve AI budget directly'
);
select ok(
  has_function_privilege(
    'service_role',
    'public.reserve_ai_usage(text,uuid,text,text,integer,bigint,integer,integer,bigint,bigint)',
    'EXECUTE'
  ),
  'Service role can reserve AI budget'
);

set local role service_role;
select lives_ok(
  $$select public.reserve_ai_usage(
    'ai_fixture_request_001', null, 'answer', 'public', 128, 1000,
    10, 5, 10000, 100000
  )$$,
  'A bounded service AI request can reserve budget atomically'
);
select is(
  (select outcome from public.ai_usage_events where request_id = 'ai_fixture_request_001'),
  'reserved',
  'AI usage remains reserved until explicit finalization'
);
select lives_ok(
  $$select public.finalize_ai_usage(
    (select id from public.ai_usage_events where request_id = 'ai_fixture_request_001'),
    'succeeded', 'groq', 'openai/gpt-oss-20b', 20, 8, 120, 4, 'stop', null
  )$$,
  'A completed provider call finalizes the reservation'
);
select throws_ok(
  $$select public.finalize_ai_usage(
    gen_random_uuid(), 'failed', 'openrouter', 'removed/model', 0, 0, 0, 0, null, 'removed'
  )$$,
  '22023',
  'invalid ai usage finalization',
  'Removed providers cannot be recorded by the privileged finalizer'
);
select is(
  (select outcome from public.ai_usage_events where request_id = 'ai_fixture_request_001'),
  'succeeded',
  'Finalized AI usage records only normalized outcome metadata'
);
select is(
  (
    select row(request_count, reserved_output_tokens, actual_input_tokens,
      actual_output_tokens, reserved_cost_microusd, actual_cost_microusd,
      succeeded_count, failed_count)::text
    from public.ai_daily_usage where usage_date = current_date
  ),
  '(1,0,20,8,0,4,1,0)',
  'Daily AI counters reconcile reservations and actual usage'
);

select * from finish();
rollback;
