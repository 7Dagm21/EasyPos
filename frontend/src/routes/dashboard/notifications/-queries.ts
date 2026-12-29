import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "./-api";
import type { NotificationFilters } from "./-type";

export const UNREAD_COUNT_POLL_MS = 30_000;

export const notificationsQueryOptions = (
  filters: NotificationFilters,
  workspaceId: number | null = null,
) =>
  queryOptions({
    queryKey: [...queryKeys.notifications, workspaceId, "list", filters],
    queryFn: () => fetchNotifications(filters),
    staleTime: 10_000,
    placeholderData: keepPreviousData,
  });

export const recentNotificationsQueryOptions = (
  enabled: boolean,
  workspaceId: number | null = null,
) =>
  queryOptions({
    queryKey: [...queryKeys.notifications, workspaceId, "recent"],
    queryFn: () => fetchNotifications({ page: 1 }),
    enabled,
    staleTime: 10_000,
  });

export const unreadNotificationCountQueryOptions = (
  enabled: boolean,
  workspaceId: number | null = null,
) =>
  queryOptions({
    queryKey: [...queryKeys.notifications, workspaceId, "unread-count"],
    queryFn: fetchUnreadCount,
    enabled,
    staleTime: 10_000,
    refetchInterval: enabled ? UNREAD_COUNT_POLL_MS : false,
  });

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (recipientId: number) => markNotificationRead(recipientId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}
