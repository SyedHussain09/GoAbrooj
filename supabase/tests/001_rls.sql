begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(26);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('a0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'a@example.invalid', '', now(), now(), now()),
  ('b0000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'b@example.invalid', '', now(), now(), now()),
  ('c0000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'reviewer@example.invalid', '', now(), now(), now());

insert into public.user_roles (user_id, role, granted_by)
values ('c0000000-0000-4000-8000-000000000003', 'reviewer', null);

insert into public.source_versions (
  id, source_id, canonical_url, content_hash, fetched_at, parser_version
) values (
  'd0000000-0000-4000-8000-000000000004',
  '13000000-0000-4000-8000-000000000001',
  'https://www.ncs.gov.in/',
  'test-pending-source-version',
  now(),
  'test-v1'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
insert into public.facts (
  id, jurisdiction_id, normalized_claim, risk_level, status, reviewed_at, reviewed_by
) values (
  'e0000000-0000-4000-8000-000000000005',
  '11000000-0000-4000-8000-000000000001',
  'test claim backed only by a pending source',
  'high',
  'published',
  '2000-01-01T00:00:00Z',
  'a0000000-0000-4000-8000-000000000001'
);

insert into public.fact_sources (fact_id, source_version_id)
values (
  'e0000000-0000-4000-8000-000000000005',
  'd0000000-0000-4000-8000-000000000004'
);
reset role;
select is(
  (select reviewed_by from public.facts where id = 'e0000000-0000-4000-8000-000000000005'),
  'c0000000-0000-4000-8000-000000000003'::uuid,
  'Fact review identity is stamped from the authenticated reviewer'
);

insert into public.ingestion_jobs (id, source_id, idempotency_key)
values (
  'f0000000-0000-4000-8000-000000000006',
  '13000000-0000-4000-8000-000000000001',
  'test-pending-source-job'
);
select is(
  public.claim_ingestion_job('f0000000-0000-4000-8000-000000000006', 'test-worker', 600),
  false,
  'Pending or link-only sources cannot be leased for ingestion'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
update public.sources
set status = 'approved',
    collection_mode = 'approved_fetch',
    approved_at = '2000-01-01T00:00:00Z',
    approved_by = 'a0000000-0000-4000-8000-000000000001'
where id = '13000000-0000-4000-8000-000000000003';
reset role;
select is(
  (select approved_by from public.sources where id = '13000000-0000-4000-8000-000000000003'),
  'c0000000-0000-4000-8000-000000000003'::uuid,
  'Source approval identity is stamped from the authenticated reviewer'
);

insert into public.ingestion_jobs (id, source_id, idempotency_key)
values (
  'f0000000-0000-4000-8000-000000000007',
  '13000000-0000-4000-8000-000000000003',
  'test-approved-source-job'
);
select is(
  public.claim_ingestion_job('f0000000-0000-4000-8000-000000000007', 'test-worker-1', 600),
  true,
  'Approved fetch jobs can be leased'
);
select is(
  public.claim_ingestion_job('f0000000-0000-4000-8000-000000000007', 'test-worker-2', 600),
  false,
  'An active lease cannot be claimed twice'
);
update public.ingestion_jobs
set status = 'running', lease_expires_at = now() - interval '1 second'
where id = 'f0000000-0000-4000-8000-000000000007';
select is(
  public.claim_ingestion_job('f0000000-0000-4000-8000-000000000007', 'test-worker-2', 600),
  true,
  'An expired running lease can be recovered'
);
select is(
  (select attempt_count from public.ingestion_jobs where id = 'f0000000-0000-4000-8000-000000000007'),
  2::smallint,
  'Each successful lease increments the attempt count exactly once'
);
select throws_ok(
  $$select public.claim_ingestion_job('f0000000-0000-4000-8000-000000000007', '   ', 600)$$,
  '22023',
  'invalid lease owner',
  'Blank lease owners are rejected'
);

update public.sources
set status = 'pending_content_review',
    collection_mode = 'link_only'
where id = '13000000-0000-4000-8000-000000000003';

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000001', true);

select is((select count(*) from public.profiles), 1::bigint, 'User A sees only their profile');
select lives_ok(
  $$update public.profiles set display_name = 'User A' where id = 'a0000000-0000-4000-8000-000000000001'$$,
  'User A can update their profile'
);
select is(
  (with changed as (
    update public.profiles set display_name = 'Wrong owner'
    where id = 'b0000000-0000-4000-8000-000000000002' returning 1
  ) select count(*) from changed),
  0::bigint,
  'User A cannot update User B profile'
);
select lives_ok(
  $$insert into public.user_skills (user_id, skill_name) values ('a0000000-0000-4000-8000-000000000001', 'Analysis')$$,
  'User A can add their skill'
);
select throws_ok(
  $$insert into public.user_skills (user_id, skill_name) values ('b0000000-0000-4000-8000-000000000002', 'Injected')$$,
  '42501',
  null,
  'User A cannot add User B skill'
);
select throws_ok(
  $$insert into public.user_roles (user_id, role) values ('a0000000-0000-4000-8000-000000000001', 'admin')$$,
  '42501',
  null,
  'A normal user cannot assign a role'
);
select is(
  (with changed as (
    update public.sources set status = 'approved'
    where id = '13000000-0000-4000-8000-000000000001' returning 1
  ) select count(*) from changed),
  0::bigint,
  'A normal user cannot approve a source'
);

select lives_ok(
  $$select public.complete_onboarding('User A', 'work-abroad', 'IN', 'IN', null, 'bachelors', 2, 'Analyst', array['Excel','SQL'], 'AE', 'moderate', 90, 6, true, false)$$,
  'Atomic onboarding succeeds for the current user'
);
select throws_ok(
  $$select public.complete_onboarding('User A', 'work-abroad', 'IN', 'IN', null, 'bachelors', 2, 'Analyst', array['Excel'], 'AE', 'moderate', 90, 6, null, false)$$,
  'P0001',
  'required service consent missing',
  'A null service consent fails closed'
);
select is((select count(*) from public.user_skills), 2::bigint, 'Onboarding replaces skills only for User A');

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000002', true);
select is((select count(*) from public.user_skills), 0::bigint, 'User B cannot read User A skills');
select is((select count(*) from public.user_consents), 0::bigint, 'User B cannot read User A consents');

reset role;
set local role anon;
select is((select count(*) from public.countries), 2::bigint, 'Public can read launch country statuses');
select is((select count(*) from public.sources), 0::bigint, 'Public cannot read pending sources');
select is((select count(*) from public.facts), 0::bigint, 'Public cannot read a published fact backed only by a pending source');

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
select ok(public.is_reviewer(), 'Reviewer role helper is executable inside reviewer policies');
select is((select count(*) from public.sources), 4::bigint, 'Reviewer can read pending sources');
select throws_ok(
  $$update public.source_versions set parser_version = 'tampered' where id = 'd0000000-0000-4000-8000-000000000004'$$,
  '42501',
  null,
  'Reviewer cannot mutate immutable source versions'
);

select * from finish();
rollback;
