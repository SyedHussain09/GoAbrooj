export type AiProviderName = "nvidia" | "groq";
export type AiTask =
  "classify" | "extract" | "answer" | "roadmap" | "embedding" | "rerank";

export interface AiRequest {
  task: AiTask;
  input: string;
  requestId: string;
  privacy: "public" | "profile" | "sensitive-document";
  maxOutputTokens: number;
  systemInstruction?: string;
  responseFormat?: "text" | "json";
}

export interface AiResponse {
  provider: AiProviderName;
  model: string;
  text: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  estimatedCostMicrousd: number;
  finishReason: string | null;
}

export interface AiProvider {
  readonly name: AiProviderName;
  readonly model: string;
  healthCheck(signal: AbortSignal): Promise<boolean>;
  generateText(request: AiRequest, signal: AbortSignal): Promise<AiResponse>;
}

export interface ProviderPolicy {
  enabled: ReadonlySet<AiProviderName>;
  allowedModels: ReadonlyMap<AiProviderName, ReadonlySet<string>>;
  fallbackOrder: readonly AiProviderName[];
  allowSensitiveDocuments: boolean;
  allowedTasks?: ReadonlySet<AiTask>;
  maxInputCharacters?: number;
  maxOutputTokens?: number;
}

export class AiUnavailableError extends Error {
  constructor(
    message = "AI assistance is temporarily unavailable. Deterministic guidance remains available.",
  ) {
    super(message);
    this.name = "AiUnavailableError";
  }
}

interface CircuitState {
  failures: number;
  openUntil: number;
}

export class AiRouter {
  private readonly state = new Map<AiProviderName, CircuitState>();

  constructor(
    private readonly providers: ReadonlyMap<AiProviderName, AiProvider>,
    private readonly policy: ProviderPolicy,
    private readonly failureThreshold = 3,
    private readonly cooldownMs = 30_000,
  ) {}

  async generateText(
    request: AiRequest,
    signal: AbortSignal,
  ): Promise<AiResponse> {
    if (
      this.policy.allowedTasks &&
      !this.policy.allowedTasks.has(request.task)
    ) {
      throw new AiUnavailableError("This AI task is disabled by policy.");
    }
    if (
      this.policy.maxInputCharacters !== undefined &&
      request.input.length > this.policy.maxInputCharacters
    ) {
      throw new AiUnavailableError(
        "The AI request exceeds the input policy limit.",
      );
    }
    if (
      this.policy.maxOutputTokens !== undefined &&
      request.maxOutputTokens > this.policy.maxOutputTokens
    ) {
      throw new AiUnavailableError(
        "The AI request exceeds the output policy limit.",
      );
    }
    if (
      request.privacy === "sensitive-document" &&
      !this.policy.allowSensitiveDocuments
    ) {
      throw new AiUnavailableError(
        "Sensitive document processing is disabled by privacy policy.",
      );
    }

    for (const providerName of this.policy.fallbackOrder) {
      if (!this.policy.enabled.has(providerName)) continue;
      const provider = this.providers.get(providerName);
      if (!provider) continue;
      if (!this.policy.allowedModels.get(providerName)?.has(provider.model))
        continue;

      const state = this.state.get(providerName) ?? {
        failures: 0,
        openUntil: 0,
      };
      if (state.openUntil > Date.now()) continue;

      try {
        const response = await provider.generateText(request, signal);
        this.state.set(providerName, { failures: 0, openUntil: 0 });
        return response;
      } catch {
        const failures = state.failures + 1;
        this.state.set(providerName, {
          failures,
          openUntil:
            failures >= this.failureThreshold
              ? Date.now() + this.cooldownMs
              : 0,
        });
      }
    }

    throw new AiUnavailableError();
  }
}

export class DisabledProvider implements AiProvider {
  readonly model = "disabled";

  constructor(readonly name: AiProviderName) {}

  async healthCheck(): Promise<boolean> {
    return false;
  }

  async generateText(): Promise<never> {
    throw new AiUnavailableError(`${this.name} is disabled.`);
  }
}

export * from "./providers";
