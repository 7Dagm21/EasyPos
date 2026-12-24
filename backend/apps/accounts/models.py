"""Database models for EasyPOS user accounts, email codes, stores, and roles."""

import secrets
import smtplib
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.core.mail import send_mail
from django.db import models, transaction
from django.utils import timezone
from rest_framework import status
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from apps.accounts.exceptions import EmailDeliveryError, OTPError


def send_account_email(to: str, subject: str, body: str) -> None:
    try:
        send_mail(
            subject=f"EasyPOS: {subject}",
            message=f"{body}\n\nEasyPOS",
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[to],
        )
    except (smtplib.SMTPException, OSError) as exc:
        raise EmailDeliveryError from exc


class UserProfile(models.Model):
    """Display name and email status. The role belongs to WorkspaceMembership."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    full_name = models.CharField(max_length=150, blank=True)
    is_email_verified = models.BooleanField(default=False)

    def __str__(self) -> str:
        return self.full_name or self.user.username


class EmailOTPManager(models.Manager):
    def pending_change(self, user):
        """Codes for a new address the user hasn't confirmed yet."""
        return self.filter(user=user, is_used=False).exclude(email__iexact=user.email)

    @transaction.atomic
    def issue(self, user, email: str) -> "EmailOTP":
        """Email a new code to the address and cancel the user's earlier ones."""
        now = timezone.now()
        # Lock the user so two requests at once can't both pass the cooldown.
        get_user_model().objects.select_for_update().get(pk=user.pk)
        latest = self.filter(user=user, email__iexact=email).first()
        if latest is not None:
            wait = settings.OTP_RESEND_COOLDOWN_SECONDS - (now - latest.created_at).total_seconds()
            if wait > 0:
                seconds = int(wait) + 1
                raise OTPError(
                    f"Please wait {seconds} seconds before requesting a new code.",
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    retry_after=seconds,
                )

        self.filter(user=user, is_used=False).update(is_used=True)
        code = f"{secrets.randbelow(1_000_000):06d}"
        otp = self.create(
            user=user,
            email=email,
            code_hash=make_password(code),
            expires_at=now + timedelta(minutes=settings.OTP_EXPIRY_MINUTES),
        )
        otp.plain_code = code
        # A delivery failure rolls this back, so the user can retry without waiting.
        send_account_email(
            email,
            "your verification code",
            f"Hello {user.username},\n\n"
            f"Your verification code is: {code}\n\n"
            f"It expires in {settings.OTP_EXPIRY_MINUTES} minutes. "
            "If you didn't ask for it, you can ignore this email.",
        )
        return otp


class EmailOTP(models.Model):
    """A hashed 6-digit code sent to confirm an email address.

    `email` is the address it was sent to: the user's own for a new account, or the new one for
    an email change. A new address replaces the old one only once its code is confirmed, so a
    typo never locks anyone out.
    """

    EXPIRED = "This code is no longer valid. Request a new one."
    LOCKED = "Too many wrong codes. Request a new one."

    # In memory only, right after issue(); the database stores the hash.
    plain_code: str | None = None

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="email_otps",
    )
    email = models.EmailField(max_length=254)
    code_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = EmailOTPManager()

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"OTP({self.email}, used={self.is_used})"

    def redeem(self, code: str) -> None:
        """Use the code up, or count a wrong attempt and raise OTPError."""
        # The error is raised after the commit. Raising inside the transaction would undo the
        # attempt count and allow unlimited guesses.
        with transaction.atomic():
            error = EmailOTP.objects.select_for_update().get(pk=self.pk)._use(code)
        if error is not None:
            raise error

    def _use(self, code: str) -> OTPError | None:
        if self.is_used or timezone.now() > self.expires_at:
            return OTPError(self.EXPIRED)
        if self.attempts < settings.OTP_MAX_ATTEMPTS:
            if check_password(code, self.code_hash):
                self.is_used = True
                self.save(update_fields=["is_used"])
                return None
            self.attempts += 1
            self.save(update_fields=["attempts"])
        remaining = settings.OTP_MAX_ATTEMPTS - self.attempts
        if remaining <= 0:
            return OTPError(self.LOCKED, status_code=status.HTTP_429_TOO_MANY_REQUESTS)
        return OTPError(f"That code is wrong. Attempts left: {remaining}.")

    def dev_payload(self) -> dict:
        """The plain code for local development, or nothing when it must stay secret."""
        if (
            settings.OTP_SHOW_IN_RESPONSE
            and settings.DEBUG
            and settings.EMAIL_BACKEND == "django.core.mail.backends.console.EmailBackend"
        ):
            return {"dev_otp": self.plain_code}
        return {}


class WorkspaceManager(models.Manager):
    @transaction.atomic
    def create_with_owner(self, owner, name: str, description: str = "") -> "Workspace":
        """Create a store with its owner as the first member."""
        store = self.create(owner=owner, name=name[:150], description=description)
        store.memberships.create(user=owner, role=WorkspaceMembership.ROLE_OWNER)
        return store


class Workspace(models.Model):
    """Private store/workspace owned by an individual EasyPOS user."""

    owner = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="workspace",
    )
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = WorkspaceManager()

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.name} ({self.owner.username})"


class WorkspaceMembershipManager(models.Manager):
    def for_user(self, user) -> "WorkspaceMembership | None":
        """The user's membership, or None when they don't belong to a store."""
        membership = self.select_related("workspace").filter(user=user).first()
        if membership is not None:
            return membership
        owned = Workspace.objects.filter(owner=user).first()
        if owned is None:
            return None
        # Every owner is a member; repair stores created without the membership row.
        return self.get_or_create(
            workspace=owned, user=user, defaults={"role": WorkspaceMembership.ROLE_OWNER}
        )[0]


class WorkspaceMembership(models.Model):
    """Associates a user with a workspace and a workspace-scoped RBAC role."""

    ROLE_OWNER = "owner"
    ROLE_MANAGER = "manager"
    ROLE_CASHIER = "cashier"
    ROLE_CHOICES = [
        (ROLE_OWNER, "Owner"),
        (ROLE_MANAGER, "Manager"),
        (ROLE_CASHIER, "Cashier"),
    ]

    workspace = models.ForeignKey(
        Workspace,
        on_delete=models.CASCADE,
        related_name="memberships",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="workspace_memberships",
    )
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_CASHIER)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = WorkspaceMembershipManager()

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["workspace", "user"],
                name="unique_workspace_member",
            )
        ]

    def __str__(self) -> str:
        return f"{self.user.username} -> {self.workspace.name} ({self.role})"

    @transaction.atomic
    def remove(self) -> None:
        """Take the user out of the store and end their sessions."""
        tokens = OutstandingToken.objects.filter(
            user_id=self.user_id, expires_at__gt=timezone.now()
        )
        BlacklistedToken.objects.bulk_create(
            [BlacklistedToken(token=token) for token in tokens], ignore_conflicts=True
        )
        self.delete()
