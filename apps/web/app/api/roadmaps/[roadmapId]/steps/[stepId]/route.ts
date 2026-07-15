import { NextResponse } from "next/server";
import { z } from "zod";

import { readBoundedJsonRequest } from "@goabrooj/security";

import {
  isSameOriginMutation,
  privateNoStoreHeaders,
} from "@/lib/payments/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const identifiersSchema = z.object({
  roadmapId: z.string().uuid(),
  stepId: z.string().uuid(),
});
const progressSchema = z.object({
  status: z.enum(["not_started", "in_progress", "completed", "blocked"]),
  note: z.string().trim().max(500).nullable().optional(),
});

function reply(message: string, status: number) {
  return NextResponse.json(
    { message },
    { status, headers: privateNoStoreHeaders() },
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ roadmapId: string; stepId: string }> },
) {
  if (!isSameOriginMutation(request)) {
    return reply("The progress request origin was rejected.", 403);
  }
  const identifiers = identifiersSchema.safeParse(await context.params);
  if (!identifiers.success) return reply("Invalid roadmap step.", 400);
  const body = await readBoundedJsonRequest(request, 2_048);
  if (!body.success)
    return reply("A small JSON request is required.", body.status);
  const parsed = progressSchema.safeParse(body.data);
  if (!parsed.success) return reply("Invalid progress update.", 400);

  const supabase = await createServerSupabaseClient();
  if (!supabase) return reply("Secure roadmap storage is unavailable.", 503);
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  if (claimsError || typeof claimsData?.claims?.sub !== "string") {
    return reply("Your secure session has expired. Sign in again.", 401);
  }

  const { data: roadmap, error: roadmapError } = await supabase
    .from("roadmap_versions")
    .select("id")
    .eq("id", identifiers.data.roadmapId)
    .eq("status", "active")
    .maybeSingle();
  if (roadmapError || !roadmap) return reply("Active roadmap not found.", 404);

  const note = parsed.data.note?.trim() || null;
  const { data: progress, error: updateError } = await supabase
    .from("roadmap_step_progress")
    .update({
      status: parsed.data.status,
      note,
      completed_at:
        parsed.data.status === "completed" ? new Date().toISOString() : null,
    })
    .eq("roadmap_id", identifiers.data.roadmapId)
    .eq("step_id", identifiers.data.stepId)
    .select("status, note")
    .maybeSingle();
  if (updateError || !progress)
    return reply("Progress could not be saved.", 404);

  return NextResponse.json({ progress }, { headers: privateNoStoreHeaders() });
}
