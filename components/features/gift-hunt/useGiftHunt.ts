"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UnlockableOrnamentId } from "@/lib/christmas/catalog";
import {
  calculateUnlockedOrnaments,
  catchGiftById,
  createInitialRoundState,
  finishGameRound,
  pauseGameRound,
  resumeGameRound,
  startGameRound,
  stepGameRound,
  type GameMode,
  type GiftHuntRoundState,
} from "@/lib/christmas/game-domain";
import {
  createInitialGameProgress,
  loadGameProgress,
  saveGameProgress,
  type GiftHuntProgress,
} from "@/lib/christmas/game-storage";

export function useGiftHunt() {
  const [selectedMode, setSelectedMode] = useState<GameMode>("standard");
  const [reducedMotionDetected, setReducedMotionDetected] = useState(false);
  const [progress, setProgress] = useState<GiftHuntProgress>(() =>
    createInitialGameProgress(),
  );
  const [round, setRound] = useState<GiftHuntRoundState>(() =>
    createInitialRoundState("standard"),
  );
  const [newlyUnlocked, setNewlyUnlocked] = useState<UnlockableOrnamentId[]>(
    [],
  );

  const roundRef = useRef(round);
  const progressRef = useRef(progress);
  const finalizedRoundRef = useRef(false);

  useEffect(() => {
    roundRef.current = round;
    progressRef.current = progress;
  }, [progress, round]);

  // Hydrate persisted progress & reduced-motion preference safely
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = loadGameProgress();
      setProgress(saved);
      if (
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ) {
        setReducedMotionDetected(true);
        setSelectedMode("accessible");
        setRound(createInitialRoundState("accessible"));
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const commitFinishedRound = useCallback((finalScore: number) => {
    if (finalizedRoundRef.current) return;
    finalizedRoundRef.current = true;

    const currentProgress = progressRef.current;
    const rewards = calculateUnlockedOrnaments(
      finalScore,
      currentProgress.unlockedOrnamentIds,
    );
    const nextProgress: GiftHuntProgress = {
      bestScore: Math.max(currentProgress.bestScore, finalScore),
      unlockedOrnamentIds: rewards.allUnlocked,
    };

    setProgress(nextProgress);
    setNewlyUnlocked(rewards.newlyUnlocked);
    saveGameProgress(nextProgress);
  }, []);

  // Game animation loop (active ONLY while playing standard timed mode)
  useEffect(() => {
    if (round.phase !== "playing" || round.mode !== "standard") {
      return;
    }

    let frameId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const deltaMs = Math.min(100, Math.max(0, now - lastTs));
      lastTs = now;

      setRound((prev) => {
        if (prev.phase !== "playing" || prev.mode !== "standard") {
          return prev;
        }
        return stepGameRound(prev, deltaMs);
      });

      if (roundRef.current.phase === "playing") {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [round.mode, round.phase]);

  // Persist rewards as soon as a round transitions to finished
  useEffect(() => {
    if (round.phase === "finished") {
      const timer = window.setTimeout(() => {
        commitFinishedRound(round.score);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [commitFinishedRound, round.phase, round.score]);

  // Auto-pause when tab becomes hidden
  useEffect(() => {
    const onVisibilityChange = () => {
      if (
        document.visibilityState === "hidden" &&
        roundRef.current.phase === "playing"
      ) {
        setRound((prev) => pauseGameRound(prev));
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const chooseMode = useCallback((mode: GameMode) => {
    setSelectedMode(mode);
    setRound((prev) =>
      prev.phase === "idle" ? createInitialRoundState(mode) : prev,
    );
  }, []);

  const startRound = useCallback(
    (overrideMode?: GameMode) => {
      const mode = overrideMode ?? selectedMode;
      finalizedRoundRef.current = false;
      setNewlyUnlocked([]);
      setSelectedMode(mode);
      setRound(startGameRound(mode));
    },
    [selectedMode],
  );

  const pauseRound = useCallback(() => {
    setRound((prev) => pauseGameRound(prev));
  }, []);

  const resumeRound = useCallback(() => {
    setRound((prev) => resumeGameRound(prev));
  }, []);

  const endAccessibleRound = useCallback(() => {
    setRound((prev) => finishGameRound(prev));
  }, []);

  const catchGift = useCallback((giftId: string) => {
    setRound((prev) => catchGiftById(prev, giftId).state);
  }, []);

  const catchLowestGift = useCallback(() => {
    setRound((prev) => {
      if (prev.phase !== "playing" || prev.gifts.length === 0) {
        return prev;
      }
      const lowest = prev.gifts.reduce((best, item) =>
        item.yPercent > best.yPercent ? item : best,
      );
      return catchGiftById(prev, lowest.id).state;
    });
  }, []);

  return {
    selectedMode,
    chooseMode,
    reducedMotionDetected,
    progress,
    round,
    newlyUnlocked,
    startRound,
    pauseRound,
    resumeRound,
    endAccessibleRound,
    catchGift,
    catchLowestGift,
  };
}
