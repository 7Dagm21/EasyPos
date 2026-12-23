import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { loginRequest, logoutRequest } from "@/api/client";
import {
  clearStoredSession,
  getStoredSession,
  setStoredSession,
  subscribeAuthSession,
  type AuthSession,
  type AuthUser,
} from "@/auth/storage";

export interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (username: string, pin: string) => Promise<AuthSession>;
  logout: () => Promise<void>;
  updateSessionUser: (partial: Partial<AuthUser>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());

  useEffect(() => {
    return subscribeAuthSession((nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        queryClient.removeQueries({ queryKey: ["inventory"] });
        queryClient.removeQueries({ queryKey: ["sales"] });
        queryClient.removeQueries({ queryKey: ["reconciliation"] });
        queryClient.removeQueries({ queryKey: ["auth"] });
      }
    });
  }, [queryClient]);

  async function login(username: string, password: string): Promise<AuthSession> {
    const nextSession = await loginRequest({ username, password });
    setStoredSession(nextSession);
    return nextSession;
  }

  async function logout(): Promise<void> {
    const current = getStoredSession();
    try {
      if (current?.refresh) {
        await logoutRequest(current.refresh);
      }
    } catch {
      // Always clear local session even if backend logout fails or token is already expired
    } finally {
      clearStoredSession();
    }
  }

  function updateSessionUser(partial: Partial<AuthUser>): void {
    const current = getStoredSession();
    if (!current) return;
    setStoredSession({
      ...current,
      user: { ...current.user, ...partial },
    });
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isAuthenticated: Boolean(session?.access),
        login,
        logout,
        updateSessionUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
