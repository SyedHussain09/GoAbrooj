import { z } from "zod";

import type {
  AiProvider,
  AiProviderName,
  AiRequest,
  AiResponse,
} from "./index";

const chatResponseSchema = z.object({
  id: z.string().optional(),
  model: z.string().optional(),
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullable().optional(),
        message: z.object({ content: z.string().nullable() }),
      }),
    )
    .min(1),
  usage: z.object({
    prompt_tokens: z.number().int().nonnegative(),
    completion_tokens: z.number().int().nonnegative(),
  }),
});

const embeddingResponseSchema = z.object({
  data: z
    .array(
      z.object({
        index: z.number().int().nonnegative(),
        embedding: z.array(z.number().finite()).min(1),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number().int().nonnegative().optional(),
      total_tokens: z.number().int().nonnegative().optional(),
    })
    .optional(),
});

export interface ModelPricing {
  inputUsdPerMillionTokens: number;
  outputUsdPerMillionTokens: number;
}

export interface OpenAiCompatibleProviderOptions {
  name: AiProviderName;
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  maxRetries: number;
  maxInputCharacters: number;
  pricing: ModelPricing;
  additionalHeaders?: Readonly<Record<string, string>>;
  reasoningEffort?: "low" | "medium" | "high";
  fetchImpl?: typeof fetch;
}

export interface EmbeddingRequest {
  input: readonly string[];
  inputType: "passage" | "query";
  requestId: string;
}

export interface EmbeddingResponse {
  provider: "nvidia";
  model: string;
  dimensions: number;
  vectors: number[][];
  inputTokens: number | null;
  latencyMs: number;
}

export interface EmbeddingProvider {
  readonly name: "nvidia";
  readonly model: string;
  readonly dimensions: number;
  embed(
    request: EmbeddingRequest,
    signal: AbortSignal,
  ): Promise<EmbeddingResponse>;
}

export interface NvidiaEmbeddingProviderOptions {
  apiKey: string;
  baseUrl: string;
  model: string;
  dimensions: number;
  timeoutMs: number;
  maxRetries: number;
  maxBatchSize: number;
  maxInputCharacters: number;
  fetchImpl?: typeof fetch;
}

function endpoint(baseUrl: string, path: string): URL {
  const normalized = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(path.replace(/^\//, ""), normalized);
}

function combinedSignal(signal: AbortSignal, timeoutMs: number): AbortSignal {
  return AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
}

function retryDelayMilliseconds(response: Response, attempt: number): number {
  const retryAfter = Number(response.headers.get("retry-after"));
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1_000, 2_000);
  }
  return Math.min(150 * 2 ** attempt, 1_000);
}

function shouldRetry(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

async function wait(milliseconds: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) throw signal.reason;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, milliseconds);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

async function readBoundedJson(
  response: Response,
  maximumBytes = 2_000_000,
): Promise<unknown> {
  const declaredLength = Number(response.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > maximumBytes) {
    throw new Error("AI provider response exceeded the size limit.");
  }
  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > maximumBytes) {
    throw new Error("AI provider response exceeded the size limit.");
  }
  return JSON.parse(text);
}

export function estimateCostMicrousd(
  pricing: ModelPricing,
  inputTokens: number,
  outputTokens: number,
): number {
  return Math.max(
    0,
    Math.round(
      inputTokens * pricing.inputUsdPerMillionTokens +
        outputTokens * pricing.outputUsdPerMillionTokens,
    ),
  );
}

export class OpenAiCompatibleProvider implements AiProvider {
  readonly name: AiProviderName;
  readonly model: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: OpenAiCompatibleProviderOptions) {
    this.name = options.name;
    this.model = options.model;
    this.fetchImpl = options.fetchImpl ?? fetch;
    if (!options.apiKey.trim()) throw new Error("AI provider key is required.");
    if (options.maxRetries < 0 || options.maxRetries > 2) {
      throw new Error("AI retries must be between zero and two.");
    }
  }

  private headers(): HeadersInit {
    return {
      authorization: `Bearer ${this.options.apiKey}`,
      "content-type": "application/json",
      ...this.options.additionalHeaders,
    };
  }

  async healthCheck(signal: AbortSignal): Promise<boolean> {
    try {
      const response = await this.fetchImpl(
        endpoint(this.options.baseUrl, "models"),
        {
          method: "GET",
          headers: this.headers(),
          signal: combinedSignal(signal, this.options.timeoutMs),
        },
      );
      await response.body?.cancel();
      return response.ok;
    } catch {
      return false;
    }
  }

  async generateText(
    request: AiRequest,
    signal: AbortSignal,
  ): Promise<AiResponse> {
    if (!request.input.trim()) throw new Error("AI input is required.");
    if (request.input.length > this.options.maxInputCharacters) {
      throw new Error("AI input exceeds the provider limit.");
    }
    if (request.maxOutputTokens < 1) {
      throw new Error("AI output tokens must be positive.");
    }

    const startedAt = performance.now();
    const body = {
      model: this.model,
      messages: [
        ...(request.systemInstruction
          ? [{ role: "system", content: request.systemInstruction }]
          : []),
        { role: "user", content: request.input },
      ],
      max_tokens: request.maxOutputTokens,
      n: 1,
      stream: false,
      temperature: 0.1,
      ...(request.responseFormat === "json"
        ? { response_format: { type: "json_object" } }
        : {}),
      ...(this.options.reasoningEffort
        ? { reasoning_effort: this.options.reasoningEffort }
        : {}),
    };

    for (let attempt = 0; attempt <= this.options.maxRetries; attempt += 1) {
      const requestSignal = combinedSignal(signal, this.options.timeoutMs);
      let response: Response;
      try {
        response = await this.fetchImpl(
          endpoint(this.options.baseUrl, "chat/completions"),
          {
            method: "POST",
            headers: this.headers(),
            body: JSON.stringify(body),
            signal: requestSignal,
          },
        );
      } catch {
        if (attempt < this.options.maxRetries && !signal.aborted) {
          await wait(Math.min(150 * 2 ** attempt, 1_000), signal);
          continue;
        }
        throw new Error("AI provider request failed.");
      }
      if (!response.ok) {
        const status = response.status;
        const retryDelay = retryDelayMilliseconds(response, attempt);
        await response.body?.cancel();
        if (attempt < this.options.maxRetries && shouldRetry(status)) {
          await wait(retryDelay, signal);
          continue;
        }
        throw new Error(`AI provider returned HTTP ${status}.`);
      }

      const parsed = chatResponseSchema.parse(await readBoundedJson(response));
      const text = parsed.choices[0]?.message.content?.trim();
      if (!text) throw new Error("AI provider returned an empty response.");
      const inputTokens = parsed.usage.prompt_tokens;
      const outputTokens = parsed.usage.completion_tokens;
      return {
        provider: this.name,
        model: this.model,
        text,
        inputTokens,
        outputTokens,
        latencyMs: Math.round(performance.now() - startedAt),
        estimatedCostMicrousd: estimateCostMicrousd(
          this.options.pricing,
          inputTokens,
          outputTokens,
        ),
        finishReason: parsed.choices[0]?.finish_reason ?? null,
      };
    }

    throw new Error("AI provider exhausted retries.");
  }
}

export class NvidiaEmbeddingProvider implements EmbeddingProvider {
  readonly name = "nvidia" as const;
  readonly model: string;
  readonly dimensions: number;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: NvidiaEmbeddingProviderOptions) {
    this.model = options.model;
    this.dimensions = options.dimensions;
    this.fetchImpl = options.fetchImpl ?? fetch;
    if (!options.apiKey.trim())
      throw new Error("NVIDIA embedding key is required.");
    if (options.dimensions < 1 || options.dimensions > 4_000) {
      throw new Error("Embedding dimensions must fit the vector index policy.");
    }
    if (options.maxRetries < 0 || options.maxRetries > 2) {
      throw new Error("Embedding retries must be between zero and two.");
    }
  }

  async embed(
    request: EmbeddingRequest,
    signal: AbortSignal,
  ): Promise<EmbeddingResponse> {
    if (
      request.input.length < 1 ||
      request.input.length > this.options.maxBatchSize
    ) {
      throw new Error("Embedding batch size is outside policy.");
    }
    if (
      request.input.some(
        (value) =>
          !value.trim() || value.length > this.options.maxInputCharacters,
      )
    ) {
      throw new Error("Embedding input is outside policy.");
    }

    const startedAt = performance.now();
    let response: Response | undefined;
    for (let attempt = 0; attempt <= this.options.maxRetries; attempt += 1) {
      const requestSignal = combinedSignal(signal, this.options.timeoutMs);
      try {
        response = await this.fetchImpl(
          endpoint(this.options.baseUrl, "embeddings"),
          {
            method: "POST",
            headers: {
              authorization: `Bearer ${this.options.apiKey}`,
              "content-type": "application/json",
            },
            body: JSON.stringify({
              input: request.input,
              model: this.model,
              input_type: request.inputType,
              encoding_format: "float",
              truncate: "END",
            }),
            signal: requestSignal,
          },
        );
      } catch {
        if (attempt < this.options.maxRetries && !signal.aborted) {
          await wait(Math.min(150 * 2 ** attempt, 1_000), signal);
          continue;
        }
        throw new Error("Embedding provider request failed.");
      }
      if (response.ok) break;
      const status = response.status;
      const retryDelay = retryDelayMilliseconds(response, attempt);
      await response.body?.cancel();
      if (attempt < this.options.maxRetries && shouldRetry(status)) {
        await wait(retryDelay, signal);
        continue;
      }
      throw new Error(`Embedding provider returned HTTP ${status}.`);
    }
    if (!response?.ok) throw new Error("Embedding provider exhausted retries.");
    const parsed = embeddingResponseSchema.parse(
      await readBoundedJson(response, 5_000_000),
    );
    const ordered = [...parsed.data].sort(
      (left, right) => left.index - right.index,
    );
    if (ordered.length !== request.input.length) {
      throw new Error("Embedding provider returned an incomplete batch.");
    }
    for (const item of ordered) {
      if (item.embedding.length !== this.dimensions) {
        throw new Error("Embedding dimensions do not match policy.");
      }
    }
    return {
      provider: "nvidia",
      model: this.model,
      dimensions: this.dimensions,
      vectors: ordered.map((item) => item.embedding),
      inputTokens:
        parsed.usage?.prompt_tokens ?? parsed.usage?.total_tokens ?? null,
      latencyMs: Math.round(performance.now() - startedAt),
    };
  }
}
