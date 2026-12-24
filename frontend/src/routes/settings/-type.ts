import type { z } from "zod";
import type { UserRole } from "@/auth/storage";
import type {
  emailSchema,
  memberDetailsSchema,
  memberSchema,
  passwordSchema,
  phoneSchema,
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
  phone: string | null;
  /** Whether signing in also needs a code sent to the phone. */
  otp_enabled: boolean;
  /** False when the server has no way to send text messages. */
  otp_available: boolean;
  /** What the user may type to sign in. */
  login_methods: LoginMethods;
  workspace: { id: number; name: string } | null;
}

export type LoginMethods = Record<"username" | "email" | "phone", boolean>;

export interface Store {
  id: number;
  name: string;
  description: string;
  owner_username: string;
  created_at: string;
  updated_at: string;
}

/** A store the user can open, and their role in it. */
export interface Workspace {
  id: number;
  name: string;
  role: UserRole;
  is_open: boolean;
}

export interface Member {
  id: number;
  username: string;
  email: string;
  full_name: string;
  phone: string | null;
  otp_enabled: boolean;
  role: UserRole;
  /** False while deactivated. */
  is_active: boolean;
  /** Also belongs to another store, so only they can change their own details. */
  is_shared: boolean;
  /** Null until they first sign in. */
  last_login: string | null;
  created_at: string;
}

export interface MemberHistoryPage {
  /** Events on every page. */
  count: number;
  results: MemberEvent[];
}

export interface MemberEvent {
  id: number;
  message: string;
  /** Who did it; the member themselves for sign-ins and password changes. */
  actor: { username: string; full_name: string };
  created_at: string;
}

/** Roles that can be given to a member. A store has one owner. */
export type MemberRole = Exclude<UserRole, "owner">;

export type ProfileInput = z.output<typeof profileSchema>;
export type EmailInput = z.output<typeof emailSchema>;
export type StoreInput = z.output<typeof storeSchema>;
export type PasswordInput = z.output<typeof passwordSchema>;
export type MemberInput = z.output<typeof memberSchema>;
export type MemberDetailsInput = z.output<typeof memberDetailsSchema>;
export type PhoneInput = z.output<typeof phoneSchema>;
