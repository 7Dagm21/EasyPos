import type { AuthSession } from "@/auth/storage";
import type { SentCode } from "@/components/email-code-form";
import { apiFetch } from "@/lib/api-client";
import type { LoginInput, RegisterInput, RegisterResponse, ResetPasswordInput } from "./-type";

/** Every request here works without a session. */
function post<T>(path: string, body: object): Promise<T> {
  return apiFetch<T>(path, { method: "POST", body: JSON.stringify(body), skipAuth: true });
}

export const login = (input: LoginInput) => post<AuthSession>("/auth/jwt/create/", input);

export const register = (input: RegisterInput) =>
  post<RegisterResponse>("/auth/register/", input);

export const verifyAccount = (input: { email: string; otp: string }) =>
  post<void>("/auth/verify-otp/", input);

export const resendCode = (email: string) => post<SentCode>("/auth/resend-otp/", { email });

export const forgotPassword = (input: { email: string }) =>
  post<void>("/auth/forgot-password/", input);

export const resetPassword = (input: ResetPasswordInput) =>
  post<void>("/auth/reset-password/", input);
