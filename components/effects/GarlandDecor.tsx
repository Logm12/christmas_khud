import Image from "next/image";
import { ASSETS } from "@/lib/assets";

export interface GarlandDecorProps {
  className?: string;
}

export function GarlandDecor({ className = "" }: GarlandDecorProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
    >
      <Image
        src={ASSETS.decor.garlandOrnaments.src}
        alt=""
        width={ASSETS.decor.garlandOrnaments.width}
        height={ASSETS.decor.garlandOrnaments.height}
        loading="eager"
        className="h-auto w-full object-contain"
      />
    </div>
  );
}
