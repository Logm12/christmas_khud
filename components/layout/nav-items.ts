export interface PublicNavItem {
  readonly href: string;
  readonly key: "wall" | "warmWinter" | "rules";
}

export const PUBLIC_NAV_ITEMS: readonly PublicNavItem[] = [
  { href: "/wall", key: "wall" },
  { href: "/warm-winter", key: "warmWinter" },
  { href: "/rules", key: "rules" },
] as const;

export const PRIMARY_CTA_HREF = "/send";
