import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setCsrfToken, setUnauthorizedHandler } from '../lib/apiClient';
import { ApiClientError } from '../lib/errors';
import { ThemeId, User } from '../types/domain';
import { queryClient } from './QueryProvider';
import { useTheme } from './ThemeProvider';

export type BootstrapState = 'loading' | 'ready' | 'error';

interface AuthContextValue {
  user: User | null;
  bootstrapState: BootstrapState;
  bootstrapError: string | null;
  retryBootstrap: () => Promise<void>;
  setAuthenticatedUser: (user: User | null, csrfToken?: string) => void;
  updateThemePreference: (themeId: ThemeId) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [bootstrapState, setBootstrapState] = useState<BootstrapState>('loading');
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const { setThemeId } = useTheme();

  const handleUnauthorized = useCallback(() => {
    setUser(null);
    setCsrfToken(null);
    queryClient.clear();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleUnauthorized);
    return () => setUnauthorizedHandler(null);
  }, [handleUnauthorized]);

  const bootstrapSession = useCallback(async () => {
    setBootstrapState('loading');
    setBootstrapError(null);
    try {
      const res = await apiRequest<{ user: User }>('/users/me');
      setUser(res.user);
      if (res.user.preferences?.theme) {
        setThemeId(res.user.preferences.theme);
      }
      setBootstrapState('ready');
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        // Unauthenticated visitor — valid ready state for public/login routes
        setUser(null);
        setBootstrapState('ready');
        return;
      }
      // Network or server outage — allow retry rather than trapping user
      setBootstrapError(
        err instanceof Error ? err.message : 'Unable to reach FINORA server.'
      );
      setBootstrapState('error');
    }
  }, [setThemeId]);

  useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);

  const setAuthenticatedUser = useCallback(
    (nextUser: User | null, csrfToken?: string) => {
      if (csrfToken) setCsrfToken(csrfToken);
      setUser(nextUser);
      if (nextUser?.preferences?.theme) {
        setThemeId(nextUser.preferences.theme);
      }
    },
    [setThemeId]
  );

  const updateThemePreference = useCallback(
    async (themeId: ThemeId) => {
      setThemeId(themeId);
      if (!user) return;
      try {
        const res = await apiRequest<{ user: User }>('/users/me', {
          method: 'PATCH',
          body: { preferences: { theme: themeId } }
        });
        setUser(res.user);
      } catch {
        // Local theme already applied; backend sync is best-effort if transient
      }
    },
    [setThemeId, user]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } catch {
      // Clear local state regardless
    } finally {
      setUser(null);
      setCsrfToken(null);
      queryClient.clear();
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        bootstrapState,
        bootstrapError,
        retryBootstrap: bootstrapSession,
        setAuthenticatedUser,
        updateThemePreference,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
