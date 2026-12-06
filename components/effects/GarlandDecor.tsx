import Image from "next/image";
import { ASSETS } from "@/lib/assets";

export interface GarlandDecorProps {
  className?: string;
}

export function GarlandDecor({ className = "" }: GarlandDecorProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none flex justify-center select-none overflow-hidden ${className}`}
    >
      <Image
        src={ASSETS.decor.garlandOrnaments.src}
        alt=""
        width={ASSETS.decor.garlandOrnaments.width}
        height={ASSETS.decor.garlandOrnaments.height}
        priority
        sizes="(max-width: 768px) 92vw, 680px"
        className="wl-decor-lift h-auto max-h-24 w-auto object-contain sm:max-h-32 md:max-h-36"
      />
    </div>
  );
}
