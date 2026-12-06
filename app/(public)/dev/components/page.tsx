import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ComponentPreview } from "@/components/features/dev-preview/ComponentPreview";

export const metadata: Metadata = {
  title: "Component Preview — VNU-IS Winter Lights 2026",
  robots: {
    index: false,
    follow: false,
  },
};

export default function DevComponentsPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <ComponentPreview />;
}
