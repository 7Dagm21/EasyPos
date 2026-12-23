"""Accounts API views for user registration, OTP email verification, and verified JWT login."""

from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.accounts.models import Workspace
from apps.accounts.otp import OTPError, issue_email_otp, verify_email_otp
from apps.accounts.permissions import IsWorkspaceOwner
from apps.accounts.serializers import (
    CustomUserSerializer,
    RegisterSerializer,
    ResendOTPSerializer,
    VerifiedTokenObtainPairSerializer,
    VerifyOTPSerializer,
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
    issue_email_otp(user, enforce_cooldown=False)
    return Response(
        {
            "message": "Registration successful. A 6-digit verification code has been sent to your email.",
            "user": CustomUserSerializer(user).data,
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
        issue_email_otp(user, enforce_cooldown=True)
    except OTPError as exc:
        return Response({"detail": exc.message, **exc.extra}, status=exc.status_code)

    return Response(
        {"message": "A new verification code has been sent to your email."},
        status=status.HTTP_200_OK,
    )


@api_view(["GET", "POST", "PATCH"])
@permission_classes([IsAuthenticated])
def workspace_me_view(request):
    """Retrieve, create, or update the authenticated user's private workspace."""
    workspace = Workspace.objects.filter(owner=request.user).first()

    if request.method == "GET":
        if workspace is None:
            return Response(
                {"detail": "No workspace found for this account."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(WorkspaceSerializer(workspace).data, status=status.HTTP_200_OK)

    if request.method == "POST":
        if workspace is not None:
            return Response(
                {"detail": "A workspace already exists for this account."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = WorkspaceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        created = serializer.save(owner=request.user)
        return Response(WorkspaceSerializer(created).data, status=status.HTTP_201_CREATED)

    if workspace is None:
        return Response(
            {"detail": "No workspace found for this account."},
            status=status.HTTP_404_NOT_FOUND,
        )
    serializer = WorkspaceSerializer(workspace, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    updated = serializer.save()
    return Response(WorkspaceSerializer(updated).data, status=status.HTTP_200_OK)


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
