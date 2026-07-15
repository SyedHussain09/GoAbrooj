begin;

drop policy roadmap_progress_own_update on public.roadmap_step_progress;
create policy roadmap_progress_own_update
on public.roadmap_step_progress for update to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.roadmap_versions roadmap
    where roadmap.id = roadmap_id
      and roadmap.user_id = (select auth.uid())
      and roadmap.status = 'active'
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.roadmap_versions roadmap
    where roadmap.id = roadmap_id
      and roadmap.user_id = (select auth.uid())
      and roadmap.status = 'active'
  )
  and exists (
    select 1 from public.roadmap_steps step
    where step.id = step_id and step.roadmap_id = roadmap_id
  )
);

commit;
