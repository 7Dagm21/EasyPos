"""Shared setup for the account tests."""

import re

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.accounts.models import UserProfile, Workspace, WorkspaceMembership

User = get_user_model()

PASSWORD = "Till-and-Drawer-26"
NEW_PASSWORD = "Receipt-Paper-77"


def search(pattern: str, text: object) -> re.Match[str]:
    match = re.search(pattern, str(text))
    assert match is not None, f"{pattern} not found in: {text}"
    return match


def last_code() -> str:
    """The 6-digit code in the most recent email."""
    return search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)


@override_settings(
    ALLOWED_HOSTS=["testserver"],
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],  # Fast; tests only.
)
class AccountTestCase(APITestCase):
    def setUp(self) -> None:
        cache.clear()  # Request limits are counted in the cache.
        self.owner = self.add_user("owner")
        self.store = Workspace.objects.create_with_owner(self.owner, "Corner Shop")

    def add_user(self, username: str, *, verified: bool = True):
        user = User.objects.create_user(username, f"{username}@example.com", PASSWORD)
        UserProfile.objects.create(
            user=user, full_name=username.title(), is_email_verified=verified
        )
        return user

    def add_member(self, username: str, role: str, store: Workspace | None = None):
        user = self.add_user(username)
        WorkspaceMembership.objects.create(workspace=store or self.store, user=user, role=role)
        return user

    def send(self, method: str, path: str, data=None, *, status: int):
        """Call /api/auth/<path> and check the status."""
        response = getattr(self.client, method)(f"/api/auth/{path}", data, format="json")
        self.assertEqual(response.status_code, status, getattr(response, "data", None))
        return response

    def login(self, username: str, password: str = PASSWORD):
        """Sign in for real and use the access token from now on."""
        self.client.credentials()
        response = self.send(
            "post", "jwt/create/", {"username": username, "password": password}, status=200
        )
        self.use_token(response.data["access"])
        return response.data

    def use_token(self, access: str) -> None:
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

    def refresh(self, refresh: str, *, status: int):
        return self.send("post", "jwt/refresh/", {"refresh": refresh}, status=status)
