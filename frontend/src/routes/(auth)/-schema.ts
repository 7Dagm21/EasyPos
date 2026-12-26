import { z } from "zod";
import { email, fullName, newPassword, PASSWORDS_DIFFER, phone, username } from "@/lib/account-fields";

const password = z.string().min(1, "Enter your password.");

/** The server reads `username` as a username, an email, or a phone number. */
export const loginSchemas = {
  username: z.object({ username: z.string().trim().min(1, "Enter your username."), password }),
  email: z.object({ username: email, password }),
  phone: z.object({ username: phone.min(1, "Enter your phone number."), password }),
};

export const registerSchema = z
  .object({
    full_name: fullName,
    username,
    email,
    password: newPassword,
    password_confirm: z.string(),
  })
  .refine((data) => data.password === data.password_confirm, {
    path: ["password_confirm"],
    message: PASSWORDS_DIFFER,
  });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ new_password: newPassword, new_password_confirm: z.string() })
  .refine((data) => data.new_password === data.new_password_confirm, {
    path: ["new_password_confirm"],
    message: PASSWORDS_DIFFER,
  });

/** Same-origin paths only: "//host" and "/\host" would leave the site. */
const REDIRECT_PATH = /^\/(?![/\\])/;

export const loginSearchSchema = z.object({
  redirect: z.string().regex(REDIRECT_PATH).default("/dashboard").catch("/dashboard"),
});

export const resetSearchSchema = z.object({
  uid: z.string().default("").catch(""),
  token: z.string().default("").catch(""),
});
