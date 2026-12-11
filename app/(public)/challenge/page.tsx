import type { Metadata } from "next";
import { ChallengeView } from "@/components/features/challenge/ChallengeView";

export const metadata: Metadata = {
  title: "Winter Lights Challenge 2026 | VNU-IS Winter Lights",
};

export default function ChallengePage() {
  return <ChallengeView />;
}
