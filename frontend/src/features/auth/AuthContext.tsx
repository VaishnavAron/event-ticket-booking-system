import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  clearStoredAuthSession,
  readStoredAuthSession,
  writeStoredAuthSession,
} from "./auth.storage";

export interface AuthUser {
  id: string;
  email: string;
  role: "USER" | "ADMIN";
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
}

interface AuthContextValue extends AuthState {
  isAuthenticated: boolean;
  setSession: (session: AuthSession) => void;
  clearSession: (tokenUsed?: string) => void;
  logout: () => void;
  consumeLogoutRedirect: () => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(() => {
    const restored = readStoredAuthSession();
    return restored ?? { user: null, accessToken: null };
  });
  const tokenRef = useRef<string | null>(auth.accessToken);
  const isLoggingOutRef = useRef(false);

  const setSession = useCallback((session: AuthSession) => {
    isLoggingOutRef.current = false;
    tokenRef.current = session.accessToken;
    writeStoredAuthSession(session);
    setAuth({
      user: session.user,
      accessToken: session.accessToken,
    });
  }, []);

  const clearSession = useCallback((tokenUsed?: string) => {
    if (tokenUsed !== undefined && tokenRef.current !== tokenUsed) {
      return;
    }
    tokenRef.current = null;
    clearStoredAuthSession();
    setAuth({
      user: null,
      accessToken: null,
    });
  }, []);

  const logout = useCallback(() => {
    isLoggingOutRef.current = true;
    clearSession();
  }, [clearSession]);

  const consumeLogoutRedirect = useCallback(() => {
    if (!isLoggingOutRef.current) {
      return false;
    }
    isLoggingOutRef.current = false;
    return true;
  }, []);

  useEffect(() => {
    if (auth.user === null && auth.accessToken === null) {
      isLoggingOutRef.current = false;
    }
  }, [auth.user, auth.accessToken]);

  return (
    <AuthContext.Provider
      value={{
        user: auth.user,
        accessToken: auth.accessToken,
        isAuthenticated: auth.accessToken !== null && auth.user !== null,
        setSession,
        clearSession,
        logout,
        consumeLogoutRedirect,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
