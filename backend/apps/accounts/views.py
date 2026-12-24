"""Accounts API views for user registration, OTP email verification, and verified JWT login."""

import smtplib

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.accounts.models import UserProfile, Workspace, WorkspaceMembership
from apps.accounts.otp import OTPError, dev_otp_payload, issue_email_otp, verify_email_otp
from apps.accounts.permissions import (
    IsWorkspaceOwner,
    get_user_workspace,
    require_workspace_roles,
)
from apps.accounts.serializers import (
    ChangePasswordSerializer,
    CustomUserSerializer,
    ForgotPasswordSerializer,
    ProfileSerializer,
    RegisterSerializer,
    ResendOTPSerializer,
    ResetPasswordSerializer,
    VerifiedTokenObtainPairSerializer,
    VerifyOTPSerializer,
    WorkspaceMemberCreateSerializer,
    WorkspaceMemberSerializer,
    WorkspaceSerializer,
)

User = get_user_model()


class VerifiedTokenObtainPairView(TokenObtainPairView):
    """JWT login view that rejects unverified accounts."""

    serializer_class = VerifiedTokenObtainPairSerializer


@api_view(["POST"])
@permission_classes([AllowAny])
def register_view(request):
    """Register a new EasyPOS account and send a 6-digit email verification OTP."""
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    try:
        otp_record = issue_email_otp(user, enforce_cooldown=False)
    except OTPError as exc:
        return Response({"detail": exc.message}, status=exc.status_code)
    return Response(
        {
            "message": "Registration successful. A 6-digit verification code has been sent to your email.",
            "user": CustomUserSerializer(user).data,
            **dev_otp_payload(otp_record),
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_otp_view(request):
    """Verify a 6-digit OTP and mark the user's email as verified."""
    serializer = VerifyOTPSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    try:
        user = verify_email_otp(
            email=serializer.validated_data["email"],
            code=serializer.validated_data["otp"],
        )
    except OTPError as exc:
        return Response({"detail": exc.message, **exc.extra}, status=exc.status_code)

    return Response(
        {
            "message": "Email verified successfully. You may now sign in.",
            "user": CustomUserSerializer(user).data,
        },
        status=status.HTTP_200_OK,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def resend_otp_view(request):
    """Re-issue a 6-digit OTP for an unverified account subject to cooldown."""
    serializer = ResendOTPSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    email = serializer.validated_data["email"].strip().lower()
    user = User.objects.filter(email__iexact=email).first()
    if user is None:
        return Response(
            {"detail": "No account found for this email address."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    profile = getattr(user, "profile", None)
    if profile and profile.is_email_verified:
        return Response(
            {"detail": "Email address is already verified."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        otp_record = issue_email_otp(user, enforce_cooldown=True)
    except OTPError as exc:
        return Response({"detail": exc.message, **exc.extra}, status=exc.status_code)

    return Response(
        {
            "message": "A new verification code has been sent to your email.",
            **dev_otp_payload(otp_record),
        },
        status=status.HTTP_200_OK,
    )


@api_view(["GET", "POST", "PATCH"])
@permission_classes([IsAuthenticated])
def workspace_me_view(request):
    """Retrieve, create, or update the authenticated user's active workspace."""
    if request.method == "POST":
        if WorkspaceMembership.objects.filter(user=request.user).exists() or Workspace.objects.filter(owner=request.user).exists():
            return Response(
                {"detail": "A workspace already exists for this account."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = WorkspaceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        created = serializer.save(owner=request.user)
        WorkspaceMembership.objects.create(
            workspace=created, user=request.user, role=WorkspaceMembership.ROLE_OWNER
        )
        return Response(WorkspaceSerializer(created).data, status=status.HTTP_201_CREATED)

    membership = WorkspaceMembership.objects.select_related("workspace").filter(user=request.user).first()
    workspace = membership.workspace if membership else Workspace.objects.filter(owner=request.user).first()
    if workspace is None:
        return Response(
            {"detail": "No workspace found for this account."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if request.method == "GET":
        return Response(WorkspaceSerializer(workspace).data, status=status.HTTP_200_OK)

    require_workspace_roles(request.user, (WorkspaceMembership.ROLE_OWNER,))
    serializer = WorkspaceSerializer(workspace, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    updated = serializer.save()
    return Response(WorkspaceSerializer(updated).data, status=status.HTTP_200_OK)


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def workspace_members_view(request):
    """List or add members to the authenticated user's workspace (Owner/Manager only)."""
    actor_membership = require_workspace_roles(
        request.user, (WorkspaceMembership.ROLE_OWNER, WorkspaceMembership.ROLE_MANAGER)
    )
    workspace = actor_membership.workspace

    if request.method == "GET":
        members = WorkspaceMembership.objects.filter(workspace=workspace).select_related(
            "user", "user__profile"
        )
        return Response(
            {"members": WorkspaceMemberSerializer(members, many=True).data},
            status=status.HTTP_200_OK,
        )

    serializer = WorkspaceMemberCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    target_role = serializer.validated_data["role"]

    if target_role == WorkspaceMembership.ROLE_OWNER:
        return Response(
            {"detail": "Cannot assign Owner role to another user."},
            status=status.HTTP_403_FORBIDDEN,
        )
    if actor_membership.role == WorkspaceMembership.ROLE_MANAGER and target_role != WorkspaceMembership.ROLE_CASHIER:
        return Response(
            {"detail": "Managers can only create or assign Cashier accounts."},
            status=status.HTTP_403_FORBIDDEN,
        )

    with transaction.atomic():
        new_user = User.objects.create_user(
            username=serializer.validated_data["username"],
            email=serializer.validated_data["email"],
            password=serializer.validated_data["password"],
            is_active=True,
        )
        UserProfile.objects.create(
            user=new_user,
            full_name=serializer.validated_data["full_name"],
            role=target_role,
            is_email_verified=True,
        )
        created_membership = WorkspaceMembership.objects.create(
            workspace=workspace,
            user=new_user,
            role=target_role,
        )

    return Response(WorkspaceMemberSerializer(created_membership).data, status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def workspace_member_detail_view(request, member_id: int):
    """Update a workspace member's role or remove them (Owner/Manager only)."""
    actor_membership = require_workspace_roles(
        request.user, (WorkspaceMembership.ROLE_OWNER, WorkspaceMembership.ROLE_MANAGER)
    )
    target = get_object_or_404(
        WorkspaceMembership, pk=member_id, workspace=actor_membership.workspace
    )

    if target.user_id == request.user.id:
        return Response(
            {"detail": "You cannot modify or remove your own workspace role."},
            status=status.HTTP_403_FORBIDDEN,
        )
    if target.role == WorkspaceMembership.ROLE_OWNER:
        return Response(
            {"detail": "Cannot modify or remove the workspace Owner."},
            status=status.HTTP_403_FORBIDDEN,
        )
    if actor_membership.role == WorkspaceMembership.ROLE_MANAGER and target.role != WorkspaceMembership.ROLE_CASHIER:
        return Response(
            {"detail": "Managers can only manage Cashier accounts."},
            status=status.HTTP_403_FORBIDDEN,
        )

    if request.method == "DELETE":
        target.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    new_role = request.data.get("role")
    if new_role not in (WorkspaceMembership.ROLE_MANAGER, WorkspaceMembership.ROLE_CASHIER):
        return Response(
            {"detail": "Role must be 'manager' or 'cashier'. Owner assignment is not permitted."},
            status=status.HTTP_403_FORBIDDEN if new_role == WorkspaceMembership.ROLE_OWNER else status.HTTP_400_BAD_REQUEST,
        )
    if actor_membership.role == WorkspaceMembership.ROLE_MANAGER and new_role != WorkspaceMembership.ROLE_CASHIER:
        return Response(
            {"detail": "Managers cannot promote users to Manager or Owner."},
            status=status.HTTP_403_FORBIDDEN,
        )

    target.role = new_role
    target.save(update_fields=["role"])
    profile = getattr(target.user, "profile", None)
    if profile is not None:
        profile.role = new_role
        profile.save(update_fields=["role"])
    return Response(WorkspaceMemberSerializer(target).data, status=status.HTTP_200_OK)


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def profile_me_view(request):
    """Retrieve or update the authenticated user's own profile."""
    if request.method == "GET":
        serializer = ProfileSerializer(request.user, context={"request": request})
        return Response(serializer.data, status=status.HTTP_200_OK)

    serializer = ProfileSerializer(
        request.user, data=request.data, partial=True, context={"request": request}
    )
    serializer.is_valid(raise_exception=True)
    validated = serializer.validated_data

    profile, _ = UserProfile.objects.get_or_create(user=request.user)
    if "full_name" in validated:
        profile.full_name = validated["full_name"]
        profile.save(update_fields=["full_name"])

    if "email" in validated and validated["email"] != request.user.email.lower():
        request.user.email = validated["email"]
        request.user.save(update_fields=["email"])
        profile.is_email_verified = False
        profile.save(update_fields=["is_email_verified"])
        try:
            issue_email_otp(request.user, enforce_cooldown=False)
        except OTPError as exc:
            return Response({"detail": exc.message}, status=exc.status_code)

    return Response(
        ProfileSerializer(request.user, context={"request": request}).data,
        status=status.HTTP_200_OK,
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def change_password_view(request):
    """Change password for the authenticated user after verifying current password."""
    serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    request.user.set_password(serializer.validated_data["new_password"])
    request.user.save(update_fields=["password"])
    return Response(
        {"message": "Password changed successfully. Please sign in with your new password."},
        status=status.HTTP_200_OK,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def forgot_password_view(request):
    """Send a password reset link if the email is registered without revealing account existence."""
    serializer = ForgotPasswordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    email = serializer.validated_data["email"].strip().lower()
    user = User.objects.filter(email__iexact=email, is_active=True).first()
    if user is not None:
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        frontend_url = getattr(settings, "FRONTEND_BASE_URL", "http://localhost:5173")
        reset_link = f"{frontend_url}/reset-password?uid={uid}&token={token}"
        try:
            send_mail(
                subject="EasyPOS — Password Reset Request",
                message=(
                    f"Hello {user.username},\n\n"
                    "You received this email because a password reset was requested for your EasyPOS account.\n\n"
                    f"Reset your password using this link:\n{reset_link}\n\n"
                    "If you did not request a password reset, you can safely ignore this email.\n\n"
                    "— EasyPOS Team"
                ),
                from_email=getattr(
                    settings, "DEFAULT_FROM_EMAIL", "EasyPOS <noreply@easypos.local>"
                ),
                recipient_list=[user.email],
                fail_silently=False,
            )
        except (smtplib.SMTPException, OSError):
            return Response(
                {"detail": "Unable to send password reset email right now. Please try again later."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

    return Response(
        {"message": "If an account with that email exists, a password reset link has been sent."},
        status=status.HTTP_200_OK,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def reset_password_view(request):
    """Validate reset token and update user password securely."""
    serializer = ResetPasswordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    uid = serializer.validated_data["uid"]
    token = serializer.validated_data["token"]
    new_password = serializer.validated_data["new_password"]

    try:
        user_id = force_str(urlsafe_base64_decode(uid))
        user = User.objects.filter(pk=user_id, is_active=True).first()
    except (TypeError, ValueError, OverflowError):
        user = None

    if user is None or not default_token_generator.check_token(user, token):
        return Response(
            {"detail": "Invalid or expired password reset token."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        validate_password(new_password, user=user)
    except DjangoValidationError as exc:
        return Response({"new_password": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

    user.set_password(new_password)
    user.save(update_fields=["password"])
    return Response(
        {"message": "Password has been reset successfully. You may now sign in."},
        status=status.HTTP_200_OK,
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """Blacklist the authenticated user's refresh token on logout."""
    refresh_token = request.data.get("refresh")
    if not refresh_token or not isinstance(refresh_token, str):
        return Response(
            {"detail": "Refresh token is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        token = RefreshToken(refresh_token)
    except TokenError:
        return Response(
            {"detail": "Invalid or expired refresh token."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if str(token.get("user_id")) != str(request.user.id):
        return Response(
            {"detail": "You cannot invalidate another user's token."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        token.blacklist()
    except TokenError:
        return Response(
            {"detail": "Token is already blacklisted."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response({"message": "Logged out successfully."}, status=status.HTTP_200_OK)


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def workspace_detail_view(request, workspace_id: int):
    """Retrieve or update a workspace by ID, strictly enforcing owner-only access."""
    workspace = get_object_or_404(Workspace, pk=workspace_id)
    permission = IsWorkspaceOwner()
    if not permission.has_object_permission(request, None, workspace):
        return Response(
            {"detail": permission.message},
            status=status.HTTP_403_FORBIDDEN,
        )

    if request.method == "GET":
        return Response(WorkspaceSerializer(workspace).data, status=status.HTTP_200_OK)

    serializer = WorkspaceSerializer(workspace, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    updated = serializer.save()
    return Response(WorkspaceSerializer(updated).data, status=status.HTTP_200_OK)
