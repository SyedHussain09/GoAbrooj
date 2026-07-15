import process from "node:process";

process.loadEnvFile("apps/web/.env.local");

const environment = process.env;
const required = [
  "GROQ_API_KEY",
  "GROQ_BASE_URL",
  "GROQ_PRIMARY_MODEL",
  "NVIDIA_API_KEY",
  "NVIDIA_BASE_URL",
  "NVIDIA_EMBEDDING_MODEL",
];
const missing = required.filter((name) => !environment[name]?.trim());
if (environment.AI_ENABLED !== "true") missing.push("AI_ENABLED=true");
if (environment.GROQ_ENABLED !== "true") missing.push("GROQ_ENABLED=true");
if (environment.RAG_ENABLED !== "true") missing.push("RAG_ENABLED=true");
if (missing.length > 0) {
  console.error(`AI verification is blocked by: ${missing.join(", ")}`);
  process.exit(1);
}

function endpoint(baseUrl, path) {
  const normalized = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(path.replace(/^\//, ""), normalized);
}

async function readBoundedJson(response, maximumBytes = 2_000_000) {
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > maximumBytes) {
    throw new Error("Provider response exceeded the verification limit.");
  }
  const text = await response.text();
  if (Buffer.byteLength(text, "utf8") > maximumBytes) {
    throw new Error("Provider response exceeded the verification limit.");
  }
  return JSON.parse(text);
}

async function verifyGroq() {
  const startedAt = performance.now();
  const response = await fetch(
    endpoint(environment.GROQ_BASE_URL, "chat/completions"),
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${environment.GROQ_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: environment.GROQ_PRIMARY_MODEL,
        messages: [
          {
            role: "system",
            content: "Return valid JSON only and do not call tools.",
          },
          {
            role: "user",
            content: 'Return exactly {"status":"ok"}.',
          },
        ],
        max_tokens: 32,
        n: 1,
        stream: false,
        temperature: 0.1,
        reasoning_effort: "low",
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (!response.ok) throw new Error(`Groq returned HTTP ${response.status}.`);
  const body = await readBoundedJson(response);
  const content = body?.choices?.[0]?.message?.content;
  const parsed = typeof content === "string" ? JSON.parse(content) : null;
  if (parsed?.status !== "ok")
    throw new Error("Groq response contract failed.");
  const inputTokens = Number(body?.usage?.prompt_tokens);
  const outputTokens = Number(body?.usage?.completion_tokens);
  if (!Number.isInteger(inputTokens) || !Number.isInteger(outputTokens)) {
    throw new Error("Groq usage accounting is missing.");
  }
  console.log(
    `PASS groq-text latency_ms=${Math.round(performance.now() - startedAt)} input_tokens=${inputTokens} output_tokens=${outputTokens}`,
  );
}

async function verifyNvidiaEmbedding() {
  const startedAt = performance.now();
  const response = await fetch(
    endpoint(environment.NVIDIA_BASE_URL, "embeddings"),
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${environment.NVIDIA_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        input: ["global career mobility evidence"],
        model: environment.NVIDIA_EMBEDDING_MODEL,
        input_type: "query",
        encoding_format: "float",
        truncate: "END",
      }),
      signal: AbortSignal.timeout(30_000),
    },
  );
  if (!response.ok) {
    throw new Error(`NVIDIA embeddings returned HTTP ${response.status}.`);
  }
  const body = await readBoundedJson(response, 5_000_000);
  const vector = body?.data?.[0]?.embedding;
  const expectedDimensions = Number(
    environment.NVIDIA_EMBEDDING_DIMENSIONS ?? 2_048,
  );
  if (
    !Array.isArray(vector) ||
    vector.length !== expectedDimensions ||
    vector.some((value) => !Number.isFinite(value))
  ) {
    throw new Error("NVIDIA embedding dimensions failed policy.");
  }
  console.log(
    `PASS nvidia-embedding latency_ms=${Math.round(performance.now() - startedAt)} dimensions=${vector.length}`,
  );
}

try {
  await verifyGroq();
  await verifyNvidiaEmbedding();
  console.log("PASS ai-live: text and embedding providers are operational");
} catch (error) {
  console.error(
    `FAIL ai-live: ${error instanceof Error ? error.message : "verification failed"}`,
  );
  process.exitCode = 1;
}
