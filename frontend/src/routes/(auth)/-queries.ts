import { useMutation } from "@tanstack/react-query";
import { clearStoredSession, setStoredSession } from "@/auth/storage";
import {
  forgotPassword,
  login,
  loginWithCode,
  register,
  resendLoginCode,
  resetPassword,
} from "./-api";

/** Stores the session, or returns a challenge when the account also needs a code. */
export function useLogin() {
  return useMutation({
    mutationFn: login,
    onSuccess: (result) => {
      // AuthProvider subscribes to the stored session and updates the app.
      if ("access" in result) {
        setStoredSession(result);
      }
    },
  });
}

export function useLoginWithCode() {
  return useMutation({ mutationFn: loginWithCode, onSuccess: setStoredSession });
}

export function useResendLoginCode() {
  return useMutation({ mutationFn: resendLoginCode });
}

/** A new owner is signed in right away. */
export function useRegister() {
  return useMutation({ mutationFn: register, onSuccess: setStoredSession });
}

export function useForgotPassword() {
  return useMutation({ mutationFn: forgotPassword });
}

export function useResetPassword() {
  // The server ended every session, including one that may still be open in this browser.
  return useMutation({ mutationFn: resetPassword, onSuccess: clearStoredSession });
}
