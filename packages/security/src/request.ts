export type BoundedJsonResult =
  | { success: true; data: unknown }
  | { success: false; status: 400 | 413 | 415 };

export async function readBoundedJsonRequest(
  request: Request,
  maximumBytes: number,
): Promise<BoundedJsonResult> {
  if (!Number.isSafeInteger(maximumBytes) || maximumBytes < 1) {
    throw new Error("A positive JSON body limit is required.");
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return { success: false, status: 415 };
  }

  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const parsedLength = Number(declaredLength);
    if (!Number.isSafeInteger(parsedLength) || parsedLength < 0) {
      return { success: false, status: 400 };
    }
    if (parsedLength > maximumBytes) return { success: false, status: 413 };
  }
  if (!request.body) return { success: false, status: 400 };

  const chunks: Uint8Array[] = [];
  const reader = request.body.getReader();
  let receivedBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      receivedBytes += value.byteLength;
      if (receivedBytes > maximumBytes) {
        await reader.cancel();
        return { success: false, status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { success: false, status: 400 };
  }
  if (receivedBytes === 0) return { success: false, status: 400 };

  const bytes = new Uint8Array(receivedBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { success: true, data: JSON.parse(text) as unknown };
  } catch {
    return { success: false, status: 400 };
  }
}
