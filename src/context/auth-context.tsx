import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { AuthUser, getMeApi, loginApi, registerApi, saveStateApi } from '@/services/authApi';
import { clearToken, getToken, setToken } from '@/services/authStorage';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  /** Saved app state of the logged-in student (null for a brand-new student). */
  serverState: Record<string, any> | null;
  /** Changes every time a student logs in / registers / is restored, so state can be re-loaded once. */
  sessionKey: number;
  register: (name: string, email: string, password: string) => Promise<{ hasProgress: boolean }>;
  login: (email: string, password: string) => Promise<{ hasProgress: boolean }>;
  logout: () => Promise<void>;
  saveState: (state: Record<string, unknown>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const hasProgressIn = (state: Record<string, any> | null) => !!state?.isAssessmentCompleted;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [serverState, setServerState] = useState<Record<string, any> | null>(null);
  const [sessionKey, setSessionKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Restore an existing session (e.g. after refreshing the page)
  useEffect(() => {
    let active = true;
    (async () => {
      const saved = await getToken();
      if (saved) {
        try {
          const me = await getMeApi(saved);
          if (!active) return;
          setTokenState(saved);
          setUser(me.user);
          setServerState(me.state);
          setSessionKey((k) => k + 1);
        } catch (e: any) {
          // Only drop the token if the server rejected it; keep it if the backend is just offline
          if (e?.status === 401) await clearToken();
        }
      }
      if (active) setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const applyAuth = useCallback(async (res: { access_token: string; user: AuthUser; state: Record<string, any> | null }) => {
    await setToken(res.access_token);
    setTokenState(res.access_token);
    setUser(res.user);
    setServerState(res.state);
    setSessionKey((k) => k + 1);
    return { hasProgress: hasProgressIn(res.state) };
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => applyAuth(await registerApi(name.trim(), email.trim(), password)),
    [applyAuth]
  );
  const login = useCallback(
    async (email: string, password: string) => applyAuth(await loginApi(email.trim(), password)),
    [applyAuth]
  );

  const logout = useCallback(async () => {
    await clearToken();
    setTokenState(null);
    setUser(null);
    setServerState(null);
    setSessionKey((k) => k + 1);
  }, []);

  const saveState = useCallback(
    async (state: Record<string, unknown>) => {
      if (!token) return;
      try {
        await saveStateApi(token, state);
      } catch {
        /* saving is best-effort; the next change will try again */
      }
    },
    [token]
  );

  const value = useMemo(
    () => ({ user, isLoading, serverState, sessionKey, register, login, logout, saveState }),
    [user, isLoading, serverState, sessionKey, register, login, logout, saveState]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
