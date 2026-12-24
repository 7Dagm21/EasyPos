import { z } from "zod";

/** Rules shared by sign-up, account settings, and team forms. The server checks them again. */

export const fullName = z
  .string()
  .trim()
  .min(1, "Enter a full name.")
  .max(150, "Use 150 characters or fewer.");

export const username = z
  .string()
  .trim()
  .min(1, "Enter a username.")
  .max(150, "Use 150 characters or fewer.")
  .regex(/^[\p{L}\p{N}_.-]+$/u, "Use only letters, numbers, dots, dashes, and underscores.");

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

/** Optional. The server stores it with the country code, so 0911223344 is fine. */
export const phone = z
  .string()
  .trim()
  .regex(/^(\+?[\d\s().-]{9,20})?$/, "Enter a phone number, such as 0911223344.");

export const newPassword = z.string().min(8, "Use at least 8 characters.");

export const NEW_PASSWORD_HINT = "At least 8 characters. Avoid common passwords and numbers only.";
export const PASSWORDS_DIFFER = "The passwords don't match.";
