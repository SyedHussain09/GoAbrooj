const sensitiveKeyPattern =
  /(authorization|cookie|token|secret|password|api[-_]?key|session|credential|db[-_]?url)/i;
const bearerPattern = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const keyValuePattern =
  /\b([A-Z][A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD))=([^\s&]+)/g;

export function redactText(value: string): string {
  return value
    .replace(bearerPattern, "Bearer [REDACTED]")
    .replace(keyValuePattern, "$1=[REDACTED]");
}

export function redactForLog(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[TRUNCATED]";
  if (typeof value === "string") return redactText(value);
  if (Array.isArray(value))
    return value.slice(0, 50).map((item) => redactForLog(item, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        sensitiveKeyPattern.test(key)
          ? "[REDACTED]"
          : redactForLog(entry, depth + 1),
      ]),
    );
  }
  return value;
}
