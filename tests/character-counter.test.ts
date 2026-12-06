import { describe, expect, it } from "vitest";
import { getCounterState } from "@/components/ui/character-counter-utils";

describe("character counter utility", () => {
  it("counts Unicode characters accurately including Vietnamese diacritics and emoji", () => {
    expect(getCounterState("đ".repeat(300), 300)).toEqual({
      count: 300,
      remaining: 0,
      over: false,
    });

    expect(getCounterState("đ".repeat(301), 300)).toEqual({
      count: 301,
      remaining: -1,
      over: true,
    });

    expect(getCounterState("🎄✨", 10)).toEqual({
      count: 2,
      remaining: 8,
      over: false,
    });
  });
});
