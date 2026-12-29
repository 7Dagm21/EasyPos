"""Admin registration for EasyPOS in-app notifications."""

from django.contrib import admin

from apps.notifications.models import Notification, NotificationRecipient


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("id", "workspace", "kind", "title", "key", "created_at")
    list_filter = ("kind", "workspace")
    search_fields = ("title", "key")
    readonly_fields = ("created_at",)


@admin.register(NotificationRecipient)
class NotificationRecipientAdmin(admin.ModelAdmin):
    list_display = ("id", "notification", "user", "read_at")
    list_filter = ("read_at",)
    search_fields = ("notification__title", "user__username")
