"""Backend unit tests for EasyPOS core modules (EPOS-TST-001)."""

import copy
import json
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "src" / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from apps.accounts.auth import authenticate_user  # noqa: E402
from apps.inventory.catalog import list_products, reserve_stock  # noqa: E402
from apps.sales.checkout import process_sale  # noqa: E402


class EasyPOSCoreTests(unittest.TestCase):
    """Verify authentication, inventory reservation, and checkout calculations."""

    def setUp(self) -> None:
        seed_path = BACKEND_DIR / "database" / "seeds" / "initial_data.json"
        self.seed = copy.deepcopy(json.loads(seed_path.read_text(encoding="utf-8")))

    def test_authenticate_active_cashier_succeeds(self) -> None:
        user = authenticate_user(self.seed["users"], "cashier1", "1234")
        self.assertIsNotNone(user)
        self.assertEqual(user["username"], "cashier1")
        self.assertEqual(user["role"], "cashier")

    def test_authenticate_rejects_wrong_pin_and_inactive_user(self) -> None:
        self.assertIsNone(authenticate_user(self.seed["users"], "cashier1", "9999"))
        self.assertIsNone(authenticate_user(self.seed["users"], "inactive_user", "1234"))

    def test_list_products_and_reserve_stock(self) -> None:
        products = list_products(self.seed["products"])
        self.assertEqual([p["sku"] for p in products], ["SKU-101", "SKU-102", "SKU-103"])

        remaining = reserve_stock(self.seed["products"], "SKU-101", 5)
        self.assertEqual(remaining, 20)

    def test_reserve_stock_prevents_negative_stock(self) -> None:
        with self.assertRaises(ValueError):
            reserve_stock(self.seed["products"], "SKU-103", 999)
        with self.assertRaises(ValueError):
            reserve_stock(self.seed["products"], "SKU-103", 0)

    def test_process_sale_updates_stock_and_calculates_total(self) -> None:
        receipt = process_sale(
            self.seed["products"],
            [
                {"sku": "SKU-101", "quantity": 2},
                {"sku": "SKU-102", "quantity": 4},
            ],
        )
        self.assertEqual(receipt["total"], 740.0)
        self.assertEqual(receipt["currency"], "ETB")
        stock_by_sku = {p["sku"]: p["stock"] for p in self.seed["products"]}
        self.assertEqual(stock_by_sku["SKU-101"], 23)
        self.assertEqual(stock_by_sku["SKU-102"], 56)

    def test_process_sale_is_atomic_on_insufficient_stock(self) -> None:
        with self.assertRaises(ValueError):
            process_sale(
                self.seed["products"],
                [
                    {"sku": "SKU-101", "quantity": 1},
                    {"sku": "SKU-103", "quantity": 50},
                ],
            )
        stock_by_sku = {p["sku"]: p["stock"] for p in self.seed["products"]}
        self.assertEqual(stock_by_sku["SKU-101"], 25)
        self.assertEqual(stock_by_sku["SKU-103"], 12)


if __name__ == "__main__":
    unittest.main()
