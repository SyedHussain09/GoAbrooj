import { describe, expect, it } from "vitest";

import { inspectClientEnvironment } from "./client";

describe("client environment", () => {
  it("keeps Supabase unconfigured when both public values are absent", () => {
    const inspection = inspectClientEnvironment({});
    expect(inspection.success).toBe(true);
    if (!inspection.success) return;
    expect(inspection.environment.NEXT_PUBLIC_SUPABASE_URL).toBeUndefined();
  });

  it("rejects an insecure remote Supabase URL", () => {
    const inspection = inspectClientEnvironment({
      NEXT_PUBLIC_SUPABASE_URL: "http://fixture.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
        "sb_publishable_test_fixture_not_a_secret",
    });
    expect(inspection.success).toBe(false);
  });

  it("allows loopback HTTP for the local Supabase stack", () => {
    const inspection = inspectClientEnvironment({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
        "sb_publishable_test_fixture_not_a_secret",
    });
    expect(inspection.success).toBe(true);
  });
});
