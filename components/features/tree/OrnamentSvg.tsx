import type { OrnamentCatalogId, TreeTopperId } from "@/lib/christmas/catalog";

export function OrnamentGraphic({
  id,
  size = 24,
}: {
  id: OrnamentCatalogId;
  size?: number;
}) {
  const half = size / 2;
  switch (id) {
    case "gold-star":
      return (
        <g>
          <polygon
            points={`0,${-half * 0.92} ${half * 0.27},${-half * 0.28} ${half * 0.94},${-half * 0.22} ${half * 0.42},${half * 0.22} ${half * 0.58},${half * 0.9} 0,${half * 0.52} ${-half * 0.58},${half * 0.9} ${-half * 0.42},${half * 0.22} ${-half * 0.94},${-half * 0.22} ${-half * 0.27},${-half * 0.28}`}
            fill="#E0A124"
            stroke="#FFF4CC"
            strokeWidth="1.2"
          />
        </g>
      );
    case "crimson-bauble":
    case "frost-bauble":
    case "pine-bauble": {
      const fill =
        id === "crimson-bauble"
          ? "#A12635"
          : id === "frost-bauble"
            ? "#34658A"
            : "#21543D";
      return (
        <g>
          <rect
            x={-3}
            y={-half * 0.95}
            width={6}
            height={4}
            rx={1}
            fill="#D99B26"
          />
          <circle
            cx={0}
            cy={1}
            r={half * 0.72}
            fill={fill}
            stroke="#FFFFFF"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <circle
            cx={-half * 0.24}
            cy={-half * 0.18}
            r={half * 0.2}
            fill="#FFFFFF"
            opacity="0.45"
          />
        </g>
      );
    }
    case "golden-bell":
    case "crystal-bell-chime": {
      const isCrystal = id === "crystal-bell-chime";
      return (
        <g>
          <path
            d={`M ${-half * 0.52} ${half * 0.45} Q ${-half * 0.45} ${-half * 0.65} 0 ${-half * 0.72} Q ${half * 0.45} ${-half * 0.65} ${half * 0.52} ${half * 0.45} Z`}
            fill={isCrystal ? "#8EC5E8" : "#DFA32B"}
            stroke={isCrystal ? "#FFFFFF" : "#FFF3C4"}
            strokeWidth="1.3"
          />
          <circle
            cx={0}
            cy={half * 0.64}
            r={half * 0.2}
            fill={isCrystal ? "#34658A" : "#A12635"}
          />
        </g>
      );
    }
    case "crimson-ribbon":
    case "velvet-gift-charm": {
      if (id === "velvet-gift-charm") {
        return (
          <g>
            <rect
              x={-half * 0.68}
              y={-half * 0.55}
              width={half * 1.36}
              height={half * 1.2}
              rx={2.5}
              fill="#A12635"
              stroke="#FFFFFF"
              strokeWidth="1.1"
            />
            <rect
              x={-2}
              y={-half * 0.55}
              width={4}
              height={half * 1.2}
              fill="#F2C14E"
            />
            <rect
              x={-half * 0.68}
              y={-2}
              width={half * 1.36}
              height={4}
              fill="#F2C14E"
            />
          </g>
        );
      }
      return (
        <g>
          <ellipse
            cx={-half * 0.36}
            cy={-2}
            rx={half * 0.4}
            ry={half * 0.28}
            fill="#A12635"
            stroke="#FFD8DD"
            strokeWidth="1"
          />
          <ellipse
            cx={half * 0.36}
            cy={-2}
            rx={half * 0.4}
            ry={half * 0.28}
            fill="#A12635"
            stroke="#FFD8DD"
            strokeWidth="1"
          />
          <path
            d={`M -2 0 L ${-half * 0.42} ${half * 0.72} M 2 0 L ${half * 0.42} ${half * 0.72}`}
            stroke="#A12635"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx={0} cy={-2} r={3} fill="#D99B26" />
        </g>
      );
    }
    case "warm-light":
    case "winter-lantern": {
      if (id === "winter-lantern") {
        return (
          <g>
            <rect
              x={-half * 0.48}
              y={-half * 0.55}
              width={half * 0.96}
              height={half * 1.15}
              rx={2.5}
              fill="#FFE082"
              stroke="#19334D"
              strokeWidth="1.4"
            />
            <rect
              x={-half * 0.58}
              y={-half * 0.68}
              width={half * 1.16}
              height={3.2}
              rx={1}
              fill="#21543D"
            />
            <rect
              x={-half * 0.58}
              y={half * 0.54}
              width={half * 1.16}
              height={3.2}
              rx={1}
              fill="#21543D"
            />
          </g>
        );
      }
      return (
        <g>
          <circle cx={0} cy={1} r={half * 0.58} fill="#FFE29A" opacity="0.45" />
          <ellipse
            cx={0}
            cy={1}
            rx={half * 0.34}
            ry={half * 0.5}
            fill="#FFD166"
            stroke="#FFF8E1"
            strokeWidth="1.1"
          />
          <rect
            x={-2.5}
            y={-half * 0.66}
            width={5}
            height={3.5}
            rx={1}
            fill="#21543D"
          />
        </g>
      );
    }
    case "frost-snow":
    case "aurora-snowflake": {
      const stroke = id === "aurora-snowflake" ? "#7AD7F0" : "#FFFFFF";
      const r = half * 0.76;
      const d = r * 0.7;
      return (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round">
          <line x1={0} y1={-r} x2={0} y2={r} />
          <line x1={-r} y1={0} x2={r} y2={0} />
          <line x1={-d} y1={-d} x2={d} y2={d} />
          <line x1={-d} y1={d} x2={d} y2={-d} />
          <circle
            cx={0}
            cy={0}
            r={2.5}
            fill={id === "aurora-snowflake" ? "#FFE29A" : "#DCEAF5"}
            stroke="none"
          />
        </g>
      );
    }
  }
}

export function TopperGraphic({ topper }: { topper: TreeTopperId }) {
  if (topper === "star") {
    return (
      <g transform="translate(200, 92)">
        <circle cx={0} cy={0} r={22} fill="#FFE29A" opacity="0.32" />
        <polygon
          points="0,-20 5.8,-6.5 20,-5.5 9,4.2 12.2,18.5 0,10.5 -12.2,18.5 -9,4.2 -20,-5.5 -5.8,-6.5"
          fill="#E5A92A"
          stroke="#FFF5CC"
          strokeWidth="1.8"
        />
      </g>
    );
  }
  if (topper === "snowflake") {
    return (
      <g transform="translate(200, 92)">
        <circle cx={0} cy={0} r={20} fill="#DCEAF5" opacity="0.4" />
        <g stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round">
          <line x1={0} y1={-17} x2={0} y2={17} />
          <line x1={-17} y1={0} x2={17} y2={0} />
          <line x1={-12} y1={-12} x2={12} y2={12} />
          <line x1={-12} y1={12} x2={12} y2={-12} />
        </g>
        <circle cx={0} cy={0} r={4} fill="#34658A" />
      </g>
    );
  }
  return (
    <g transform="translate(200, 95)">
      <ellipse
        cx={-11}
        cy={-2}
        rx={11}
        ry={7}
        fill="#A12635"
        stroke="#FFD8DD"
        strokeWidth="1.5"
      />
      <ellipse
        cx={11}
        cy={-2}
        rx={11}
        ry={7}
        fill="#A12635"
        stroke="#FFD8DD"
        strokeWidth="1.5"
      />
      <path
        d="M -3 1 L -12 16 M 3 1 L 12 16"
        stroke="#A12635"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx={0} cy={-2} r={4.5} fill="#E5A92A" />
    </g>
  );
}

export function OrnamentIconSvg({
  id,
  size = 28,
}: {
  id: OrnamentCatalogId;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-14 -14 28 28"
      aria-hidden="true"
      className="shrink-0"
    >
      <OrnamentGraphic id={id} size={24} />
    </svg>
  );
}
