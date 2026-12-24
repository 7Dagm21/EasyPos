import type { AuthUser } from "@/auth/storage";

/** Owners and managers run the store; cashiers only sell and look things up. */
export function canManageStore(user: AuthUser | null): boolean {
  return user?.role === "owner" || user?.role === "manager";
}
