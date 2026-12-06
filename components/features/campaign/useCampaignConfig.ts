"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiClient } from "@/lib/client";
import {
  computeCountdown,
  computeServerOffsetMs,
  type CountdownParts,
} from "@/lib/client/countdown";
import {
  ApiError,
  REVEAL_AT_ISO,
  type CampaignConfig,
} from "@/shared/contracts";

export interface UseCampaignConfigResult {
  config: CampaignConfig | null;
  loading: boolean;
  error: ApiError | null;
  retry: () => void;
  countdown: CountdownParts | null;
  isRevealed: boolean;
}

export function useCampaignConfig(): UseCampaignConfigResult {
  const [config, setConfig] = useState<CampaignConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [countdown, setCountdown] = useState<CountdownParts | null>(null);
  const offsetMsRef = useRef(0);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    apiClient
      .getConfig({ signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        const nowMs = Date.now();
        offsetMsRef.current = computeServerOffsetMs(data.server_time, nowMs);
        setConfig(data);
        setCountdown(
          computeCountdown(data.reveal_at || REVEAL_AT_ISO, nowMs + offsetMsRef.current)
        );
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.isAborted) return;
        setError(
          err instanceof ApiError ? err : ApiError.fromNetwork(err)
        );
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [reloadToken]);

  useEffect(() => {
    if (!config) return;
    const targetIso = config.reveal_at || REVEAL_AT_ISO;

    const timer = window.setInterval(() => {
      const syncedNow = Date.now() + offsetMsRef.current;
      setCountdown(computeCountdown(targetIso, syncedNow));
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [config]);

  const isRevealed = Boolean(config?.revealed || countdown?.isCompleted);

  return {
    config,
    loading,
    error,
    retry,
    countdown,
    isRevealed,
  };
}
