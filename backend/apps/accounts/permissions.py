"""Custom permissions and workspace resolution helpers for EasyPOS."""

from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import BasePermission

from apps.accounts.models import Workspace


class IsWorkspaceOwner(BasePermission):
    """Allow access only to the owner of the workspace."""

    message = "You do not have permission to access or modify this workspace."

    def has_object_permission(self, request, view, obj) -> bool:
        return obj.owner_id == request.user.id


def get_user_workspace(user) -> Workspace:
    """Return the authenticated user's private workspace or raise PermissionDenied."""
    workspace = Workspace.objects.filter(owner=user).first()
    if workspace is None:
        raise PermissionDenied("A private workspace is required to access store data.")
    return workspace
