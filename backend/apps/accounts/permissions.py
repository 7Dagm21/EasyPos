"""Custom permissions, RBAC helpers, and workspace resolution for EasyPOS."""

from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.accounts.models import Workspace, WorkspaceMembership


class IsWorkspaceOwner(BasePermission):
    """Allow access only to the owner of the workspace."""

    message = "You do not have permission to access or modify this workspace."

    def has_object_permission(self, request, view, obj) -> bool:
        return obj.owner_id == request.user.id


def get_user_membership(user) -> WorkspaceMembership:
    """Return the user's WorkspaceMembership, auto-ensuring owner membership if they own a workspace."""
    membership = (
        WorkspaceMembership.objects.select_related("workspace")
        .filter(user=user)
        .first()
    )
    if membership is not None:
        return membership

    owned = Workspace.objects.filter(owner=user).first()
    if owned is not None:
        membership, _ = WorkspaceMembership.objects.get_or_create(
            workspace=owned,
            user=user,
            defaults={"role": WorkspaceMembership.ROLE_OWNER},
        )
        return membership

    raise PermissionDenied("A private workspace membership is required.")


def get_user_workspace(user) -> Workspace:
    """Return the authenticated user's active workspace or raise PermissionDenied."""
    return get_user_membership(user).workspace


def require_workspace_roles(user, allowed_roles: tuple[str, ...]) -> WorkspaceMembership:
    """Ensure the user holds one of the allowed RBAC roles in their workspace."""
    membership = get_user_membership(user)
    if membership.role not in allowed_roles:
        raise PermissionDenied("You do not have the required workspace role for this action.")
    return membership


class IsWorkspaceManagerOrReadOnly(BasePermission):
    """Let every workspace member read, but only owners and managers write."""

    def has_permission(self, request, view) -> bool:
        if request.method not in SAFE_METHODS:
            require_workspace_roles(
                request.user,
                (WorkspaceMembership.ROLE_OWNER, WorkspaceMembership.ROLE_MANAGER),
            )
        return True
