import { createHmac, timingSafeEqual } from "node:crypto";

export function hmacSha256Hex(
  secret: string,
  payload: string | Uint8Array,
): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function timingSafeHexEqual(left: string, right: string): boolean {
  if (!/^[a-f\d]+$/i.test(left) || !/^[a-f\d]+$/i.test(right)) return false;
  const leftBuffer = Buffer.from(left, "hex");
  const rightBuffer = Buffer.from(right, "hex");
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export function timingSafeTextEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}
