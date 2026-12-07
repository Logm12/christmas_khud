import type { GiftVariant } from "@/lib/christmas/game-domain";

const VARIANT_COLORS: Record<
  GiftVariant,
  { box: string; lid: string; ribbon: string }
> = {
  crimson: { box: "#A12635", lid: "#B83041", ribbon: "#F2C14E" },
  frost: { box: "#34658A", lid: "#427CA8", ribbon: "#FFFFFF" },
  pine: { box: "#21543D", lid: "#2A6A4E", ribbon: "#F2C14E" },
  gold: { box: "#D99B26", lid: "#E8AE3A", ribbon: "#A12635" },
};

export function GiftSvg({
  variant,
  size = 44,
}: {
  variant: GiftVariant;
  size?: number;
}) {
  const colors = VARIANT_COLORS[variant];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="pointer-events-none drop-shadow-sm"
    >
      {/* Bow */}
      <ellipse
        cx={19}
        cy={11}
        rx={6}
        ry={4}
        fill="none"
        stroke={colors.ribbon}
        strokeWidth="2.8"
      />
      <ellipse
        cx={29}
        cy={11}
        rx={6}
        ry={4}
        fill="none"
        stroke={colors.ribbon}
        strokeWidth="2.8"
      />
      {/* Box body */}
      <rect
        x={9}
        y={20}
        width={30}
        height={22}
        rx={3}
        fill={colors.box}
        stroke="#19334D"
        strokeOpacity="0.25"
        strokeWidth="1.2"
      />
      {/* Lid */}
      <rect
        x={6}
        y={14}
        width={36}
        height={8}
        rx={2.5}
        fill={colors.lid}
        stroke="#19334D"
        strokeOpacity="0.25"
        strokeWidth="1.2"
      />
      {/* Ribbons */}
      <rect x={21.5} y={14} width={5} height={28} fill={colors.ribbon} />
      <rect x={9} y={28.5} width={30} height={4.5} fill={colors.ribbon} />
    </svg>
  );
}
