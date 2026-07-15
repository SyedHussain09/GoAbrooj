begin;

create type public.billing_provider_mode as enum ('test', 'live');
create type public.billing_creation_state as enum (
  'reserved', 'provider_created', 'creation_failed', 'creation_unknown'
);
create type public.billing_entitlement_state as enum (
  'authorization_pending', 'trialing', 'active', 'past_due', 'paused',
  'cancel_at_period_end', 'cancelled', 'expired', 'promotional'
);

create table public.billing_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'razorpay' check (provider = 'razorpay'),
  provider_mode public.billing_provider_mode not null,
  provider_subscription_id text unique,
  provider_plan_id text not null,
  plan_key text not null check (plan_key in ('weekly', 'monthly')),
  plan_name text not null check (char_length(plan_name) between 1 and 160),
  price_amount_subunits integer not null check (price_amount_subunits > 0),
  price_currency char(3) not null check (price_currency ~ '^[A-Z]{3}$'),
  billing_period text not null check (billing_period in ('daily', 'weekly', 'monthly', 'yearly')),
  billing_interval integer not null check (billing_interval between 1 and 100),
  total_count integer not null check (total_count between 1 and 1000),
  paid_count integer not null default 0 check (paid_count between 0 and total_count),
  remaining_count integer check (remaining_count is null or remaining_count between 0 and total_count),
  quantity integer not null default 1 check (quantity = 1),
  creation_state public.billing_creation_state not null default 'reserved',
  provider_status text not null default 'not_created' check (
    provider_status in (
      'not_created', 'created', 'authenticated', 'active', 'pending', 'halted',
      'cancelled', 'completed', 'expired', 'paused', 'resumed'
    )
  ),
  entitlement_state public.billing_entitlement_state not null default 'authorization_pending',
  create_idempotency_key text not null check (
    create_idempotency_key ~ '^[A-Za-z0-9._:-]{16,100}$'
  ),
  start_at timestamptz,
  current_start timestamptz,
  current_end timestamptz,
  end_at timestamptz,
  charge_at timestamptz,
  has_scheduled_changes boolean not null default false,
  change_scheduled_at timestamptz,
  cancel_at_period_end boolean not null default false,
  checkout_verified_at timestamptz,
  authorization_payment_id text,
  last_provider_event_at timestamptz,
  last_provider_event_id text,
  last_reconciled_at timestamptz,
  last_error_code text check (last_error_code is null or char_length(last_error_code) <= 80),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, create_idempotency_key),
  check (current_end is null or current_start is null or current_end >= current_start),
  check (end_at is null or start_at is null or end_at >= start_at)
);

create unique index billing_one_open_subscription_per_user
  on public.billing_subscriptions(user_id)
  where closed_at is null;
create unique index billing_authorization_payment_unique
  on public.billing_subscriptions(authorization_payment_id)
  where authorization_payment_id is not null;
create index billing_subscriptions_user_time_idx
  on public.billing_subscriptions(user_id, created_at desc);

create table public.billing_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_id uuid unique references public.billing_subscriptions(id) on delete cascade,
  state public.billing_entitlement_state not null,
  valid_from timestamptz,
  valid_until timestamptz,
  feature_set text not null default 'premium' check (feature_set = 'premium'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_until is null or valid_from is null or valid_until >= valid_from),
  check ((state = 'promotional') or subscription_id is not null)
);
create index billing_entitlements_user_state_idx
  on public.billing_entitlements(user_id, state, valid_until);

create table public.billing_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider_event_id text not null unique check (char_length(provider_event_id) between 6 and 200),
  event_type text not null check (event_type like 'subscription.%'),
  provider_subscription_id text not null,
  provider_event_at timestamptz not null,
  signature_verified_at timestamptz not null default now(),
  normalized_payload jsonb not null check (jsonb_typeof(normalized_payload) = 'object'),
  processing_status text not null default 'received' check (
    processing_status in ('received', 'processed', 'ignored_out_of_order', 'orphaned', 'rejected')
  ),
  subscription_id uuid references public.billing_subscriptions(id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index billing_webhooks_subscription_time_idx
  on public.billing_webhook_events(provider_subscription_id, provider_event_at desc);

create table public.billing_payment_events (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.billing_subscriptions(id) on delete cascade,
  webhook_event_id uuid not null references public.billing_webhook_events(id) on delete cascade,
  provider_payment_id text not null unique,
  provider_status text not null,
  amount_subunits integer not null check (amount_subunits >= 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  captured boolean not null,
  created_at timestamptz not null default now()
);

create trigger billing_subscriptions_updated_at
before update on public.billing_subscriptions
for each row execute function public.set_updated_at();

create trigger billing_entitlements_updated_at
before update on public.billing_entitlements
for each row execute function public.set_updated_at();

alter table public.billing_subscriptions enable row level security;
alter table public.billing_entitlements enable row level security;
alter table public.billing_webhook_events enable row level security;
alter table public.billing_payment_events enable row level security;

revoke all on public.billing_subscriptions, public.billing_entitlements,
  public.billing_webhook_events, public.billing_payment_events from anon, authenticated;
grant select on public.billing_subscriptions, public.billing_entitlements to authenticated;
grant all on public.billing_subscriptions, public.billing_entitlements,
  public.billing_webhook_events, public.billing_payment_events to service_role;
grant usage, select on all sequences in schema public to service_role;

create policy billing_subscriptions_owner_read
on public.billing_subscriptions for select to authenticated
using (user_id = (select auth.uid()));

create policy billing_entitlements_owner_read
on public.billing_entitlements for select to authenticated
using (user_id = (select auth.uid()));

create or replace function public.reserve_razorpay_subscription(
  p_user_id uuid,
  p_provider_mode public.billing_provider_mode,
  p_provider_plan_id text,
  p_plan_key text,
  p_plan_name text,
  p_price_amount_subunits integer,
  p_price_currency text,
  p_billing_period text,
  p_billing_interval integer,
  p_total_count integer,
  p_idempotency_key text
)
returns table (
  subscription_id uuid,
  is_new boolean,
  same_idempotency_key boolean,
  creation_state public.billing_creation_state,
  provider_subscription_id text,
  existing_plan_key text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  reserved public.billing_subscriptions%rowtype;
begin
  if p_user_id is null or not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'billing user does not exist' using errcode = '22023';
  end if;

  select s.* into reserved
  from public.billing_subscriptions s
  where s.user_id = p_user_id and s.closed_at is null
  order by s.created_at desc
  limit 1;

  if found then
    return query select
      reserved.id,
      false,
      reserved.create_idempotency_key = p_idempotency_key,
      reserved.creation_state,
      reserved.provider_subscription_id,
      reserved.plan_key;
    return;
  end if;

  begin
    insert into public.billing_subscriptions (
      user_id, provider_mode, provider_plan_id, plan_key, plan_name,
      price_amount_subunits, price_currency, billing_period, billing_interval,
      total_count, create_idempotency_key
    ) values (
      p_user_id, p_provider_mode, p_provider_plan_id, p_plan_key, p_plan_name,
      p_price_amount_subunits, upper(p_price_currency), p_billing_period,
      p_billing_interval, p_total_count, p_idempotency_key
    ) returning * into reserved;

    return query select reserved.id, true, true, reserved.creation_state,
      reserved.provider_subscription_id, reserved.plan_key;
    return;
  exception when unique_violation then
    select s.* into reserved
    from public.billing_subscriptions s
    where s.user_id = p_user_id
      and (s.closed_at is null or s.create_idempotency_key = p_idempotency_key)
    order by (s.closed_at is null) desc, s.created_at desc
    limit 1;
    if not found then raise; end if;
    return query select
      reserved.id,
      false,
      reserved.create_idempotency_key = p_idempotency_key,
      reserved.creation_state,
      reserved.provider_subscription_id,
      reserved.plan_key;
  end;
end;
$$;

create or replace function public.complete_razorpay_subscription_creation(
  p_subscription_id uuid,
  p_provider_subscription_id text,
  p_provider_status text,
  p_start_at timestamptz,
  p_current_start timestamptz,
  p_current_end timestamptz,
  p_end_at timestamptz,
  p_charge_at timestamptz,
  p_paid_count integer,
  p_remaining_count integer,
  p_has_scheduled_changes boolean,
  p_change_scheduled_at timestamptz,
  p_entitlement_state public.billing_entitlement_state,
  p_valid_from timestamptz,
  p_valid_until timestamptz,
  p_closed boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  subscription_owner uuid;
begin
  update public.billing_subscriptions
  set provider_subscription_id = p_provider_subscription_id,
      provider_status = p_provider_status,
      creation_state = 'provider_created',
      start_at = p_start_at,
      current_start = p_current_start,
      current_end = p_current_end,
      end_at = p_end_at,
      charge_at = p_charge_at,
      paid_count = p_paid_count,
      remaining_count = p_remaining_count,
      has_scheduled_changes = p_has_scheduled_changes,
      change_scheduled_at = p_change_scheduled_at,
      entitlement_state = p_entitlement_state,
      last_reconciled_at = now(),
      last_error_code = null,
      closed_at = case when p_closed then now() else null end
  where id = p_subscription_id and creation_state = 'reserved'
  returning user_id into subscription_owner;

  if subscription_owner is null then return false; end if;

  insert into public.billing_entitlements (
    user_id, subscription_id, state, valid_from, valid_until
  ) values (
    subscription_owner, p_subscription_id, p_entitlement_state, p_valid_from, p_valid_until
  ) on conflict (subscription_id) do update set
    state = excluded.state,
    valid_from = excluded.valid_from,
    valid_until = excluded.valid_until;
  return true;
end;
$$;

create or replace function public.mark_razorpay_subscription_creation_failure(
  p_subscription_id uuid,
  p_error_code text,
  p_outcome_unknown boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare changed integer;
begin
  update public.billing_subscriptions
  set creation_state = case when p_outcome_unknown then 'creation_unknown'::public.billing_creation_state
                            else 'creation_failed'::public.billing_creation_state end,
      last_error_code = left(coalesce(nullif(trim(p_error_code), ''), 'provider_error'), 80),
      closed_at = case when p_outcome_unknown then null else now() end
  where id = p_subscription_id and creation_state = 'reserved';
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;

create or replace function public.record_razorpay_checkout_verification(
  p_user_id uuid,
  p_provider_subscription_id text,
  p_provider_payment_id text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare changed integer;
begin
  update public.billing_subscriptions
  set checkout_verified_at = coalesce(checkout_verified_at, now()),
      authorization_payment_id = coalesce(authorization_payment_id, p_provider_payment_id)
  where user_id = p_user_id
    and provider_subscription_id = p_provider_subscription_id
    and creation_state = 'provider_created'
    and (authorization_payment_id is null or authorization_payment_id = p_provider_payment_id);
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;

create or replace function public.sync_razorpay_subscription_snapshot(
  p_subscription_id uuid,
  p_provider_status text,
  p_start_at timestamptz,
  p_current_start timestamptz,
  p_current_end timestamptz,
  p_end_at timestamptz,
  p_charge_at timestamptz,
  p_paid_count integer,
  p_remaining_count integer,
  p_has_scheduled_changes boolean,
  p_change_scheduled_at timestamptz,
  p_cancel_at_period_end boolean,
  p_entitlement_state public.billing_entitlement_state,
  p_valid_from timestamptz,
  p_valid_until timestamptz,
  p_closed boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare subscription_owner uuid;
begin
  update public.billing_subscriptions
  set provider_status = p_provider_status,
      start_at = p_start_at,
      current_start = p_current_start,
      current_end = p_current_end,
      end_at = p_end_at,
      charge_at = p_charge_at,
      paid_count = p_paid_count,
      remaining_count = p_remaining_count,
      has_scheduled_changes = p_has_scheduled_changes,
      change_scheduled_at = p_change_scheduled_at,
      cancel_at_period_end = p_cancel_at_period_end,
      entitlement_state = p_entitlement_state,
      last_reconciled_at = now(),
      closed_at = case when p_closed then coalesce(closed_at, now()) else null end
  where id = p_subscription_id and creation_state = 'provider_created'
  returning user_id into subscription_owner;
  if subscription_owner is null then return false; end if;

  insert into public.billing_entitlements (
    user_id, subscription_id, state, valid_from, valid_until
  ) values (
    subscription_owner, p_subscription_id, p_entitlement_state, p_valid_from, p_valid_until
  ) on conflict (subscription_id) do update set
    state = excluded.state,
    valid_from = excluded.valid_from,
    valid_until = excluded.valid_until;
  return true;
end;
$$;

create or replace function public.process_razorpay_webhook_event(
  p_provider_event_id text,
  p_event_type text,
  p_provider_event_at timestamptz,
  p_provider_subscription_id text,
  p_billing_reference uuid,
  p_provider_plan_id text,
  p_provider_status text,
  p_start_at timestamptz,
  p_current_start timestamptz,
  p_current_end timestamptz,
  p_end_at timestamptz,
  p_charge_at timestamptz,
  p_paid_count integer,
  p_remaining_count integer,
  p_has_scheduled_changes boolean,
  p_change_scheduled_at timestamptz,
  p_entitlement_state public.billing_entitlement_state,
  p_valid_from timestamptz,
  p_valid_until timestamptz,
  p_closed boolean,
  p_payment_id text,
  p_payment_status text,
  p_payment_amount integer,
  p_payment_currency text,
  p_payment_captured boolean,
  p_normalized_payload jsonb
)
returns table (result text, subscription_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  event_row_id uuid;
  subscription_row public.billing_subscriptions%rowtype;
begin
  begin
    insert into public.billing_webhook_events (
      provider_event_id, event_type, provider_subscription_id, provider_event_at,
      normalized_payload
    ) values (
      p_provider_event_id, p_event_type, p_provider_subscription_id,
      p_provider_event_at, p_normalized_payload
    ) returning id into event_row_id;
  exception when unique_violation then
    return query select 'duplicate'::text, e.subscription_id
    from public.billing_webhook_events e
    where e.provider_event_id = p_provider_event_id;
    return;
  end;

  select s.* into subscription_row
  from public.billing_subscriptions s
  where s.provider_subscription_id = p_provider_subscription_id
     or (p_billing_reference is not null and s.id = p_billing_reference)
  order by (s.provider_subscription_id = p_provider_subscription_id) desc
  limit 1
  for update;

  if not found then
    update public.billing_webhook_events
    set processing_status = 'orphaned', processed_at = now()
    where id = event_row_id;
    return query select 'orphaned'::text, null::uuid;
    return;
  end if;

  if subscription_row.provider_plan_id <> p_provider_plan_id then
    update public.billing_webhook_events
    set processing_status = 'rejected', subscription_id = subscription_row.id,
        processed_at = now()
    where id = event_row_id;
    return query select 'plan_mismatch'::text, subscription_row.id;
    return;
  end if;

  -- Razorpay does not guarantee delivery order. For equal provider timestamps,
  -- accept only a transition that removes access; all possible grants wait for
  -- a provider reconciliation rather than risking an out-of-order upgrade.
  if subscription_row.last_provider_event_at is not null
     and (
       p_provider_event_at < subscription_row.last_provider_event_at
       or (
         p_provider_event_at = subscription_row.last_provider_event_at
         and not (
           subscription_row.entitlement_state in ('trialing', 'active', 'cancel_at_period_end')
           and p_entitlement_state not in ('trialing', 'active', 'cancel_at_period_end')
         )
       )
     ) then
    update public.billing_webhook_events
    set processing_status = 'ignored_out_of_order', subscription_id = subscription_row.id,
        processed_at = now()
    where id = event_row_id;
    return query select 'ignored_out_of_order'::text, subscription_row.id;
    return;
  end if;

  update public.billing_subscriptions
  set provider_subscription_id = p_provider_subscription_id,
      provider_status = p_provider_status,
      creation_state = 'provider_created',
      start_at = p_start_at,
      current_start = p_current_start,
      current_end = p_current_end,
      end_at = p_end_at,
      charge_at = p_charge_at,
      paid_count = p_paid_count,
      remaining_count = p_remaining_count,
      has_scheduled_changes = p_has_scheduled_changes,
      change_scheduled_at = p_change_scheduled_at,
      cancel_at_period_end = p_entitlement_state = 'cancel_at_period_end',
      entitlement_state = p_entitlement_state,
      last_provider_event_at = p_provider_event_at,
      last_provider_event_id = p_provider_event_id,
      last_error_code = null,
      closed_at = case when p_closed then coalesce(closed_at, now()) else null end
  where id = subscription_row.id;

  insert into public.billing_entitlements (
    user_id, subscription_id, state, valid_from, valid_until
  ) values (
    subscription_row.user_id, subscription_row.id, p_entitlement_state,
    p_valid_from, p_valid_until
  ) on conflict (subscription_id) do update set
    state = excluded.state,
    valid_from = excluded.valid_from,
    valid_until = excluded.valid_until;

  if p_payment_id is not null then
    insert into public.billing_payment_events (
      subscription_id, webhook_event_id, provider_payment_id, provider_status,
      amount_subunits, currency, captured
    ) values (
      subscription_row.id, event_row_id, p_payment_id,
      coalesce(p_payment_status, 'unknown'), coalesce(p_payment_amount, 0),
      upper(coalesce(p_payment_currency, subscription_row.price_currency)),
      coalesce(p_payment_captured, false)
    ) on conflict (provider_payment_id) do nothing;
  end if;

  update public.billing_webhook_events
  set processing_status = 'processed', subscription_id = subscription_row.id,
      processed_at = now()
  where id = event_row_id;
  return query select 'processed'::text, subscription_row.id;
end;
$$;

revoke execute on function public.reserve_razorpay_subscription(
  uuid, public.billing_provider_mode, text, text, text, integer, text, text,
  integer, integer, text
) from public, anon, authenticated;
revoke execute on function public.complete_razorpay_subscription_creation(
  uuid, text, text, timestamptz, timestamptz, timestamptz, timestamptz,
  timestamptz, integer, integer, boolean, timestamptz,
  public.billing_entitlement_state, timestamptz, timestamptz, boolean
) from public, anon, authenticated;
revoke execute on function public.mark_razorpay_subscription_creation_failure(
  uuid, text, boolean
) from public, anon, authenticated;
revoke execute on function public.record_razorpay_checkout_verification(
  uuid, text, text
) from public, anon, authenticated;
revoke execute on function public.sync_razorpay_subscription_snapshot(
  uuid, text, timestamptz, timestamptz, timestamptz, timestamptz, timestamptz,
  integer, integer, boolean, timestamptz, boolean,
  public.billing_entitlement_state, timestamptz, timestamptz, boolean
) from public, anon, authenticated;
revoke execute on function public.process_razorpay_webhook_event(
  text, text, timestamptz, text, uuid, text, text, timestamptz, timestamptz,
  timestamptz, timestamptz, timestamptz, integer, integer, boolean, timestamptz,
  public.billing_entitlement_state, timestamptz, timestamptz, boolean, text,
  text, integer, text, boolean, jsonb
) from public, anon, authenticated;

grant execute on function public.reserve_razorpay_subscription(
  uuid, public.billing_provider_mode, text, text, text, integer, text, text,
  integer, integer, text
) to service_role;
grant execute on function public.complete_razorpay_subscription_creation(
  uuid, text, text, timestamptz, timestamptz, timestamptz, timestamptz,
  timestamptz, integer, integer, boolean, timestamptz,
  public.billing_entitlement_state, timestamptz, timestamptz, boolean
) to service_role;
grant execute on function public.mark_razorpay_subscription_creation_failure(
  uuid, text, boolean
) to service_role;
grant execute on function public.record_razorpay_checkout_verification(
  uuid, text, text
) to service_role;
grant execute on function public.sync_razorpay_subscription_snapshot(
  uuid, text, timestamptz, timestamptz, timestamptz, timestamptz, timestamptz,
  integer, integer, boolean, timestamptz, boolean,
  public.billing_entitlement_state, timestamptz, timestamptz, boolean
) to service_role;
grant execute on function public.process_razorpay_webhook_event(
  text, text, timestamptz, text, uuid, text, text, timestamptz, timestamptz,
  timestamptz, timestamptz, timestamptz, integer, integer, boolean, timestamptz,
  public.billing_entitlement_state, timestamptz, timestamptz, boolean, text,
  text, integer, text, boolean, jsonb
) to service_role;

commit;
