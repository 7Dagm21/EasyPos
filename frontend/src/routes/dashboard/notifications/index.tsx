import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { Bell, CheckCheck } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FilterChips } from "@/components/filter-chips";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { profileQueryOptions } from "@/routes/settings/-queries";
import { NOTIFICATIONS_PAGE_SIZE } from "./-api";
import { NotificationRow } from "./-components/notification-row";
import {
  notificationsQueryOptions,
  unreadNotificationCountQueryOptions,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "./-queries";
import { notificationSearchSchema } from "./-schema";

export const Route = createFileRoute("/dashboard/notifications/")({
  validateSearch: notificationSearchSchema,
  component: NotificationsPage,
});

function NotificationsPage() {
  const navigate = Route.useNavigate();
  const filters = Route.useSearch();
  const { data: profile } = useQuery(profileQueryOptions());
  const workspaceId = profile?.workspace?.id ?? null;

  const { data, error, refetch, isPlaceholderData } = useQuery(
    notificationsQueryOptions(filters, workspaceId),
  );
  const { data: unreadData } = useQuery(unreadNotificationCountQueryOptions(true, workspaceId));
  const unreadCount = unreadData?.unread_count ?? 0;

  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const isUnreadFilter = Boolean(filters.unread);
  const actionError = markRead.error?.message || markAll.error?.message;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Alerts for low-stock products and closed-shift cash variances in this store."
      >
        <Button
          type="button"
          variant="outline"
          disabled={unreadCount === 0}
          isBusy={markAll.isPending}
          onClick={() => markAll.mutate()}
        >
          {!markAll.isPending && <CheckCheck />}
          {markAll.isPending ? "Marking..." : "Mark all read"}
        </Button>
      </PageHeader>

      <FormStatus error={actionError} />

      <FilterChips
        label="Filter notifications"
        options={[
          { value: "all", label: "All" },
          { value: "unread", label: "Unread", count: unreadCount },
        ]}
        value={isUnreadFilter ? "unread" : "all"}
        onChange={(next) =>
          void navigate({
            search: {
              unread: next === "unread" ? true : undefined,
              page: undefined,
            },
            replace: true,
          })
        }
      />

      {error ? (
        <ErrorState
          title="Couldn't load notifications"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : !data ? (
        <div className="space-y-3" aria-label="Loading notifications">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      ) : data.count === 0 ? (
        <EmptyState
          icon={Bell}
          title={isUnreadFilter ? "You're all caught up" : "No notifications yet"}
          description={
            isUnreadFilter
              ? "There are no unread notifications for this store."
              : "Low-stock and shift-variance alerts will appear here."
          }
        />
      ) : (
        <div
          aria-busy={isPlaceholderData}
          className={cn("space-y-4 transition-opacity", isPlaceholderData && "opacity-60")}
        >
          <div className="space-y-3">
            {data.results.map((item) => (
              <NotificationRow
                key={item.id}
                notification={item}
                isMarking={markRead.isPending && markRead.variables === item.id}
                onMarkRead={(id) => markRead.mutate(id)}
              />
            ))}
          </div>
          <Pagination
            label="Notification pages"
            page={filters.page ?? 1}
            pageSize={NOTIFICATIONS_PAGE_SIZE}
            total={data.count}
            onChange={(page) =>
              void navigate({ search: (current) => ({ ...current, page }), replace: true })
            }
          />
        </div>
      )}
    </div>
  );
}
