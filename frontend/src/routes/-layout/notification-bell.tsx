import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell, Check, CheckCheck, Banknote, Package } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  recentNotificationsQueryOptions,
  unreadNotificationCountQueryOptions,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "@/routes/dashboard/notifications/-queries";
import { profileQueryOptions } from "@/routes/settings/-queries";

export function NotificationBell() {
  const { user, isAuthenticated } = useAuth();
  const isManager = isAuthenticated && canManageStore(user);
  const [open, setOpen] = useState(false);

  const { data: profile } = useQuery({
    ...profileQueryOptions(),
    enabled: isManager,
  });
  const workspaceId = profile?.workspace?.id ?? null;

  const { data: countData } = useQuery(unreadNotificationCountQueryOptions(isManager, workspaceId));
  const unreadCount = countData?.unread_count ?? 0;

  const {
    data: recent,
    error: recentError,
    refetch: refetchRecent,
  } = useQuery(recentNotificationsQueryOptions(isManager && open, workspaceId));

  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  if (!isManager) {
    return null;
  }

  const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative h-9 w-9 rounded-lg hover:bg-muted aria-expanded:bg-muted"
          aria-label={
            unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"
          }
        >
          <Bell className="size-4.5" aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              data-testid="notification-badge"
              className="absolute -top-0.5 -right-0.5 flex min-w-4.5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-4 text-destructive-foreground tabular-nums"
            >
              {badgeLabel}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)] p-2">
        <div className="flex items-center justify-between px-2 py-1.5">
          <span className="text-sm font-semibold">Notifications</span>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-xs"
              disabled={markAll.isPending}
              onClick={() => markAll.mutate()}
            >
              <CheckCheck className="size-3.5" aria-hidden="true" />
              Mark all read
            </Button>
          )}
        </div>
        <DropdownMenuSeparator />

        <div className="max-h-80 space-y-1 overflow-y-auto py-1">
          {recentError ? (
            <div role="alert" className="space-y-2 px-2 py-4 text-center text-sm">
              <p className="text-destructive">Couldn&apos;t load notifications.</p>
              <Button variant="outline" size="sm" onClick={() => void refetchRecent()}>
                Try again
              </Button>
            </div>
          ) : !recent ? (
            <div className="space-y-2 p-2">
              <Skeleton className="h-12 rounded-lg" />
              <Skeleton className="h-12 rounded-lg" />
            </div>
          ) : recent.results.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              No notifications yet.
            </p>
          ) : (
            recent.results.slice(0, 5).map((item) => {
              const isUnread = item.read_at === null;
              const Icon = item.kind === "shift_variance" ? Banknote : Package;
              return (
                <div
                  key={item.id}
                  data-unread={isUnread ? "true" : "false"}
                  className={`flex items-start gap-2.5 rounded-lg p-2 text-sm ${
                    isUnread ? "bg-accent/60" : "text-muted-foreground"
                  }`}
                >
                  <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate ${
                        isUnread ? "font-semibold text-foreground" : "font-medium"
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{item.message}</p>
                  </div>
                  {isUnread && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 shrink-0"
                      aria-label={`Mark "${item.title}" as read`}
                      disabled={markRead.isPending && markRead.variables === item.id}
                      onClick={() => markRead.mutate(item.id)}
                    >
                      <Check className="size-3.5" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              );
            })
          )}
        </div>

        <DropdownMenuSeparator />
        <Link
          to="/dashboard/notifications"
          onClick={() => setOpen(false)}
          className="block rounded-lg px-2 py-2 text-center text-sm font-medium text-primary hover:bg-muted"
        >
          View all notifications
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
