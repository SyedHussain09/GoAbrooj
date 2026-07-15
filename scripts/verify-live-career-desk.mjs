import process from "node:process";

process.loadEnvFile("apps/web/.env.local");

const required = ["GROQ_API_KEY", "GROQ_BASE_URL", "GROQ_PRIMARY_MODEL"];
const missing = required.filter((name) => !process.env[name]?.trim());
if (missing.length > 0) {
  throw new Error(
    `Career Desk verification is blocked by: ${missing.join(", ")}`,
  );
}

const baseUrl = process.env.GROQ_BASE_URL.endsWith("/")
  ? process.env.GROQ_BASE_URL
  : `${process.env.GROQ_BASE_URL}/`;
const response = await fetch(new URL("chat/completions", baseUrl), {
  method: "POST",
  headers: {
    authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    model: process.env.GROQ_PRIMARY_MODEL,
    messages: [
      {
        role: "system",
        content:
          "You are the GoAbrooj Career Desk. Provide low-risk career reflection, skill planning, portfolio, resume, interview, and execution guidance only. Use only the user's supplied question. Do not claim live labor-market data. Do not provide or infer visa, immigration, work-permit, employment-law, licensing, accreditation, government-fee, tax, admission-eligibility, medical, legal, or financial facts. Never promise an outcome. Return valid JSON only matching the supplied outputShape. Keep actions practical and concise. State assumptions. Use boundary when the request needs evidence or a qualified authority.",
      },
      {
        role: "user",
        content: JSON.stringify({
          question:
            "I work in customer operations. Give me a focused four-week portfolio plan for moving toward product operations.",
          outputShape: {
            summary: "string",
            actions: ["2 to 5 concise actions"],
            assumptions: ["0 to 4 explicit assumptions"],
            boundary: "string or null",
          },
        }),
      },
    ],
    max_tokens: Math.min(512, Number(process.env.AI_MAX_OUTPUT_TOKENS ?? 512)),
    n: 1,
    stream: false,
    temperature: 0.1,
    reasoning_effort: "low",
    response_format: { type: "json_object" },
  }),
  signal: AbortSignal.timeout(30_000),
});

if (!response.ok) {
  throw new Error(`Career Desk provider returned HTTP ${response.status}.`);
}
const body = await response.json();
const text = body?.choices?.[0]?.message?.content;
if (typeof text !== "string") {
  throw new Error("Career Desk provider returned no text payload.");
}
let parsed;
try {
  parsed = JSON.parse(text);
} catch {
  throw new Error(
    `Career Desk JSON was incomplete; finish_reason=${body?.choices?.[0]?.finish_reason ?? "unknown"}.`,
  );
}

function chunkByWords(value, maximumLength) {
  const chunks = [];
  let current = "";
  for (const word of value.split(/\s+/u).filter(Boolean)) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maximumLength) {
      current = next;
    } else {
      if (current) chunks.push(current);
      current = word.slice(0, maximumLength);
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

const normalizedActions = Array.isArray(parsed?.actions)
  ? parsed.actions
      .filter((item) => typeof item === "string")
      .flatMap((item) =>
        item
          .trim()
          .split(/\n+|(?=\d+[.)]\s)|(?<=[.!?])\s+(?=[A-Z0-9])/u)
          .map((part) => part.replace(/^[-*•\s]+|^\d+[.)]\s*/u, "").trim())
          .filter(Boolean)
          .flatMap((part) => chunkByWords(part, 240)),
      )
      .slice(0, 5)
  : parsed?.actions;

const valid =
  typeof parsed?.summary === "string" &&
  parsed.summary.length > 0 &&
  parsed.summary.length <= 900 &&
  Array.isArray(normalizedActions) &&
  normalizedActions.length >= 1 &&
  normalizedActions.length <= 5 &&
  normalizedActions.every(
    (item) => typeof item === "string" && item.length > 0 && item.length <= 240,
  ) &&
  (!Array.isArray(parsed?.assumptions) ||
    (parsed.assumptions.length <= 4 &&
      parsed.assumptions.every(
        (item) =>
          typeof item === "string" && item.length > 0 && item.length <= 180,
      ))) &&
  (parsed?.boundary === undefined ||
    parsed?.boundary === null ||
    (typeof parsed?.boundary === "string" &&
      parsed.boundary.length > 0 &&
      parsed.boundary.length <= 350));

if (!valid) {
  const shape = [
    `summary=${typeof parsed?.summary}:${typeof parsed?.summary === "string" ? parsed.summary.length : "na"}`,
    `actions=${Array.isArray(normalizedActions) ? normalizedActions.length : "na"}:${Array.isArray(normalizedActions) ? Math.max(0, ...normalizedActions.map((item) => (typeof item === "string" ? item.length : -1))) : "na"}`,
    `assumptions=${Array.isArray(parsed?.assumptions) ? parsed.assumptions.length : typeof parsed?.assumptions}`,
    `boundary=${parsed?.boundary === null ? "null" : typeof parsed?.boundary}:${typeof parsed?.boundary === "string" ? parsed.boundary.length : "na"}`,
  ].join(";");
  throw new Error(
    `Career Desk response failed the bounded contract; finish_reason=${body?.choices?.[0]?.finish_reason ?? "unknown"}, keys=${Object.keys(
      parsed ?? {},
    )
      .sort()
      .join(",")}, shape=${shape}.`,
  );
}

console.log(
  `PASS career-desk-live: structured contract valid finish_reason=${body.choices[0].finish_reason ?? "unknown"} output_tokens=${body?.usage?.completion_tokens ?? "unknown"}`,
);
