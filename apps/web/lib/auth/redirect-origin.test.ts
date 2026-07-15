import { describe, expect, it } from "vitest";

import { resolveAuthRedirectOrigin } from "./redirect-origin";

describe("resolveAuthRedirectOrigin", () => {
  it("uses the configured production origin", () => {
    expect(
      resolveAuthRedirectOrigin(
        "https://goabrooj.in/path",
        "https://goabrooj.in",
      ),
    ).toBe("https://goabrooj.in");
  });

  it("allows loopback previews for authentication callbacks", () => {
    expect(
      resolveAuthRedirectOrigin("https://goabrooj.in", "http://localhost:3000"),
    ).toBe("http://localhost:3000");
    expect(
      resolveAuthRedirectOrigin("https://goabrooj.in", "http://127.0.0.1:3010"),
    ).toBe("http://127.0.0.1:3010");
  });

  it("rejects untrusted and malformed origins", () => {
    expect(
      resolveAuthRedirectOrigin(
        "https://goabrooj.in",
        "https://attacker.example",
      ),
    ).toBe("https://goabrooj.in");
    expect(resolveAuthRedirectOrigin("https://goabrooj.in", "not a url")).toBe(
      "https://goabrooj.in",
    );
  });
});
