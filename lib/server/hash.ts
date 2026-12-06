import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function hmacSha256Hex(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value, "utf8").digest("hex");
}

export function generateRandomTokenHex(bytes = 32): string {
  return randomBytes(bytes).toString("hex");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

const HMAC_SIG_HEX_LEN = 32;

/**
 * Formats `<token>.<sig>` where `<sig>` is a truncated HMAC-SHA256 tag.
 */
export function signTokenWithHmac(
  secret: string,
  scope: string,
  token: string,
): string {
  const sig = hmacSha256Hex(secret, `${scope}:${token}`).slice(
    0,
    HMAC_SIG_HEX_LEN,
  );
  return `${token}.${sig}`;
}

/**
 * Verifies `<token>.<sig>` in constant time and returns `<token>` if valid.
 */
export function verifySignedToken(
  secret: string,
  scope: string,
  rawCookie: string | undefined,
  tokenPattern: RegExp,
): string | null {
  if (!rawCookie) return null;
  const parts = rawCookie.split(".");
  if (parts.length !== 2) return null;
  const [token, sig] = parts;
  if (!token || !sig || !tokenPattern.test(token)) return null;
  if (!/^[a-f0-9]{32}$/.test(sig)) return null;
  const expectedSig = hmacSha256Hex(secret, `${scope}:${token}`).slice(
    0,
    HMAC_SIG_HEX_LEN,
  );
  return timingSafeEqualHex(sig, expectedSig) ? token : null;
}

const AES_ALGORITHM = "aes-256-gcm";
const AES_VERSION_PREFIX = "v1";

function deriveAesKey(secret: string): Buffer {
  return createHash("sha256").update(secret, "utf8").digest();
}

/**
 * Encrypts a JSON-serializable object into an authenticated AES-256-GCM cookie string.
 */
export function encryptJsonCookie(secret: string, payload: unknown): string {
  const key = deriveAesKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv(AES_ALGORITHM, key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    AES_VERSION_PREFIX,
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

/**
 * Decrypts and authenticates an AES-256-GCM cookie string. Returns `null` on tampering or invalid format.
 */
export function decryptJsonCookie<T>(
  secret: string,
  rawCookie: string | undefined,
): T | null {
  if (!rawCookie) return null;
  const parts = rawCookie.split(".");
  if (parts.length !== 4 || parts[0] !== AES_VERSION_PREFIX) {
    return null;
  }
  try {
    const iv = Buffer.from(parts[1]!, "base64url");
    const tag = Buffer.from(parts[2]!, "base64url");
    const ciphertext = Buffer.from(parts[3]!, "base64url");
    if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
      return null;
    }
    const key = deriveAesKey(secret);
    const decipher = createDecipheriv(AES_ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString("utf8")) as T;
  } catch {
    return null;
  }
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
