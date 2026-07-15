begin;

-- The webhook RPC returns a column named subscription_id. Qualify the
-- entitlement conflict target by constraint name so PL/pgSQL cannot confuse
-- the output parameter with the table column.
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
  -- accept only a transition that removes access; possible grants wait for
  -- provider reconciliation rather than risking an out-of-order upgrade.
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
  ) on conflict on constraint billing_entitlements_subscription_id_key do update set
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

revoke execute on function public.process_razorpay_webhook_event(
  text, text, timestamptz, text, uuid, text, text, timestamptz, timestamptz,
  timestamptz, timestamptz, timestamptz, integer, integer, boolean, timestamptz,
  public.billing_entitlement_state, timestamptz, timestamptz, boolean, text,
  text, integer, text, boolean, jsonb
) from public, anon, authenticated;

grant execute on function public.process_razorpay_webhook_event(
  text, text, timestamptz, text, uuid, text, text, timestamptz, timestamptz,
  timestamptz, timestamptz, timestamptz, integer, integer, boolean, timestamptz,
  public.billing_entitlement_state, timestamptz, timestamptz, boolean, text,
  text, integer, text, boolean, jsonb
) to service_role;

commit;
