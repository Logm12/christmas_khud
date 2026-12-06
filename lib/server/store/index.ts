import "server-only";
import { SupabaseBackendStore } from "./supabase-store";
import type { BackendStore } from "./types";

let defaultStore: BackendStore | null = null;
let testStoreOverride: BackendStore | null = null;

export function getBackendStore(): BackendStore {
  if (testStoreOverride && process.env.NODE_ENV === "test") {
    return testStoreOverride;
  }
  if (!defaultStore) {
    defaultStore = new SupabaseBackendStore();
  }
  return defaultStore;
}

export function setBackendStoreForTesting(store: BackendStore | null): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error(
      "setBackendStoreForTesting may only be called in test mode.",
    );
  }
  testStoreOverride = store;
}

export * from "./types";
