import { describe, expect, it } from "vitest";
import {
  ACCESSIBLE_TARGET_SCORE,
  calculateUnlockedOrnaments,
  catchGiftById,
  finishGameRound,
  pauseGameRound,
  resumeGameRound,
  STANDARD_ROUND_DURATION_MS,
  startGameRound,
  stepGameRound,
} from "@/lib/christmas/game-domain";
import {
  createInitialGameProgress,
  GAME_STORAGE_KEY,
  loadGameProgress,
  parseGameProgress,
  saveGameProgress,
} from "@/lib/christmas/game-storage";
import type { StorageLike } from "@/lib/christmas/tree-storage";

function makeMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
  };
}

describe("Christmas Gift Hunt domain & storage", () => {
  it("runs a 20-second standard round, supports pause/resume, and prevents double catches", () => {
    let seq = 0;
    const idFactory = () => `g-${++seq}`;
    const rng = () => 0.5;

    let state = startGameRound("standard", rng, idFactory);
    expect(state.phase).toBe("playing");
    expect(state.remainingMs).toBe(STANDARD_ROUND_DURATION_MS);
    expect(state.gifts.length).toBeGreaterThanOrEqual(3);

    const targetGiftId = state.gifts[0]!.id;
    const catch1 = catchGiftById(state, targetGiftId, rng, idFactory);
    expect(catch1.caught).toBe(true);
    expect(catch1.state.score).toBe(1);
    state = catch1.state;

    // Double catch of same gift ID does not increment score
    const catchDup = catchGiftById(state, targetGiftId, rng, idFactory);
    expect(catchDup.caught).toBe(false);
    expect(catchDup.state.score).toBe(1);

    // Pause freezes timer and blocks catches
    state = pauseGameRound(state);
    expect(state.phase).toBe("paused");
    const steppedWhilePaused = stepGameRound(state, 5000, rng, idFactory);
    expect(steppedWhilePaused.remainingMs).toBe(STANDARD_ROUND_DURATION_MS);
    const activeWhilePaused = state.gifts[0]!.id;
    expect(catchGiftById(state, activeWhilePaused, rng, idFactory).caught).toBe(
      false,
    );

    // Resume and advance full 20 seconds
    state = resumeGameRound(state);
    expect(state.phase).toBe("playing");
    state = stepGameRound(state, 10_000, rng, idFactory);
    expect(state.remainingMs).toBe(10_000);
    state = stepGameRound(state, 10_000, rng, idFactory);
    expect(state.phase).toBe("finished");
    expect(state.remainingMs).toBe(0);
    expect(state.gifts).toHaveLength(0);
  });

  it("supports untimed accessible mode reaching equivalent rewards without duplicates", () => {
    let seq = 0;
    const idFactory = () => `acc-${++seq}`;
    const rng = () => 0.25;

    let state = startGameRound("accessible", rng, idFactory);
    expect(state.remainingMs).toBeNull();
    const slotKeys = new Set(state.gifts.map((g) => `${g.xPercent},${g.yPercent}`));
    expect(slotKeys.size).toBe(4);

    for (let i = 0; i < ACCESSIBLE_TARGET_SCORE; i += 1) {
      const nextGift = state.gifts[0]!;
      state = catchGiftById(state, nextGift.id, rng, idFactory).state;
    }

    expect(state.phase).toBe("finished");
    expect(state.score).toBe(ACCESSIBLE_TARGET_SCORE);

    const firstUnlock = calculateUnlockedOrnaments(state.score, []);
    expect(firstUnlock.newlyUnlocked).toEqual([
      "aurora-snowflake",
      "velvet-gift-charm",
      "winter-lantern",
      "crystal-bell-chime",
    ]);

    // Replaying never duplicates already-unlocked ornaments
    const secondUnlock = calculateUnlockedOrnaments(
      state.score,
      firstUnlock.allUnlocked,
    );
    expect(secondUnlock.newlyUnlocked).toEqual([]);
    expect(secondUnlock.allUnlocked).toHaveLength(4);

    // Finishing manually mid-round ends cleanly
    const partial = finishGameRound(
      startGameRound("accessible", rng, idFactory),
    );
    expect(partial.phase).toBe("finished");
  });

  it("persists local game progress and recovers from corrupted or unavailable localStorage", () => {
    const storage = makeMemoryStorage();
    expect(
      saveGameProgress(
        {
          bestScore: 14,
          unlockedOrnamentIds: [
            "aurora-snowflake",
            "aurora-snowflake",
            "velvet-gift-charm",
          ],
        },
        storage,
      ),
    ).toBe(true);

    expect(loadGameProgress(storage)).toEqual({
      bestScore: 14,
      unlockedOrnamentIds: ["aurora-snowflake", "velvet-gift-charm"],
    });

    storage.setItem(GAME_STORAGE_KEY, "{broken");
    expect(loadGameProgress(storage)).toEqual(createInitialGameProgress());

    expect(
      parseGameProgress(
        JSON.stringify({
          version: 1,
          data: { bestScore: -5, unlockedOrnamentIds: ["bad-id", "winter-lantern"] },
        }),
      ),
    ).toEqual({
      bestScore: 0,
      unlockedOrnamentIds: ["winter-lantern"],
    });

    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(loadGameProgress(throwingStorage)).toEqual(
      createInitialGameProgress(),
    );
    expect(saveGameProgress(createInitialGameProgress(), throwingStorage)).toBe(
      false,
    );
  });
});
