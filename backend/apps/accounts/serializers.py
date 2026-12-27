"""Serializers for accounts, sign-in, and store membership."""

import re
from typing import Any, cast

from django.conf import settings
from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import update_last_login
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import RegexValidator
from django.db import IntegrityError, transaction
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import serializers, status
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
    TokenObtainSerializer,
    TokenRefreshSerializer,
)
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.exceptions import OTPError
from apps.accounts.models import (
    EmailOTP,
    NewsletterSubscriber,
    PhoneOTP,
    UserProfile,
    Workspace,
    WorkspaceMembership,
    can_send_sms,
    send_account_email,
)
from apps.accounts.permissions import get_user_membership
from apps.uploads.models import UploadedImage
from apps.uploads.serializers import ImageField

User = get_user_model()


# --- Shared fields and rules ---


def other_users(field: serializers.Field):
    """Users whose details are taken: everyone but the owner of the member or profile being edited."""
    user_id = getattr(field.root.instance, "user_id", None)
    return User.objects.all() if user_id is None else User.objects.exclude(pk=user_id)


class NewUsernameField(serializers.CharField):
    """A username nobody uses yet. It can't look like an email or a phone number."""

    def __init__(self, **kwargs):
        super().__init__(max_length=150, **kwargs)
        self.validators.append(
            RegexValidator(
                r"^[\w.-]+\Z", "Use only letters, numbers, dots, dashes, and underscores."
            )
        )

    def run_validation(self, data=serializers.empty):
        value = super().run_validation(data)
        if value.isdigit():
            raise serializers.ValidationError("Use at least one letter.")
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


class PhoneField(serializers.CharField):
    """A phone number, stored like +251911223344. It can be blank."""

    def __init__(self, **kwargs):
        super().__init__(allow_blank=True, max_length=30, **kwargs)

    def run_validation(self, data=serializers.empty):
        value = normalize_phone(super().run_validation(data))
        if value and not re.fullmatch(r"\+[1-9]\d{7,14}", value):
            raise serializers.ValidationError("Enter a phone number, such as 0911223344.")
        return value


class NewPhoneField(PhoneField):
    """A phone number no other account uses. Blank means none."""

    def run_validation(self, data=serializers.empty):
        value = super().run_validation(data)
        if not value:
            return None
        if other_users(self).filter(profile__phone=value).exists():
            raise serializers.ValidationError("Another account already uses this phone number.")
        return value


def normalize_phone(value: str) -> str:
    """Accept 0911 22 33 44 and 251911223344 as well as +251911223344."""
    digits = re.sub(r"[\s().-]", "", value)
    if re.fullmatch(r"0[79]\d{8}", digits):
        return f"+251{digits[1:]}"
    return f"+{digits}" if re.fullmatch(r"251\d{9}", digits) else digits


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
    photo = ImageField(source="profile.photo", default=None)
    phone = serializers.CharField(source="profile.phone", default=None, read_only=True)
    otp_enabled = serializers.BooleanField(
        source="profile.otp_enabled", default=False, read_only=True
    )
    otp_available = serializers.SerializerMethodField()
    login_methods = serializers.SerializerMethodField()
    workspace = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "full_name",
            "photo",
            "role",
            "is_email_verified",
            "pending_email",
            "phone",
            "otp_enabled",
            "otp_available",
            "login_methods",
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

    def get_otp_available(self, user) -> bool:
        """False when this server has no way to send text messages."""
        return can_send_sms()

    def get_login_methods(self, user) -> dict[str, bool]:
        profile = getattr(user, "profile", None) or UserProfile()
        return LoginMethodsSerializer(profile).data

    def get_workspace(self, user) -> dict | None:
        if self._membership is None:
            return None
        return StoreSummarySerializer(self._membership.workspace).data


class ProfileUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    photo_id = serializers.PrimaryKeyRelatedField(
        source="photo",
        queryset=UploadedImage.objects.all(),
        allow_null=True,
        required=False,
        help_text="From `/api/uploads/`. Leave out to keep the photo, or send null to remove it.",
    )

    def validate_photo_id(self, value: UploadedImage | None) -> UploadedImage | None:
        own = UploadedImage.objects.for_profile(self.context["request"].user)
        if value and not own.filter(pk=value.pk).exists():
            raise serializers.ValidationError("Upload this picture again.")
        return value

    @transaction.atomic
    def update(self, user, validated_data: dict):
        changes = {"photo": validated_data.pop("photo")} if "photo" in validated_data else {}
        user.profile, _ = UserProfile.objects.update_or_create(user=user, defaults=validated_data)
        if changes:
            user.profile.set_photo(changes["photo"])
        return user


class LoginMethodsSerializer(serializers.ModelSerializer):
    """What the user may type to sign in."""

    SOURCES = ("login_with_username", "login_with_email", "login_with_phone")

    username = serializers.BooleanField(source="login_with_username", required=False)
    email = serializers.BooleanField(source="login_with_email", required=False)
    phone = serializers.BooleanField(source="login_with_phone", required=False)

    class Meta:
        model = UserProfile
        fields = ("username", "email", "phone")

    def validate(self, attrs: dict) -> dict:
        profile = cast(UserProfile, self.instance)
        enabled = {name: attrs.get(name, getattr(profile, name)) for name in self.SOURCES}
        if not (
            enabled["login_with_username"]
            or profile.user.email
            or (enabled["login_with_phone"] and profile.phone)
        ):
            raise serializers.ValidationError(
                {"detail": "Keep at least one way to sign in that you can use."}
            )
        return attrs


class CurrentPasswordSerializer(serializers.Serializer):
    """Base for changes that need the password, because tills are shared."""

    current_password = PasswordField()

    def validate_current_password(self, value: str) -> str:
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Your current password is wrong.")
        return value


class EmailChangeSerializer(CurrentPasswordSerializer):
    email = NewEmailField()

    def save(self, **kwargs) -> EmailOTP:
        return EmailOTP.objects.issue(
            self.context["request"].user, self.validated_data["email"]
        )


class CodeSerializer(serializers.Serializer):
    otp = serializers.RegexField(
        r"^\d{6}\Z", error_messages={"invalid": "Enter the 6-digit code."}
    )


class EmailConfirmSerializer(CodeSerializer):
    """Replace the user's email with the pending one."""

    def save(self, **kwargs) -> None:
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
        UserProfile.objects.update_or_create(user=user, defaults={"is_email_verified": True})
        WorkspaceMembership.objects.record_own(user, "Changed their email")


class PhoneSerializer(CurrentPasswordSerializer):
    phone = NewPhoneField()

    def validate_phone(self, phone: str | None) -> str | None:
        profile = own_profile(self.context["request"].user)
        only_phone = not profile.login_with_username and not profile.user.email
        if phone is None and only_phone:
            raise serializers.ValidationError(
                "You sign in with your phone. Turn on another way to sign in first."
            )
        return phone

    def save(self, **kwargs) -> None:
        user = self.context["request"].user
        profile = own_profile(user)
        if profile.phone != self.validated_data["phone"]:
            save_phone(profile, self.validated_data["phone"])
            WorkspaceMembership.objects.record_own(user, "Changed their phone number")


def own_profile(user) -> UserProfile:
    return UserProfile.objects.get_or_create(user=user)[0]


def save_phone(profile: UserProfile, phone: str | None) -> None:
    try:
        with transaction.atomic():
            profile.set_phone(phone)
    except IntegrityError as exc:
        # Someone took the number after it was validated.
        raise serializers.ValidationError(
            {"phone": ["Another account already uses this phone number."]}
        ) from exc


class OTPStartSerializer(CurrentPasswordSerializer):
    """Send the code that turns sign-in codes on, which proves the phone receives them."""

    def validate(self, attrs: dict) -> dict:
        self.phone = own_profile(self.context["request"].user).phone
        if not self.phone:
            raise serializers.ValidationError({"detail": "Add your phone number first."})
        if not can_send_sms():
            raise serializers.ValidationError(
                {"detail": "Text messages aren't set up on this server yet."}
            )
        return attrs

    def save(self, **kwargs) -> PhoneOTP:
        return PhoneOTP.objects.issue(self.context["request"].user, cast(str, self.phone))


class OTPConfirmSerializer(CodeSerializer):
    def save(self, **kwargs) -> None:
        user = self.context["request"].user
        profile = own_profile(user)
        code = PhoneOTP.objects.filter(user=user, phone=profile.phone, is_used=False).first()
        if code is None:
            raise OTPError(PhoneOTP.EXPIRED)
        code.redeem(self.validated_data["otp"])
        UserProfile.objects.filter(pk=profile.pk).update(otp_enabled=True)
        WorkspaceMembership.objects.record_own(user, "Turned on sign-in codes")


class OTPDisableSerializer(CurrentPasswordSerializer):
    def save(self, **kwargs) -> None:
        user = self.context["request"].user
        if UserProfile.objects.filter(user=user, otp_enabled=True).update(otp_enabled=False):
            WorkspaceMembership.objects.record_own(user, "Turned off sign-in codes")


class PasswordChangeSerializer(CurrentPasswordSerializer):
    new_password = PasswordField()
    new_password_confirm = PasswordField()

    def validate(self, attrs: dict) -> dict:
        check_passwords_match(attrs, "new_password")
        check_new_password(attrs["new_password"], self.context["request"].user, "new_password")
        return attrs

    def save(self, **kwargs) -> None:
        user = self.context["request"].user
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password"])
        WorkspaceMembership.objects.record_own(user, "Changed their password")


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
    profile = UserProfile.objects.create(
        user=user, full_name=data["full_name"], is_email_verified=is_email_verified
    )
    if data.get("phone"):
        save_phone(profile, data["phone"])
    return user


class RegisterSerializer(serializers.Serializer):
    """Creates an account that owns a new store."""

    full_name = serializers.CharField(max_length=150)
    username = NewUsernameField()
    email = NewEmailField()
    password = PasswordField()
    password_confirm = PasswordField()

    def validate(self, attrs: dict) -> dict:
        check_passwords_match(attrs, "password")
        check_new_password(
            attrs["password"], User(username=attrs["username"], email=attrs["email"])
        )
        return attrs

    @transaction.atomic
    def create(self, validated_data: dict):
        user = create_user_with_profile(validated_data, is_email_verified=False)
        Workspace.objects.create_with_owner(user, f"{user.profile.full_name}'s Store")
        return user


class ForgotPasswordSerializer(serializers.Serializer):
    """Email a reset link if the account exists."""

    email = serializers.EmailField(max_length=254)

    def save(self, **kwargs) -> None:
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


class NewsletterSerializer(serializers.Serializer):
    """Subscribing twice is fine and changes nothing."""

    email = serializers.EmailField(max_length=254)

    def save(self, **kwargs) -> None:
        NewsletterSubscriber.objects.get_or_create(email=self.validated_data["email"].lower())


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

    def save(self, **kwargs) -> None:
        self.user.set_password(self.validated_data["new_password"])
        self.user.save(update_fields=["password"])
        WorkspaceMembership.objects.record_own(self.user, "Reset their password by email")

    @staticmethod
    def _find_user(uid: str):
        try:
            pk = force_str(urlsafe_base64_decode(uid))
            return User.objects.filter(pk=pk, is_active=True).first()
        except (TypeError, ValueError, OverflowError):
            return None


def new_tokens(user) -> dict[str, str]:
    refresh = cast(RefreshToken, RefreshToken.for_user(user))
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


def sign_in(user) -> dict:
    """The response that starts a session: tokens and the user."""
    tokens = new_tokens(user)
    update_last_login(User, user)
    WorkspaceMembership.objects.record_own(user, "Signed in")
    return {**tokens, "user": UserSerializer(user).data}


class LoginSerializer(TokenObtainPairSerializer):
    """Sign in with an email, which always works and is all the sign-in page offers.

    A username or phone number also works through the API, unless the user turned it off.
    Responds with the tokens and the user, or with a challenge when a code is needed too.
    """

    default_error_messages = {"no_active_account": "Wrong email or password."}

    def validate(self, attrs: dict) -> dict:
        attrs[self.username_field] = self._find_username(attrs[self.username_field])
        try:
            # Checks the password only. The pair serializer would create tokens too early.
            TokenObtainSerializer.validate(self, attrs)
        except AuthenticationFailed:
            self._explain_deactivation(attrs)
            raise
        profile = getattr(self.user, "profile", None)
        if profile is not None and profile.otp_enabled:
            return LoginChallengeSerializer.start(self.user)
        return sign_in(self.user)

    def _explain_deactivation(self, attrs: dict) -> None:
        """Say why a deactivated person can't sign in, but only if their password is correct."""
        user = User.objects.filter(
            username=attrs[self.username_field], is_active=False
        ).first()
        if user is not None and user.check_password(attrs["password"]):
            raise AuthenticationFailed(
                "Your account is deactivated. Ask your store's owner or manager.",
                code="account_deactivated",
            )

    @staticmethod
    def _find_username(identifier: str) -> str:
        """Usernames win. Returns "" for no match, which fails like a wrong password."""
        lookups = (
            ("username", identifier, "username"),
            ("username__iexact", identifier, "username"),
            ("email__iexact", identifier, "email"),
            ("profile__phone", normalize_phone(identifier), "phone"),
        )
        for lookup, value, method in lookups:
            matches = User.objects.filter(**{lookup: value})
            if method != "email":
                matches = matches.exclude(**{f"profile__login_with_{method}": False})
            matches = matches[:2]
            if len(matches) == 1:
                return matches[0].get_username()
        return ""


class LoginChallengeSerializer(serializers.Serializer):
    """Proof that the password was correct, held by the browser until the code arrives."""

    SALT = "easypos.login-otp"
    MAX_AGE_SECONDS = 15 * 60
    EXPIRED = "Your sign-in expired. Enter your password again."

    challenge = serializers.CharField()

    @classmethod
    def start(cls, user) -> dict:
        code = PhoneOTP.objects.issue_for_sign_in(user)
        # The hash changes with the password, which cancels challenges made before.
        proof = {"user": user.pk, "hash": user.get_session_auth_hash()}
        return {
            "challenge": signing.dumps(proof, salt=cls.SALT),
            "phone_ending": user.profile.phone[-2:],
            **code.dev_payload(),
        }

    def validate_challenge(self, value: str) -> str:
        try:
            proof = signing.loads(value, salt=self.SALT, max_age=self.MAX_AGE_SECONDS)
        except signing.BadSignature:
            proof = {}
        user = User.objects.filter(
            pk=proof.get("user", 0), is_active=True, profile__otp_enabled=True
        ).first()
        if user is None or user.get_session_auth_hash() != proof["hash"]:
            raise OTPError(self.EXPIRED, status_code=status.HTTP_401_UNAUTHORIZED)
        self.user = user
        return value


class LoginResendSerializer(LoginChallengeSerializer):
    def save(self, **kwargs) -> PhoneOTP:
        return PhoneOTP.objects.issue(self.user, cast(str, self.user.profile.phone))


class LoginCodeSerializer(LoginChallengeSerializer, CodeSerializer):
    def save(self, **kwargs) -> dict:
        code = PhoneOTP.objects.usable(self.user)
        if code is None:
            raise OTPError(PhoneOTP.EXPIRED)
        code.redeem(self.validated_data["otp"])
        return sign_in(self.user)


class RefreshSerializer(TokenRefreshSerializer):
    """Also reject tokens of inactive users and tokens issued before a password change."""

    def validate(self, attrs: dict) -> dict:
        JWTAuthentication().get_user(self.token_class(attrs["refresh"]))
        return super().validate(attrs)


class LogoutSerializer(serializers.Serializer):
    """Holding the refresh token is enough to end its session."""

    refresh = serializers.CharField()

    def save(self, **kwargs) -> None:
        try:
            RefreshToken(self.validated_data["refresh"]).blacklist()
        except TokenError:
            pass  # Already expired or signed out.


# --- Store and team ---


def open_workspace(user, store: Workspace) -> None:
    user.profile, _ = UserProfile.objects.update_or_create(
        user=user, defaults={"active_workspace": store}
    )


class WorkspaceSerializer(serializers.ModelSerializer):
    """A store the user belongs to, seen through their membership in it."""

    id = serializers.IntegerField(source="workspace.id", read_only=True)
    name = serializers.CharField(source="workspace.name", max_length=150)
    description = serializers.CharField(
        source="workspace.description", required=False, allow_blank=True
    )
    phone = PhoneField(source="workspace.phone", required=False)
    email = serializers.EmailField(source="workspace.email", required=False, allow_blank=True)
    address = serializers.CharField(
        source="workspace.address", required=False, allow_blank=True, max_length=255
    )
    owner_name = serializers.SerializerMethodField()
    member_count = serializers.IntegerField(source="workspace.memberships.count", read_only=True)
    is_open = serializers.SerializerMethodField()
    created_at = serializers.DateTimeField(source="workspace.created_at", read_only=True)

    class Meta:
        model = WorkspaceMembership
        fields = (
            "id",
            "name",
            "description",
            "phone",
            "email",
            "address",
            "owner_name",
            "role",
            "member_count",
            "is_open",
            "created_at",
        )
        read_only_fields = ("role",)

    def get_owner_name(self, membership: WorkspaceMembership) -> str:
        owner = membership.workspace.owner
        profile = getattr(owner, "profile", None)
        return (profile.full_name if profile else "") or owner.username

    def get_is_open(self, membership: WorkspaceMembership) -> bool:
        return membership.workspace_id == self.context["open_id"]

    def validate_name(self, name: str) -> str:
        # Only owners get here with an existing store, so these are always the user's own.
        others = self.context["request"].user.owned_workspaces.filter(name__iexact=name)
        if self.instance is not None:
            others = others.exclude(pk=cast(WorkspaceMembership, self.instance).workspace_id)
        if others.exists():
            raise serializers.ValidationError("You already have a store with this name.")
        return name

    def create(self, validated_data: dict) -> WorkspaceMembership:
        """Creates a store owned by the user, and opens it."""
        owner = self.context["request"].user
        store = Workspace.objects.create_with_owner(owner, **validated_data["workspace"])
        open_workspace(owner, store)
        return store.memberships.get(user=owner)

    def update(self, instance: WorkspaceMembership, validated_data: dict) -> WorkspaceMembership:
        for field, value in validated_data.get("workspace", {}).items():
            setattr(instance.workspace, field, value)
        instance.workspace.save()
        return instance


class OverviewPeriodSerializer(serializers.Serializer):
    days = serializers.ChoiceField(choices=[1, 7, 30], default=1)


class StoreTotalsSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    member_count = serializers.IntegerField()
    sales_count = serializers.IntegerField()
    revenue = serializers.FloatField()


class StoreDailySalesSerializer(serializers.Serializer):
    date = serializers.DateField()
    revenue = serializers.FloatField()


class OverviewSerializer(serializers.Serializer):
    workspace_count = serializers.IntegerField()
    member_count = serializers.IntegerField()
    active_member_count = serializers.IntegerField()
    sales_count = serializers.IntegerField()
    revenue = serializers.FloatField()
    daily_sales = StoreDailySalesSerializer(
        many=True, help_text="Each day of the period, and at least the last 7 days."
    )
    stores = StoreTotalsSerializer(many=True)


class MemberSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.SerializerMethodField()
    photo = ImageField(source="user.profile.photo", default=None)
    phone = serializers.CharField(source="user.profile.phone", default=None, read_only=True)
    otp_enabled = serializers.BooleanField(
        source="user.profile.otp_enabled", default=False, read_only=True
    )
    is_shared = serializers.BooleanField(read_only=True)
    last_login = serializers.DateTimeField(source="user.last_login", read_only=True)

    class Meta:
        model = WorkspaceMembership
        fields = (
            "id",
            "username",
            "email",
            "full_name",
            "photo",
            "phone",
            "otp_enabled",
            "role",
            "is_active",
            "is_shared",
            "last_login",
            "created_at",
        )
        read_only_fields = fields

    def get_full_name(self, member: WorkspaceMembership) -> str:
        profile = getattr(member.user, "profile", None)
        return (profile.full_name if profile else "") or member.user.username


class MemberHistorySerializer(serializers.ModelSerializer):
    message = serializers.CharField(source="change_message", read_only=True)
    actor = serializers.SerializerMethodField()
    created_at = serializers.DateTimeField(source="action_time", read_only=True)

    class Meta:
        model = LogEntry
        fields = ("id", "message", "actor", "created_at")

    def get_actor(self, entry: LogEntry) -> dict[str, str]:
        user: Any = entry.user
        profile = getattr(user, "profile", None)
        username = user.username
        return {
            "username": username,
            "full_name": (profile.full_name if profile else "") or username,
        }


class MemberRoleSerializer(serializers.ModelSerializer):
    """Owner is missing from the choices on purpose: a store has exactly one."""

    role = serializers.ChoiceField(
        choices=[WorkspaceMembership.ROLE_MANAGER, WorkspaceMembership.ROLE_CASHIER]
    )

    class Meta:
        model = WorkspaceMembership
        fields: tuple[str, ...] = ("role",)

    def validate_role(self, role: str) -> str:
        actor = get_user_membership(self.context["request"].user)
        if actor.role == actor.ROLE_MANAGER and role != actor.ROLE_CASHIER:
            raise serializers.ValidationError("Managers can only manage cashiers.")
        return role

    def to_representation(self, member: WorkspaceMembership) -> dict:
        return MemberSerializer(member).data


class MemberUpdateSerializer(MemberRoleSerializer):
    """Every field is optional; the view saves only what was sent."""

    full_name = serializers.CharField(max_length=150)
    email = NewEmailField()
    phone = NewPhoneField()

    class Meta(MemberRoleSerializer.Meta):
        fields = ("role", "full_name", "email", "phone")

    def validate(self, attrs: dict) -> dict:
        member = cast(WorkspaceMembership, self.instance)
        if member.is_shared and attrs.keys() - {"role"}:
            raise PermissionDenied(
                "They also belong to another store, so only they can change their details."
            )
        return attrs

    @transaction.atomic
    def update(self, member: WorkspaceMembership, validated_data: dict) -> WorkspaceMembership:
        actor, user = self.context["request"].user, member.user
        profile = own_profile(user)
        changes = {**validated_data}
        old_role, role = member.role, changes.pop("role", member.role)
        if role != old_role:
            member.role = role
            member.save(update_fields=["role"])
            member.record(actor, f"Role changed from {old_role} to {role}")

        old = {"full_name": profile.full_name, "email": user.email, "phone": profile.phone}
        changes = {name: value for name, value in changes.items() if value != old[name]}
        if "full_name" in changes:
            profile.full_name = changes["full_name"]
            profile.save(update_fields=["full_name"])
        if "email" in changes:
            EmailOTP.objects.pending_change(user).update(is_used=True)
            user.email = changes["email"]
            user.save(update_fields=["email"])
        if "phone" in changes:
            save_phone(profile, changes["phone"])
        if changes:
            labels = {"full_name": "name", "email": "email", "phone": "phone number"}
            member.record(actor, f"Changed their {', '.join(labels[name] for name in changes)}")
        user.profile = profile
        return member


class MemberCreateSerializer(MemberRoleSerializer):
    username = NewUsernameField()
    email = NewEmailField()
    full_name = serializers.CharField(max_length=150)
    phone = NewPhoneField(required=False)
    password = PasswordField()

    class Meta(MemberRoleSerializer.Meta):
        fields = ("username", "email", "full_name", "phone", "password", "role")

    def validate(self, attrs: dict) -> dict:
        check_new_password(
            attrs["password"], User(username=attrs["username"], email=attrs["email"])
        )
        return attrs

    @transaction.atomic
    def create(self, validated_data: dict) -> WorkspaceMembership:
        # The owner or manager vouches for the address, so members can sign in right away.
        user = create_user_with_profile(validated_data, is_email_verified=True)
        member = WorkspaceMembership.objects.create(
            workspace=validated_data["workspace"], user=user, role=validated_data["role"]
        )
        member.record_added(self.context["request"].user)
        return member
