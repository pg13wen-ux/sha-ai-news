"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

import { AUTH_EXPIRED_EVENT, apiClient } from "@/lib/api-client";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  plan: string;
  ai_quota_total: number;
  ai_quota_used: number;
};

type AuthContextValue = {
  user: AuthUser | null;
  isLoading: boolean;
  token: string | null;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedToken = window.localStorage.getItem("douhuo_token");
    if (!storedToken) {
      setIsLoading(false);
      return;
    }

    setToken(storedToken);
    void refreshUser().finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    function handleAuthExpired() {
      setToken(null);
      setUser(null);
    }

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
  }, []);

  async function refreshUser() {
    try {
      const response = await apiClient.get<AuthUser>("/api/auth/me");
      setUser(response.data);
    } catch {
      window.localStorage.removeItem("douhuo_token");
      setToken(null);
      setUser(null);
    }
  }

  function login(nextToken: string, nextUser: AuthUser) {
    window.localStorage.setItem("douhuo_token", nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }

  function logout() {
    window.localStorage.removeItem("douhuo_token");
    setToken(null);
    setUser(null);
  }

  const value = useMemo(
    () => ({ user, isLoading, token, login, logout, refreshUser }),
    [user, isLoading, token],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return value;
}
