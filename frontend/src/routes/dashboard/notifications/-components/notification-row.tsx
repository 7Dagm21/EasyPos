import { cn } from "cn";
import { Banknote, Check, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { NotificationItem } from "../-type";

interface NotificationRowProps {
  notification: NotificationItem;
  onMarkRead: (id: number) => void;
  isMarking?: boolean;
  compact?: boolean;
}

const KIND_META = {
  low_stock: {
    label: "Low stock",
    icon: Package,
    iconClass: "bg-warning/15 text-warning",
  },
  shift_variance: {
    label: "Shift variance",
    icon: Banknote,
    iconClass: "bg-destructive/10 text-destructive",
  },
} as const;

export function formatNotificationTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NotificationRow({
  notification,
  onMarkRead,
  isMarking = false,
  compact = false,
}: NotificationRowProps) {
  const isUnread = notification.read_at === null;
  const meta = KIND_META[notification.kind] ?? KIND_META.low_stock;
  const Icon = meta.icon;

  return (
    <article
      data-unread={isUnread ? "true" : "false"}
      className={cn(
        "flex items-start gap-3 transition-colors",
        compact ? "rounded-xl p-2.5" : "rounded-2xl border p-4 shadow-card",
        isUnread
          ? "border-primary/20 bg-accent/50"
          : "border-border bg-card text-muted-foreground",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex shrink-0 items-center justify-center rounded-xl",
          compact ? "size-8" : "size-10",
          meta.iconClass,
        )}
      >
        <Icon className={compact ? "size-4" : "size-5"} aria-hidden="true" />
      </span>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p
            className={cn(
              "text-sm leading-snug",
              isUnread ? "font-semibold text-foreground" : "font-medium text-foreground/80",
            )}
          >
            {isUnread && (
              <span
                className="mr-1.5 inline-block size-2 rounded-full bg-primary align-middle"
                aria-label="Unread"
              />
            )}
            {notification.title}
          </p>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {formatNotificationTime(notification.created_at)}
          </span>
        </div>
        <p className={cn("text-sm", compact ? "line-clamp-2" : "leading-relaxed")}>
          {notification.message}
        </p>
        {!compact && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs text-muted-foreground">{meta.label}</span>
            {isUnread ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isMarking}
                onClick={() => onMarkRead(notification.id)}
              >
                <Check />
                Mark as read
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">Read</span>
            )}
          </div>
        )}
      </div>

      {compact && isUnread && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 shrink-0 px-2 text-xs"
          aria-label={`Mark "${notification.title}" as read`}
          disabled={isMarking}
          onClick={() => onMarkRead(notification.id)}
        >
          <Check className="size-3.5" aria-hidden="true" />
        </Button>
      )}
    </article>
  );
}
