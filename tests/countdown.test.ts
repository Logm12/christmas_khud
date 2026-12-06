import { describe, expect, it } from "vitest";
import { computeCountdown, computeServerOffsetMs } from "@/lib/client/countdown";
import { REVEAL_AT_ISO } from "@/shared/contracts";

describe("server-synced countdown", () => {
  it("computes server clock offset accurately", () => {
    const clientNow = Date.parse("2026-12-23T16:59:50Z");
    const offset = computeServerOffsetMs("2026-12-23T17:00:00Z", clientNow);
    expect(offset).toBe(10_000);
  });

  it("handles 1s before reveal, exact reveal, and 1s after reveal", () => {
    const before = computeCountdown(
      REVEAL_AT_ISO,
      Date.parse("2026-12-23T16:59:59Z")
    );
    expect(before).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 1,
      isCompleted: false,
    });

    const exact = computeCountdown(
      REVEAL_AT_ISO,
      Date.parse("2026-12-23T17:00:00Z")
    );
    expect(exact).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isCompleted: true,
    });

    const after = computeCountdown(
      REVEAL_AT_ISO,
      Date.parse("2026-12-23T17:00:01Z")
    );
    expect(after).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isCompleted: true,
    });
  });

  it("splits multi-day countdown into days, hours, minutes, and seconds", () => {
    const parts = computeCountdown(
      REVEAL_AT_ISO,
      Date.parse("2026-12-21T15:58:55Z")
    );
    expect(parts).toEqual({
      days: 2,
      hours: 1,
      minutes: 1,
      seconds: 5,
      isCompleted: false,
    });
  });
});
