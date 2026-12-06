import type { ReactNode } from "react";
import { PageTransition } from "@/components/effects/PageTransition";

export default function PublicTemplate({ children }: { children: ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
