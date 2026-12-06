import "server-only";
import { getCampaignEnv } from "./env";

type ClockProvider = () => Date;

let testClockProvider: ClockProvider | null = null;

/**
 * Returns the authoritative server timestamp.
 * Never trusts client-provided timestamps or headers.
 */
export function getServerNow(): Date {
  if (testClockProvider && process.env.NODE_ENV === "test") {
    return testClockProvider();
  }
  return new Date();
}

export function getRevealAtDate(): Date {
  const { revealAtIso } = getCampaignEnv();
  return new Date(revealAtIso);
}

/**
 * True at or after the exact UTC reveal instant (`now >= revealAt`).
 */
export function isRevealedAt(now: Date, revealAt: Date): boolean {
  return now.getTime() >= revealAt.getTime();
}

export function getRevealStatus(): {
  now: Date;
  revealAt: Date;
  revealed: boolean;
} {
  const now = getServerNow();
  const revealAt = getRevealAtDate();
  return {
    now,
    revealAt,
    revealed: isRevealedAt(now, revealAt),
  };
}

/** Test-only deterministic clock injection (ignored outside NODE_ENV=test). */
export function setClockForTesting(provider: ClockProvider | null): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("setClockForTesting may only be called in test mode.");
  }
  testClockProvider = provider;
}
