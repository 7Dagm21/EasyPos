"""Accounts API views for user registration."""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.serializers import CustomUserSerializer, RegisterSerializer


@api_view(["POST"])
@permission_classes([AllowAny])
def register_view(request):
    """Register a new EasyPOS account prepared for email verification without issuing JWTs."""
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    return Response(
        {
            "message": "Registration successful. Please verify your email address to complete activation.",
            "user": CustomUserSerializer(user).data,
        },
        status=status.HTTP_201_CREATED,
    )
