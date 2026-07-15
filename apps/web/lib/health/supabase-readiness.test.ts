import { describe, expect, it, vi } from "vitest";

import { probeSupabaseReadiness } from "./supabase-readiness";

const fixture = {
  publishableKey: "sb_publishable_test_fixture_not_a_secret",
  timeoutMs: 500,
  url: "https://fixture.supabase.co",
};

describe("Supabase readiness probe", () => {
  it("performs a bounded public countries query", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("[]", { status: 200 }));
    const result = await probeSupabaseReadiness(fixture, fetchMock);
    expect(result.status).toBe("reachable");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain("/rest/v1/countries?select=code&limit=1");
    expect(init?.headers).toEqual({
      accept: "application/json",
      apikey: fixture.publishableKey,
    });
  });

  it("returns a safe reason instead of a response body", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response("secret provider diagnostic", { status: 503 }),
      );
    const result = await probeSupabaseReadiness(fixture, fetchMock);
    expect(result).toMatchObject({
      status: "unreachable",
      reason: "data_api_rejected",
    });
    expect(JSON.stringify(result)).not.toContain("secret provider diagnostic");
  });
});
