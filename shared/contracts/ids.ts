declare const brand: unique symbol;

export type Brand<T, B extends string> = T & { readonly [brand]: B };

export type WishId = Brand<string, "WishId">;
export type ReportId = Brand<string, "ReportId">;
export type IdempotencyKey = Brand<string, "IdempotencyKey">;

export function toWishId(value: string): WishId {
  return value as WishId;
}

export function toReportId(value: string): ReportId {
  return value as ReportId;
}

export function toIdempotencyKey(value: string): IdempotencyKey {
  return value as IdempotencyKey;
}
