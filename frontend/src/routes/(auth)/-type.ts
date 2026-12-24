import type { z } from "zod";
import type { SentCode } from "@/components/code-form";
import type { loginSchemas, registerSchema, resetPasswordSchema } from "./-schema";

export type LoginMethod = keyof typeof loginSchemas;
export type LoginInput = z.output<(typeof loginSchemas)[LoginMethod]>;
export type RegisterInput = z.output<typeof registerSchema>;
export type ResetPasswordInput = z.output<typeof resetPasswordSchema> & {
  uid: string;
  token: string;
};

/** The answer to a correct password when the account also needs a code from the phone. */
export interface LoginChallenge extends SentCode {
  /** Proves the password was correct. Sent back with the code. */
  challenge: string;
  /** Last digits of the phone number. */
  phone_ending: string;
}

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** For /login: good news from the previous page. */
    notice?: string;
  }
}
