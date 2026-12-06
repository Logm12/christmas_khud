import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function hmacSha256Hex(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value, "utf8").digest("hex");
}

export function generateRandomTokenHex(bytes = 32): string {
  return randomBytes(bytes).toString("hex");
}

/**
 * Produces a deterministic SHA-256 hash of a canonical JSON object (keys sorted recursively)
 * so idempotency checks accurately detect same-key / different-body conflicts.
 */
export function hashCanonicalPayload(payload: unknown): string {
  return sha256Hex(stableStringify(payload));
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const entries = keys.map(
    (key) => `${JSON.stringify(key)}:${stableStringify(obj[key])}`,
  );
  return `{${entries.join(",")}}`;
}
