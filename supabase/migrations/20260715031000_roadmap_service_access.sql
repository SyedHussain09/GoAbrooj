begin;

-- RLS remains enabled and browser roles remain denied. This explicit grant lets
-- trusted server-side operations and secret-safe deployment probes inspect the
-- private roadmap schema without relying on implicit default privileges.
grant select on public.roadmap_versions, public.roadmap_steps,
  public.roadmap_step_progress to service_role;

commit;
