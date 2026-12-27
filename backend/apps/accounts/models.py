"""Database models for EasyPOS user accounts, email codes, stores, and roles."""

import json
import secrets
import smtplib
import urllib.request
from datetime import timedelta
from decimal import Decimal
from typing import TypeVar

from django.conf import settings
from django.contrib.admin.models import ADDITION, CHANGE, DELETION, LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.contenttypes.models import ContentType
from django.core.mail import send_mail
from django.db import models, transaction
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import status
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from apps.accounts.exceptions import EmailDeliveryError, OTPError, SMSDeliveryError
from apps.uploads.models import UploadedImage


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


def can_send_sms() -> bool:
    return bool(settings.SMS_GATEWAY_URL) or settings.DEBUG


def send_account_sms(to: str, body: str) -> None:
    """POST the message to the SMS gateway. Without one, local development prints it instead."""
    if not settings.SMS_GATEWAY_URL:
        if not settings.DEBUG:
            raise SMSDeliveryError
        print(f"SMS to {to}: {body}", flush=True)
        return
    request = urllib.request.Request(
        settings.SMS_GATEWAY_URL,
        data=json.dumps({"to": to, "message": body}).encode(),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {settings.SMS_GATEWAY_TOKEN}",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=10):
            pass
    except OSError as exc:  # Includes HTTP errors and timeouts.
        raise SMSDeliveryError from exc


class UserProfile(models.Model):
    """Name, phone, and sign-in choices. The role belongs to WorkspaceMembership."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    full_name = models.CharField(max_length=150, blank=True)
    photo = models.ForeignKey(
        UploadedImage, on_delete=models.SET_NULL, related_name="profiles", null=True, blank=True
    )
    is_email_verified = models.BooleanField(default=False)
    phone = models.CharField(
        max_length=16, null=True, blank=True, unique=True, help_text="Such as +251911223344."
    )
    otp_enabled = models.BooleanField(
        default=False, help_text="Ask for a code sent to the phone after the password."
    )
    login_with_username = models.BooleanField(default=True)
    login_with_email = models.BooleanField(default=True)
    login_with_phone = models.BooleanField(default=True)
    active_workspace = models.ForeignKey(
        "Workspace",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        help_text="The store that is open, for people who belong to several.",
    )

    def __str__(self) -> str:
        return self.full_name or self.user.username

    @transaction.atomic
    def set_photo(self, photo: UploadedImage | None) -> None:
        """Replace the photo, or remove it with None."""
        previous_id = self.photo_id
        self.photo = photo
        self.save(update_fields=["photo"])
        if previous_id and previous_id != self.photo_id:
            UploadedImage.objects.delete_unused([previous_id])

    def set_phone(self, phone: str | None) -> None:
        """Codes were confirmed for the old number, so a new one turns them off."""
        if phone != self.phone:
            self.phone = phone
            self.otp_enabled = False
            self.save(update_fields=["phone", "otp_enabled"])


CodeT = TypeVar("CodeT", bound="OneTimeCode")


class OneTimeCodeManager(models.Manager[CodeT]):
    def _cooldown_codes(self, user, address: str) -> models.QuerySet[CodeT]:
        """Codes that make the user wait before another is sent to the same address."""
        return self.filter(user=user, **{f"{self.model.ADDRESS_FIELD}__iexact": address})

    @transaction.atomic
    def issue(self, user, address: str) -> CodeT:
        """Send a new code to the address and cancel the user's earlier ones."""
        now = timezone.now()
        # Lock the user so two requests at once can't both pass the cooldown.
        get_user_model().objects.select_for_update().get(pk=user.pk)
        latest = self._cooldown_codes(user, address).first()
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
            code_hash=make_password(code),
            expires_at=now + timedelta(minutes=settings.OTP_EXPIRY_MINUTES),
            **{self.model.ADDRESS_FIELD: address},
        )
        otp.plain_code = code
        # A delivery failure rolls this back, so the user can retry without waiting.
        otp.deliver()
        return otp


class OneTimeCode(models.Model):
    """A hashed 6-digit code that proves someone can read messages sent to an address."""

    EXPIRED = "This code is no longer valid. Request a new one."
    LOCKED = "Too many wrong codes. Request a new one."
    ADDRESS_FIELD: str

    # In memory only, right after issue(); the database stores the hash.
    plain_code: str | None = None

    code_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"OTP({getattr(self, self.ADDRESS_FIELD)}, used={self.is_used})"

    def deliver(self) -> None:
        raise NotImplementedError

    def is_really_delivered(self) -> bool:
        """False when messages are only printed, as in local development."""
        raise NotImplementedError

    def redeem(self, code: str) -> None:
        """Use the code up, or count a wrong attempt and raise OTPError."""
        # The error is raised after the commit. Raising inside the transaction would undo the
        # attempt count and allow unlimited guesses.
        with transaction.atomic():
            error = type(self)._default_manager.select_for_update().get(pk=self.pk)._use(code)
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
        if settings.OTP_SHOW_IN_RESPONSE and settings.DEBUG and not self.is_really_delivered():
            return {"dev_otp": self.plain_code}
        return {}


class EmailOTPManager(OneTimeCodeManager["EmailOTP"]):
    def pending_change(self, user):
        """Codes for a new address the user hasn't confirmed yet."""
        return self.filter(user=user, is_used=False).exclude(email__iexact=user.email)


class EmailOTP(OneTimeCode):
    """Confirms a new email address.

    The new address replaces the old one only once its code is confirmed, so a typo never locks
    anyone out.
    """

    ADDRESS_FIELD = "email"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="email_otps",
    )
    email = models.EmailField(max_length=254)

    objects = EmailOTPManager()

    def deliver(self) -> None:
        send_account_email(
            self.email,
            "your verification code",
            f"Hello {self.user.username},\n\n"
            f"Your verification code is: {self.plain_code}\n\n"
            f"It expires in {settings.OTP_EXPIRY_MINUTES} minutes. "
            "If you didn't ask for it, you can ignore this email.",
        )

    def is_really_delivered(self) -> bool:
        return settings.EMAIL_BACKEND != "django.core.mail.backends.console.EmailBackend"


class PhoneOTPManager(OneTimeCodeManager["PhoneOTP"]):
    def _cooldown_codes(self, user, address: str) -> "models.QuerySet[PhoneOTP]":
        # Someone who just used a code can sign out and in again without waiting.
        return super()._cooldown_codes(user, address).filter(is_used=False)

    def usable(self, user) -> "PhoneOTP | None":
        """The code last sent to the user's current number."""
        return self.filter(user=user, phone=user.profile.phone, is_used=False).first()

    def issue_for_sign_in(self, user) -> "PhoneOTP":
        """Send a code, or keep the one sent a moment ago if the user starts again."""
        try:
            return self.issue(user, user.profile.phone)
        except OTPError:
            code = self.usable(user)
            if code is None:  # Used by another sign-in just now.
                raise
            return code


class PhoneOTP(OneTimeCode):
    """The optional second step of signing in. Also sent once to turn that step on."""

    ADDRESS_FIELD = "phone"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="phone_otps",
    )
    phone = models.CharField(max_length=16)

    objects = PhoneOTPManager()

    def deliver(self) -> None:
        send_account_sms(
            self.phone,
            f"Your EasyPOS code is {self.plain_code}. "
            f"It expires in {settings.OTP_EXPIRY_MINUTES} minutes.",
        )

    def is_really_delivered(self) -> bool:
        return bool(settings.SMS_GATEWAY_URL)


class WorkspaceManager(models.Manager["Workspace"]):
    MIN_CHART_DAYS = 7

    @transaction.atomic
    def create_with_owner(self, owner, name: str, description: str = "") -> "Workspace":
        """Create a store with its owner as the first member."""
        store = self.create(owner=owner, name=name[:150], description=description)
        store.memberships.create(user=owner, role=WorkspaceMembership.ROLE_OWNER)
        return store

    def overview(self, user, days: int) -> dict:
        """People and sales in the stores the user owns or manages, over `days` including today."""
        from apps.sales.models import Sale  # Sales import this app.

        today = timezone.localdate()
        managed = WorkspaceMembership.objects.usable_by(user).exclude(
            role=WorkspaceMembership.ROLE_CASHIER
        )
        in_period = models.Q(
            sales__created_at__date__gt=today - timedelta(days=days)
        )
        stores = list(
            self.filter(pk__in=managed.values("workspace"))
            .annotate(
                sales_count=models.Count("sales", filter=in_period),
                revenue=Coalesce(models.Sum("sales__total", filter=in_period), Decimal("0.00")),
            )
            .order_by("-revenue", "name")
        )
        # Counted apart from sales: joining both would count each sale once per member.
        members = list(
            WorkspaceMembership.objects.filter(workspace__in=stores).values_list(
                "workspace_id", "user_id", "is_active"
            )
        )
        return {
            "workspace_count": len(stores),
            # Someone who works in two stores is one person.
            "member_count": len({user_id for _, user_id, _ in members}),
            "active_member_count": len({user_id for _, user_id, active in members if active}),
            "sales_count": sum(store.sales_count for store in stores),
            "revenue": sum((store.revenue for store in stores), Decimal("0.00")),
            # One day alone makes no chart, so today is shown with the days before it.
            "daily_sales": Sale.objects.daily_totals(
                stores, today - timedelta(days=max(days, self.MIN_CHART_DAYS) - 1), today
            ),
            "stores": [
                {
                    "id": store.pk,
                    "name": store.name,
                    "member_count": sum(1 for store_id, *_ in members if store_id == store.pk),
                    "sales_count": store.sales_count,
                    "revenue": store.revenue,
                }
                for store in stores
            ],
        }


class Workspace(models.Model):
    """A store with its own products, stock, sales, and team."""

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="owned_workspaces",
    )
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, default="")
    # Shown to everyone on the store's product pages.
    phone = models.CharField(max_length=16, blank=True, default="")
    email = models.EmailField(blank=True, default="")
    address = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = WorkspaceManager()

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.name} ({self.owner.username})"


class WorkspaceMembershipManager(models.Manager["WorkspaceMembership"]):
    def record_own(self, user, message: str) -> None:
        """Log something people do themselves, such as signing in, if they are in a store."""
        membership = self.for_user(user)
        if membership is not None:
            membership.record(user, message)

    def with_people(self) -> "models.QuerySet[WorkspaceMembership]":
        """Loads what `MemberSerializer` shows."""
        return self.select_related("user__profile__photo").prefetch_related("user__workspace_memberships")

    def usable_by(self, user) -> "models.QuerySet[WorkspaceMembership]":
        """The stores the user can open, oldest membership first."""
        return self.select_related("workspace").filter(user=user, is_active=True)

    def for_user(self, user) -> "WorkspaceMembership | None":
        """The user's membership in the store they have open, or None without a store."""
        memberships = list(self.usable_by(user))
        if memberships:
            profile = getattr(user, "profile", None)
            opened = profile.active_workspace_id if profile else None
            return next((m for m in memberships if m.workspace_id == opened), memberships[0])
        if self.filter(user=user).exists():
            return None  # Deactivated in every store.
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
    is_active = models.BooleanField(default=True, help_text="Off while deactivated in this store.")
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

    def record(self, actor, message: str, flag: int = CHANGE) -> None:
        """Add a line to this member's history, kept in Django's own admin log."""
        LogEntry.objects.create(
            user=actor,
            content_type=ContentType.objects.get_for_model(self),
            object_id=str(self.pk),
            object_repr=str(self)[:200],
            action_flag=flag,
            change_message=message,
        )

    def history(self) -> models.QuerySet[LogEntry]:
        """Newest first."""
        return (
            LogEntry.objects.filter(
                content_type=ContentType.objects.get_for_model(self), object_id=str(self.pk)
            )
            .select_related("user__profile")
            .order_by("-action_time", "-pk")
        )

    def record_added(self, by) -> None:
        self.record(by, f"Added as {self.role}", ADDITION)

    @property
    def is_shared(self) -> bool:
        """Whether the person also belongs to another store, which has no say over this one."""
        return len(self.user.workspace_memberships.all()) > 1

    @transaction.atomic
    def deactivate(self, by) -> None:
        """Keep the user out of this store, without losing their account or role."""
        if self.is_active:
            self.is_active = False
            self.save(update_fields=["is_active"])
            self.record(by, "Deactivated")
        self._update_sign_in()

    @transaction.atomic
    def activate(self, by) -> None:
        if not self.is_active:
            self.is_active = True
            self.save(update_fields=["is_active"])
            self.record(by, "Activated")
        self._update_sign_in()

    @transaction.atomic
    def remove(self, by) -> None:
        """Take the user out of the store."""
        self.record(by, "Removed from the store", DELETION)
        self.delete()
        self._update_sign_in()

    def _update_sign_in(self) -> None:
        """Block people who are deactivated everywhere, and end sessions that lost their store."""
        memberships = WorkspaceMembership.objects.filter(user_id=self.user_id)
        has_store = memberships.filter(is_active=True).exists()
        # Someone removed from their only store can still sign in and start their own.
        self.user.is_active = has_store or not memberships.exists()
        self.user.save(update_fields=["is_active"])
        if not has_store:
            self._end_sessions()

    def _end_sessions(self) -> None:
        tokens = OutstandingToken.objects.filter(
            user_id=self.user_id, expires_at__gt=timezone.now()
        )
        BlacklistedToken.objects.bulk_create(
            [BlacklistedToken(token=token) for token in tokens], ignore_conflicts=True
        )


class NewsletterSubscriber(models.Model):
    """An email address that asked for news about EasyPOS. It doesn't need an account."""

    email = models.EmailField(unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.email
