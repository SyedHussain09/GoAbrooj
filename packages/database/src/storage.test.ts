import { describe, expect, it } from "vitest";

import { PRIVATE_UPLOAD_MAX_BYTES, validatePrivateUpload } from "./storage";

describe("private upload validation", () => {
  it("canonicalizes a JPEG extension", () => {
    expect(
      validatePrivateUpload({
        byteLength: 32,
        contentType: "image/jpeg",
        fileName: "evidence.JPEG",
      }),
    ).toEqual({ success: true, extension: "jpg", contentType: "image/jpeg" });
  });

  it("rejects MIME and extension mismatches", () => {
    expect(
      validatePrivateUpload({
        byteLength: 32,
        contentType: "application/pdf",
        fileName: "evidence.png",
      }),
    ).toEqual({ success: false, reason: "extension_mismatch" });
  });

  it("enforces the hard storage ceiling", () => {
    expect(
      validatePrivateUpload({
        byteLength: PRIVATE_UPLOAD_MAX_BYTES + 1,
        contentType: "application/pdf",
        fileName: "evidence.pdf",
        maxBytes: PRIVATE_UPLOAD_MAX_BYTES * 2,
      }),
    ).toEqual({ success: false, reason: "too_large" });
  });
});
