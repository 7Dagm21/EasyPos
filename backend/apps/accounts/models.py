"""Database models for EasyPOS user accounts and roles."""

from django.conf import settings
from django.db import models


class UserProfile(models.Model):
    """Stores POS role and display metadata linked to Django's User."""

    ROLE_CASHIER = "cashier"
    ROLE_MANAGER = "manager"
    ROLE_CHOICES = [
        (ROLE_CASHIER, "Cashier"),
        (ROLE_MANAGER, "Manager"),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    full_name = models.CharField(max_length=150, blank=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_CASHIER)
    is_email_verified = models.BooleanField(default=False)

    def __str__(self) -> str:
        return f"{self.user.username} ({self.role})"
