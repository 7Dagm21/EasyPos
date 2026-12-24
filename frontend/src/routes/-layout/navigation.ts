import {
  Boxes,
  KeyRound,
  type LucideIcon,
  Package,
  ReceiptText,
  ShoppingCart,
  Store,
  UserRound,
  UsersRound,
} from "lucide-react";
import type { UserRole } from "@/auth/storage";

const MANAGERS: readonly UserRole[] = ["owner", "manager"];

export interface NavPage {
  to:
    | "/checkout"
    | "/reconciliation"
    | "/products"
    | "/inventory"
    | "/settings/profile"
    | "/settings/security"
    | "/settings/store"
    | "/settings/team";
  label: string;
  icon: LucideIcon;
  /** Roles that may open the page. Omit to allow everyone. */
  roles?: readonly UserRole[];
}

export interface NavGroup {
  label: string;
  pages: readonly NavPage[];
}

/**
 * NAV_GROUPS and SETTINGS_GROUPS are the only lists of pages and their roles, used by the sidebars
 * and the route guard. Home is not listed: the logo links to it and everyone may open it.
 */
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: "Sell",
    pages: [
      { to: "/checkout", label: "Point of sale", icon: ShoppingCart },
      { to: "/reconciliation", label: "Daily sales", icon: ReceiptText, roles: MANAGERS },
    ],
  },
  {
    label: "Stock",
    pages: [
      { to: "/products", label: "Products", icon: Package },
      { to: "/inventory", label: "Inventory", icon: Boxes },
    ],
  },
];

/** Account settings, opened from the profile menu. */
export const SETTINGS_GROUPS: readonly NavGroup[] = [
  {
    label: "Your account",
    pages: [
      { to: "/settings/profile", label: "Profile", icon: UserRound },
      { to: "/settings/security", label: "Security", icon: KeyRound },
    ],
  },
  {
    label: "Your store",
    pages: [
      { to: "/settings/store", label: "Store details", icon: Store, roles: ["owner"] },
      { to: "/settings/team", label: "Team", icon: UsersRound, roles: MANAGERS },
    ],
  },
];

function isAllowed(page: NavPage, role: UserRole | null | undefined): boolean {
  return !page.roles || (role != null && page.roles.includes(role));
}

export function visibleGroups(
  groups: readonly NavGroup[],
  role: UserRole | null | undefined,
): NavGroup[] {
  return groups.map((group) => ({
    ...group,
    pages: group.pages.filter((page) => isAllowed(page, role)),
  })).filter((group) => group.pages.length > 0);
}

export function canOpenPath(pathname: string, role: UserRole | null | undefined): boolean {
  const page = [...NAV_GROUPS, ...SETTINGS_GROUPS]
    .flatMap((group) => group.pages)
    .find(({ to }) => pathname === to || pathname.startsWith(`${to}/`));
  return !page || isAllowed(page, role);
}
