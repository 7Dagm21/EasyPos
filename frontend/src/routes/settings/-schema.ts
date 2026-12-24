import { z } from "zod";

const fullName = z
  .string()
  .trim()
  .min(1, "Enter a full name.")
  .max(150, "Use 150 characters or fewer.");
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));

export const profileSchema = z.object({ full_name: fullName, email });

/** For accounts created without an email, which may stay that way. */
export const profileWithoutEmailSchema = profileSchema.extend({
  email: z.union([z.literal(""), email], "Enter a valid email address."),
});

export const emailCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Enter the 6-digit code from the email.");

export const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password."),
    new_password: z.string().min(8, "Use at least 8 characters."),
    new_password_confirm: z.string(),
  })
  .refine((data) => data.new_password === data.new_password_confirm, {
    path: ["new_password_confirm"],
    message: "The new passwords don't match.",
  });

export const storeSchema = z.object({
  name: z.string().trim().min(1, "Enter a store name.").max(150, "Use 150 characters or fewer."),
  description: z.string().trim(),
});

export const memberSchema = z.object({
  full_name: fullName,
  username: z
    .string()
    .trim()
    .min(1, "Enter a username.")
    .max(150, "Use 150 characters or fewer."),
  email,
  password: z.string().min(4, "Use at least 4 characters."),
  role: z.enum(["manager", "cashier"]),
});
