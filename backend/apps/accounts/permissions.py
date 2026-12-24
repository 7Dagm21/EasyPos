"""Custom permissions, RBAC helpers, and workspace resolution for EasyPOS."""

from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.accounts.models import Workspace, WorkspaceMembership


def get_user_membership(user) -> WorkspaceMembership:
    membership = WorkspaceMembership.objects.for_user(user)
    if membership is None:
        raise PermissionDenied("You don't belong to a store.")
    return membership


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


class IsWorkspaceOwnerOrReadOnly(BasePermission):
    """Let every member see the store, but only its owner change it."""

    def has_object_permission(self, request, view, obj) -> bool:
        if request.method not in SAFE_METHODS:
            require_workspace_roles(request.user, (WorkspaceMembership.ROLE_OWNER,))
        return True


class CanManageMembers(BasePermission):
    """Owners manage everyone else. Managers manage cashiers. Nobody changes the owner."""

    def has_permission(self, request, view) -> bool:
        require_workspace_roles(
            request.user, (WorkspaceMembership.ROLE_OWNER, WorkspaceMembership.ROLE_MANAGER)
        )
        return True

    def has_object_permission(self, request, view, obj: WorkspaceMembership) -> bool:
        if obj.user_id == request.user.id:
            raise PermissionDenied("You can't change your own membership.")
        if obj.role == WorkspaceMembership.ROLE_OWNER:
            raise PermissionDenied("The owner can't be changed or removed.")
        actor = get_user_membership(request.user)
        if actor.role == WorkspaceMembership.ROLE_MANAGER and obj.role != actor.ROLE_CASHIER:
            raise PermissionDenied("Managers can only manage cashiers.")
        return True
