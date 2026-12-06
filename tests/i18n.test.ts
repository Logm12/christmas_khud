import { describe, expect, it } from "vitest";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { DEFAULT_LOCALE } from "@/lib/i18n/types";

function collectKeysAndValues(
  obj: unknown,
  prefix = ""
): Array<{ key: string; value: string }> {
  if (typeof obj === "string") {
    return [{ key: prefix, value: obj }];
  }
  if (typeof obj !== "object" || obj === null) {
    return [];
  }
  const entries: Array<{ key: string; value: string }> = [];
  for (const [k, v] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    entries.push(...collectKeysAndValues(v, nextKey));
  }
  return entries;
}

describe("bilingual foundation", () => {
  it("defaults to Vietnamese", () => {
    expect(DEFAULT_LOCALE).toBe("vi");
  });

  it("provides matching keys and non-empty strings across all sections in VI and EN", () => {
    const viEntries = collectKeysAndValues(dictionaries.vi);
    const enEntries = collectKeysAndValues(dictionaries.en);

    expect(viEntries.map((e) => e.key)).toEqual(enEntries.map((e) => e.key));
    for (const entry of [...viEntries, ...enEntries]) {
      expect(entry.value.trim().length).toBeGreaterThan(0);
    }
  });
});
