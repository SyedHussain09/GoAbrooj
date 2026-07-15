export const PRIVATE_UPLOAD_BUCKET = "user-documents-quarantine" as const;

export const PRIVATE_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const SIGNED_UPLOAD_TTL_SECONDS = 2 * 60 * 60;

export const PRIVATE_UPLOAD_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/png",
  "image/jpeg",
] as const;

export type PrivateUploadMimeType = (typeof PRIVATE_UPLOAD_MIME_TYPES)[number];

const EXTENSION_BY_MIME_TYPE: Record<PrivateUploadMimeType, string> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "image/png": "png",
  "image/jpeg": "jpg",
};

export type PrivateUploadValidationResult =
  | { success: true; extension: string; contentType: PrivateUploadMimeType }
  | {
      success: false;
      reason: "empty" | "too_large" | "unsupported_type" | "extension_mismatch";
    };

export function validatePrivateUpload(input: {
  byteLength: number;
  contentType: string;
  fileName: string;
  maxBytes?: number;
}): PrivateUploadValidationResult {
  if (!Number.isSafeInteger(input.byteLength) || input.byteLength < 1) {
    return { success: false, reason: "empty" };
  }

  const maximum = Math.min(
    input.maxBytes ?? PRIVATE_UPLOAD_MAX_BYTES,
    PRIVATE_UPLOAD_MAX_BYTES,
  );
  if (input.byteLength > maximum) {
    return { success: false, reason: "too_large" };
  }

  if (
    !PRIVATE_UPLOAD_MIME_TYPES.includes(
      input.contentType as PrivateUploadMimeType,
    )
  ) {
    return { success: false, reason: "unsupported_type" };
  }

  const contentType = input.contentType as PrivateUploadMimeType;
  const extension = EXTENSION_BY_MIME_TYPE[contentType];
  const suppliedExtension = input.fileName.split(".").pop()?.toLowerCase();
  const extensionMatches =
    suppliedExtension === extension ||
    (contentType === "image/jpeg" && suppliedExtension === "jpeg");
  if (!extensionMatches) {
    return { success: false, reason: "extension_mismatch" };
  }

  return { success: true, extension, contentType };
}
