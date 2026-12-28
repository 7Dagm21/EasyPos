import { redirect } from "@tanstack/react-router";
import type { AuthContextValue } from "@/auth/AuthContext";

/** `beforeLoad` for pages that make no sense while signed in. */
export function redirectSignedIn({ context }: { context: { auth: AuthContextValue } }) {
  if (context.auth.isAuthenticated) {
    throw redirect({ to: "/dashboard" });
  }
}
