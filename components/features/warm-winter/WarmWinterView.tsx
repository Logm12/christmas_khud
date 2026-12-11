"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { GarlandDecor } from "@/components/effects/GarlandDecor";
import { useCampaignConfig } from "@/components/features/campaign/useCampaignConfig";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { ButtonLink, Card } from "@/components/ui";
import { ASSETS } from "@/lib/assets";
import type { ChallengeCompletionRecord } from "@/shared/contracts";
import { WarmWinterDonationCard } from "./WarmWinterDonationCard";
import { WarmWinterM02Reflection } from "./WarmWinterM02Reflection";
import { WarmWinterSceneNav } from "./WarmWinterSceneNav";

const M02_LOCAL_DRAFT_KEY = "wl_m02_receipt_preview";

export function WarmWinterView() {
  const { t } = useLanguage();
  const { config, loading } = useCampaignConfig();
  const [activeScene, setActiveScene] = useState(0);
  const [hasSentWish, setHasSentWish] = useState(false);
  const [m02Completion, setM02Completion] = useState<
    ChallengeCompletionRecord | undefined
  >(undefined);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        if (window.sessionStorage.getItem("wl_last_wish_receipt")) {
          setHasSentWish(true);
        }
        const raw = window.sessionStorage.getItem(M02_LOCAL_DRAFT_KEY);
        if (raw) {
          setM02Completion(JSON.parse(raw) as ChallengeCompletionRecord);
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const ids = [
      "scene-1",
      "scene-2",
      "scene-3",
      "scene-4",
      "scene-5",
      "scene-6",
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = ids.indexOf(entry.target.id);
            if (idx >= 0) setActiveScene(idx);
          }
        }
      },
      { rootMargin: "-25% 0px -55% 0px" },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const handleSaveM02 = async (
    answer: string,
  ): Promise<ChallengeCompletionRecord> => {
    if (process.env.NEXT_PUBLIC_USE_MOCK_API === "true") {
      const record: ChallengeCompletionRecord = {
        mission: "M02",
        action_ref: `M02-${Date.now().toString(36).toUpperCase()}`,
        proof_strength: "server_receipt",
        short_answer: answer,
        completed_at: new Date().toISOString(),
      };
      try {
        window.sessionStorage.setItem(
          M02_LOCAL_DRAFT_KEY,
          JSON.stringify(record),
        );
      } catch {
        // ignore storage errors
      }
      setM02Completion(record);
      return record;
    }

    const res = await fetch("/api/challenge/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mission: "M02",
        short_answer: answer,
        proof_strength: "server_receipt",
      }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      throw new Error(errBody?.error?.message ?? t.ui.errorDescription);
    }
    const data = (await res.json()) as { completion: ChallengeCompletionRecord };
    setM02Completion(data.completion);
    return data.completion;
  };

  return (
    <div className="wl-grid-paper flex flex-1 flex-col pb-12 sm:pb-16">
      <GarlandDecor />

      <Container className="max-w-3xl space-y-6 pt-4 sm:space-y-8 sm:pt-6">
        <header className="space-y-2 text-center">
          <h1 className="font-heading text-3xl font-black text-ink sm:text-5xl">
            {t.warmWinter.pageTitle}
          </h1>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">
            {t.warmWinter.pageSubtitle}
          </p>
        </header>

        <WarmWinterSceneNav
          activeIndex={activeScene}
          onSelectScene={setActiveScene}
        />

        {/* Scene 01 — Tháng 12 của chúng mình */}
        <Card id="scene-1" as="section" className="space-y-4 border border-border">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            {t.warmWinter.scene1Eyebrow}
          </p>
          <h2 className="font-heading text-2xl font-bold text-ink sm:text-3xl">
            {t.warmWinter.scene1Title}
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted">
            {t.warmWinter.scene1Body}
          </p>
          <div className="pt-1">
            <ButtonLink href="#scene-2" variant="primary">
              {t.warmWinter.scene1Cta}
            </ButtonLink>
          </div>
        </Card>

        {/* Scene 02 — Không phải mùa đông nào cũng giống nhau */}
        <Card
          id="scene-2"
          as="section"
          className="grid items-center gap-6 border border-border bg-page sm:grid-cols-[1.2fr_0.8fr]"
        >
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              {t.warmWinter.scene2Eyebrow}
            </p>
            <h2 className="font-heading text-2xl font-bold text-ink">
              {t.warmWinter.scene2Title}
            </h2>
            <p className="text-sm leading-relaxed text-ink-muted">
              {t.warmWinter.scene2Body}
            </p>
          </div>
          <div className="flex justify-center">
            <Image
              src={ASSETS.illustrations.snowCatsGroup.src}
              alt=""
              width={ASSETS.illustrations.snowCatsGroup.width}
              height={ASSETS.illustrations.snowCatsGroup.height}
              sizes="(max-width: 640px) 60vw, 224px"
              className="h-auto w-52 max-w-full select-none object-contain"
            />
          </div>
        </Card>

        {/* Scene 03 — Những điều sinh viên có thể làm */}
        <Card id="scene-3" as="section" className="space-y-3 border border-border">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            {t.warmWinter.scene3Eyebrow}
          </p>
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.warmWinter.scene3Title}
          </h2>
          <p className="text-sm leading-relaxed text-ink">
            {t.warmWinter.scene3Body}
          </p>
          <p className="rounded-[var(--radius-control)] border border-border bg-surface-soft/70 px-3 py-2 text-xs leading-relaxed text-ink-muted">
            {t.warmWinter.scene3PendingNote}
          </p>
        </Card>

        {/* Scene 04 — Một phần nhỏ, một ý nghĩa lớn */}
        <Card
          id="scene-4"
          as="section"
          className="space-y-3 border border-border bg-page"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            {t.warmWinter.scene4Eyebrow}
          </p>
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.warmWinter.scene4Title}
          </h2>
          <p className="text-sm leading-relaxed text-ink">
            {t.warmWinter.scene4Body}
          </p>
          <p className="rounded-[var(--radius-control)] border border-border bg-card px-3 py-2 text-xs leading-relaxed text-ink-muted">
            {t.warmWinter.scene4PendingNote}
          </p>
        </Card>

        {/* Scene 05 — Từ một lời chúc đến một hành động + M02 Reflection */}
        <Card id="scene-5" as="section" className="space-y-4 border border-border">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            {t.warmWinter.scene5Eyebrow}
          </p>
          <h2 className="font-heading text-2xl font-bold text-ink">
            {t.warmWinter.scene5Title}
          </h2>
          <p className="text-sm leading-relaxed text-ink">
            {hasSentWish
              ? t.warmWinter.scene5BodyWithWish
              : t.warmWinter.scene5BodyWithoutWish}
          </p>

          <WarmWinterM02Reflection
            initialCompletion={m02Completion}
            onSaveReflection={handleSaveM02}
          />
        </Card>

        {/* Scene 06 — Cùng nhau làm mùa đông ấm hơn */}
        <Card
          id="scene-6"
          as="section"
          className="space-y-5 border border-border bg-page"
        >
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              {t.warmWinter.scene6Eyebrow}
            </p>
            <h2 className="font-heading text-2xl font-bold text-ink">
              {t.warmWinter.scene6Title}
            </h2>
            <p className="text-xs font-medium text-ink-muted">
              {t.warmWinter.scene6VoluntaryNote}
            </p>
          </div>

          <WarmWinterDonationCard
            loading={loading}
            donation={config?.donation}
            details={config?.donation_details}
          />

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <ButtonLink href="/wall" variant="secondary">
              {t.warmWinter.backToWall}
            </ButtonLink>
            <ButtonLink href="/" variant="ghost">
              {t.warmWinter.backToHome}
            </ButtonLink>
          </div>
        </Card>
      </Container>
    </div>
  );
}
