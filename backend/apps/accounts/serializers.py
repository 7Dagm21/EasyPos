"""Serializers for EasyPOS authentication and user profiles."""

from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


class UserSummarySerializer(serializers.Serializer):
    """Serialized POS user summary returned on login and /me/."""

    id = serializers.IntegerField(read_only=True)
    username = serializers.CharField(read_only=True)
    full_name = serializers.CharField(read_only=True)
    role = serializers.CharField(read_only=True)


def serialize_user(user: User) -> dict:
    """Build a consistent user summary dict from a Django User instance."""
    profile = getattr(user, "profile", None)
    default_role = "manager" if user.is_superuser else "cashier"
    return {
        "id": user.id,
        "username": user.username,
        "full_name": (profile.full_name if profile and profile.full_name else user.get_full_name() or user.username),
        "role": profile.role if profile else default_role,
    }
