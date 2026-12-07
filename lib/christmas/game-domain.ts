import type { UnlockableOrnamentId } from "./catalog";

export type GameMode = "standard" | "accessible";
export type GamePhase = "idle" | "playing" | "paused" | "finished";
export type GiftVariant = "crimson" | "frost" | "pine" | "gold";

export const STANDARD_ROUND_DURATION_MS = 20_000;
export const ACCESSIBLE_TARGET_SCORE = 16;
export const MAX_ACTIVE_GIFTS = 5;

export interface GiftMilestone {
  readonly ornamentId: UnlockableOrnamentId;
  readonly minScore: number;
}

export const GIFT_HUNT_MILESTONES: readonly GiftMilestone[] = [
  { ornamentId: "aurora-snowflake", minScore: 4 },
  { ornamentId: "velvet-gift-charm", minScore: 8 },
  { ornamentId: "winter-lantern", minScore: 12 },
  { ornamentId: "crystal-bell-chime", minScore: 16 },
] as const;

export interface ActiveGift {
  readonly id: string;
  readonly xPercent: number;
  readonly yPercent: number;
  readonly speedPerSec: number;
  readonly variant: GiftVariant;
}

export interface GiftHuntRoundState {
  readonly mode: GameMode;
  readonly phase: GamePhase;
  readonly score: number;
  readonly remainingMs: number | null;
  readonly gifts: readonly ActiveGift[];
  readonly spawnCooldownMs: number;
}

export type RngFn = () => number;
export type GiftIdFactory = () => string;

const GIFT_VARIANTS: readonly GiftVariant[] = [
  "crimson",
  "frost",
  "pine",
  "gold",
];

let giftCounter = 0;

export function defaultGiftIdFactory(): string {
  giftCounter += 1;
  return `gift-${Date.now().toString(36)}-${giftCounter}`;
}

export function calculateUnlockedOrnaments(
  score: number,
  existingUnlocked: readonly UnlockableOrnamentId[],
): {
  newlyUnlocked: UnlockableOrnamentId[];
  allUnlocked: UnlockableOrnamentId[];
} {
  const existingSet = new Set<UnlockableOrnamentId>(existingUnlocked);
  const newlyUnlocked: UnlockableOrnamentId[] = [];

  for (const milestone of GIFT_HUNT_MILESTONES) {
    if (score >= milestone.minScore && !existingSet.has(milestone.ornamentId)) {
      newlyUnlocked.push(milestone.ornamentId);
      existingSet.add(milestone.ornamentId);
    }
  }

  return {
    newlyUnlocked,
    allUnlocked: Array.from(existingSet),
  };
}

function createSpawnedGift(
  mode: GameMode,
  slotIndex: number,
  rng: RngFn,
  idFactory: GiftIdFactory,
): ActiveGift {
  const variant =
    GIFT_VARIANTS[Math.floor(rng() * GIFT_VARIANTS.length) % GIFT_VARIANTS.length]!;
  if (mode === "accessible") {
    const columns = [18, 39, 61, 82];
    const rows = [32, 62];
    const xPercent = columns[slotIndex % columns.length]!;
    const yPercent = rows[Math.floor(slotIndex / columns.length) % rows.length]!;
    return {
      id: idFactory(),
      xPercent,
      yPercent,
      speedPerSec: 0,
      variant,
    };
  }

  const xPercent = Math.round(12 + rng() * 76);
  const speedPerSec = Math.round(24 + rng() * 18);
  return {
    id: idFactory(),
    xPercent,
    yPercent: 6,
    speedPerSec,
    variant,
  };
}

export function createInitialRoundState(
  mode: GameMode = "standard",
): GiftHuntRoundState {
  return {
    mode,
    phase: "idle",
    score: 0,
    remainingMs: mode === "standard" ? STANDARD_ROUND_DURATION_MS : null,
    gifts: [],
    spawnCooldownMs: 0,
  };
}

export function startGameRound(
  mode: GameMode,
  rng: RngFn = Math.random,
  idFactory: GiftIdFactory = defaultGiftIdFactory,
): GiftHuntRoundState {
  const initialCount = mode === "accessible" ? 4 : 3;
  const gifts: ActiveGift[] = [];
  for (let i = 0; i < initialCount; i += 1) {
    const gift = createSpawnedGift(mode, i, rng, idFactory);
    gifts.push(
      mode === "standard"
        ? { ...gift, yPercent: 10 + i * 16 }
        : gift,
    );
  }

  return {
    mode,
    phase: "playing",
    score: 0,
    remainingMs: mode === "standard" ? STANDARD_ROUND_DURATION_MS : null,
    gifts,
    spawnCooldownMs: 650,
  };
}

export function pauseGameRound(state: GiftHuntRoundState): GiftHuntRoundState {
  if (state.phase !== "playing") return state;
  return { ...state, phase: "paused" };
}

export function resumeGameRound(state: GiftHuntRoundState): GiftHuntRoundState {
  if (state.phase !== "paused") return state;
  return { ...state, phase: "playing" };
}

export function finishGameRound(state: GiftHuntRoundState): GiftHuntRoundState {
  if (state.phase === "finished") return state;
  return {
    ...state,
    phase: "finished",
    remainingMs: state.mode === "standard" ? 0 : null,
    gifts: [],
  };
}

export function stepGameRound(
  state: GiftHuntRoundState,
  deltaMs: number,
  rng: RngFn = Math.random,
  idFactory: GiftIdFactory = defaultGiftIdFactory,
): GiftHuntRoundState {
  if (state.phase !== "playing" || deltaMs <= 0) {
    return state;
  }

  if (state.mode === "accessible") {
    return state;
  }

  const nextRemaining = Math.max(0, (state.remainingMs ?? 0) - deltaMs);
  if (nextRemaining <= 0) {
    return finishGameRound(state);
  }

  const dtSec = deltaMs / 1000;
  const movedGifts = state.gifts
    .map((gift) => ({
      ...gift,
      yPercent: gift.yPercent + gift.speedPerSec * dtSec,
    }))
    .filter((gift) => gift.yPercent <= 94);

  let nextCooldown = state.spawnCooldownMs - deltaMs;
  const nextGifts = [...movedGifts];
  if (nextCooldown <= 0 && nextGifts.length < MAX_ACTIVE_GIFTS) {
    nextGifts.push(createSpawnedGift("standard", nextGifts.length, rng, idFactory));
    nextCooldown = 620;
  }

  return {
    ...state,
    remainingMs: nextRemaining,
    gifts: nextGifts,
    spawnCooldownMs: Math.max(0, nextCooldown),
  };
}

export function catchGiftById(
  state: GiftHuntRoundState,
  giftId: string,
  rng: RngFn = Math.random,
  idFactory: GiftIdFactory = defaultGiftIdFactory,
): { state: GiftHuntRoundState; caught: boolean } {
  if (state.phase !== "playing") {
    return { state, caught: false };
  }

  const index = state.gifts.findIndex((gift) => gift.id === giftId);
  if (index === -1) {
    return { state, caught: false };
  }

  const nextScore = state.score + 1;
  const remainingGifts = state.gifts.filter((gift) => gift.id !== giftId);

  if (state.mode === "accessible") {
    if (nextScore >= ACCESSIBLE_TARGET_SCORE) {
      return {
        state: {
          ...state,
          score: nextScore,
          phase: "finished",
          gifts: [],
        },
        caught: true,
      };
    }

    const replacement = createSpawnedGift("accessible", nextScore, rng, idFactory);
    return {
      state: {
        ...state,
        score: nextScore,
        gifts: [...remainingGifts, replacement],
      },
      caught: true,
    };
  }

  const nextGifts =
    remainingGifts.length < 2
      ? [
          ...remainingGifts,
          createSpawnedGift("standard", nextScore, rng, idFactory),
        ]
      : remainingGifts;

  return {
    state: {
      ...state,
      score: nextScore,
      gifts: nextGifts,
    },
    caught: true,
  };
}
