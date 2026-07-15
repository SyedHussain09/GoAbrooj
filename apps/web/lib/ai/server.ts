import "server-only";

import { createHash } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  AiRouter,
  AiUnavailableError,
  NvidiaEmbeddingProvider,
  OpenAiCompatibleProvider,
  estimateCostMicrousd,
  type AiProvider,
  type AiProviderName,
  type AiRequest,
  type AiResponse,
  type AiTask,
  type EmbeddingProvider,
  type ModelPricing,
} from "@goabrooj/ai";
import {
  inspectServerEnvironment,
  type ServerEnvironment,
} from "@goabrooj/config/server";

export interface AiRuntimeConfiguration {
  router: AiRouter;
  embeddingProvider: EmbeddingProvider | null;
  admin: SupabaseClient;
  primaryProvider: AiProviderName;
  primaryModel: string;
  pricingByProvider: ReadonlyMap<AiProviderName, ModelPricing>;
  dailyBudgetMicrousd: number;
  dailyRequestLimit: number;
  userDailyRequestLimit: number;
  dailyOutputTokenLimit: number;
  maxInputCharacters: number;
  maxOutputTokens: number;
  ragTopK: number;
}

export type AiRuntimeConfigurationResult =
  | { configured: true; configuration: AiRuntimeConfiguration }
  | { configured: false };

function commaList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function modelForProvider(
  name: AiProviderName,
  environment: ServerEnvironment,
): string | undefined {
  if (name === "nvidia") return environment.NVIDIA_PRIMARY_MODEL;
  return environment.GROQ_PRIMARY_MODEL;
}

export function getAiRuntimeConfiguration(): AiRuntimeConfigurationResult {
  const inspection = inspectServerEnvironment(process.env);
  if (!inspection.success || !inspection.environment.AI_ENABLED) {
    return { configured: false };
  }
  const environment = inspection.environment;
  if (
    !environment.NEXT_PUBLIC_SUPABASE_URL ||
    !environment.SUPABASE_SECRET_KEY ||
    !environment.AI_DAILY_BUDGET_USD
  ) {
    return { configured: false };
  }

  const providers = new Map<AiProviderName, AiProvider>();
  const allowedModels = new Map<AiProviderName, ReadonlySet<string>>();
  const pricingByProvider = new Map<AiProviderName, ModelPricing>();

  if (
    environment.GROQ_ENABLED &&
    environment.GROQ_API_KEY &&
    environment.GROQ_BASE_URL &&
    environment.GROQ_PRIMARY_MODEL
  ) {
    const pricing = {
      inputUsdPerMillionTokens: environment.GROQ_INPUT_USD_PER_MILLION,
      outputUsdPerMillionTokens: environment.GROQ_OUTPUT_USD_PER_MILLION,
    };
    providers.set(
      "groq",
      new OpenAiCompatibleProvider({
        name: "groq",
        apiKey: environment.GROQ_API_KEY,
        baseUrl: environment.GROQ_BASE_URL,
        model: environment.GROQ_PRIMARY_MODEL,
        timeoutMs: environment.AI_DEFAULT_TIMEOUT_MS,
        maxRetries: environment.AI_MAX_RETRIES,
        maxInputCharacters: environment.AI_MAX_INPUT_CHARACTERS,
        pricing,
        reasoningEffort: "low",
      }),
    );
    allowedModels.set(
      "groq",
      new Set(
        [environment.GROQ_PRIMARY_MODEL, environment.GROQ_FAST_MODEL].filter(
          (model): model is string => Boolean(model),
        ),
      ),
    );
    pricingByProvider.set("groq", pricing);
  }

  if (
    environment.NVIDIA_ENABLED &&
    environment.NVIDIA_API_KEY &&
    environment.NVIDIA_BASE_URL &&
    environment.NVIDIA_PRIMARY_MODEL &&
    environment.NVIDIA_INPUT_USD_PER_MILLION &&
    environment.NVIDIA_OUTPUT_USD_PER_MILLION
  ) {
    const pricing = {
      inputUsdPerMillionTokens: environment.NVIDIA_INPUT_USD_PER_MILLION,
      outputUsdPerMillionTokens: environment.NVIDIA_OUTPUT_USD_PER_MILLION,
    };
    providers.set(
      "nvidia",
      new OpenAiCompatibleProvider({
        name: "nvidia",
        apiKey: environment.NVIDIA_API_KEY,
        baseUrl: environment.NVIDIA_BASE_URL,
        model: environment.NVIDIA_PRIMARY_MODEL,
        timeoutMs: environment.AI_DEFAULT_TIMEOUT_MS,
        maxRetries: environment.AI_MAX_RETRIES,
        maxInputCharacters: environment.AI_MAX_INPUT_CHARACTERS,
        pricing,
      }),
    );
    allowedModels.set(
      "nvidia",
      new Set(
        [
          environment.NVIDIA_PRIMARY_MODEL,
          environment.NVIDIA_FAST_MODEL,
        ].filter((model): model is string => Boolean(model)),
      ),
    );
    pricingByProvider.set("nvidia", pricing);
  }

  const enabled = new Set(providers.keys());
  const primaryProvider = environment.AI_PRIMARY_PROVIDER;
  if (!enabled.has(primaryProvider)) {
    return { configured: false };
  }
  const fallbackOrder = [
    primaryProvider,
    ...commaList(environment.AI_FALLBACK_PROVIDERS),
  ].filter(
    (provider, index, all): provider is AiProviderName =>
      enabled.has(provider as AiProviderName) &&
      all.indexOf(provider) === index,
  );
  const primaryModel = modelForProvider(primaryProvider, environment);
  if (!primaryModel) return { configured: false };

  const embeddingProvider =
    environment.RAG_ENABLED &&
    environment.NVIDIA_API_KEY &&
    environment.NVIDIA_BASE_URL &&
    environment.NVIDIA_EMBEDDING_MODEL
      ? new NvidiaEmbeddingProvider({
          apiKey: environment.NVIDIA_API_KEY,
          baseUrl: environment.NVIDIA_BASE_URL,
          model: environment.NVIDIA_EMBEDDING_MODEL,
          dimensions: environment.NVIDIA_EMBEDDING_DIMENSIONS,
          timeoutMs: environment.AI_DEFAULT_TIMEOUT_MS,
          maxRetries: environment.AI_MAX_RETRIES,
          maxBatchSize: environment.NVIDIA_EMBEDDING_MAX_BATCH_SIZE,
          maxInputCharacters: environment.AI_MAX_INPUT_CHARACTERS,
        })
      : null;

  const router = new AiRouter(providers, {
    enabled,
    allowedModels,
    fallbackOrder,
    allowSensitiveDocuments: environment.AI_ALLOW_SENSITIVE_DOCUMENTS,
    allowedTasks: new Set(commaList(environment.AI_ALLOWED_TASKS) as AiTask[]),
    maxInputCharacters: environment.AI_MAX_INPUT_CHARACTERS,
    maxOutputTokens: environment.AI_MAX_OUTPUT_TOKENS,
  });

  return {
    configured: true,
    configuration: {
      router,
      embeddingProvider,
      admin: createClient(
        environment.NEXT_PUBLIC_SUPABASE_URL,
        environment.SUPABASE_SECRET_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } },
      ),
      primaryProvider,
      primaryModel,
      pricingByProvider,
      dailyBudgetMicrousd: Math.floor(
        environment.AI_DAILY_BUDGET_USD * 1_000_000,
      ),
      dailyRequestLimit: environment.AI_DAILY_REQUEST_LIMIT,
      userDailyRequestLimit: environment.AI_USER_DAILY_REQUEST_LIMIT,
      dailyOutputTokenLimit: environment.AI_DAILY_OUTPUT_TOKEN_LIMIT,
      maxInputCharacters: environment.AI_MAX_INPUT_CHARACTERS,
      maxOutputTokens: environment.AI_MAX_OUTPUT_TOKENS,
      ragTopK: environment.RAG_TOP_K,
    },
  };
}

function estimatedMaximumCost(
  configuration: AiRuntimeConfiguration,
  request: AiRequest,
): number {
  const estimatedInputTokens = Math.ceil(configuration.maxInputCharacters / 4);
  return Math.max(
    ...[...configuration.pricingByProvider.values()].map((pricing) =>
      estimateCostMicrousd(
        pricing,
        estimatedInputTokens,
        request.maxOutputTokens,
      ),
    ),
  );
}

async function reserveUsage(
  configuration: AiRuntimeConfiguration,
  request: AiRequest,
  userId: string | null,
): Promise<string> {
  const { data, error } = await configuration.admin.rpc("reserve_ai_usage", {
    p_request_id: request.requestId,
    p_user_id: userId,
    p_task: request.task,
    p_privacy_class: request.privacy,
    p_requested_output_tokens: request.maxOutputTokens,
    p_reserved_cost_microusd: estimatedMaximumCost(configuration, request),
    p_daily_request_limit: configuration.dailyRequestLimit,
    p_user_daily_request_limit: configuration.userDailyRequestLimit,
    p_daily_output_token_limit: configuration.dailyOutputTokenLimit,
    p_daily_cost_limit_microusd: configuration.dailyBudgetMicrousd,
  });
  if (error || typeof data !== "string") {
    throw new AiUnavailableError(
      "AI budget or audit reservation is unavailable.",
    );
  }
  return data;
}

async function finalizeUsage(
  configuration: AiRuntimeConfiguration,
  reservationId: string,
  input: {
    outcome: "succeeded" | "failed";
    provider: AiProviderName;
    model: string;
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
    actualCostMicrousd: number;
    finishReason: string | null;
    errorCategory: string | null;
  },
): Promise<void> {
  const { error } = await configuration.admin.rpc("finalize_ai_usage", {
    p_reservation_id: reservationId,
    p_outcome: input.outcome,
    p_provider: input.provider,
    p_model: input.model,
    p_input_tokens: input.inputTokens,
    p_output_tokens: input.outputTokens,
    p_latency_ms: input.latencyMs,
    p_actual_cost_microusd: input.actualCostMicrousd,
    p_finish_reason: input.finishReason,
    p_error_category: input.errorCategory,
  });
  if (error) throw new AiUnavailableError("AI usage could not be audited.");
}

export async function runBudgetedAiText(
  configuration: AiRuntimeConfiguration,
  request: AiRequest,
  userId: string | null,
  signal: AbortSignal,
): Promise<AiResponse> {
  return runBudgetedAiOperation(configuration, request, userId, signal, () =>
    configuration.router.generateText(request, signal),
  );
}

export async function runBudgetedAiOperation(
  configuration: AiRuntimeConfiguration,
  request: AiRequest,
  userId: string | null,
  signal: AbortSignal,
  operation: () => Promise<AiResponse>,
): Promise<AiResponse> {
  if (signal.aborted) throw signal.reason;
  const reservationId = await reserveUsage(configuration, request, userId);
  const startedAt = performance.now();
  try {
    const response = await operation();
    await finalizeUsage(configuration, reservationId, {
      outcome: "succeeded",
      provider: response.provider,
      model: response.model,
      inputTokens: response.inputTokens,
      outputTokens: response.outputTokens,
      latencyMs: response.latencyMs,
      actualCostMicrousd: response.estimatedCostMicrousd,
      finishReason: response.finishReason,
      errorCategory: null,
    });
    return response;
  } catch (error) {
    await finalizeUsage(configuration, reservationId, {
      outcome: "failed",
      provider: configuration.primaryProvider,
      model: configuration.primaryModel,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: Math.round(performance.now() - startedAt),
      actualCostMicrousd: 0,
      finishReason: null,
      errorCategory:
        error instanceof AiUnavailableError ? "unavailable" : "provider_error",
    }).catch(() => undefined);
    throw error;
  }
}

export async function indexReviewedFact(
  configuration: AiRuntimeConfiguration,
  input: { factId: string; claim: string; requestId: string },
  signal: AbortSignal,
): Promise<void> {
  if (!configuration.embeddingProvider) {
    throw new AiUnavailableError("RAG embeddings are disabled.");
  }
  const response = await configuration.embeddingProvider.embed(
    {
      input: [input.claim],
      inputType: "passage",
      requestId: input.requestId,
    },
    signal,
  );
  const { error } = await configuration.admin.from("fact_embeddings").upsert({
    fact_id: input.factId,
    model: response.model,
    dimensions: response.dimensions,
    content_hash: createHash("sha256").update(input.claim).digest("hex"),
    embedding: response.vectors[0],
    embedded_at: new Date().toISOString(),
  });
  if (error)
    throw new AiUnavailableError("Fact embedding could not be stored.");
}
