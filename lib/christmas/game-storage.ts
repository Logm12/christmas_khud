import {
  isUnlockableOrnamentId,
  type UnlockableOrnamentId,
} from "./catalog";
import { getBrowserLocalStorage, type StorageLike } from "./tree-storage";

export const GAME_STORAGE_KEY = "winter-lights-gift-hunt-v1";
export const GAME_STORAGE_VERSION = 1;

export interface GiftHuntProgress {
  readonly bestScore: number;
  readonly unlockedOrnamentIds: readonly UnlockableOrnamentId[];
}

interface PersistedGameEnvelope {
  version: number;
  data: GiftHuntProgress;
}

export function createInitialGameProgress(): GiftHuntProgress {
  return {
    bestScore: 0,
    unlockedOrnamentIds: [],
  };
}

export function serializeGameProgress(progress: GiftHuntProgress): string {
  const uniqueUnlocked = Array.from(
    new Set(progress.unlockedOrnamentIds.filter(isUnlockableOrnamentId)),
  );
  const payload: PersistedGameEnvelope = {
    version: GAME_STORAGE_VERSION,
    data: {
      bestScore:
        Number.isFinite(progress.bestScore) && progress.bestScore >= 0
          ? Math.floor(progress.bestScore)
          : 0,
      unlockedOrnamentIds: uniqueUnlocked,
    },
  };
  return JSON.stringify(payload);
}

export function parseGameProgress(raw: string | null): GiftHuntProgress {
  if (!raw) {
    return createInitialGameProgress();
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedGameEnvelope>;
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      parsed.version !== GAME_STORAGE_VERSION ||
      typeof parsed.data !== "object" ||
      parsed.data === null
    ) {
      return createInitialGameProgress();
    }

    const data = parsed.data as Partial<GiftHuntProgress>;
    const bestScore =
      typeof data.bestScore === "number" &&
      Number.isFinite(data.bestScore) &&
      data.bestScore >= 0
        ? Math.floor(data.bestScore)
        : 0;

    const rawUnlocked = Array.isArray(data.unlockedOrnamentIds)
      ? data.unlockedOrnamentIds
      : [];
    const unlockedOrnamentIds = Array.from(
      new Set(rawUnlocked.filter(isUnlockableOrnamentId)),
    );

    return {
      bestScore,
      unlockedOrnamentIds,
    };
  } catch {
    return createInitialGameProgress();
  }
}

export function loadGameProgress(
  storage: StorageLike | null = getBrowserLocalStorage(),
): GiftHuntProgress {
  if (!storage) {
    return createInitialGameProgress();
  }
  try {
    return parseGameProgress(storage.getItem(GAME_STORAGE_KEY));
  } catch {
    return createInitialGameProgress();
  }
}

export function saveGameProgress(
  progress: GiftHuntProgress,
  storage: StorageLike | null = getBrowserLocalStorage(),
): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(GAME_STORAGE_KEY, serializeGameProgress(progress));
    return true;
  } catch {
    return false;
  }
}
