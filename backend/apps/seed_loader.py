"""Shared seed data helper for EasyPOS apps."""

import json
from pathlib import Path
from typing import Any, Dict

from django.conf import settings

SEED_FILE = Path(settings.BASE_DIR) / "fixtures" / "initial_data.json"


def load_seed_data() -> Dict[str, Any]:
    """Load the initial EasyPOS JSON seed data."""
    return json.loads(SEED_FILE.read_text(encoding="utf-8"))
