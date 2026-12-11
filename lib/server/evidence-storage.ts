import "server-only";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "./env";
import { ServerApiError } from "./errors";

const PRIVATE_EVIDENCE_BUCKET = "challenge-evidence";
const LOCAL_PRIVATE_ROOT = path.resolve(process.cwd(), ".wl-private-evidence");

const memoryObjects = new Map<string, { buffer: Buffer; mimeType: string }>();

function safeObjectKey(rawKey: string): string {
  const cleaned = path.posix.basename(rawKey.replace(/\\/g, "/"));
  if (!/^ev_[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(cleaned)) {
    throw new Error("Invalid evidence object key.");
  }
  return cleaned;
}

export function generateRandomEvidenceObjectKey(
  extension: "jpg" | "png" | "webp",
): string {
  return `ev_${crypto.randomUUID().replace(/-/g, "")}.${extension}`;
}

function hasSupabaseConfig(): boolean {
  const env = getServerEnv();
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
}

export async function storePrivateEvidenceObject(params: {
  objectKey: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<void> {
  const key = safeObjectKey(params.objectKey);

  if (process.env.NODE_ENV === "test") {
    memoryObjects.set(key, {
      buffer: Buffer.from(params.buffer),
      mimeType: params.mimeType,
    });
    return;
  }

  if (hasSupabaseConfig()) {
    const { supabaseUrl, supabaseServiceRoleKey } = getServerEnv();
    const client = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await client.storage
      .from(PRIVATE_EVIDENCE_BUCKET)
      .upload(key, params.buffer, {
        contentType: params.mimeType,
        upsert: false,
      });
    if (error) {
      throw new Error(`Private storage upload failed: ${error.message}`);
    }
    return;
  }

  if (getServerEnv().isProduction) {
    throw new ServerApiError({
      status: 503,
      code: "INTERNAL_ERROR",
      message: "Kho lưu trữ minh chứng riêng tư chưa được cấu hình.",
    });
  }

  await fs.mkdir(LOCAL_PRIVATE_ROOT, { recursive: true });
  await fs.writeFile(path.join(LOCAL_PRIVATE_ROOT, key), params.buffer, {
    flag: "wx",
  });
}

export async function readPrivateEvidenceObject(
  objectKey: string,
): Promise<Buffer | null> {
  const key = safeObjectKey(objectKey);

  if (process.env.NODE_ENV === "test") {
    return memoryObjects.get(key)?.buffer ?? null;
  }

  if (hasSupabaseConfig()) {
    const { supabaseUrl, supabaseServiceRoleKey } = getServerEnv();
    const client = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.storage
      .from(PRIVATE_EVIDENCE_BUCKET)
      .download(key);
    if (error || !data) return null;
    const arrayBuffer = await data.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  if (getServerEnv().isProduction) {
    throw new ServerApiError({
      status: 503,
      code: "INTERNAL_ERROR",
      message: "Kho lưu trữ minh chứng riêng tư chưa được cấu hình.",
    });
  }

  try {
    return await fs.readFile(path.join(LOCAL_PRIVATE_ROOT, key));
  } catch {
    return null;
  }
}

export async function deletePrivateEvidenceObject(
  objectKey: string,
): Promise<void> {
  const key = safeObjectKey(objectKey);

  if (process.env.NODE_ENV === "test") {
    memoryObjects.delete(key);
    return;
  }

  if (hasSupabaseConfig()) {
    const { supabaseUrl, supabaseServiceRoleKey } = getServerEnv();
    const client = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await client.storage.from(PRIVATE_EVIDENCE_BUCKET).remove([key]);
    return;
  }

  if (getServerEnv().isProduction) {
    throw new ServerApiError({
      status: 503,
      code: "INTERNAL_ERROR",
      message: "Kho lưu trữ minh chứng riêng tư chưa được cấu hình.",
    });
  }

  await fs.unlink(path.join(LOCAL_PRIVATE_ROOT, key)).catch(() => undefined);
}

export function clearMemoryEvidenceStorageForTesting(): void {
  if (process.env.NODE_ENV === "test") {
    memoryObjects.clear();
  }
}
