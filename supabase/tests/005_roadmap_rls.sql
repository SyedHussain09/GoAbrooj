begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(20);

select has_table('public', 'roadmap_versions', 'Roadmap versions table exists');
select has_table('public', 'roadmap_steps', 'Roadmap steps table exists');
select has_table('public', 'roadmap_step_progress', 'Roadmap progress table exists');

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('a5000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'roadmap-a@example.invalid', '', now(), now(), now()),
  ('b5000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'roadmap-b@example.invalid', '', now(), now(), now());

insert into public.career_goals (id, user_id, mode, timeline_days, active)
values (
  'a5100000-0000-4000-8000-000000000001',
  'a5000000-0000-4000-8000-000000000001',
  'work-abroad', 90, true
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a5000000-0000-4000-8000-000000000001', true);

select lives_ok(
  $$select public.create_roadmap_version(
    'a5100000-0000-4000-8000-000000000001',
    'Secure test roadmap', 'A dependency-aware test roadmap.', 'AE', 90, 12, 30,
    true, 'framework', array['Official verification required.'], 'test-v1',
    '[
      {
        "step_key":"direction","sequence":0,"phase":"direction",
        "title":"Choose the exact outcome","description":"Define the target and constraints before taking action.",
        "outcome":"A clear and reviewable decision brief.","checklist":["Write the target"],
        "minimum_days":2,"maximum_days":3,"earliest_start_day":0,"earliest_end_day":2,
        "latest_start_day":0,"latest_end_day":3,"dependencies":[],"external_wait":false,
        "evidence_status":"profile_based"
      },
      {
        "step_key":"verify-route","sequence":1,"phase":"proof",
        "title":"Verify the official route","description":"Check the current route with the responsible authority.",
        "outcome":"A dated checklist linked to official sources.","checklist":["Confirm the authority"],
        "minimum_days":10,"maximum_days":27,"earliest_start_day":2,"earliest_end_day":12,
        "latest_start_day":3,"latest_end_day":30,"dependencies":["direction"],"external_wait":true,
        "evidence_status":"framework"
      }
    ]'::jsonb
  )$$,
  'An authenticated owner can atomically create a roadmap version'
);

select is((select count(*) from public.roadmap_versions), 1::bigint, 'Owner can read one roadmap');
select is((select count(*) from public.roadmap_steps), 2::bigint, 'Atomic creation inserts every step');
select is((select count(*) from public.roadmap_step_progress), 2::bigint, 'Atomic creation inserts progress rows');

select throws_ok(
  $$insert into public.roadmap_versions (
      user_id, version_number, title, subtitle, jurisdiction_code, target_days,
      earliest_completion_days, latest_completion_days, feasible, evidence_status, generator_version
    ) values (
      'a5000000-0000-4000-8000-000000000001', 9, 'Injected roadmap',
      'This row must not be accepted.', 'AE', 90, 10, 20, true, 'framework', 'injected-v1'
    )$$,
  '42501', null,
  'A user cannot bypass the atomic roadmap RPC'
);

select lives_ok(
  $$update public.roadmap_step_progress
    set status = 'completed', completed_at = now(), note = 'Evidence checked.'
    where step_id = (
      select id from public.roadmap_steps where step_key = 'direction'
    )$$,
  'Owner can update their progress'
);
select is(
  (select status from public.roadmap_step_progress progress
    join public.roadmap_steps step on step.id = progress.step_id
    where step.step_key = 'direction'),
  'completed',
  'Progress status is saved'
);
select ok(
  (select completed_at is not null from public.roadmap_step_progress progress
    join public.roadmap_steps step on step.id = progress.step_id
    where step.step_key = 'direction'),
  'Completed progress has a timestamp'
);

select lives_ok(
  $$select public.create_roadmap_version(
    'a5100000-0000-4000-8000-000000000001',
    'Updated secure roadmap', 'A new version created from the current profile.', 'AE', 90, 3, 5,
    true, 'framework', '{}', 'test-v2',
    '[{
      "step_key":"direction","sequence":0,"phase":"direction",
      "title":"Update the target outcome","description":"Refresh the target from the current profile data.",
      "outcome":"A current and reviewable decision brief.","checklist":["Review the target"],
      "minimum_days":3,"maximum_days":5,"earliest_start_day":0,"earliest_end_day":3,
      "latest_start_day":0,"latest_end_day":5,"dependencies":[],"external_wait":false,
      "evidence_status":"profile_based"
    }]'::jsonb
  )$$,
  'Regeneration creates another complete version'
);
select is(
  (select count(*) from public.roadmap_versions where status = 'archived'),
  1::bigint,
  'Regeneration archives the previous active version'
);
select is(
  (select version_number from public.roadmap_versions where status = 'active'),
  2,
  'Regeneration increments the version number'
);
select is(
  (with changed as (
    update public.roadmap_step_progress
    set status = 'blocked', completed_at = null
    where roadmap_id = (
      select id from public.roadmap_versions where status = 'archived'
    )
    returning 1
  ) select count(*) from changed),
  0::bigint,
  'Archived roadmap progress is immutable'
);

select throws_ok(
  $$select public.create_roadmap_version(
    'a5100000-0000-4000-8000-000000000001',
    'Invalid dependency roadmap', 'A graph that must be rejected atomically.', 'AE', 90, 3, 5,
    true, 'framework', '{}', 'test-invalid',
    '[{
      "step_key":"first","sequence":0,"phase":"direction",
      "title":"Invalid first step","description":"This step incorrectly depends on a future step.",
      "outcome":"This invalid outcome must never persist.","checklist":["Reject this graph"],
      "minimum_days":3,"maximum_days":5,"earliest_start_day":0,"earliest_end_day":3,
      "latest_start_day":0,"latest_end_day":5,"dependencies":["future"],"external_wait":false,
      "evidence_status":"framework"
    },{
      "step_key":"future","sequence":1,"phase":"proof",
      "title":"Future dependency","description":"This future step proves the graph is invalid.",
      "outcome":"The transaction should roll back in full.","checklist":["Do not persist"],
      "minimum_days":1,"maximum_days":2,"earliest_start_day":3,"earliest_end_day":4,
      "latest_start_day":5,"latest_end_day":7,"dependencies":[],"external_wait":false,
      "evidence_status":"framework"
    }]'::jsonb
  )$$,
  '22023', 'invalid roadmap dependency graph',
  'Future or missing dependencies are rejected atomically'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b5000000-0000-4000-8000-000000000002', true);
select is((select count(*) from public.roadmap_versions), 0::bigint, 'Another user cannot read roadmap versions');
select is((select count(*) from public.roadmap_steps), 0::bigint, 'Another user cannot read roadmap steps');
select is((select count(*) from public.roadmap_step_progress), 0::bigint, 'Another user cannot read progress');
select is(
  (with changed as (
    update public.roadmap_step_progress set status = 'blocked'
    returning 1
  ) select count(*) from changed),
  0::bigint,
  'Another user cannot update roadmap progress'
);

select * from finish();
rollback;
