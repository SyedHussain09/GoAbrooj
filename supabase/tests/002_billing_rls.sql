begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(11);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('aa000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'billing-a@example.invalid', '', now(), now(), now()),
  ('bb000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'billing-b@example.invalid', '', now(), now(), now());

insert into public.billing_subscriptions (
  id, user_id, provider_mode, provider_subscription_id, provider_plan_id,
  plan_key, plan_name, price_amount_subunits, price_currency, billing_period,
  billing_interval, total_count, creation_state, provider_status,
  create_idempotency_key, closed_at
) values
  (
    'ba000000-0000-4000-8000-000000000001',
    'aa000000-0000-4000-8000-000000000001', 'test', 'sub_billing_a',
    'plan_billing_weekly', 'weekly', 'Weekly', 10000, 'INR', 'weekly', 1, 52,
    'provider_created', 'active', 'billing-test-key-a-0001', null
  ),
  (
    'bb000000-0000-4000-8000-000000000002',
    'bb000000-0000-4000-8000-000000000002', 'test', 'sub_billing_b',
    'plan_billing_weekly', 'weekly', 'Weekly', 10000, 'INR', 'weekly', 1, 52,
    'provider_created', 'cancelled', 'billing-test-key-b-0002', now()
  );

insert into public.billing_entitlements (
  user_id, subscription_id, state, valid_from, valid_until
) values
  ('aa000000-0000-4000-8000-000000000001', 'ba000000-0000-4000-8000-000000000001', 'active', now(), now() + interval '7 days'),
  ('bb000000-0000-4000-8000-000000000002', 'bb000000-0000-4000-8000-000000000002', 'cancelled', now() - interval '7 days', now());

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aa000000-0000-4000-8000-000000000001', true);

select is(
  (select count(*) from public.billing_subscriptions),
  1::bigint,
  'A user reads only their subscription'
);
select is(
  (select count(*) from public.billing_entitlements),
  1::bigint,
  'A user reads only their entitlement'
);
select throws_ok(
  $$insert into public.billing_subscriptions (
      user_id, provider_mode, provider_plan_id, plan_key, plan_name,
      price_amount_subunits, price_currency, billing_period, billing_interval,
      total_count, create_idempotency_key
    ) values (
      'aa000000-0000-4000-8000-000000000001', 'test', 'plan_injected',
      'weekly', 'Injected', 1, 'INR', 'weekly', 1, 1, 'billing-injected-key-01'
    )$$,
  '42501',
  null,
  'A user cannot create a billing subscription directly'
);
select throws_ok(
  $$update public.billing_subscriptions set entitlement_state = 'active'$$,
  '42501',
  null,
  'A user cannot change entitlement state directly'
);
select throws_ok(
  $$select * from public.reserve_razorpay_subscription(
      'aa000000-0000-4000-8000-000000000001', 'test', 'plan_x', 'weekly',
      'Weekly', 100, 'INR', 'weekly', 1, 52, 'billing-direct-rpc-0001'
    )$$,
  '42501',
  null,
  'An authenticated user cannot execute the billing reservation RPC'
);
select throws_ok(
  $$select count(*) from public.billing_webhook_events$$,
  '42501',
  null,
  'Webhook inbox is not readable by application users'
);

reset role;
set local role service_role;
select is(
  (select is_new from public.reserve_razorpay_subscription(
    'bb000000-0000-4000-8000-000000000002', 'test', 'plan_billing_monthly',
    'monthly', 'Monthly', 40000, 'INR', 'monthly', 1, 12,
    'billing-service-key-0001'
  )),
  true,
  'Service role can reserve a new subscription after the prior one is closed'
);
select is(
  (select is_new from public.reserve_razorpay_subscription(
    'bb000000-0000-4000-8000-000000000002', 'test', 'plan_billing_monthly',
    'monthly', 'Monthly', 40000, 'INR', 'monthly', 1, 12,
    'billing-service-key-0001'
  )),
  false,
  'The same idempotency key does not reserve a second subscription'
);

select is(
  (select result from public.process_razorpay_webhook_event(
    'event_billing_0001', 'subscription.pending', now(), 'sub_billing_a',
    'ba000000-0000-4000-8000-000000000001', 'plan_billing_weekly',
    'pending', now() - interval '1 day', now() - interval '1 day',
    now() + interval '6 days', now() + interval '30 days', now() + interval '1 day',
    1, 51, false, null, 'past_due', null, now() + interval '6 days', false,
    null, null, null, null, null, '{"subscription":{"id":"sub_billing_a"}}'::jsonb
  )),
  'processed',
  'A verified normalized webhook updates the subscription transactionally'
);
select is(
  (select result from public.process_razorpay_webhook_event(
    'event_billing_0001', 'subscription.pending', now(), 'sub_billing_a',
    'ba000000-0000-4000-8000-000000000001', 'plan_billing_weekly',
    'pending', now() - interval '1 day', now() - interval '1 day',
    now() + interval '6 days', now() + interval '30 days', now() + interval '1 day',
    1, 51, false, null, 'past_due', null, now() + interval '6 days', false,
    null, null, null, null, null, '{"subscription":{"id":"sub_billing_a"}}'::jsonb
  )),
  'duplicate',
  'The provider event id is processed at most once'
);
select is(
  (select result from public.process_razorpay_webhook_event(
    'event_billing_older', 'subscription.activated', now() - interval '1 hour',
    'sub_billing_a', 'ba000000-0000-4000-8000-000000000001',
    'plan_billing_weekly', 'active', now() - interval '1 day',
    now() - interval '1 day', now() + interval '6 days', now() + interval '30 days',
    now() + interval '1 day', 1, 51, false, null, 'active',
    now() - interval '1 day', now() + interval '6 days', false,
    null, null, null, null, null, '{"subscription":{"id":"sub_billing_a"}}'::jsonb
  )),
  'ignored_out_of_order',
  'An older provider event cannot regress current billing state'
);

select * from finish();
rollback;
