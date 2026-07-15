begin;

set local search_path = public, extensions;

alter table public.ai_usage_events
  drop constraint if exists ai_usage_events_provider_check;

alter table public.ai_usage_events
  add constraint ai_usage_events_provider_check
  check (provider is null or provider in ('nvidia','groq'));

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
    or p_provider is null or p_provider not in ('nvidia','groq')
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

revoke all on function public.finalize_ai_usage(
  uuid, text, text, text, integer, integer, integer, bigint, text, text
) from public, anon, authenticated;
grant execute on function public.finalize_ai_usage(
  uuid, text, text, text, integer, integer, integer, bigint, text, text
) to service_role;

commit;
