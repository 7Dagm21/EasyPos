import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  clearStoredSession,
  getStoredSession,
  subscribeAuthSession,
  type AuthSession,
  type AuthUser,
} from "@/auth/storage";
import { queryKeys } from "@/lib/query-keys";

export interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  logout: () => void;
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

  function logout(): void {
    clearStoredSession();
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isAuthenticated: Boolean(session?.access),
        logout,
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
