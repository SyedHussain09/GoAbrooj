import { NextResponse } from "next/server";

import { readBoundedJsonRequest } from "@goabrooj/security";

import { preferencesSchema } from "@/features/settings/preferences-schema";
import {
  isSameOriginMutation,
  privateNoStoreHeaders,
} from "@/lib/payments/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function reply(message: string, status: number) {
  return NextResponse.json(
    { message },
    { status, headers: privateNoStoreHeaders() },
  );
}

export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) {
    return reply("The preference request origin was rejected.", 403);
  }
  const body = await readBoundedJsonRequest(request, 2_048);
  if (!body.success)
    return reply("Send a small preference update.", body.status);
  const parsed = preferencesSchema.safeParse(body.data);
  if (!parsed.success) return reply("Review the preference controls.", 400);

  const supabase = await createServerSupabaseClient();
  if (!supabase) return reply("Secure preferences are unavailable.", 503);
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();
  if (claimsError || typeof claimsData?.claims?.sub !== "string") {
    return reply("Your secure session has expired. Sign in again.", 401);
  }

  const { error } = await supabase.rpc("update_user_preferences", {
    p_reduced_motion: parsed.data.reducedMotion,
    p_email_service_messages: parsed.data.emailServiceMessages,
    p_email_marketing: parsed.data.emailMarketing,
  });
  if (error) return reply("Your preferences could not be saved safely.", 500);
  return reply("Your preferences are saved.", 200);
}
