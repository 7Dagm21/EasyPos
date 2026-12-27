import type { UserRole } from "@/auth/storage";
import type { Member } from "./-type";

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: "Owner",
  manager: "Manager",
  cashier: "Cashier",
};

export const ROLE_SUMMARIES: Record<UserRole, string> = {
  owner: "Full access, including managers, roles, and store details. A store has one owner.",
  cashier: "Sells at the checkout and looks up products and stock.",
  manager: "Everything a cashier does, plus edits products and stock, sees reports, and manages cashiers.",
};

const EVERYONE: readonly UserRole[] = ["owner", "manager", "cashier"];
const MANAGERS: readonly UserRole[] = ["owner", "manager"];
const OWNER: readonly UserRole[] = ["owner"];

/** What each role can do. Describes the server's rules, so keep it in step with them. */
export const ROLE_ACCESS: readonly { action: string; roles: readonly UserRole[] }[] = [
  { action: "Sell at the point of sale", roles: EVERYONE },
  { action: "Look up products and stock", roles: EVERYONE },
  { action: "Find and print receipts", roles: EVERYONE },
  { action: "Open and close their own shift", roles: EVERYONE },
  { action: "Edit products, categories, and stock", roles: MANAGERS },
  { action: "See reports and everyone's shifts, and export sales", roles: MANAGERS },
  { action: "Add, edit, deactivate, and remove cashiers", roles: MANAGERS },
  { action: "Create new stores", roles: MANAGERS },
  { action: "Manage managers the same way, and change roles", roles: OWNER },
  { action: "Edit store details", roles: OWNER },
];

interface Actor {
  username: string;
  role: UserRole | null;
}

/** The server enforces the same rules: owners manage everyone else, managers only cashiers. */
export function memberPermissions(actor: Actor | null, member: Member) {
  const isSelf = actor?.username === member.username;
  const isOwner = actor?.role === "owner";
  const isManager = actor?.role === "manager";
  const canManage =
    !isSelf &&
    ((isOwner && member.role !== "owner") || (isManager && member.role === "cashier"));
  return { isSelf, canManage, canEdit: canManage && !member.is_shared, canChangeRole: canManage && isOwner };
}
