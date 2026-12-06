"use client";

import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/client";
import { ApiError, type AdminLoginRequest } from "@/shared/contracts";

export interface UseAdminSessionResult {
  authenticated: boolean;
  username: string | undefined;
  loading: boolean;
  login: (creds: AdminLoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

export function useAdminSession(): UseAdminSessionResult {
  const [authenticated, setAuthenticated] = useState(false);
  const [username, setUsername] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  const checkSession = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await apiClient.adminGetSession({ signal });
      if (signal?.aborted) return;
      setAuthenticated(res.authenticated);
      setUsername(res.username);
    } catch (err: unknown) {
      if (signal?.aborted) return;
      if (err instanceof ApiError && err.isAborted) return;
      setAuthenticated(false);
      setUsername(undefined);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const id = window.setTimeout(() => {
      void checkSession(controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(id);
      controller.abort();
    };
  }, [checkSession]);

  const login = useCallback(async (creds: AdminLoginRequest) => {
    const res = await apiClient.adminLogin(creds);
    setAuthenticated(res.authenticated);
    setUsername(res.username);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiClient.adminLogout();
    } finally {
      setAuthenticated(false);
      setUsername(undefined);
    }
  }, []);

  return {
    authenticated,
    username,
    loading,
    login,
    logout,
    refreshSession: () => checkSession(),
  };
}
