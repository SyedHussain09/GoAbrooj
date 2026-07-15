import { RoadmapWorkspace } from "@/features/roadmap/roadmap-workspace";
import { loadRoadmap } from "@/lib/roadmap/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function RoadmapPage() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return <RoadmapWorkspace initialRoadmap={null} profileReady={false} />;
  }
  const [{ data: profile }, roadmap] = await Promise.all([
    supabase.from("profiles").select("onboarding_complete").maybeSingle(),
    loadRoadmap(supabase),
  ]);
  return (
    <RoadmapWorkspace
      initialRoadmap={roadmap}
      profileReady={Boolean(profile?.onboarding_complete)}
    />
  );
}
