"""Accounts API views."""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.auth import authenticate_user
from apps.seed_loader import load_seed_data


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    """Authenticate a cashier using username and PIN."""
    username = request.data.get("username", "")
    pin = request.data.get("pin", "")
    seed = load_seed_data()
    user = authenticate_user(seed.get("users", []), username, pin)
    if user is None:
        return Response(
            {"detail": "Invalid credentials or inactive account."},
            status=status.HTTP_401_UNAUTHORIZED,
        )
    return Response({"user": user}, status=status.HTTP_200_OK)
