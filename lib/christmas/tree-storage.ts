import {
  clampToTreeCanopy,
  isOrnamentCatalogId,
  isTreeTopperId,
} from "./catalog";
import {
  createInitialTreeState,
  MAX_TREE_ORNAMENTS,
  type PlacedOrnament,
  type TreeDecorationState,
} from "./tree-domain";

export const TREE_STORAGE_KEY = "winter-lights-tree-v1";
export const TREE_STORAGE_VERSION = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface PersistedTreeEnvelope {
  version: number;
  data: TreeDecorationState;
}

export function serializeTreeState(state: TreeDecorationState): string {
  const payload: PersistedTreeEnvelope = {
    version: TREE_STORAGE_VERSION,
    data: {
      topper: state.topper,
      lightsOn: Boolean(state.lightsOn),
      ornaments: state.ornaments.slice(0, MAX_TREE_ORNAMENTS),
    },
  };
  return JSON.stringify(payload);
}

export function parseTreeState(raw: string | null): TreeDecorationState {
  if (!raw) {
    return createInitialTreeState();
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedTreeEnvelope>;
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      parsed.version !== TREE_STORAGE_VERSION ||
      typeof parsed.data !== "object" ||
      parsed.data === null
    ) {
      return createInitialTreeState();
    }

    const data = parsed.data as Partial<TreeDecorationState>;
    const topper = isTreeTopperId(data.topper) ? data.topper : "star";
    const lightsOn = typeof data.lightsOn === "boolean" ? data.lightsOn : true;

    const rawOrnaments = Array.isArray(data.ornaments) ? data.ornaments : [];
    const seenIds = new Set<string>();
    const ornaments: PlacedOrnament[] = [];

    for (const entry of rawOrnaments) {
      if (ornaments.length >= MAX_TREE_ORNAMENTS) break;
      if (typeof entry !== "object" || entry === null) continue;
      const candidate = entry as Partial<PlacedOrnament>;
      if (
        typeof candidate.id !== "string" ||
        candidate.id.trim().length === 0 ||
        seenIds.has(candidate.id) ||
        !isOrnamentCatalogId(candidate.catalogId) ||
        typeof candidate.x !== "number" ||
        typeof candidate.y !== "number" ||
        !Number.isFinite(candidate.x) ||
        !Number.isFinite(candidate.y)
      ) {
        continue;
      }

      seenIds.add(candidate.id);
      const clamped = clampToTreeCanopy(candidate.x, candidate.y);
      ornaments.push({
        id: candidate.id,
        catalogId: candidate.catalogId,
        x: clamped.x,
        y: clamped.y,
      });
    }

    return { topper, lightsOn, ornaments };
  } catch {
    return createInitialTreeState();
  }
}

export function getBrowserLocalStorage(): StorageLike | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadTreeState(
  storage: StorageLike | null = getBrowserLocalStorage(),
): TreeDecorationState {
  if (!storage) {
    return createInitialTreeState();
  }
  try {
    return parseTreeState(storage.getItem(TREE_STORAGE_KEY));
  } catch {
    return createInitialTreeState();
  }
}

export function saveTreeState(
  state: TreeDecorationState,
  storage: StorageLike | null = getBrowserLocalStorage(),
): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(TREE_STORAGE_KEY, serializeTreeState(state));
    return true;
  } catch {
    return false;
  }
}
