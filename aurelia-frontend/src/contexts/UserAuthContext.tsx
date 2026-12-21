import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  type AuthUser,
  fetchCurrentUser,
  logoutAccount,
} from '@/api/auth';

const TOKEN_KEY = 'aurelia_user_token';
const USER_KEY = 'aurelia_user_profile';

interface UserAuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  setSession: (token: string, user: AuthUser, remember?: boolean) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const UserAuthContext = createContext<UserAuthContextValue | null>(null);

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function readStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function clearStorage() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch {
    // ignore storage restriction errors
  }
}

function writeStorage(token: string, user: AuthUser, remember: boolean) {
  clearStorage();
  try {
    const target = remember ? localStorage : sessionStorage;
    target.setItem(TOKEN_KEY, token);
    target.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // ignore storage quota errors
  }
}

export function UserAuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<AuthUser | null>(() =>
    readStoredToken() ? readStoredUser() : null,
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(readStoredToken()));

  const setSession = useCallback(
    (nextToken: string, nextUser: AuthUser, remember = true) => {
      writeStorage(nextToken, nextUser, remember);
      setToken(nextToken);
      setUser(nextUser);
      setIsLoading(false);
    },
    [],
  );

  const refreshUser = useCallback(async () => {
    const activeToken = readStoredToken();
    if (!activeToken) {
      setToken(null);
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetchCurrentUser(activeToken);
      if (res && res.user) {
        const persistedInLocal = Boolean(localStorage.getItem(TOKEN_KEY));
        writeStorage(activeToken, res.user, persistedInLocal);
        setToken(activeToken);
        setUser(res.user);
      } else {
        clearStorage();
        setToken(null);
        setUser(null);
      }
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 401 || status === 403) {
        clearStorage();
        setToken(null);
        setUser(null);
      }
      // On transient network error (status === 0), keep cached user session if present.
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      refreshUser();
    } else {
      setIsLoading(false);
    }
  }, [refreshUser]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onExpired = () => {
      clearStorage();
      setToken(null);
      setUser(null);
      setIsLoading(false);
    };
    window.addEventListener('aurelia:auth-expired', onExpired);
    return () => window.removeEventListener('aurelia:auth-expired', onExpired);
  }, []);

  const logout = useCallback(async () => {
    const currentToken = readStoredToken();
    clearStorage();
    setToken(null);
    setUser(null);
    if (currentToken) {
      try {
        await logoutAccount(currentToken);
      } catch {
        // Session already cleared locally even if network fails.
      }
    }
  }, []);

  return (
    <UserAuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: Boolean(token && user),
        setSession,
        refreshUser,
        logout,
      }}
    >
      {children}
    </UserAuthContext.Provider>
  );
}

const FALLBACK_CONTEXT: UserAuthContextValue = {
  user: null,
  token: null,
  isLoading: false,
  isAuthenticated: false,
  setSession: () => {},
  refreshUser: async () => {},
  logout: async () => {},
};

export function useUserAuth(): UserAuthContextValue {
  return useContext(UserAuthContext) ?? FALLBACK_CONTEXT;
}
