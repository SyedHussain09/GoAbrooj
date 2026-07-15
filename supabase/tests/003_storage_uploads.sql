begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('aa000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'upload-a@example.invalid', '', now(), now(), now()),
  ('bb000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'upload-b@example.invalid', '', now(), now(), now());

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aa000000-0000-4000-8000-000000000001', true);

select lives_ok(
  $$select public.reserve_document_upload_intent(
    'aa100000-0000-4000-8000-000000000001',
    'aa000000-0000-4000-8000-000000000001/aa100000-0000-4000-8000-000000000001.pdf',
    'application/pdf',
    1024
  )$$,
  'An authenticated user can reserve a canonical private upload path'
);
select is(
  (select count(*) from public.document_upload_intents),
  1::bigint,
  'A user can read their own upload intent'
);
select throws_ok(
  $$select public.reserve_document_upload_intent(
    'aa200000-0000-4000-8000-000000000002',
    'bb000000-0000-4000-8000-000000000002/aa200000-0000-4000-8000-000000000002.pdf',
    'application/pdf',
    1024
  )$$,
  '22023',
  'invalid upload path',
  'A user cannot reserve another user path'
);
select throws_ok(
  $$select public.reserve_document_upload_intent(
    'aa300000-0000-4000-8000-000000000003',
    'aa000000-0000-4000-8000-000000000001/aa300000-0000-4000-8000-000000000003.exe',
    'application/x-msdownload',
    1024
  )$$,
  '22023',
  'invalid upload content type',
  'Executable content types are rejected'
);
select throws_ok(
  $$select public.reserve_document_upload_intent(
    'aa400000-0000-4000-8000-000000000004',
    'aa000000-0000-4000-8000-000000000001/aa400000-0000-4000-8000-000000000004.pdf',
    'application/pdf',
    10485761
  )$$,
  '22023',
  'invalid upload size',
  'The server-side 10 MiB upload ceiling is enforced'
);
select throws_ok(
  $$insert into public.document_upload_intents (
    id, user_id, storage_path, content_type, byte_length, expires_at
  ) values (
    'aa500000-0000-4000-8000-000000000005',
    'aa000000-0000-4000-8000-000000000001',
    'aa000000-0000-4000-8000-000000000001/aa500000-0000-4000-8000-000000000005.pdf',
    'application/pdf',
    1024,
    now() + interval '2 hours'
  )$$,
  '42501',
  null,
  'Clients cannot bypass the reservation function with a direct insert'
);
select lives_ok(
  $$select public.reserve_document_upload_intent(
    ('aa900000-0000-4000-8000-' || lpad(sequence::text, 12, '0'))::uuid,
    'aa000000-0000-4000-8000-000000000001/' ||
      ('aa900000-0000-4000-8000-' || lpad(sequence::text, 12, '0')) || '.pdf',
    'application/pdf',
    1024
  ) from generate_series(2, 10) as sequence$$,
  'A user can reserve up to ten upload capabilities in a rolling hour'
);
select throws_ok(
  $$select public.reserve_document_upload_intent(
    'aa900000-0000-4000-8000-000000000011',
    'aa000000-0000-4000-8000-000000000001/aa900000-0000-4000-8000-000000000011.pdf',
    'application/pdf',
    1024
  )$$,
  'P0001',
  'upload intent rate limit exceeded',
  'The eleventh upload capability in a rolling hour is rejected'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'bb000000-0000-4000-8000-000000000002', true);
select is(
  (select count(*) from public.document_upload_intents),
  0::bigint,
  'Another user cannot read the reserved upload intent'
);

reset role;
set local role anon;
select throws_ok(
  $$select public.reserve_document_upload_intent(
    'bb100000-0000-4000-8000-000000000001',
    'bb000000-0000-4000-8000-000000000002/bb100000-0000-4000-8000-000000000001.pdf',
    'application/pdf',
    1024
  )$$,
  '42501',
  null,
  'Anonymous callers cannot reserve upload capabilities'
);

select * from finish();
rollback;
