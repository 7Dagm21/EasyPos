import type { z } from "zod";
import type { SentCode } from "@/components/email-code-form";
import type { loginSchema, registerSchema, resetPasswordSchema } from "./-schema";

export type LoginInput = z.output<typeof loginSchema>;
export type RegisterInput = z.output<typeof registerSchema>;
export type ResetPasswordInput = z.output<typeof resetPasswordSchema> & {
  uid: string;
  token: string;
};

export interface RegisterResponse extends SentCode {
  email: string;
  /** False when the account was created but the email could not be sent. */
  email_sent: boolean;
}

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** For /verify-otp: the code sent just before opening the page. */
    sentCode?: SentCode;
    /** For /login: good news from the previous page. */
    notice?: string;
  }
}
