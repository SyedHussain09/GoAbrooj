import { createHash } from "node:crypto";
import { lookup as defaultLookup } from "node:dns/promises";

import {
  isPublicNetworkAddress,
  validateSourceUrl,
  type SafeUrlPolicy,
} from "./ssrf";

export interface SecureFetchOptions extends SafeUrlPolicy {
  timeoutMs: number;
  maxBytes: number;
  maxRedirects?: number;
  fetchImpl?: typeof fetch;
  lookupImpl?: typeof defaultLookup;
}

export interface SecureFetchResult {
  finalUrl: string;
  redirectHistory: string[];
  bytes: Uint8Array;
  contentType: string;
  etag: string | null;
  lastModified: string | null;
  contentHash: string;
}

const allowedContentTypes = [
  "text/html",
  "text/plain",
  "application/json",
  "application/pdf",
];

async function assertPublicResolution(
  hostname: string,
  lookupImpl: typeof defaultLookup,
): Promise<void> {
  const addresses = await lookupImpl(hostname, { all: true, verbatim: true });
  if (
    addresses.length === 0 ||
    addresses.some(({ address }) => !isPublicNetworkAddress(address))
  ) {
    throw new Error(
      "Source hostname resolved to a private or reserved network address.",
    );
  }
}

export async function secureFetchApprovedResource(
  rawUrl: string,
  options: SecureFetchOptions,
): Promise<SecureFetchResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const lookupImpl = options.lookupImpl ?? defaultLookup;
  const maxRedirects = Math.min(Math.max(options.maxRedirects ?? 3, 0), 5);
  const redirectHistory: string[] = [];
  let current = validateSourceUrl(rawUrl, options);

  for (
    let redirectCount = 0;
    redirectCount <= maxRedirects;
    redirectCount += 1
  ) {
    await assertPublicResolution(current.hostname, lookupImpl);
    const response = await fetchImpl(current, {
      method: "GET",
      redirect: "manual",
      headers: {
        accept: "text/html,application/pdf,application/json,text/plain;q=0.9",
        "user-agent":
          "GoAbrooj-SourceReview/1.0 (+https://goabrooj.in/official-sources)",
      },
      signal: AbortSignal.timeout(options.timeoutMs),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || redirectCount === maxRedirects)
        throw new Error("Source redirect limit exceeded.");
      redirectHistory.push(current.toString());
      current = validateSourceUrl(
        new URL(location, current).toString(),
        options,
      );
      continue;
    }
    if (!response.ok)
      throw new Error(`Source returned HTTP ${response.status}.`);

    const contentType = (response.headers.get("content-type") ?? "")
      .split(";", 1)[0]!
      .trim()
      .toLowerCase();
    if (!allowedContentTypes.includes(contentType))
      throw new Error("Source content type is not approved.");
    const declaredLength = Number(response.headers.get("content-length") ?? 0);
    if (Number.isFinite(declaredLength) && declaredLength > options.maxBytes) {
      throw new Error("Source response exceeds the configured byte limit.");
    }

    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > options.maxBytes) {
          await reader.cancel("response too large");
          throw new Error(
            "Source response exceeded the configured byte limit while streaming.",
          );
        }
        chunks.push(value);
      }
    }
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }

    return {
      finalUrl: current.toString(),
      redirectHistory,
      bytes,
      contentType,
      etag: response.headers.get("etag"),
      lastModified: response.headers.get("last-modified"),
      contentHash: createHash("sha256").update(bytes).digest("hex"),
    };
  }

  throw new Error("Source fetch did not produce a response.");
}
