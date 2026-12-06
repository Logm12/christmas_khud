import { Suspense } from "react";
import { ConsentVerificationView } from "@/components/features/consent/ConsentVerificationView";
import { Container } from "@/components/layout/Container";
import { Skeleton } from "@/components/ui";

export default function ConsentPage() {
  return (
    <Suspense
      fallback={
        <section className="flex flex-1 items-center py-10 sm:py-14">
          <Container className="flex justify-center">
            <Skeleton className="h-72 w-full max-w-xl rounded-[var(--radius-card)]" />
          </Container>
        </section>
      }
    >
      <ConsentVerificationView />
    </Suspense>
  );
}
