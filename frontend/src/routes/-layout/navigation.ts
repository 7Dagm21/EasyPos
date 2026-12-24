import {
  Boxes,
  LayoutDashboard,
  type LucideIcon,
  Package,
  ReceiptText,
  ShoppingCart,
  Store,
} from "lucide-react";
import type { UserRole } from "@/auth/storage";

const MANAGERS: readonly UserRole[] = ["owner", "manager"];

export interface NavItem {
  to: "/" | "/checkout" | "/products" | "/inventory" | "/reconciliation" | "/workspace";
  label: string;
  icon: LucideIcon;
  /** Roles that may open the page. Omit to allow everyone. */
  roles?: readonly UserRole[];
}

export interface NavGroup {
  label?: string;
  items: readonly NavItem[];
}

/** The only list of pages and their roles. The sidebar and the route guard both use it. */
export const NAV_GROUPS: readonly NavGroup[] = [
  { items: [{ to: "/", label: "Overview", icon: LayoutDashboard }] },
  { label: "Sell", items: [{ to: "/checkout", label: "Point of sale", icon: ShoppingCart }] },
  {
    label: "Stock",
    items: [
      { to: "/products", label: "Products", icon: Package },
      { to: "/inventory", label: "Inventory", icon: Boxes },
    ],
  },
  {
    label: "Manage",
    items: [
      { to: "/reconciliation", label: "Daily sales", icon: ReceiptText, roles: MANAGERS },
      { to: "/workspace", label: "Store & team", icon: Store, roles: MANAGERS },
    ],
  },
];

export function isActivePath(pathname: string, to: string): boolean {
  return to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);
}

function isAllowed(item: NavItem, role: UserRole | undefined): boolean {
  return !item.roles || (role !== undefined && item.roles.includes(role));
}

export function navGroupsFor(role: UserRole | undefined): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => isAllowed(item, role)),
  })).filter((group) => group.items.length > 0);
}

export function canOpenPath(pathname: string, role: UserRole | undefined): boolean {
  const item = NAV_GROUPS.flatMap((group) => group.items).find(({ to }) =>
    isActivePath(pathname, to),
  );
  return !item || isAllowed(item, role);
}
