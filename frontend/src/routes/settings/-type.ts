import type { z } from "zod";
import type { UserRole } from "@/auth/storage";
import type { memberSchema, passwordSchema, storeSchema } from "./-schema";

export interface Profile {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_email_verified: boolean;
  workspace: { id: number; name: string } | null;
}

export interface ProfileInput {
  full_name?: string;
  email?: string;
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

export type StoreInput = z.output<typeof storeSchema>;
export type PasswordInput = z.output<typeof passwordSchema>;
export type MemberInput = z.output<typeof memberSchema>;
