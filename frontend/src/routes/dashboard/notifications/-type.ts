import type { z } from "zod";
import type { notificationSearchSchema } from "./-schema";

export type NotificationKind = "low_stock" | "shift_variance";

export interface NotificationItem {
  /** NotificationRecipient ID (scoped to the signed-in user and open workspace). */
  id: number;
  kind: NotificationKind;
  title: string;
  message: string;
  created_at: string;
  read_at: string | null;
}

export interface NotificationPage {
  count: number;
  results: NotificationItem[];
}

export interface UnreadCountResponse {
  unread_count: number;
}

export interface ReadAllResponse {
  updated: number;
}

export type NotificationFilters = z.infer<typeof notificationSearchSchema>;
