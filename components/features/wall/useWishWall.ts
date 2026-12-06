"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useToast } from "@/components/ui";
import { apiClient } from "@/lib/client";
import {
  ApiError,
  WISH_LIMITS,
  getLocalizedApiErrorMessage,
  type PublicWishItem,
  type WishId,
} from "@/shared/contracts";

export function useWishWall(isRevealed: boolean) {
  const { locale } = useLanguage();
  const { toast } = useToast();

  const [items, setItems] = useState<PublicWishItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [pendingLikeIds, setPendingLikeIds] = useState<Set<WishId>>(
    () => new Set()
  );

  const abortRef = useRef<AbortController | null>(null);
  const prevRevealedRef = useRef<boolean | null>(null);
  const pendingLikeIdsRef = useRef<Set<WishId>>(new Set());
  const itemsRef = useRef<PublicWishItem[]>(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const loadInitial = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const page = await apiClient.listWishes(
        { limit: WISH_LIMITS.defaultPageLimit },
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;
      setItems(page.items);
      setNextCursor(page.next_cursor);
      setLoading(false);
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.isAborted) return;
      setError(err instanceof ApiError ? err : ApiError.fromNetwork(err));
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadInitial();
    }, 0);
    return () => {
      window.clearTimeout(id);
      abortRef.current?.abort();
    };
  }, [loadInitial]);

  // Refresh wall from backend when server-synced reveal boundary flips false -> true
  useEffect(() => {
    const prev = prevRevealedRef.current;
    prevRevealedRef.current = isRevealed;
    if (prev === false && isRevealed === true) {
      void loadInitial();
    }
  }, [isRevealed, loadInitial]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    const controller = new AbortController();
    setLoadingMore(true);

    try {
      const page = await apiClient.listWishes(
        { cursor: nextCursor, limit: WISH_LIMITS.defaultPageLimit },
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;
      setItems((prev) => {
        const seen = new Set(prev.map((w) => w.id));
        const merged = [...prev];
        for (const item of page.items) {
          if (!seen.has(item.id)) {
            merged.push(item);
          }
        }
        return merged;
      });
      setNextCursor(page.next_cursor);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.isAborted) return;
      const apiErr = err instanceof ApiError ? err : ApiError.fromNetwork(err);
      toast({
        message: getLocalizedApiErrorMessage(apiErr, locale),
        variant: "error",
      });
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, locale, nextCursor, toast]);

  const toggleLike = useCallback(
    async (wishId: WishId) => {
      if (pendingLikeIdsRef.current.has(wishId)) return;
      const target = itemsRef.current.find((w) => w.id === wishId);
      if (!target) return;

      const wasLiked = target.liked;
      const prevCount = target.like_count;
      const optimisticLiked = !wasLiked;
      const optimisticCount = Math.max(0, prevCount + (optimisticLiked ? 1 : -1));

      pendingLikeIdsRef.current.add(wishId);
      setPendingLikeIds((prev) => new Set(prev).add(wishId));
      setItems((prev) =>
        prev.map((w) =>
          w.id === wishId
            ? { ...w, liked: optimisticLiked, like_count: optimisticCount }
            : w
        )
      );

      try {
        const res = optimisticLiked
          ? await apiClient.likeWish(wishId)
          : await apiClient.unlikeWish(wishId);

        setItems((prev) =>
          prev.map((w) =>
            w.id === wishId
              ? { ...w, liked: res.liked, like_count: res.like_count }
              : w
          )
        );
      } catch (err: unknown) {
        // Rollback on failure
        setItems((prev) =>
          prev.map((w) =>
            w.id === wishId
              ? { ...w, liked: wasLiked, like_count: prevCount }
              : w
          )
        );
        const apiErr =
          err instanceof ApiError ? err : ApiError.fromNetwork(err);
        toast({
          message: getLocalizedApiErrorMessage(apiErr, locale),
          variant: "error",
        });
      } finally {
        pendingLikeIdsRef.current.delete(wishId);
        setPendingLikeIds((prev) => {
          const next = new Set(prev);
          next.delete(wishId);
          return next;
        });
      }
    },
    [locale, toast]
  );

  return {
    items,
    nextCursor,
    loading,
    loadingMore,
    error,
    pendingLikeIds,
    refresh: loadInitial,
    loadMore,
    toggleLike,
  };
}
