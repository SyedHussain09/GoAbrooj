import { describe, expect, it } from "vitest";

import {
  isPublicNetworkAddress,
  redactForLog,
  validateSourceUrl,
} from "./index";

describe("security primitives", () => {
  it("redacts nested credentials", () => {
    expect(
      redactForLog({
        authorization: "Bearer fixture",
        nested: { apiKey: "fixture" },
      }),
    ).toEqual({
      authorization: "[REDACTED]",
      nested: { apiKey: "[REDACTED]" },
    });
  });

  it.each([
    "127.0.0.1",
    "10.0.0.2",
    "169.254.1.1",
    "192.168.1.1",
    "::1",
    "fd00::1",
  ])("blocks private address %s", (address) =>
    expect(isPublicNetworkAddress(address)).toBe(false),
  );

  it("accepts only an approved HTTPS source", () => {
    const policy = { allowedHosts: new Set(["u.ae"]) };
    expect(
      validateSourceUrl("https://u.ae/en/example#section", policy).toString(),
    ).toBe("https://u.ae/en/example");
    expect(() => validateSourceUrl("http://u.ae/example", policy)).toThrow();
    expect(() =>
      validateSourceUrl("https://localhost/example", policy),
    ).toThrow();
    expect(() =>
      validateSourceUrl("https://example.com/example", policy),
    ).toThrow();
  });
});
