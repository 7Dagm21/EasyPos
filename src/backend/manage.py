#!/usr/bin/env python3
"""EasyPOS backend utility entrypoint for smoke checks and future Django integration."""

import json
import sys
from pathlib import Path

from apps.inventory.catalog import list_products

SEED_FILE = Path(__file__).resolve().parent / "database" / "seeds" / "initial_data.json"


def run_check() -> int:
    """Verify seed data loads cleanly and catalog listing succeeds."""
    data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    products = list_products(data.get("products", []))
    print(f"EasyPOS backend check OK: {len(products)} products loaded.")
    return 0


def main(argv: list[str]) -> int:
    if len(argv) > 1 and argv[1] == "check":
        return run_check()
    print("Usage: python3 manage.py check")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
