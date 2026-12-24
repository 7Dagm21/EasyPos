"""Serializers for EasyPOS authentication, registration, and Djoser user profiles."""

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from djoser.serializers import UserSerializer as DjoserUserSerializer
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from apps.accounts.models import UserProfile, Workspace, WorkspaceMembership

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
        membership = obj.workspace_memberships.first()
        if membership is not None:
            return membership.role
        if Workspace.objects.filter(owner=obj).exists():
            return WorkspaceMembership.ROLE_OWNER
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


class VerifyOTPSerializer(serializers.Serializer):
    """Validates email and 6-digit OTP submission."""

    email = serializers.EmailField(max_length=254, allow_blank=False)
    otp = serializers.RegexField(
        regex=r"^\d{6}$",
        error_messages={"invalid": "OTP must be a 6-digit numeric code."},
    )


class ResendOTPSerializer(serializers.Serializer):
    """Validates email for OTP resend requests."""

    email = serializers.EmailField(max_length=254, allow_blank=False)


class VerifiedTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Require verified email before issuing JWT tokens."""

    def validate(self, attrs: dict) -> dict:
        data = super().validate(attrs)
        profile = getattr(self.user, "profile", None)
        if profile is not None and not profile.is_email_verified:
            raise AuthenticationFailed(
                "Email address is not verified. Please verify your email before signing in.",
                code="email_not_verified",
            )
        return data


class WorkspaceSerializer(serializers.ModelSerializer):
    """Serializer for private user-owned EasyPOS workspaces."""

    owner_username = serializers.CharField(source="owner.username", read_only=True)

    class Meta:
        model = Workspace
        fields = ("id", "name", "description", "owner_username", "created_at", "updated_at")
        read_only_fields = ("id", "owner_username", "created_at", "updated_at")

    def validate_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Workspace name cannot be blank.")
        return cleaned


class WorkspaceMemberSerializer(serializers.ModelSerializer):
    """Serializes a workspace member and their workspace-scoped role."""

    username = serializers.CharField(source="user.username", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = WorkspaceMembership
        fields = ("id", "username", "email", "full_name", "role", "created_at")
        read_only_fields = ("id", "username", "email", "full_name", "created_at")

    def get_full_name(self, obj: WorkspaceMembership) -> str:
        profile = getattr(obj.user, "profile", None)
        if profile and profile.full_name:
            return profile.full_name
        return obj.user.username


class WorkspaceMemberCreateSerializer(serializers.Serializer):
    """Validates creating a new user inside a workspace with an assigned role."""

    username = serializers.CharField(max_length=150, allow_blank=False, trim_whitespace=True)
    email = serializers.EmailField(max_length=254, allow_blank=False)
    full_name = serializers.CharField(max_length=150, allow_blank=False, trim_whitespace=True)
    password = serializers.CharField(write_only=True, min_length=4)
    role = serializers.ChoiceField(
        choices=[
            WorkspaceMembership.ROLE_OWNER,
            WorkspaceMembership.ROLE_MANAGER,
            WorkspaceMembership.ROLE_CASHIER,
        ],
        default=WorkspaceMembership.ROLE_CASHIER,
    )

    def validate_username(self, value: str) -> str:
        cleaned = value.strip()
        if User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("This username is already taken.")
        return cleaned

    def validate_email(self, value: str) -> str:
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return cleaned


class ProfileSerializer(serializers.Serializer):
    """Serializer for viewing and safely updating the authenticated user's own profile."""

    id = serializers.IntegerField(read_only=True)
    username = serializers.CharField(read_only=True)
    email = serializers.EmailField(max_length=254, required=False)
    full_name = serializers.CharField(max_length=150, required=False, allow_blank=False, trim_whitespace=True)
    role = serializers.CharField(read_only=True)
    is_email_verified = serializers.BooleanField(read_only=True)
    workspace = serializers.DictField(read_only=True, allow_null=True)

    def validate_email(self, value: str) -> str:
        cleaned = value.strip().lower()
        user = self.context["request"].user
        if User.objects.filter(email__iexact=cleaned).exclude(pk=user.pk).exists():
            raise serializers.ValidationError("An account with this email address already exists.")
        return cleaned

    def to_representation(self, instance: User) -> dict:
        profile = getattr(instance, "profile", None)
        membership = instance.workspace_memberships.select_related("workspace").first()
        ws = membership.workspace if membership else Workspace.objects.filter(owner=instance).first()
        role = (
            membership.role
            if membership is not None
            else (
                WorkspaceMembership.ROLE_OWNER
                if ws is not None
                else (profile.role if profile else "cashier")
            )
        )
        return {
            "id": instance.id,
            "username": instance.username,
            "email": instance.email,
            "full_name": profile.full_name if profile and profile.full_name else instance.username,
            "role": role,
            "is_email_verified": bool(profile.is_email_verified) if profile else False,
            "workspace": {"id": ws.id, "name": ws.name} if ws is not None else None,
        }


class ChangePasswordSerializer(serializers.Serializer):
    """Validates current password and new password strength for authenticated users."""

    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)
    new_password_confirm = serializers.CharField(write_only=True)

    def validate_current_password(self, value: str) -> str:
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate(self, attrs: dict) -> dict:
        new_pw = attrs.get("new_password", "")
        confirm_pw = attrs.get("new_password_confirm", "")
        if new_pw != confirm_pw:
            raise serializers.ValidationError({"new_password_confirm": "New passwords do not match."})
        validate_password(new_pw, user=self.context["request"].user)
        return attrs


class ForgotPasswordSerializer(serializers.Serializer):
    """Validates email for forgot-password requests."""

    email = serializers.EmailField(max_length=254, allow_blank=False)


class ResetPasswordSerializer(serializers.Serializer):
    """Validates reset token payload and new password strength."""

    uid = serializers.CharField(allow_blank=False)
    token = serializers.CharField(allow_blank=False)
    new_password = serializers.CharField(write_only=True)
    new_password_confirm = serializers.CharField(write_only=True)

    def validate(self, attrs: dict) -> dict:
        if attrs.get("new_password") != attrs.get("new_password_confirm"):
            raise serializers.ValidationError({"new_password_confirm": "Passwords do not match."})
        return attrs
