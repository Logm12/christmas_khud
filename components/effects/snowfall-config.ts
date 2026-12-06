export interface SnowflakeConfig {
  readonly left: number;
  readonly size: number;
  readonly duration: number;
  readonly delay: number;
  readonly drift: number;
  readonly opacity: number;
}

export const DESKTOP_SNOWFLAKE_MAX = 24;
export const MOBILE_SNOWFLAKE_COUNT = 14;
export const LOW_POWER_SNOWFLAKE_COUNT = 12;

export const SNOWFLAKES: readonly SnowflakeConfig[] = Array.from(
  { length: DESKTOP_SNOWFLAKE_MAX },
  (_, index) => {
    const left = Number((((index * 4.1 + 2.5) % 96) + 2).toFixed(1));
    const size = 8 + ((index * 5) % 11); // 8..18 px
    const duration = 9 + ((index * 3) % 10); // 9..18 s
    const delay = -((index * 1.35) % 14);
    const drift = ((index % 5) - 2) * 18; // -36..36 px
    const opacity = Number((0.35 + ((index * 7) % 10) * 0.045).toFixed(2)); // 0.35..0.76
    return {
      left,
      size,
      duration,
      delay: Number(delay.toFixed(2)),
      drift,
      opacity,
    };
  }
);

export function getSnowflakeCount({
  isDesktop,
  lowPower,
}: {
  isDesktop: boolean;
  lowPower: boolean;
}): number {
  if (lowPower) {
    return LOW_POWER_SNOWFLAKE_COUNT;
  }
  return isDesktop ? DESKTOP_SNOWFLAKE_MAX : MOBILE_SNOWFLAKE_COUNT;
}
