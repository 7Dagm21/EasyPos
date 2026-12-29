import { apiFetch } from "@/lib/api-client";
import type {
  NotificationFilters,
  NotificationItem,
  NotificationPage,
  ReadAllResponse,
  UnreadCountResponse,
} from "./-type";

/** Notifications per page. Matches server NotificationPagination.page_size. */
export const NOTIFICATIONS_PAGE_SIZE = 20;

export function fetchNotifications(filters: NotificationFilters = {}): Promise<NotificationPage> {
  const params = new URLSearchParams();
  if (filters.unread) {
    params.set("unread", "true");
  }
  params.set("page", String(filters.page ?? 1));
  return apiFetch<NotificationPage>(`/notifications/?${params}`);
}

export function fetchUnreadCount(): Promise<UnreadCountResponse> {
  return apiFetch<UnreadCountResponse>("/notifications/unread-count/");
}

export function markNotificationRead(recipientId: number): Promise<NotificationItem> {
  return apiFetch<NotificationItem>(`/notifications/${recipientId}/read/`, {
    method: "POST",
  });
}

export function markAllNotificationsRead(): Promise<ReadAllResponse> {
  return apiFetch<ReadAllResponse>("/notifications/read-all/", {
    method: "POST",
  });
}
