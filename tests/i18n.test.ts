import { describe, expect, it } from "vitest";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { DEFAULT_LOCALE } from "@/lib/i18n/types";

describe("bilingual foundation", () => {
  it("defaults to Vietnamese", () => {
    expect(DEFAULT_LOCALE).toBe("vi");
  });

  it("provides matching keys for Vietnamese and English", () => {
    expect(Object.keys(dictionaries.vi.common)).toEqual(
      Object.keys(dictionaries.en.common)
    );
    expect(dictionaries.vi.common.brand).toBeTruthy();
    expect(dictionaries.en.common.brand).toBeTruthy();
  });
});
