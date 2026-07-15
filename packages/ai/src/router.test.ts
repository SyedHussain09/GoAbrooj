import { describe, expect, it } from "vitest";

import type { AiProvider, AiRequest } from "./index";
import { AiRouter, AiUnavailableError } from "./index";

const request: AiRequest = {
  task: "classify",
  input: "fixture",
  requestId: "request-fixture",
  privacy: "public",
  maxOutputTokens: 32,
};

function provider(
  name: "nvidia" | "groq",
  model: string,
  succeeds: boolean,
): AiProvider {
  return {
    name,
    model,
    async healthCheck() {
      return succeeds;
    },
    async generateText() {
      if (!succeeds) throw new Error("provider unavailable");
      return {
        provider: name,
        model,
        text: "ok",
        inputTokens: 1,
        outputTokens: 1,
        latencyMs: 1,
        estimatedCostMicrousd: 1,
        finishReason: "stop",
      };
    },
  };
}

describe("AI router", () => {
  it("uses only enabled allowlisted providers and an explicit fallback", async () => {
    const providers = new Map([
      ["nvidia" as const, provider("nvidia", "evaluated-primary", false)],
      ["groq" as const, provider("groq", "evaluated-fallback", true)],
    ]);
    const router = new AiRouter(providers, {
      enabled: new Set(["nvidia", "groq"]),
      allowedModels: new Map([
        ["nvidia", new Set(["evaluated-primary"])],
        ["groq", new Set(["evaluated-fallback"])],
      ]),
      fallbackOrder: ["nvidia", "groq"],
      allowSensitiveDocuments: false,
    });
    await expect(
      router.generateText(request, new AbortController().signal),
    ).resolves.toMatchObject({
      provider: "groq",
    });
  });

  it("fails closed for sensitive documents", async () => {
    const router = new AiRouter(new Map(), {
      enabled: new Set(),
      allowedModels: new Map(),
      fallbackOrder: [],
      allowSensitiveDocuments: false,
    });
    await expect(
      router.generateText(
        { ...request, privacy: "sensitive-document" },
        new AbortController().signal,
      ),
    ).rejects.toBeInstanceOf(AiUnavailableError);
  });

  it("enforces task, input, and output policy before calling a provider", async () => {
    const called: string[] = [];
    const testProvider = provider("groq", "evaluated", true);
    const original = testProvider.generateText;
    testProvider.generateText = async (...arguments_) => {
      called.push("provider");
      return original(...arguments_);
    };
    const router = new AiRouter(new Map([["groq", testProvider]]), {
      enabled: new Set(["groq"]),
      allowedModels: new Map([["groq", new Set(["evaluated"])]]),
      fallbackOrder: ["groq"],
      allowSensitiveDocuments: false,
      allowedTasks: new Set(["answer"]),
      maxInputCharacters: 10,
      maxOutputTokens: 16,
    });

    await expect(
      router.generateText(request, new AbortController().signal),
    ).rejects.toThrow(/task is disabled/i);
    await expect(
      router.generateText(
        { ...request, task: "answer", input: "more than ten" },
        new AbortController().signal,
      ),
    ).rejects.toThrow(/input policy/i);
    await expect(
      router.generateText(
        { ...request, task: "answer", maxOutputTokens: 17 },
        new AbortController().signal,
      ),
    ).rejects.toThrow(/output policy/i);
    expect(called).toEqual([]);
  });
});
