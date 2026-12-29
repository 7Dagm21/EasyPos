import {
  Archive,
  Banknote,
  Bell,
  Boxes,
  ChartColumn,
  FolderOpen,
  KeyRound,
  type LucideIcon,
  Package,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  Store,
  UserRound,
  UsersRound,
} from "lucide-react";
import type { UserRole } from "@/auth/storage";

const MEMBERS: readonly UserRole[] = ["owner", "manager", "cashier"];
const MANAGERS: readonly UserRole[] = ["owner", "manager"];
const OWNER: readonly UserRole[] = ["owner"];

export interface NavPage {
  to:
    | "/dashboard/checkout"
    | "/dashboard/receipts"
    | "/dashboard/shifts"
    | "/dashboard/reports"
    | "/dashboard/products"
    | "/dashboard/products/categories"
    | "/dashboard/products/archived"
    | "/dashboard/inventory"
    | "/dashboard/notifications"
    | "/settings/profile"
    | "/settings/security"
    | "/settings/overview"
    | "/settings/workspaces"
    | "/settings/team"
    | "/settings/roles";
  label: string;
  icon: LucideIcon;
  /** Roles that may open the page. Omit to allow everyone. */
  roles?: readonly UserRole[];
}

export interface NavGroup {
  label: string;
  pages: readonly NavPage[];
}

/** Pages with a hero. Their sections use the full width of the window. */
export function isFullWidthPage(pathname: string): boolean {
  return pathname === "/" || pathname === "/about" || pathname === "/products";
}

/** The homepage, about, and product pages, which anyone can open without signing in. */
export function isPublicPage(pathname: string): boolean {
  return isFullWidthPage(pathname) || pathname.startsWith("/products/");
}

/**
 * NAV_GROUPS and SETTINGS_GROUPS are the only lists of pages and their roles, used by the sidebars
 * and the route guard. The public pages, the overview (/dashboard), and the help page (/help)
 * are open to everyone, so the header, sidebar, and footer link to them directly.
 */
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: "Sell",
    pages: [
      { to: "/dashboard/checkout", label: "Point of sale", icon: ShoppingCart },
      { to: "/dashboard/receipts", label: "Receipts", icon: ReceiptText },
      { to: "/dashboard/shifts", label: "Shifts", icon: Banknote },
      { to: "/dashboard/reports", label: "Reports", icon: ChartColumn, roles: MANAGERS },
    ],
  },
  {
    label: "Stock",
    pages: [
      { to: "/dashboard/products", label: "Products", icon: Package },
      {
        to: "/dashboard/products/categories",
        label: "Categories",
        icon: FolderOpen,
        roles: MANAGERS,
      },
      { to: "/dashboard/inventory", label: "Inventory", icon: Boxes },
      {
        to: "/dashboard/products/archived",
        label: "Archived products",
        icon: Archive,
        roles: MANAGERS,
      },
    ],
  },
  {
    label: "Alerts",
    pages: [
      {
        to: "/dashboard/notifications",
        label: "Notifications",
        icon: Bell,
        roles: MANAGERS,
      },
    ],
  },
];

/** Account settings, opened from the profile menu on the first page the user may see. */
export const SETTINGS_GROUPS: readonly NavGroup[] = [
  {
    label: "Your stores",
    pages: [
      { to: "/settings/overview", label: "Overview", icon: ChartColumn, roles: MANAGERS },
      { to: "/settings/workspaces", label: "Workspaces", icon: Store, roles: MEMBERS },
      { to: "/settings/team", label: "Team", icon: UsersRound, roles: MANAGERS },
      { to: "/settings/roles", label: "Roles", icon: ShieldCheck, roles: OWNER },
    ],
  },
  {
    label: "Your account",
    pages: [
      { to: "/settings/profile", label: "Profile", icon: UserRound },
      { to: "/settings/security", label: "Security", icon: KeyRound },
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

/** The listed page a path belongs to. The longest match wins, because pages can be nested. */
export function findPage(pathname: string): NavPage | undefined {
  return [...NAV_GROUPS, ...SETTINGS_GROUPS]
    .flatMap((group) => group.pages)
    .filter(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0];
}

export function canOpenPath(pathname: string, role: UserRole | null | undefined): boolean {
  const page = findPage(pathname);
  return !page || isAllowed(page, role);
}
