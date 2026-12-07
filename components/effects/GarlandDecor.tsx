import { useId } from "react";

export interface GarlandDecorProps {
  className?: string;
}

/**
 * Full-viewport-width seamless repeating SVG Christmas garland.
 * Uses a 240x64 patternUnits="userSpaceOnUse" tile so boughs, lights, and baubles
 * repeat cleanly from edge to edge at any viewport width without distortion or overflow.
 */
export function GarlandDecor({ className = "" }: GarlandDecorProps) {
  const patternId = useId();

  return (
    <div
      aria-hidden="true"
      data-testid="wl-garland"
      className={`pointer-events-none w-full overflow-hidden select-none ${className}`}
    >
      <svg
        className="wl-decor-lift block h-12 w-full sm:h-14 md:h-16"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id={patternId}
            width="240"
            height="64"
            patternUnits="userSpaceOnUse"
          >
            {/* Hanging wire / pine swag */}
            <path
              d="M -12 6 Q 60 32 120 8 Q 180 32 252 6"
              fill="none"
              stroke="var(--wl-pine)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M -12 6 Q 60 32 120 8 Q 180 32 252 6"
              fill="none"
              stroke="#173D2C"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray="6 8"
            />
            <path
              d="M -12 3 Q 60 28 120 5 Q 180 28 252 3"
              fill="none"
              stroke="var(--wl-snow)"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeDasharray="10 14"
              opacity="0.8"
            />

            {/* Hanging cords */}
            <line
              x1="36"
              y1="17"
              x2="36"
              y2="34"
              stroke="var(--wl-accent)"
              strokeWidth="1.25"
            />
            <line
              x1="92"
              y1="16"
              x2="92"
              y2="30"
              stroke="var(--wl-accent)"
              strokeWidth="1.25"
            />
            <line
              x1="156"
              y1="18"
              x2="156"
              y2="36"
              stroke="var(--wl-accent)"
              strokeWidth="1.25"
            />
            <line
              x1="212"
              y1="15"
              x2="212"
              y2="29"
              stroke="var(--wl-accent)"
              strokeWidth="1.25"
            />

            {/* Crimson bauble */}
            <circle cx="36" cy="42" r="8" fill="var(--wl-primary)" />
            <circle cx="33.5" cy="39.5" r="2.2" fill="#FFFFFF" opacity="0.45" />
            <rect
              x="34"
              y="32.5"
              width="4"
              height="3"
              rx="0.8"
              fill="#D99B26"
            />

            {/* Frosted blue star / ornament */}
            <circle cx="92" cy="37" r="6.5" fill="var(--wl-accent)" />
            <circle cx="90" cy="35" r="1.8" fill="#FFFFFF" opacity="0.55" />
            <rect
              x="90.2"
              y="29"
              width="3.6"
              height="2.5"
              rx="0.7"
              fill="#D99B26"
            />

            {/* Warm gold bell / bauble */}
            <circle cx="156" cy="44" r="7.5" fill="#D99B26" />
            <circle cx="153.5" cy="41.5" r="2" fill="#FFF8E1" opacity="0.65" />
            <rect
              x="154"
              y="34.5"
              width="4"
              height="3"
              rx="0.8"
              fill="var(--wl-pine)"
            />

            {/* Pine / crimson accent bauble */}
            <circle cx="212" cy="36" r="6" fill="var(--wl-primary)" />
            <circle cx="210" cy="34" r="1.6" fill="#FFFFFF" opacity="0.5" />
            <rect
              x="210.2"
              y="28.5"
              width="3.6"
              height="2.5"
              rx="0.7"
              fill="#D99B26"
            />

            {/* Fairy lights along swag */}
            <circle
              cx="14"
              cy="12"
              r="2.4"
              fill="#FFE29A"
              className="wl-twinkle"
            />
            <circle
              cx="64"
              cy="22"
              r="2.6"
              fill="#FFE29A"
              className="wl-twinkle-delay"
            />
            <circle
              cx="120"
              cy="9"
              r="2.5"
              fill="#FFE29A"
              className="wl-twinkle"
            />
            <circle
              cx="184"
              cy="22"
              r="2.6"
              fill="#FFE29A"
              className="wl-twinkle-delay"
            />
            <circle
              cx="236"
              cy="10"
              r="2.4"
              fill="#FFE29A"
              className="wl-twinkle"
            />
          </pattern>
        </defs>
        <rect x="0" y="0" width="100%" height="64" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}
