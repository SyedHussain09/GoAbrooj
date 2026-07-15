import { describe, expect, it } from "vitest";

import { classifyAuthFailure } from "./auth-errors";

describe("auth failure classification", () => {
  it("separates a missing session from provider downtime", () => {
    expect(
      classifyAuthFailure({ code: "session_not_found", status: 400 }),
    ).toBe("anonymous");
    expect(
      classifyAuthFailure({ code: "unexpected_failure", status: 503 }),
    ).toBe("unavailable");
  });

  it("recognizes provider throttling without exposing its message", () => {
    expect(
      classifyAuthFailure({
        code: "over_request_rate_limit",
        message: "provider detail must not escape",
        status: 429,
      }),
    ).toBe("rate_limited");
  });
});
