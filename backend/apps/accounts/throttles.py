"""Limits that slow down password and code guessing. Rates are in settings.REST_FRAMEWORK.

Counts live in the default cache, which is per process, so with several workers the real limit
is the rate times the number of workers.
"""

import hashlib
import math

from rest_framework.exceptions import Throttled
from rest_framework.throttling import SimpleRateThrottle


class ThrottledMessageMixin:
    """For views: say how long to wait in plain words. Clients also get a Retry-After header."""

    def throttled(self, request, wait):
        seconds = math.ceil(wait or 60)
        minutes = math.ceil(seconds / 60)
        delay = f"{seconds} seconds" if seconds < 60 else f"{minutes} minute{'s'[: minutes > 1]}"
        error = Throttled(detail=f"Too many attempts. Try again in {delay}.")
        error.wait = seconds  # type: ignore[attr-defined]  # DRF reads it for Retry-After.
        raise error


class PerAccountThrottle(SimpleRateThrottle):
    """Per typed account and address, so one person's typos don't block the rest of the store."""

    field: str

    def get_cache_key(self, request, view):
        data = request.data if hasattr(request.data, "get") else {}
        account = str(data.get(self.field, "")).strip().lower()
        digest = hashlib.sha256(account.encode()).hexdigest()
        return self.cache_format % {
            "scope": self.scope,
            "ident": f"{self.get_ident(request)}_{digest}",
        }


class LoginThrottle(PerAccountThrottle):
    scope = "login"
    field = "username"


class PasswordResetThrottle(PerAccountThrottle):
    """Keeps anyone from filling a person's inbox with reset emails."""

    scope = "password_reset"
    field = "email"


class PublicAuthThrottle(SimpleRateThrottle):
    """Per address, across every endpoint that works without signing in."""

    scope = "auth_public"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class NewsletterThrottle(PublicAuthThrottle):
    """Keeps anyone from filling the list with other people's addresses."""

    scope = "newsletter"


class AccountThrottle(SimpleRateThrottle):
    """Per user, for actions that check a password or code while signed in."""

    scope = "auth_account"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": request.user.pk}
