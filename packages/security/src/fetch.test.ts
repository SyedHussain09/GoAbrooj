import { describe, expect, it } from "vitest";

import { secureFetchApprovedResource } from "./fetch";

describe("bounded source fetch", () => {
  it("hashes a bounded approved response after a public DNS check", async () => {
    const result = await secureFetchApprovedResource(
      "https://official.example/guide",
      {
        allowedHosts: new Set(["official.example"]),
        timeoutMs: 1_000,
        maxBytes: 100,
        lookupImpl: (async () => [{ address: "8.8.8.8", family: 4 }]) as never,
        fetchImpl: (async () =>
          new Response("reviewed fixture", {
            headers: { "content-type": "text/plain" },
          })) as never,
      },
    );
    expect(result.bytes.byteLength).toBe(16);
    expect(result.contentHash).toHaveLength(64);
  });

  it("rejects a private DNS resolution before fetching", async () => {
    let called = false;
    await expect(
      secureFetchApprovedResource("https://official.example/guide", {
        allowedHosts: new Set(["official.example"]),
        timeoutMs: 1_000,
        maxBytes: 100,
        lookupImpl: (async () => [
          { address: "127.0.0.1", family: 4 },
        ]) as never,
        fetchImpl: (async () => {
          called = true;
          return new Response("unsafe");
        }) as never,
      }),
    ).rejects.toThrow(/private or reserved/);
    expect(called).toBe(false);
  });
});
