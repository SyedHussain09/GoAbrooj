import { describe, expect, it } from "vitest";

import { readBoundedJsonRequest } from "./request";

describe("bounded JSON requests", () => {
  it("parses a valid JSON request inside the byte limit", async () => {
    const result = await readBoundedJsonRequest(
      new Request("https://fixture.invalid/api", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan: "weekly" }),
      }),
      128,
    );
    expect(result).toEqual({ success: true, data: { plan: "weekly" } });
  });

  it("rejects non-JSON content types", async () => {
    const result = await readBoundedJsonRequest(
      new Request("https://fixture.invalid/api", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: "{}",
      }),
      128,
    );
    expect(result).toEqual({ success: false, status: 415 });
  });

  it("stops a streamed body that exceeds the actual limit", async () => {
    const result = await readBoundedJsonRequest(
      new Request("https://fixture.invalid/api", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: "x".repeat(256) }),
      }),
      64,
    );
    expect(result).toEqual({ success: false, status: 413 });
  });

  it("rejects malformed JSON without exposing parser details", async () => {
    const result = await readBoundedJsonRequest(
      new Request("https://fixture.invalid/api", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{broken",
      }),
      128,
    );
    expect(result).toEqual({ success: false, status: 400 });
  });
});
