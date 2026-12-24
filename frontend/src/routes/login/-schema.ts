import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Enter your username."),
  password: z.string().min(1, "Enter your PIN or password."),
});

/** Same-origin paths only: "//host" and "/\host" would leave the site. */
const REDIRECT_PATH = /^\/(?![/\\])/;

export const loginSearchSchema = z.object({
  redirect: z.string().regex(REDIRECT_PATH).default("/").catch("/"),
});
