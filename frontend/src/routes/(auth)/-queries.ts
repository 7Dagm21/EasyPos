import { useMutation } from "@tanstack/react-query";
import { clearStoredSession, setStoredSession } from "@/auth/storage";
import {
  forgotPassword,
  login,
  register,
  resendCode,
  resetPassword,
  verifyAccount,
} from "./-api";

export function useLogin() {
  // AuthProvider subscribes to the stored session and updates the app.
  return useMutation({ mutationFn: login, onSuccess: setStoredSession });
}

export function useRegister() {
  return useMutation({ mutationFn: register });
}

export function useVerifyAccount() {
  return useMutation({ mutationFn: verifyAccount });
}

export function useResendCode() {
  return useMutation({ mutationFn: resendCode });
}

export function useForgotPassword() {
  return useMutation({ mutationFn: forgotPassword });
}

export function useResetPassword() {
  // The server ended every session, including one that may still be open in this browser.
  return useMutation({ mutationFn: resetPassword, onSuccess: clearStoredSession });
}
