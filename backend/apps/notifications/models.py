"""Database models for EasyPOS in-app workspace notifications."""

import logging

from django.conf import settings
from django.db import IntegrityError, models, transaction
from django.utils import timezone

from apps.accounts.models import Workspace, WorkspaceMembership

logger = logging.getLogger(__name__)


class NotificationManager(models.Manager["Notification"]):
    """Creates workspace notifications safely without breaking caller transactions."""

    def publish(
        self,
        workspace: Workspace,
        kind: str,
        key: str,
        title: str,
        message: str,
    ) -> "Notification | None":
        """Create a notification and recipient rows for active owners and managers.

        Uses a nested savepoint so publishing failures roll back only notification
        writes and never abort the caller's business transaction. Duplicate keys
        return the existing notification record.
        """
        safe_title = (title or "")[: self.model.MAX_TITLE_LENGTH]
        safe_message = message or ""
        try:
            with transaction.atomic():
                notification, created = self.get_or_create(
                    key=key,
                    defaults={
                        "workspace": workspace,
                        "kind": kind,
                        "title": safe_title,
                        "message": safe_message,
                    },
                )
                if created:
                    recipient_ids = list(
                        WorkspaceMembership.objects.filter(
                            workspace=workspace,
                            is_active=True,
                            role__in=(
                                WorkspaceMembership.ROLE_OWNER,
                                WorkspaceMembership.ROLE_MANAGER,
                            ),
                        ).values_list("user_id", flat=True)
                    )
                    if recipient_ids:
                        NotificationRecipient.objects.bulk_create(
                            [
                                NotificationRecipient(
                                    notification=notification,
                                    user_id=user_id,
                                )
                                for user_id in recipient_ids
                            ],
                            ignore_conflicts=True,
                        )
                return notification
        except IntegrityError:
            logger.warning("Notification publish hit IntegrityError for key=%s", key)
            try:
                return self.filter(key=key).first()
            except Exception:
                logger.exception("Failed to fetch existing notification for key=%s", key)
                return None
        except Exception:
            logger.exception(
                "Failed to publish notification kind=%s key=%s workspace_id=%s",
                kind,
                key,
                getattr(workspace, "pk", None),
            )
            return None


class Notification(models.Model):
    """A workspace-scoped in-app event alert."""

    KIND_LOW_STOCK = "low_stock"
    KIND_SHIFT_VARIANCE = "shift_variance"
    KIND_CHOICES = [
        (KIND_LOW_STOCK, "Low stock"),
        (KIND_SHIFT_VARIANCE, "Shift variance"),
    ]
    MAX_TITLE_LENGTH = 200

    workspace = models.ForeignKey(
        Workspace,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    kind = models.CharField(max_length=32, choices=KIND_CHOICES)
    key = models.CharField(max_length=128, unique=True)
    title = models.CharField(max_length=MAX_TITLE_LENGTH)
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    objects = NotificationManager()

    class Meta:
        ordering = ["-created_at", "-pk"]
        indexes = [
            models.Index(
                fields=["workspace", "-created_at"],
                name="notif_workspace_created_idx",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.kind}: {self.title}"


class NotificationRecipientQuerySet(models.QuerySet["NotificationRecipient"]):
    def for_user_workspace(self, user, workspace: Workspace) -> "NotificationRecipientQuerySet":
        """Scope recipient rows strictly to the user and currently open workspace."""
        return (
            self.select_related("notification")
            .filter(user=user, notification__workspace=workspace)
            .order_by("-notification__created_at", "-pk")
        )

    def unread(self) -> "NotificationRecipientQuerySet":
        return self.filter(read_at__isnull=True)


class NotificationRecipient(models.Model):
    """Per-user delivery and read state for a workspace notification."""

    notification = models.ForeignKey(
        Notification,
        on_delete=models.CASCADE,
        related_name="recipients",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notification_recipients",
    )
    read_at = models.DateTimeField(null=True, blank=True)

    objects = NotificationRecipientQuerySet.as_manager()

    class Meta:
        ordering = ["-notification__created_at", "-pk"]
        constraints = [
            models.UniqueConstraint(
                fields=["notification", "user"],
                name="unique_notification_recipient",
            ),
        ]
        indexes = [
            models.Index(
                fields=["user", "read_at"],
                name="notif_recipient_user_read_idx",
            ),
        ]

    def __str__(self) -> str:
        state = "read" if self.read_at else "unread"
        return f"{self.user} <- {self.notification_id} ({state})"

    def mark_read(self) -> None:
        """Mark as read once; repeated calls preserve the original timestamp."""
        if self.read_at is None:
            self.read_at = timezone.now()
            self.save(update_fields=["read_at"])
