import { useMutation } from "@tanstack/react-query";
import { setStoredSession } from "@/auth/storage";
import { loginRequest } from "./-api";
import type { LoginInput } from "./-type";

export function useLogin() {
  return useMutation({
    mutationFn: (credentials: LoginInput) => loginRequest(credentials),
    // AuthProvider subscribes to the stored session and updates the app.
    onSuccess: setStoredSession,
  });
}
