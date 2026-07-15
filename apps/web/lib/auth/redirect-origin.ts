export function resolveAuthRedirectOrigin(
  configuredUrl: string,
  requestOrigin: string | null,
): string {
  const configuredOrigin = new URL(configuredUrl).origin;
  if (!requestOrigin) return configuredOrigin;

  try {
    const candidate = new URL(requestOrigin);
    const isLoopback =
      candidate.protocol === "http:" &&
      ["localhost", "127.0.0.1", "::1"].includes(candidate.hostname);
    return isLoopback || candidate.origin === configuredOrigin
      ? candidate.origin
      : configuredOrigin;
  } catch {
    return configuredOrigin;
  }
}
