select jsonb_build_object(
  'migrations', (
    select jsonb_agg(version order by version)
    from supabase_migrations.schema_migrations
  ),
  'public_tables', (
    select count(*)
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
  ),
  'public_tables_without_rls', (
    select count(*)
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
  ),
  'public_policies', (
    select count(*) from pg_policies where schemaname = 'public'
  ),
  'storage_policies', (
    select count(*) from pg_policies where schemaname = 'storage'
  ),
  'countries', (
    select jsonb_agg(
      jsonb_build_object('code', trim(code), 'status', launch_status)
      order by code
    )
    from public.countries
  ),
  'buckets', (
    select jsonb_agg(
      jsonb_build_object(
        'id', id,
        'public', public,
        'limit', file_size_limit
      )
      order by id
    )
    from storage.buckets
    where id in (
      'user-documents-quarantine',
      'user-documents-approved',
      'generated-pdfs',
      'generated-resumes',
      'private-exports',
      'source-snapshots'
    )
  ),
  'auth_user_trigger', exists(
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'auth'
      and c.relname = 'users'
      and t.tgname = 'on_auth_user_created'
      and not t.tgisinternal
  ),
  'onboarding_function', to_regprocedure(
    'public.complete_onboarding(text,boolean,text,text,text,text,text,numeric,text,text[],text,text,integer,integer,boolean,boolean)'
  ) is not null,
  'upload_function', to_regprocedure(
    'public.reserve_document_upload_intent(uuid,text,text,bigint)'
  ) is not null,
  'profile_role_column', exists(
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'current_role_title'
  )
)::text as verification;
