"""Simple cashier authentication helpers for EasyPOS."""

import hashlib
import hmac
from typing import Any, Dict, List, Optional


def hash_pin(pin: str) -> str:
    """Return a SHA-256 hex digest for a cashier PIN."""
    return hashlib.sha256(pin.encode("utf-8")).hexdigest()


def authenticate_user(
    users: List[Dict[str, Any]], username: str, pin: str
) -> Optional[Dict[str, Any]]:
    """Authenticate an active cashier by username and PIN.

    Returns a sanitized user summary dict on success, or None if invalid/inactive.
    """
    if not username or not pin:
        return None

    candidate_hash = hash_pin(pin)
    for user in users:
        if user.get("username") == username and user.get("is_active", True):
            stored_hash = user.get("pin_hash", "")
            if hmac.compare_digest(stored_hash, candidate_hash):
                return {
                    "username": user["username"],
                    "role": user.get("role", "cashier"),
                    "full_name": user.get("full_name", user["username"]),
                }
    return None
