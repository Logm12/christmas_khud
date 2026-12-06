import type { CreateWishResponse } from "@/shared/contracts";

let lastSubmissionReceipt: CreateWishResponse | null = null;

export function setLastSubmissionReceipt(receipt: CreateWishResponse): void {
  lastSubmissionReceipt = receipt;
}

export function getLastSubmissionReceipt(): CreateWishResponse | null {
  return lastSubmissionReceipt;
}

export function clearLastSubmissionReceipt(): void {
  lastSubmissionReceipt = null;
}
