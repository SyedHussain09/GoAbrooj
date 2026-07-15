create or replace function public.update_user_preferences(
  p_reduced_motion boolean,
  p_email_service_messages boolean,
  p_email_marketing boolean
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then raise exception 'authentication required'; end if;

  insert into public.user_preferences (
    user_id,
    preferred_language,
    reduced_motion,
    email_service_messages,
    email_marketing,
    updated_at
  ) values (
    current_user_id,
    'en',
    coalesce(p_reduced_motion, false),
    coalesce(p_email_service_messages, true),
    coalesce(p_email_marketing, false),
    now()
  )
  on conflict (user_id) do update set
    reduced_motion = excluded.reduced_motion,
    email_service_messages = excluded.email_service_messages,
    email_marketing = excluded.email_marketing,
    updated_at = now();

  insert into public.user_consents (
    user_id, purpose, granted, policy_version
  ) values (
    current_user_id,
    'marketing',
    coalesce(p_email_marketing, false),
    'prelaunch-2026-07-15'
  );
end;
$$;

revoke execute on function public.update_user_preferences(
  boolean, boolean, boolean
) from public, anon;
grant execute on function public.update_user_preferences(
  boolean, boolean, boolean
) to authenticated;
