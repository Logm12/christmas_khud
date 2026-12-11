export interface PublicNavItem {
  readonly href: string;
  readonly key: "wall" | "christmasTree" | "giftHunt" | "warmWinter" | "challenge";
}

export const PUBLIC_NAV_ITEMS: readonly PublicNavItem[] = [
  { href: "/wall", key: "wall" },
  { href: "/christmas-tree", key: "christmasTree" },
  { href: "/gift-hunt", key: "giftHunt" },
  { href: "/warm-winter", key: "warmWinter" },
  { href: "/challenge", key: "challenge" },
] as const;

export const PRIMARY_CTA_HREF = "/send";
