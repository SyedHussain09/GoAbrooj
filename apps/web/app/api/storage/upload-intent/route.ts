import {
  PRIVATE_UPLOAD_BUCKET,
  SIGNED_UPLOAD_TTL_SECONDS,
  validatePrivateUpload,
} from "@goabrooj/database";
import { readBoundedJsonRequest } from "@goabrooj/security";
import { NextResponse } from "next/server";
import { z } from "zod";

import { inspectCurrentServerEnvironment } from "@/lib/server-environment";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const uploadRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().positive(),
});

function failure(status: number, code: string, message: string) {
  return NextResponse.json(
    { error: { code, message } },
    {
      status,
      headers: {
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    },
  );
}

export async function POST(request: Request) {
  const requestUrl = new URL(request.url);
  if (request.headers.get("origin") !== requestUrl.origin) {
    return failure(
      403,
      "origin_rejected",
      "The upload request origin was rejected.",
    );
  }
  const requestBody = await readBoundedJsonRequest(request, 4_096);
  if (!requestBody.success)
    return failure(
      requestBody.status,
      requestBody.status === 413 ? "request_too_large" : "invalid_json",
      "Send upload metadata as a small JSON request.",
    );

  const inspection = inspectCurrentServerEnvironment();
  if (!inspection.success) {
    return failure(
      503,
      "configuration_invalid",
      "Private uploads are unavailable because server configuration is invalid.",
    );
  }
  if (!inspection.environment.UPLOADS_ENABLED) {
    return failure(503, "uploads_disabled", "Private uploads are not enabled.");
  }

  const parsed = uploadRequestSchema.safeParse(requestBody.data);
  if (!parsed.success) {
    return failure(
      400,
      "invalid_upload",
      "Check the selected file and try again.",
    );
  }
  const validated = validatePrivateUpload({
    byteLength: parsed.data.sizeBytes,
    contentType: parsed.data.contentType,
    fileName: parsed.data.fileName,
    maxBytes: inspection.environment.MAX_UPLOAD_BYTES,
  });
  if (!validated.success) {
    const message =
      validated.reason === "too_large"
        ? `Files must be ${Math.floor(inspection.environment.MAX_UPLOAD_BYTES / 1_048_576)} MiB or smaller.`
        : "Use a PDF, DOCX, PNG, or JPEG file whose extension matches its type.";
    return failure(400, validated.reason, message);
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return failure(
      503,
      "supabase_unconfigured",
      "Private storage is not configured.",
    );
  }

  try {
    const { data: claimsData, error: claimsError } =
      await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    if (claimsError || typeof userId !== "string") {
      return failure(
        401,
        "authentication_required",
        "Sign in before uploading a file.",
      );
    }

    const intentId = crypto.randomUUID();
    const storagePath = `${userId}/${intentId}.${validated.extension}`;
    const { error: reservationError } = await supabase.rpc(
      "reserve_document_upload_intent",
      {
        p_intent_id: intentId,
        p_storage_path: storagePath,
        p_content_type: validated.contentType,
        p_byte_length: parsed.data.sizeBytes,
      },
    );
    if (reservationError) {
      return reservationError.code === "P0001"
        ? failure(
            429,
            "rate_limited",
            "Too many upload requests. Try again later.",
          )
        : failure(
            503,
            "reservation_failed",
            "A secure upload could not be reserved.",
          );
    }

    const { data: signed, error: signingError } = await supabase.storage
      .from(PRIVATE_UPLOAD_BUCKET)
      .createSignedUploadUrl(storagePath, { upsert: false });
    if (signingError || !signed?.token) {
      return failure(
        503,
        "signing_failed",
        "A secure upload could not be started.",
      );
    }

    return NextResponse.json(
      {
        bucket: PRIVATE_UPLOAD_BUCKET,
        expiresIn: SIGNED_UPLOAD_TTL_SECONDS,
        maxBytes: inspection.environment.MAX_UPLOAD_BYTES,
        path: storagePath,
        token: signed.token,
      },
      {
        status: 201,
        headers: {
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
        },
      },
    );
  } catch {
    return failure(
      503,
      "storage_unavailable",
      "Private storage is temporarily unavailable.",
    );
  }
}
