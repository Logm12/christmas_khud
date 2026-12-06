"use client";

import { useEffect, type ReactNode } from "react";
import { m } from "motion/react";

let hasMountedOnce = false;

export function PageTransition({ children }: { children: ReactNode }) {
  const shouldAnimate = hasMountedOnce;

  useEffect(() => {
    hasMountedOnce = true;
  }, []);

  return (
    <m.div
      initial={shouldAnimate ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="flex flex-1 flex-col"
    >
      {children}
    </m.div>
  );
}
