import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthContext";
import { Brand } from "@/components/brand";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { inventoryAlertsQueryOptions } from "@/routes/inventory/-queries";
import { isActivePath, navGroupsFor } from "./navigation";

export function AppSidebar() {
  const { user } = useAuth();
  const pathname = useLocation({ select: (location) => location.pathname });
  const { setOpenMobile } = useSidebar();
  const { data: alerts } = useQuery(inventoryAlertsQueryOptions());
  const attentionCount = alerts ? alerts.counts.low_stock + alerts.counts.sold_out : 0;
  const closeMobile = () => setOpenMobile(false);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center border-b px-3 group-data-[collapsible=icon]:px-2">
        <Link to="/" onClick={closeMobile} aria-label="EasyPOS overview">
          <Brand />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Main">
          {navGroupsFor(user?.role).map((group) => (
            <SidebarGroup key={group.label ?? "top"}>
              {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
              <SidebarGroupContent>
                <SidebarMenu className="gap-1">
                  {group.items.map(({ to, label, icon: Icon }) => (
                    <SidebarMenuItem key={to}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActivePath(pathname, to)}
                        tooltip={label}
                        className="h-9 font-medium text-muted-foreground"
                      >
                        <Link to={to} onClick={closeMobile}>
                          <Icon />
                          <span>{label}</span>
                        </Link>
                      </SidebarMenuButton>
                      {to === "/inventory" && attentionCount > 0 && (
                        <SidebarMenuBadge className="top-2 bg-warning/10 text-warning">
                          <span aria-hidden="true">{attentionCount}</span>
                          <span className="sr-only">
                            {attentionCount} products need restocking
                          </span>
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
    </Sidebar>
  );
}
