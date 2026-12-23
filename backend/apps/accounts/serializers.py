"""Serializers for EasyPOS authentication, registration, and Djoser user profiles."""

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from djoser.serializers import UserSerializer as DjoserUserSerializer
from rest_framework import serializers

from apps.accounts.models import UserProfile

User = get_user_model()


class CustomUserSerializer(DjoserUserSerializer):
    """Djoser user serializer enriched with UserProfile full_name, role, and verification state."""

    full_name = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    is_email_verified = serializers.SerializerMethodField()

    class Meta(DjoserUserSerializer.Meta):
        fields = tuple(DjoserUserSerializer.Meta.fields) + (
            "full_name",
            "role",
            "is_email_verified",
        )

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

    def get_is_email_verified(self, obj: User) -> bool:
        profile = getattr(obj, "profile", None)
        if profile:
            return bool(profile.is_email_verified)
        return False


class RegisterSerializer(serializers.Serializer):
    """Validates and creates a new unverified EasyPOS user account and profile."""

    full_name = serializers.CharField(max_length=150, allow_blank=False, trim_whitespace=True)
    username = serializers.CharField(max_length=150, allow_blank=False, trim_whitespace=True)
    email = serializers.EmailField(max_length=254, allow_blank=False)
    password = serializers.CharField(write_only=True, style={"input_type": "password"})
    password_confirm = serializers.CharField(write_only=True, style={"input_type": "password"})

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("An account with this email address already exists.")
        return normalized

    def validate_username(self, value: str) -> str:
        normalized = value.strip()
        if User.objects.filter(username__iexact=normalized).exists():
            raise serializers.ValidationError("This username is already taken.")
        return normalized

    def validate(self, attrs: dict) -> dict:
        password = attrs.get("password", "")
        password_confirm = attrs.get("password_confirm", "")
        if password != password_confirm:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})

        candidate_user = User(username=attrs.get("username", ""), email=attrs.get("email", ""))
        validate_password(password, user=candidate_user)
        return attrs

    @transaction.atomic
    def create(self, validated_data: dict) -> User:
        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
            is_active=True,
        )
        UserProfile.objects.create(
            user=user,
            full_name=validated_data["full_name"],
            role=UserProfile.ROLE_CASHIER,
            is_email_verified=False,
        )
        return user
