import { countUnicodeChars } from "@/shared/contracts";

export interface CounterState {
  count: number;
  remaining: number;
  over: boolean;
}

export function getCounterState(value: string, max: number): CounterState {
  const count = countUnicodeChars(value);
  return {
    count,
    remaining: max - count,
    over: count > max,
  };
}
