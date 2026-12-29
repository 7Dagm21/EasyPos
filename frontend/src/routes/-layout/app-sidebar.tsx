import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowLeft, LayoutDashboard } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { UserHandle } from "@/components/user-handle";
import { inventoryAlertsQueryOptions } from "@/routes/dashboard/inventory/-queries";
import { unreadNotificationCountQueryOptions } from "@/routes/dashboard/notifications/-queries";
import { profileQueryOptions } from "@/routes/settings/-queries";
import {
  findPage,
  NAV_GROUPS,
  type NavGroup,
  SETTINGS_GROUPS,
  visibleGroups,
} from "./navigation";

const TAB_CLASS =
  "group/tab flex h-10 shrink-0 items-center gap-3 rounded-xl px-3 text-[0.9375rem] font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground aria-[current=page]:[&_svg]:text-brand";

interface SidebarTabsProps {
  label: string;
  groups: readonly NavGroup[];
  /** Extra text at the end of a tab, such as a count. */
  badges?: Partial<Record<string, ReactNode>>;
  /** Shown before the first group. */
  children?: ReactNode;
}

/** The signed-in user, then vertical tabs grouped by topic. On phones the tabs become a scrolling row above the page. */
function SidebarTabs({ label, groups, badges, children }: SidebarTabsProps) {
  const { user } = useAuth();
  const pathname = useLocation({ select: (location) => location.pathname });
  const currentPage = findPage(pathname);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // Keep the current tab visible when the phone row is scrolled.
    function showCurrentTab() {
      const nav = navRef.current;
      const tab = nav?.querySelector<HTMLElement>("[aria-current=page]");
      if (nav && tab) {
        nav.scrollLeft = tab.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
      }
    }
    showCurrentTab();
    // Tabs get wider when the web font replaces the fallback.
    void document.fonts.ready.then(showCurrentTab);
  }, [pathname]);

  return (
    <div className="shrink-0 md:sticky md:top-24 md:w-52 md:space-y-4 md:self-start print:hidden">
      {/* Phones have the same shortcut in the header's profile menu. */}
      {user && (
        <Link
          to="/settings/profile"
          title="Open your profile"
          className="hidden rounded-2xl bg-card p-3 shadow-card ring-1 ring-primary/8 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring md:block"
        >
          <UserHandle user={user} />
        </Link>
      )}
      <nav
        ref={navRef}
        aria-label={label}
        className="relative flex gap-1 overflow-x-auto rounded-2xl bg-card p-1.5 shadow-card ring-1 ring-primary/8 md:flex-col md:gap-4 md:p-2"
      >
        {children}
        {visibleGroups(groups, user?.role).map((group) => (
          <div key={group.label} className="flex shrink-0 gap-1 md:flex-col">
            <p className="hidden px-3 pt-1.5 text-sm text-muted-foreground md:block">{group.label}</p>
            {group.pages.map(({ to, label: pageLabel, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                // Otherwise Products would also be highlighted on the archived products page.
                activeOptions={{ exact: to !== currentPage?.to }}
                className={TAB_CLASS}
              >
                <Icon className="size-4.5 shrink-0" aria-hidden="true" />
                {pageLabel}
                {badges?.[to]}
              </Link>
            ))}
          </div>
        ))}
      </nav>
    </div>
  );
}

export function DashboardSidebar() {
  const { user } = useAuth();
  const isManager = canManageStore(user);
  const { data: profile } = useQuery({
    ...profileQueryOptions(),
    enabled: isManager,
  });
  const { data: alerts } = useQuery(inventoryAlertsQueryOptions());
  const { data: unreadData } = useQuery(
    unreadNotificationCountQueryOptions(isManager, profile?.workspace?.id ?? null),
  );
  const restockCount = alerts ? alerts.counts.low_stock + alerts.counts.sold_out : 0;
  const unreadCount = unreadData?.unread_count ?? 0;

  return (
    <SidebarTabs
      label="Dashboard"
      groups={NAV_GROUPS}
      badges={{
        "/dashboard/inventory": restockCount > 0 && (
          <span className="text-sm font-normal text-warning tabular-nums group-aria-[current=page]/tab:text-primary-foreground md:ml-auto">
            <span aria-hidden="true">{restockCount} low</span>
            <span className="sr-only">{restockCount} products need restocking</span>
          </span>
        ),
        "/dashboard/notifications": unreadCount > 0 && (
          <span className="text-sm font-normal text-destructive tabular-nums group-aria-[current=page]/tab:text-primary-foreground md:ml-auto">
            <span aria-hidden="true">{unreadCount > 99 ? "99+" : unreadCount}</span>
            <span className="sr-only">{unreadCount} unread notifications</span>
          </span>
        ),
      }}
    >
      {/* `exact`: every other tab is under /dashboard too. */}
      <Link to="/dashboard" activeOptions={{ exact: true }} className={TAB_CLASS}>
        <LayoutDashboard className="size-4.5 shrink-0" aria-hidden="true" />
        Overview
      </Link>
    </SidebarTabs>
  );
}

/** Replaces the dashboard sidebar on settings pages, so it includes the way back. */
export function SettingsSidebar() {
  return (
    <SidebarTabs label="Account settings" groups={SETTINGS_GROUPS}>
      <Link to="/dashboard" className={cn(TAB_CLASS, "text-muted-foreground")}>
        <ArrowLeft className="size-4.5 shrink-0" aria-hidden="true" />
        Dashboard
      </Link>
    </SidebarTabs>
  );
}
