import type { z } from "zod";
import type { UserRole } from "@/auth/storage";
import type { StoredImage } from "@/lib/images";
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
  photo: StoredImage | null;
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

/** A store the user belongs to, and their role in it. */
export interface Workspace {
  id: number;
  name: string;
  description: string;
  /** Shown to everyone on the product pages, like the email and address. */
  phone: string;
  email: string;
  address: string;
  owner_name: string;
  role: UserRole;
  member_count: number;
  /** The store the rest of the app shows. */
  is_open: boolean;
  created_at: string;
}

/** Days in an overview period, including today. */
export type OverviewDays = 1 | 7 | 30;

/** Totals across the stores the user owns or manages. */
export interface StoresOverview {
  workspace_count: number;
  /** People, counted once even if they work in several of the stores. */
  member_count: number;
  active_member_count: number;
  sales_count: number;
  revenue: number;
  /** Each day of the period, and at least the last 7 days. */
  daily_sales: { date: string; revenue: number }[];
  /** Highest revenue first. */
  stores: {
    id: number;
    name: string;
    member_count: number;
    sales_count: number;
    revenue: number;
  }[];
}

export interface Member {
  id: number;
  username: string;
  email: string;
  full_name: string;
  photo: StoredImage | null;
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

export type ProfileInput = z.output<typeof profileSchema> & {
  /** An uploaded picture, null to remove the photo, or left out to keep it. */
  photo_id?: number | null;
};
export type EmailInput = z.output<typeof emailSchema>;
export type StoreInput = z.output<typeof storeSchema>;
export type PasswordInput = z.output<typeof passwordSchema>;
export type MemberInput = z.output<typeof memberSchema>;
export type MemberDetailsInput = z.output<typeof memberDetailsSchema>;
export type PhoneInput = z.output<typeof phoneSchema>;
