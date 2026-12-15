"""Accounts API views with JWT issuance."""

from django.contrib.auth import authenticate
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.serializers import serialize_user


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    """Authenticate a cashier or manager and return JWT tokens + user profile."""
    username = str(request.data.get("username", "")).strip()
    secret = str(request.data.get("pin") or request.data.get("password") or "")
    if not username or not secret:
        return Response(
            {"detail": "Username and PIN/password are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = authenticate(request=request, username=username, password=secret)
    if user is None or not user.is_active:
        return Response(
            {"detail": "Invalid credentials or inactive account."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    refresh = RefreshToken.for_user(user)
    return Response(
        {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": serialize_user(user),
        },
        status=status.HTTP_200_OK,
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me_view(request):
    """Return the authenticated user's POS summary."""
    return Response({"user": serialize_user(request.user)}, status=status.HTTP_200_OK)
