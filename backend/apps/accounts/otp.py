"""OTP generation, hashed storage, email delivery, and verification helpers."""

import secrets
import smtplib
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import EmailOTP, Workspace, WorkspaceMembership

User = get_user_model()


class OTPError(Exception):
    """Base error for OTP issuance and verification."""

    def __init__(self, message: str, status_code: int = 400, extra: dict | None = None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.extra = extra or {}


def dev_otp_payload(otp_record: EmailOTP) -> dict:
    """Return the plain OTP for local development, or nothing when it must stay secret."""
    if (
        settings.OTP_SHOW_IN_RESPONSE
        and settings.DEBUG
        and settings.EMAIL_BACKEND == "django.core.mail.backends.console.EmailBackend"
    ):
        return {"dev_otp": otp_record.plain_code}
    return {}


def generate_otp_code() -> str:
    """Generate a cryptographically random 6-digit OTP string."""
    return f"{secrets.randbelow(1_000_000):06d}"


@transaction.atomic
def issue_email_otp(user, enforce_cooldown: bool = True) -> EmailOTP:
    """Create a hashed 6-digit OTP, invalidate prior unused OTPs, and send via email."""
    now = timezone.now()
    cooldown_seconds = getattr(settings, "OTP_RESEND_COOLDOWN_SECONDS", 60)

    if enforce_cooldown:
        latest = EmailOTP.objects.filter(user=user).order_by("-created_at").first()
        if latest is not None:
            elapsed = (now - latest.created_at).total_seconds()
            if elapsed < cooldown_seconds:
                retry_after = int(cooldown_seconds - elapsed) + 1
                raise OTPError(
                    f"Please wait {retry_after} seconds before requesting a new OTP.",
                    status_code=429,
                    extra={"retry_after": retry_after},
                )

    EmailOTP.objects.filter(user=user, is_used=False).update(is_used=True)

    code = generate_otp_code()
    expiry_minutes = getattr(settings, "OTP_EXPIRY_MINUTES", 5)
    otp_record = EmailOTP.objects.create(
        user=user,
        email=user.email,
        code_hash=make_password(code),
        expires_at=now + timedelta(minutes=expiry_minutes),
    )
    otp_record.plain_code = code  # In memory only; the database stores the hash.

    try:
        send_mail(
            subject="EasyPOS — Your Email Verification Code",
            message=(
                f"Hello {user.username},\n\n"
                "You received this email because an EasyPOS account registration or email update "
                "requires verifying this email address.\n\n"
                f"Your 6-digit EasyPOS verification code is: {code}\n\n"
                f"This code expires in {expiry_minutes} minutes. "
                "If you did not request this, you can safely ignore this email.\n\n"
                "— EasyPOS Team"
            ),
            from_email=getattr(
                settings, "DEFAULT_FROM_EMAIL", "EasyPOS <noreply@easypos.local>"
            ),
            recipient_list=[user.email],
            fail_silently=False,
        )
    except (smtplib.SMTPException, OSError) as exc:
        raise OTPError(
            "Unable to send verification email right now. Please try again later.",
            status_code=503,
        ) from exc
    return otp_record


def verify_email_otp(email: str, code: str) -> User:
    """Validate a 6-digit OTP for the given email and mark the account verified."""
    # Raise only after the transaction commits; otherwise a wrong code would roll back its own
    # attempt count and allow unlimited guesses.
    with transaction.atomic():
        result = _check_email_otp(email, code)
    if isinstance(result, OTPError):
        raise result
    return result


def _check_email_otp(email: str, code: str) -> User | OTPError:
    """Consume an OTP attempt, returning the verified user or the error to raise after commit."""
    normalized_email = email.strip().lower()
    user = User.objects.filter(email__iexact=normalized_email).first()
    if user is None:
        return OTPError("No account found for this email address.", status_code=400)

    profile = getattr(user, "profile", None)
    if profile and profile.is_email_verified:
        return OTPError("Email address is already verified.", status_code=400)

    otp = (
        EmailOTP.objects.select_for_update()
        .filter(user=user, email__iexact=normalized_email, is_used=False)
        .order_by("-created_at")
        .first()
    )
    if otp is None:
        return OTPError("No active verification code found. Please request a new OTP.", status_code=400)

    max_attempts = getattr(settings, "OTP_MAX_ATTEMPTS", 5)
    if otp.attempts >= max_attempts:
        return OTPError(
            "Maximum verification attempts exceeded. Please request a new OTP.",
            status_code=429,
        )

    if timezone.now() > otp.expires_at:
        otp.is_used = True
        otp.save(update_fields=["is_used"])
        return OTPError("Verification code has expired. Please request a new OTP.", status_code=400)

    if not check_password(code, otp.code_hash):
        otp.attempts += 1
        otp.save(update_fields=["attempts"])
        remaining = max(0, max_attempts - otp.attempts)
        if remaining == 0:
            return OTPError(
                "Invalid verification code. Maximum attempts exceeded; please request a new OTP.",
                status_code=429,
            )
        return OTPError(
            f"Invalid verification code. {remaining} attempt(s) remaining.",
            status_code=400,
        )

    otp.is_used = True
    otp.save(update_fields=["is_used"])
    if profile is not None:
        profile.is_email_verified = True
        profile.save(update_fields=["is_email_verified"])
    display_name = (profile.full_name if profile and profile.full_name else user.username).strip()
    ws, _ = Workspace.objects.get_or_create(
        owner=user,
        defaults={
            "name": f"{display_name}'s Workspace",
            "description": "Default private EasyPOS workspace.",
        },
    )
    WorkspaceMembership.objects.get_or_create(
        workspace=ws,
        user=user,
        defaults={"role": WorkspaceMembership.ROLE_OWNER},
    )
    if profile is not None:
        profile.role = WorkspaceMembership.ROLE_OWNER
        profile.save(update_fields=["role"])
    return user
