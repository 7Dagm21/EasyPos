import { z } from "zod";
import { email, fullName, newPassword, PASSWORDS_DIFFER, phone, username } from "@/lib/account-fields";

export const profileSchema = z.object({ full_name: fullName });

const currentPassword = z.string().min(1, "Enter your current password.");

export const emailSchema = z.object({ email, current_password: currentPassword });

export const phoneSchema = z.object({ phone, current_password: currentPassword });

export const confirmPasswordSchema = z.object({ current_password: currentPassword });

export const passwordSchema = z
  .object({
    current_password: currentPassword,
    new_password: newPassword,
    new_password_confirm: z.string(),
  })
  .refine((data) => data.new_password === data.new_password_confirm, {
    path: ["new_password_confirm"],
    message: PASSWORDS_DIFFER,
  });

export const storeSchema = z.object({
  name: z.string().trim().min(1, "Enter a store name.").max(150, "Use 150 characters or fewer."),
  description: z.string().trim(),
  phone,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((value) => !value || z.email().safeParse(value).success, "Enter a valid email address."),
  address: z.string().trim().max(255, "Use 255 characters or fewer."),
});

export const newStoreSchema = storeSchema.pick({ name: true });

export const memberDetailsSchema = z.object({ full_name: fullName, email, phone });

export const memberSchema = z.object({
  full_name: fullName,
  username,
  email,
  phone,
  password: newPassword,
  role: z.enum(["manager", "cashier"]),
});
