"""Serializers for EasyPOS authentication and Djoser user profiles."""

from django.contrib.auth import get_user_model
from djoser.serializers import UserSerializer as DjoserUserSerializer
from rest_framework import serializers

User = get_user_model()


class CustomUserSerializer(DjoserUserSerializer):
    """Djoser user serializer enriched with UserProfile full_name and role."""

    full_name = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()

    class Meta(DjoserUserSerializer.Meta):
        fields = tuple(DjoserUserSerializer.Meta.fields) + ("full_name", "role")

    def get_full_name(self, obj: User) -> str:
        profile = getattr(obj, "profile", None)
        if profile and profile.full_name:
            return profile.full_name
        return obj.get_full_name() or obj.username

    def get_role(self, obj: User) -> str:
        profile = getattr(obj, "profile", None)
        if profile:
            return profile.role
        return "manager" if obj.is_superuser else "cashier"
