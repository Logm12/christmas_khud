import { describe, expect, it } from "vitest";
import {
  DESKTOP_SNOWFLAKE_MAX,
  LOW_POWER_SNOWFLAKE_COUNT,
  MOBILE_SNOWFLAKE_COUNT,
  SNOWFLAKES,
  getSnowflakeCount,
} from "@/components/effects/snowfall-config";

describe("snowfall configuration", () => {
  it("returns 12-16 flakes on mobile, up to 24 on desktop, and 12 on low-power devices", () => {
    const mobile = getSnowflakeCount({ isDesktop: false, lowPower: false });
    const desktop = getSnowflakeCount({ isDesktop: true, lowPower: false });
    const lowPowerDesktop = getSnowflakeCount({
      isDesktop: true,
      lowPower: true,
    });

    expect(mobile).toBe(MOBILE_SNOWFLAKE_COUNT);
    expect(mobile).toBeGreaterThanOrEqual(12);
    expect(mobile).toBeLessThanOrEqual(16);

    expect(desktop).toBe(DESKTOP_SNOWFLAKE_MAX);
    expect(desktop).toBeLessThanOrEqual(24);

    expect(lowPowerDesktop).toBe(LOW_POWER_SNOWFLAKE_COUNT);
  });

  it("provides 24 deterministic flake presets within valid bounds", () => {
    expect(SNOWFLAKES).toHaveLength(24);
    for (const flake of SNOWFLAKES) {
      expect(flake.left).toBeGreaterThanOrEqual(0);
      expect(flake.left).toBeLessThanOrEqual(100);
      expect(flake.size).toBeGreaterThanOrEqual(8);
      expect(flake.size).toBeLessThanOrEqual(18);
      expect(flake.duration).toBeGreaterThanOrEqual(9);
      expect(flake.duration).toBeLessThanOrEqual(18);
      expect(flake.opacity).toBeGreaterThanOrEqual(0.35);
      expect(flake.opacity).toBeLessThanOrEqual(0.8);
    }
  });
});
