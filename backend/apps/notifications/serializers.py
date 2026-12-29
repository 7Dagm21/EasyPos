"""Serializers for EasyPOS in-app notifications."""

from rest_framework import serializers

from apps.notifications.models import NotificationRecipient


class NotificationRecipientSerializer(serializers.ModelSerializer):
    """A notification recipient record as seen by its owning Owner or Manager."""

    kind = serializers.CharField(source="notification.kind", read_only=True)
    title = serializers.CharField(source="notification.title", read_only=True)
    message = serializers.CharField(source="notification.message", read_only=True)
    created_at = serializers.DateTimeField(source="notification.created_at", read_only=True)

    class Meta:
        model = NotificationRecipient
        fields = ["id", "kind", "title", "message", "created_at", "read_at"]
        read_only_fields = fields


class UnreadCountSerializer(serializers.Serializer):
    unread_count = serializers.IntegerField()


class ReadAllResponseSerializer(serializers.Serializer):
    updated = serializers.IntegerField()
