import type { AuthSession } from "@/auth/storage";
import type { SentCode } from "@/components/code-form";
import { apiFetch } from "@/lib/api-client";
import type { LoginChallenge, LoginInput, RegisterInput, ResetPasswordInput } from "./-type";

/** Every request here works without a session. */
function post<T>(path: string, body: object): Promise<T> {
  return apiFetch<T>(path, { method: "POST", body: JSON.stringify(body), skipAuth: true });
}

export const login = (input: LoginInput) =>
  post<AuthSession | LoginChallenge>("/auth/jwt/create/", input);

export const loginWithCode = (input: { challenge: string; otp: string }) =>
  post<AuthSession>("/auth/login-otp/", input);

export const resendLoginCode = (challenge: string) =>
  post<SentCode>("/auth/login-otp/resend/", { challenge });

export const register = (input: RegisterInput) => post<AuthSession>("/auth/register/", input);

export const forgotPassword = (input: { email: string }) =>
  post<void>("/auth/forgot-password/", input);

export const resetPassword = (input: ResetPasswordInput) =>
  post<void>("/auth/reset-password/", input);
