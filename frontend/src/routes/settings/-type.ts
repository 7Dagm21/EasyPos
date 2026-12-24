import type { z } from "zod";
import type { UserRole } from "@/auth/storage";
import type {
  emailSchema,
  memberSchema,
  passwordSchema,
  profileSchema,
  storeSchema,
} from "./-schema";

export interface Profile {
  id: number;
  username: string;
  email: string;
  full_name: string;
  /** Null, like the workspace, for someone who doesn't belong to a store. */
  role: UserRole | null;
  is_email_verified: boolean;
  /** A new address waiting for its code. `email` stays in use until then. */
  pending_email: string | null;
  workspace: { id: number; name: string } | null;
}

export interface Store {
  id: number;
  name: string;
  description: string;
  owner_username: string;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: UserRole;
  created_at: string;
}

/** Roles that can be given to a member. A store has one owner. */
export type MemberRole = Exclude<UserRole, "owner">;

export type ProfileInput = z.output<typeof profileSchema>;
export type EmailInput = z.output<typeof emailSchema>;
export type StoreInput = z.output<typeof storeSchema>;
export type PasswordInput = z.output<typeof passwordSchema>;
export type MemberInput = z.output<typeof memberSchema>;
