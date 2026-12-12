import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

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
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({
    user: null,
    accessToken: null,
  });
  const tokenRef = useRef<string | null>(null);

  const setSession = useCallback((session: AuthSession) => {
    tokenRef.current = session.accessToken;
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
    setAuth({
      user: null,
      accessToken: null,
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: auth.user,
        accessToken: auth.accessToken,
        isAuthenticated: auth.accessToken !== null && auth.user !== null,
        setSession,
        clearSession,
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
