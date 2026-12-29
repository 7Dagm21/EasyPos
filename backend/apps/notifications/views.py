"""API views for EasyPOS in-app notifications."""

from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import IsWorkspaceManager, get_user_workspace
from apps.notifications.models import NotificationRecipient
from apps.notifications.serializers import (
    NotificationRecipientSerializer,
    ReadAllResponseSerializer,
    UnreadCountSerializer,
)


class NotificationPagination(PageNumberPagination):
    page_size = 20


class NotificationViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """In-app notifications for active Owners and Managers in their open workspace."""

    serializer_class = NotificationRecipientSerializer
    permission_classes = [IsAuthenticated, IsWorkspaceManager]
    pagination_class = NotificationPagination

    def get_queryset(self):
        workspace = get_user_workspace(self.request.user)
        queryset = NotificationRecipient.objects.for_user_workspace(
            self.request.user, workspace
        )
        if self.action == "list":
            unread_only = self.request.query_params.get("unread", "").lower() in (
                "1",
                "true",
                "yes",
            )
            if unread_only:
                queryset = queryset.unread()
        return queryset

    @extend_schema(
        parameters=[
            OpenApiParameter(
                "unread",
                OpenApiTypes.BOOL,
                OpenApiParameter.QUERY,
                description="When true, return only unread notifications.",
            ),
        ]
    )
    def list(self, request, *args, **kwargs):
        """List the current user's notifications for their open workspace, newest first."""
        return super().list(request, *args, **kwargs)

    @extend_schema(responses=UnreadCountSerializer)
    @action(detail=False, url_path="unread-count", pagination_class=None)
    def unread_count(self, request):
        """Return the unread notification count for the current user and open workspace."""
        count = self.get_queryset().unread().count()
        return Response(UnreadCountSerializer({"unread_count": count}).data)

    @extend_schema(request=None, responses=NotificationRecipientSerializer)
    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        """Mark one of the current user's recipient records as read."""
        recipient = self.get_object()
        recipient.mark_read()
        return Response(self.get_serializer(recipient).data)

    @extend_schema(request=None, responses=ReadAllResponseSerializer)
    @action(detail=False, methods=["post"], url_path="read-all", pagination_class=None)
    def read_all(self, request):
        """Mark all unread notifications for the current user and workspace as read."""
        updated = self.get_queryset().unread().update(read_at=timezone.now())
        return Response(ReadAllResponseSerializer({"updated": updated}).data)
