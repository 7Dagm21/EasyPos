"""Custom permissions for EasyPOS accounts and workspaces."""

from rest_framework.permissions import BasePermission


class IsWorkspaceOwner(BasePermission):
    """Allow access only to the owner of the workspace."""

    message = "You do not have permission to access or modify this workspace."

    def has_object_permission(self, request, view, obj) -> bool:
        return obj.owner_id == request.user.id
