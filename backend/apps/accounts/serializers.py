"""Serializers for accounts, sign-in, and store membership."""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import RegexValidator
from django.db import IntegrityError, transaction
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.exceptions import OTPError
from apps.accounts.models import (
    EmailOTP,
    UserProfile,
    Workspace,
    WorkspaceMembership,
    send_account_email,
)

User = get_user_model()


# --- Shared fields and rules ---


def other_users(field: serializers.Field):
    """Users whose username and email are taken: everyone but the sign-up being corrected."""
    unfinished = getattr(field.root, "unfinished_user", None)
    return User.objects.exclude(pk=unfinished.pk) if unfinished else User.objects.all()


class NewUsernameField(serializers.CharField):
    """A username nobody uses yet. "@" is not allowed, so it can't look like an email."""

    def __init__(self, **kwargs):
        super().__init__(max_length=150, **kwargs)
        self.validators.append(
            RegexValidator(
                r"^[\w.-]+\Z", "Use only letters, numbers, dots, dashes, and underscores."
            )
        )

    def run_validation(self, data=serializers.empty):
        value = super().run_validation(data)
        if other_users(self).filter(username__iexact=value).exists():
            raise serializers.ValidationError("This username is already taken.")
        return value


class NewEmailField(serializers.EmailField):
    """A lowercase email that no other account uses."""

    def __init__(self, **kwargs):
        super().__init__(max_length=254, **kwargs)

    def run_validation(self, data=serializers.empty):
        value = super().run_validation(data).lower()
        if other_users(self).filter(email__iexact=value).exists():
            raise serializers.ValidationError("Another account already uses this email.")
        return value


class PasswordField(serializers.CharField):
    def __init__(self, **kwargs):
        super().__init__(
            write_only=True, trim_whitespace=False, style={"input_type": "password"}, **kwargs
        )


def check_new_password(password: str, user, field: str = "password") -> None:
    """Apply the project's password rules and report problems on the given field."""
    try:
        validate_password(password, user=user)
    except DjangoValidationError as exc:
        raise serializers.ValidationError({field: list(exc.messages)}) from exc


def check_passwords_match(attrs: dict, field: str) -> None:
    if attrs[field] != attrs[f"{field}_confirm"]:
        raise serializers.ValidationError({f"{field}_confirm": "The passwords don't match."})


# --- The signed-in user ---


class StoreSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Workspace
        fields = ("id", "name")


class UserSerializer(serializers.ModelSerializer):
    """The signed-in user. `role` and `workspace` are null for someone without a store."""

    full_name = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    is_email_verified = serializers.SerializerMethodField()
    pending_email = serializers.SerializerMethodField()
    workspace = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "full_name",
            "role",
            "is_email_verified",
            "pending_email",
            "workspace",
        )
        read_only_fields = fields

    def to_representation(self, instance):
        self._membership = WorkspaceMembership.objects.for_user(instance)
        return super().to_representation(instance)

    def get_full_name(self, user) -> str:
        profile = getattr(user, "profile", None)
        return (profile.full_name if profile else "") or user.username

    def get_role(self, user) -> str | None:
        return self._membership.role if self._membership else None

    def get_is_email_verified(self, user) -> bool:
        profile = getattr(user, "profile", None)
        return bool(profile and profile.is_email_verified)

    def get_pending_email(self, user) -> str | None:
        otp = EmailOTP.objects.pending_change(user).first()
        return otp.email if otp else None

    def get_workspace(self, user) -> dict | None:
        if self._membership is None:
            return None
        return StoreSummarySerializer(self._membership.workspace).data


class ProfileUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)

    def update(self, user, validated_data: dict):
        user.profile, _ = UserProfile.objects.update_or_create(user=user, defaults=validated_data)
        return user


class CurrentPasswordSerializer(serializers.Serializer):
    """Base for changes that need the password, because tills are shared."""

    current_password = PasswordField()

    def validate_current_password(self, value: str) -> str:
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Your current password is wrong.")
        return value


class EmailChangeSerializer(CurrentPasswordSerializer):
    email = NewEmailField()

    def save(self) -> EmailOTP:
        return EmailOTP.objects.issue(
            self.context["request"].user, self.validated_data["email"]
        )


class CodeSerializer(serializers.Serializer):
    otp = serializers.RegexField(
        r"^\d{6}\Z", error_messages={"invalid": "Enter the 6-digit code from the email."}
    )


class EmailConfirmSerializer(CodeSerializer):
    """Replace the user's email with the pending one."""

    def save(self) -> None:
        user = self.context["request"].user
        otp = EmailOTP.objects.pending_change(user).first()
        if otp is None:
            raise OTPError(EmailOTP.EXPIRED)
        otp.redeem(self.validated_data["otp"])
        # Someone may have registered the address while the code was pending.
        if User.objects.filter(email__iexact=otp.email).exclude(pk=user.pk).exists():
            raise OTPError("Another account already uses this email.")
        user.email = otp.email
        user.save(update_fields=["email"])


class PasswordChangeSerializer(CurrentPasswordSerializer):
    new_password = PasswordField()
    new_password_confirm = PasswordField()

    def validate(self, attrs: dict) -> dict:
        check_passwords_match(attrs, "new_password")
        check_new_password(attrs["new_password"], self.context["request"].user, "new_password")
        return attrs

    def save(self) -> None:
        user = self.context["request"].user
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password"])


# --- Sign-up, sign-in, and password reset ---


def create_user_with_profile(data: dict, *, is_email_verified: bool):
    try:
        with transaction.atomic():
            user = User.objects.create_user(data["username"], data["email"], data["password"])
    except IntegrityError as exc:
        # Someone took the username after it was validated, such as by a double submit.
        raise serializers.ValidationError(
            {"username": ["This username is already taken."]}
        ) from exc
    UserProfile.objects.create(
        user=user, full_name=data["full_name"], is_email_verified=is_email_verified
    )
    return user


class RegisterSerializer(serializers.Serializer):
    """Creates an unverified account. Its store is created once the email is verified.

    Signing up again with the same username and password corrects an unverified account, so a
    mistyped email doesn't leave anyone stuck.
    """

    unfinished_user = None

    full_name = serializers.CharField(max_length=150)
    username = NewUsernameField()
    email = NewEmailField()
    password = PasswordField()
    password_confirm = PasswordField()

    def to_internal_value(self, data) -> dict:
        self.unfinished_user = self._find_unfinished(data.get("username"), data.get("password"))
        return super().to_internal_value(data)

    @staticmethod
    def _find_unfinished(username, password):
        if not isinstance(username, str) or not isinstance(password, str):
            return None
        user = User.objects.filter(
            username__iexact=username.strip(),
            is_active=True,
            profile__is_email_verified=False,
            workspace_memberships__isnull=True,
        ).first()
        return user if user and user.check_password(password) else None

    def validate(self, attrs: dict) -> dict:
        check_passwords_match(attrs, "password")
        check_new_password(
            attrs["password"], User(username=attrs["username"], email=attrs["email"])
        )
        return attrs

    @transaction.atomic
    def create(self, validated_data: dict):
        user = self.unfinished_user
        if user is None:
            return create_user_with_profile(validated_data, is_email_verified=False)
        user.username = validated_data["username"]
        user.email = validated_data["email"]
        user.save(update_fields=["username", "email"])
        user.profile.full_name = validated_data["full_name"]
        user.profile.save(update_fields=["full_name"])
        return user


class VerifyAccountSerializer(CodeSerializer):
    """Confirm a new account's email and create its store."""

    # The same answer for unknown and verified emails, so it doesn't reveal who has an account.
    NOT_PENDING = (
        "This code is no longer valid. Request a new one, or sign in if you already verified "
        "this email."
    )

    email = serializers.EmailField(max_length=254)

    def save(self) -> None:
        email = self.validated_data["email"]
        otp = (
            EmailOTP.objects.select_related("user__profile")
            .filter(
                email__iexact=email,
                user__email__iexact=email,
                user__profile__is_email_verified=False,
                is_used=False,
            )
            .first()
        )
        if otp is None:
            raise OTPError(self.NOT_PENDING)
        otp.redeem(self.validated_data["otp"])

        user = otp.user
        with transaction.atomic():
            user.profile.is_email_verified = True
            user.profile.save(update_fields=["is_email_verified"])
            # Members already have a store; only a brand-new account gets one.
            if WorkspaceMembership.objects.for_user(user) is None:
                Workspace.objects.create_with_owner(user, f"{user.profile.full_name}'s Store")


class ResendCodeSerializer(serializers.Serializer):
    """Send a new code if the account is waiting for one. Returns None otherwise."""

    email = serializers.EmailField(max_length=254)

    def save(self) -> EmailOTP | None:
        user = User.objects.filter(
            email__iexact=self.validated_data["email"],
            is_active=True,
            profile__is_email_verified=False,
        ).first()
        return EmailOTP.objects.issue(user, user.email) if user else None


class ForgotPasswordSerializer(serializers.Serializer):
    """Email a reset link if the account exists."""

    email = serializers.EmailField(max_length=254)

    def save(self) -> None:
        user = User.objects.filter(
            email__iexact=self.validated_data["email"], is_active=True
        ).first()
        if user is None:
            return
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        send_account_email(
            user.email,
            "reset your password",
            f"Hello {user.username},\n\n"
            "Use this link to choose a new password:\n"
            f"{settings.FRONTEND_BASE_URL}/reset-password?uid={uid}&token={token}\n\n"
            f"It expires in {settings.PASSWORD_RESET_TIMEOUT // 60} minutes. "
            "If you didn't ask for it, you can ignore this email.",
        )


class PasswordResetSerializer(serializers.Serializer):
    """Changing the password also ends every session; see CHECK_REVOKE_TOKEN in settings."""

    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = PasswordField()
    new_password_confirm = PasswordField()

    def validate(self, attrs: dict) -> dict:
        check_passwords_match(attrs, "new_password")
        self.user = self._find_user(attrs["uid"])
        if self.user is None or not default_token_generator.check_token(
            self.user, attrs["token"]
        ):
            raise serializers.ValidationError(
                {"detail": "This link has expired or was already used. Request a new one."}
            )
        check_new_password(attrs["new_password"], self.user, "new_password")
        return attrs

    def save(self) -> None:
        self.user.set_password(self.validated_data["new_password"])
        self.user.save(update_fields=["password"])

    @staticmethod
    def _find_user(uid: str):
        try:
            pk = force_str(urlsafe_base64_decode(uid))
            return User.objects.filter(pk=pk, is_active=True).first()
        except (TypeError, ValueError, OverflowError):
            return None


class LoginSerializer(TokenObtainPairSerializer):
    """Sign in with a username or email. Responds with the tokens and the user."""

    default_error_messages = {"no_active_account": "Wrong username or password."}

    def validate(self, attrs: dict) -> dict:
        attrs[self.username_field] = self._find_username(attrs[self.username_field])
        tokens = super().validate(attrs)
        profile = getattr(self.user, "profile", None)
        if profile is not None and not profile.is_email_verified:
            # Safe to reveal: the password was correct.
            raise AuthenticationFailed(
                {
                    "detail": "Verify your email before signing in.",
                    "code": "email_not_verified",
                    "email": self.user.email,
                }
            )
        return {**tokens, "user": UserSerializer(self.user).data}

    @staticmethod
    def _find_username(identifier: str) -> str:
        """Usernames win. Unknown values are kept, so they fail like a wrong password."""
        for field in ("username", "username__iexact", "email__iexact"):
            matches = User.objects.filter(**{field: identifier})[:2]
            if len(matches) == 1:
                return matches[0].get_username()
        return identifier


class RefreshSerializer(TokenRefreshSerializer):
    """Also reject tokens of inactive users and tokens issued before a password change."""

    def validate(self, attrs: dict) -> dict:
        JWTAuthentication().get_user(self.token_class(attrs["refresh"]))
        return super().validate(attrs)


class LogoutSerializer(serializers.Serializer):
    """Holding the refresh token is enough to end its session."""

    refresh = serializers.CharField()

    def save(self) -> None:
        try:
            RefreshToken(self.validated_data["refresh"]).blacklist()
        except TokenError:
            pass  # Already expired or signed out.


# --- Store and team ---


class WorkspaceSerializer(serializers.ModelSerializer):
    owner_username = serializers.CharField(source="owner.username", read_only=True)

    class Meta:
        model = Workspace
        fields = ("id", "name", "description", "owner_username", "created_at", "updated_at")
        read_only_fields = ("id", "owner_username", "created_at", "updated_at")

    def create(self, validated_data: dict) -> Workspace:
        owner = self.context["request"].user
        if WorkspaceMembership.objects.for_user(owner) is not None:
            raise serializers.ValidationError({"detail": "You already belong to a store."})
        return Workspace.objects.create_with_owner(owner, **validated_data)


class MemberSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = WorkspaceMembership
        fields = ("id", "username", "email", "full_name", "role", "created_at")
        read_only_fields = fields

    def get_full_name(self, member: WorkspaceMembership) -> str:
        profile = getattr(member.user, "profile", None)
        return (profile.full_name if profile else "") or member.user.username


class MemberRoleSerializer(serializers.ModelSerializer):
    """Owner is missing from the choices on purpose: a store has exactly one."""

    role = serializers.ChoiceField(
        choices=[WorkspaceMembership.ROLE_MANAGER, WorkspaceMembership.ROLE_CASHIER]
    )

    class Meta:
        model = WorkspaceMembership
        fields = ("role",)

    def validate_role(self, role: str) -> str:
        actor = WorkspaceMembership.objects.for_user(self.context["request"].user)
        if actor.role == actor.ROLE_MANAGER and role != actor.ROLE_CASHIER:
            raise serializers.ValidationError("Managers can only manage cashiers.")
        return role

    def to_representation(self, member: WorkspaceMembership) -> dict:
        return MemberSerializer(member).data


class MemberCreateSerializer(MemberRoleSerializer):
    username = NewUsernameField()
    email = NewEmailField()
    full_name = serializers.CharField(max_length=150)
    password = PasswordField()

    class Meta(MemberRoleSerializer.Meta):
        fields = ("username", "email", "full_name", "password", "role")

    def validate(self, attrs: dict) -> dict:
        check_new_password(
            attrs["password"], User(username=attrs["username"], email=attrs["email"])
        )
        return attrs

    @transaction.atomic
    def create(self, validated_data: dict) -> WorkspaceMembership:
        # The owner or manager vouches for the address, so members can sign in right away.
        user = create_user_with_profile(validated_data, is_email_verified=True)
        return WorkspaceMembership.objects.create(
            workspace=validated_data["workspace"], user=user, role=validated_data["role"]
        )
