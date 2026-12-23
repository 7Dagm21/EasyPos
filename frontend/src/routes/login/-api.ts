import type { AuthSession, AuthUser } from "@/auth/storage";
import { apiFetch } from "@/lib/api-client";
import type { JwtPairResponse, LoginInput } from "./-type";

export async function loginRequest(credentials: LoginInput): Promise<AuthSession> {
  const tokens = await apiFetch<JwtPairResponse>("/auth/jwt/create/", {
    method: "POST",
    body: JSON.stringify(credentials),
    skipAuth: true,
  });
  const user = await apiFetch<AuthUser>("/auth/users/me/", {
    headers: { Authorization: `Bearer ${tokens.access}` },
    skipAuth: true,
  });
  return {
    access: tokens.access,
    refresh: tokens.refresh,
    user,
  };
}
