import type { Metadata } from "next";
import { ChallengeSubmitView } from "@/components/features/challenge/ChallengeSubmitView";

export const metadata: Metadata = {
  title: "Nộp minh chứng thử thách | VNU-IS Winter Lights",
};

export default function ChallengeSubmitPage() {
  return <ChallengeSubmitView />;
}
