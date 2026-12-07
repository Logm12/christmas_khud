export type OrnamentCategory =
  | "star"
  | "bauble"
  | "bell"
  | "ribbon"
  | "light"
  | "snow";

export type TreeTopperId = "star" | "snowflake" | "bow";

export type BaseOrnamentId =
  | "gold-star"
  | "crimson-bauble"
  | "frost-bauble"
  | "pine-bauble"
  | "golden-bell"
  | "crimson-ribbon"
  | "warm-light"
  | "frost-snow";

export type UnlockableOrnamentId =
  | "aurora-snowflake"
  | "velvet-gift-charm"
  | "winter-lantern"
  | "crystal-bell-chime";

export type OrnamentCatalogId = BaseOrnamentId | UnlockableOrnamentId;

export interface OrnamentCatalogItem {
  readonly id: OrnamentCatalogId;
  readonly category: OrnamentCategory;
  readonly unlockMilestoneScore: number | null;
}

export const ORNAMENT_CATALOG: readonly OrnamentCatalogItem[] = [
  { id: "gold-star", category: "star", unlockMilestoneScore: null },
  { id: "crimson-bauble", category: "bauble", unlockMilestoneScore: null },
  { id: "frost-bauble", category: "bauble", unlockMilestoneScore: null },
  { id: "pine-bauble", category: "bauble", unlockMilestoneScore: null },
  { id: "golden-bell", category: "bell", unlockMilestoneScore: null },
  { id: "crimson-ribbon", category: "ribbon", unlockMilestoneScore: null },
  { id: "warm-light", category: "light", unlockMilestoneScore: null },
  { id: "frost-snow", category: "snow", unlockMilestoneScore: null },
  { id: "aurora-snowflake", category: "snow", unlockMilestoneScore: 4 },
  { id: "velvet-gift-charm", category: "ribbon", unlockMilestoneScore: 8 },
  { id: "winter-lantern", category: "light", unlockMilestoneScore: 12 },
  { id: "crystal-bell-chime", category: "bell", unlockMilestoneScore: 16 },
] as const;

export const UNLOCKABLE_ORNAMENT_IDS: readonly UnlockableOrnamentId[] = [
  "aurora-snowflake",
  "velvet-gift-charm",
  "winter-lantern",
  "crystal-bell-chime",
] as const;

export const TREE_TOPPERS: readonly TreeTopperId[] = [
  "star",
  "snowflake",
  "bow",
] as const;

const ORNAMENT_BY_ID = new Map<OrnamentCatalogId, OrnamentCatalogItem>(
  ORNAMENT_CATALOG.map((item) => [item.id, item]),
);

export function isOrnamentCatalogId(value: unknown): value is OrnamentCatalogId {
  return (
    typeof value === "string" &&
    ORNAMENT_BY_ID.has(value as OrnamentCatalogId)
  );
}

export function isUnlockableOrnamentId(
  value: unknown,
): value is UnlockableOrnamentId {
  return (
    typeof value === "string" &&
    UNLOCKABLE_ORNAMENT_IDS.includes(value as UnlockableOrnamentId)
  );
}

export function isTreeTopperId(value: unknown): value is TreeTopperId {
  return (
    typeof value === "string" && TREE_TOPPERS.includes(value as TreeTopperId)
  );
}

export function getOrnamentCatalogItem(
  id: OrnamentCatalogId,
): OrnamentCatalogItem {
  return ORNAMENT_BY_ID.get(id)!;
}

export function isOrnamentUnlocked(
  id: OrnamentCatalogId,
  unlockedIds: ReadonlySet<UnlockableOrnamentId> | readonly UnlockableOrnamentId[],
): boolean {
  const item = getOrnamentCatalogItem(id);
  if (item.unlockMilestoneScore === null) {
    return true;
  }
  return Array.isArray(unlockedIds)
    ? unlockedIds.includes(id as UnlockableOrnamentId)
    : (unlockedIds as ReadonlySet<UnlockableOrnamentId>).has(
        id as UnlockableOrnamentId,
      );
}

export const TREE_CANOPY_BOUNDS = {
  viewBoxWidth: 400,
  viewBoxHeight: 500,
  centerX: 200,
  minY: 112,
  maxY: 388,
  topHalfWidth: 20,
  bottomHalfWidth: 142,
} as const;

export function getCanopyHalfWidthAtY(y: number): number {
  const { minY, maxY, topHalfWidth, bottomHalfWidth } = TREE_CANOPY_BOUNDS;
  const clampedY = Math.min(maxY, Math.max(minY, y));
  const ratio = (clampedY - minY) / (maxY - minY);
  return topHalfWidth + ratio * (bottomHalfWidth - topHalfWidth);
}

export function clampToTreeCanopy(
  x: number,
  y: number,
): { x: number; y: number } {
  const { centerX, minY, maxY } = TREE_CANOPY_BOUNDS;
  const clampedY = Math.round(Math.min(maxY, Math.max(minY, y)));
  const halfWidth = getCanopyHalfWidthAtY(clampedY);
  const minX = centerX - halfWidth;
  const maxX = centerX + halfWidth;
  const clampedX = Math.round(Math.min(maxX, Math.max(minX, x)));
  return { x: clampedX, y: clampedY };
}

export function isPointInsideTreeCanopy(x: number, y: number): boolean {
  const { centerX, minY, maxY } = TREE_CANOPY_BOUNDS;
  if (y < minY || y > maxY) return false;
  const halfWidth = getCanopyHalfWidthAtY(y);
  return Math.abs(x - centerX) <= halfWidth;
}
