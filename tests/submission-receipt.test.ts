import { describe, expect, it } from "vitest";
import {
  clearLastSubmissionReceipt,
  getLastSubmissionReceipt,
  setLastSubmissionReceipt,
} from "@/lib/client/submission-receipt";
import { toWishId } from "@/shared/contracts";

describe("in-memory submission receipt", () => {
  it("returns null by default and stores receipt only in memory", () => {
    clearLastSubmissionReceipt();
    expect(getLastSubmissionReceipt()).toBeNull();

    const receipt = {
      id: toWishId("22222222-2222-4222-8222-000000000101"),
      status: "pending" as const,
    };
    setLastSubmissionReceipt(receipt);
    expect(getLastSubmissionReceipt()).toEqual(receipt);

    clearLastSubmissionReceipt();
    expect(getLastSubmissionReceipt()).toBeNull();
  });
});
