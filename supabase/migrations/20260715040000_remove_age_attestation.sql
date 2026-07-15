-- GoAbrooj is an education and career-planning service. Onboarding no longer
-- asks for or stores an adult-age attestation.

drop function if exists public.complete_onboarding(
  text, boolean, text, text, text, text, text, numeric, text, text[], text,
  text, integer, integer, boolean, boolean
);

create function public.complete_onboarding(
  p_display_name text,
  p_goal_mode text,
  p_citizenship text,
  p_current_country text,
  p_city text,
  p_education_level text,
  p_experience_years numeric,
  p_current_role text,
  p_skills text[],
  p_destination_country text,
  p_budget_range text,
  p_timeline_days integer,
  p_weekly_learning_hours integer,
  p_service_consent boolean,
  p_ai_consent boolean
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  current_user_id uuid := auth.uid();
  normalized_mode public.goal_mode;
begin
  if current_user_id is null then raise exception 'authentication required'; end if;
  if p_service_consent is not true then
    raise exception 'required service consent missing';
  end if;
  if p_citizenship is null or p_current_country is null
    or p_citizenship !~ '^[A-Z]{2}$' or p_current_country !~ '^[A-Z]{2}$' then
    raise exception 'invalid country';
  end if;
  normalized_mode := p_goal_mode::public.goal_mode;

  insert into public.profiles (
    id, display_name, citizenship, current_country, city, education_level,
    experience_years, current_role_title, onboarding_complete
  ) values (
    current_user_id, trim(p_display_name), p_citizenship, p_current_country,
    nullif(trim(p_city), ''), p_education_level, p_experience_years,
    trim(p_current_role), true
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    citizenship = excluded.citizenship,
    current_country = excluded.current_country,
    city = excluded.city,
    education_level = excluded.education_level,
    experience_years = excluded.experience_years,
    current_role_title = excluded.current_role_title,
    onboarding_complete = true;

  insert into public.user_consents (user_id, purpose, granted, policy_version)
  values
    (current_user_id, 'service_processing', true, 'prelaunch-2026-07-15'),
    (current_user_id, 'ai_processing', coalesce(p_ai_consent, false), 'prelaunch-2026-07-15');

  delete from public.user_skills where user_id = current_user_id;
  insert into public.user_skills (user_id, skill_name)
  select current_user_id, min(trim(skill))
  from unnest(p_skills) skill
  where char_length(trim(skill)) between 1 and 80
  group by lower(trim(skill));

  update public.career_goals set active = false
  where user_id = current_user_id and active;
  insert into public.career_goals (user_id, mode, target_role, timeline_days)
  values (current_user_id, normalized_mode, trim(p_current_role), p_timeline_days);

  update public.mobility_goals set active = false
  where user_id = current_user_id and active;
  delete from public.destination_preferences where user_id = current_user_id;
  if p_destination_country is not null then
    if p_destination_country !~ '^[A-Z]{2}$' then
      raise exception 'invalid destination country';
    end if;
    insert into public.mobility_goals (
      user_id, origin_country, destination_country, route_type
    ) values (
      current_user_id, p_current_country, p_destination_country,
      case when normalized_mode = 'study-abroad' then 'study'
           when normalized_mode = 'compare-countries' then 'comparison'
           else 'work' end
    );
    insert into public.destination_preferences (user_id, country_code, priority)
    values (current_user_id, p_destination_country, 1);
  end if;

  insert into public.user_constraints (
    user_id, budget_range, weekly_learning_hours
  ) values (
    current_user_id, p_budget_range, p_weekly_learning_hours
  )
  on conflict (user_id) do update set
    budget_range = excluded.budget_range,
    weekly_learning_hours = excluded.weekly_learning_hours;
end;
$$;

revoke execute on function public.complete_onboarding(
  text, text, text, text, text, text, numeric, text, text[], text, text,
  integer, integer, boolean, boolean
) from public, anon;
grant execute on function public.complete_onboarding(
  text, text, text, text, text, text, numeric, text, text[], text, text,
  integer, integer, boolean, boolean
) to authenticated;

drop table if exists public.age_attestations;
