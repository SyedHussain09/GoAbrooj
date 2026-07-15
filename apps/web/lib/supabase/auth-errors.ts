export type AuthFailureKind =
  | "anonymous"
  | "invalid_credentials"
  | "verification_required"
  | "rate_limited"
  | "unavailable"
  | "rejected";

interface ProviderErrorShape {
  code?: unknown;
  status?: unknown;
}

export function classifyAuthFailure(error: unknown): AuthFailureKind {
  if (error instanceof TypeError || error instanceof DOMException) {
    return "unavailable";
  }

  const candidate =
    typeof error === "object" && error !== null
      ? (error as ProviderErrorShape)
      : undefined;
  const code = typeof candidate?.code === "string" ? candidate.code : "";
  const status = typeof candidate?.status === "number" ? candidate.status : 0;

  if (
    code === "session_not_found" ||
    code === "refresh_token_not_found" ||
    code === "bad_jwt" ||
    code === "no_authorization" ||
    status === 401
  ) {
    return "anonymous";
  }
  if (code === "invalid_credentials") return "invalid_credentials";
  if (code === "email_not_confirmed") return "verification_required";
  if (status === 429 || code.includes("rate_limit")) return "rate_limited";
  if (
    status >= 500 ||
    code === "request_timeout" ||
    code === "unexpected_failure"
  ) {
    return "unavailable";
  }
  return "rejected";
}
