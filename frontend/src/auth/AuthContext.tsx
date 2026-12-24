import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import {
  clearStoredSession,
  getStoredSession,
  setStoredSession,
  subscribeAuthSession,
  type AuthSession,
  type AuthUser,
} from "@/auth/storage";
import { queryKeys } from "@/lib/query-keys";

export interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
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
        // Drop everything except the public health check so no data leaks to the next user.
        queryClient.removeQueries({
          predicate: (query) => query.queryKey[0] !== queryKeys.health[0],
        });
      }
    });
  }, [queryClient]);

  async function logout(): Promise<void> {
    const current = getStoredSession();
    try {
      if (current?.refresh) {
        await apiFetch<{ message: string }>("/auth/logout/", {
          method: "POST",
          body: JSON.stringify({ refresh: current.refresh }),
          _retry: true,
        });
      }
    } catch {
      // Always clear local session even if backend logout fails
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
