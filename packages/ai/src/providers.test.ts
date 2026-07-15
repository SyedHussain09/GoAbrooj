import { describe, expect, it, vi } from "vitest";

import { NvidiaEmbeddingProvider, OpenAiCompatibleProvider } from "./providers";

describe("OpenAI-compatible AI providers", () => {
  it("sends a bounded no-tools request and records usage without exposing the key", async () => {
    const fetchImpl = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        const headers = new Headers(init?.headers);
        expect(headers.get("authorization")).toBe("Bearer test-only-key");
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        expect(body).toMatchObject({
          model: "openai/gpt-oss-20b",
          max_tokens: 64,
          n: 1,
          stream: false,
          reasoning_effort: "low",
          response_format: { type: "json_object" },
        });
        expect(body).not.toHaveProperty("tools");
        return new Response(
          JSON.stringify({
            id: "fixture-response",
            model: "openai/gpt-oss-20b",
            choices: [
              {
                finish_reason: "stop",
                message: { content: '{"status":"ok"}' },
              },
            ],
            usage: { prompt_tokens: 100, completion_tokens: 20 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    );
    const provider = new OpenAiCompatibleProvider({
      name: "groq",
      apiKey: "test-only-key",
      baseUrl: "https://api.groq.com/openai/v1",
      model: "openai/gpt-oss-20b",
      timeoutMs: 1_000,
      maxRetries: 0,
      maxInputCharacters: 1_000,
      pricing: {
        inputUsdPerMillionTokens: 0.075,
        outputUsdPerMillionTokens: 0.3,
      },
      reasoningEffort: "low",
      fetchImpl,
    });

    await expect(
      provider.generateText(
        {
          task: "answer",
          input: "Use only the supplied evidence.",
          requestId: "fixture-request",
          privacy: "public",
          maxOutputTokens: 64,
          responseFormat: "json",
        },
        new AbortController().signal,
      ),
    ).resolves.toMatchObject({
      provider: "groq",
      model: "openai/gpt-oss-20b",
      text: '{"status":"ok"}',
      inputTokens: 100,
      outputTokens: 20,
      estimatedCostMicrousd: 14,
      finishReason: "stop",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("rejects provider errors without copying response bodies into errors", async () => {
    const provider = new OpenAiCompatibleProvider({
      name: "groq",
      apiKey: "test-only-key",
      baseUrl: "https://api.groq.com/openai/v1",
      model: "openai/gpt-oss-20b",
      timeoutMs: 1_000,
      maxRetries: 0,
      maxInputCharacters: 1_000,
      pricing: {
        inputUsdPerMillionTokens: 0.075,
        outputUsdPerMillionTokens: 0.3,
      },
      fetchImpl: async () =>
        new Response("provider diagnostic containing secret material", {
          status: 401,
        }),
    });

    await expect(
      provider.generateText(
        {
          task: "answer",
          input: "fixture",
          requestId: "fixture-request",
          privacy: "public",
          maxOutputTokens: 16,
        },
        new AbortController().signal,
      ),
    ).rejects.toThrow("AI provider returned HTTP 401.");
  });
});

describe("NVIDIA embeddings", () => {
  it("uses passage/query mode and enforces the configured vector dimensions", async () => {
    const fetchImpl = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        expect(body).toMatchObject({
          model: "nvidia/llama-nemotron-embed-1b-v2",
          input_type: "query",
          encoding_format: "float",
          truncate: "END",
        });
        return new Response(
          JSON.stringify({
            data: [{ index: 0, embedding: [0.1, 0.2, 0.3] }],
            usage: { prompt_tokens: 4 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    );
    const provider = new NvidiaEmbeddingProvider({
      apiKey: "test-only-key",
      baseUrl: "https://integrate.api.nvidia.com/v1",
      model: "nvidia/llama-nemotron-embed-1b-v2",
      dimensions: 3,
      timeoutMs: 1_000,
      maxRetries: 0,
      maxBatchSize: 4,
      maxInputCharacters: 1_000,
      fetchImpl,
    });

    await expect(
      provider.embed(
        {
          input: ["verified query"],
          inputType: "query",
          requestId: "fixture-embedding",
        },
        new AbortController().signal,
      ),
    ).resolves.toMatchObject({
      model: "nvidia/llama-nemotron-embed-1b-v2",
      dimensions: 3,
      vectors: [[0.1, 0.2, 0.3]],
      inputTokens: 4,
    });
  });
});
