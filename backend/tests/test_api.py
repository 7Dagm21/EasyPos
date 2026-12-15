"""Django REST API tests for EasyPOS endpoints."""

import os
import sys
import tempfile
from decimal import Decimal
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django  # noqa: E402

django.setup()

from django.contrib.auth import get_user_model  # noqa: E402
from django.test import override_settings  # noqa: E402
from rest_framework.test import APITestCase  # noqa: E402

from apps.accounts.models import UserProfile  # noqa: E402
from apps.inventory.models import Product  # noqa: E402

User = get_user_model()


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class EasyPOSAPITests(APITestCase):
    """Verify Django API endpoints, JWT auth, atomic checkout, and secret loading."""

    def setUp(self) -> None:
        self.cashier = User.objects.create_user(username="cashier1", password="1234")
        UserProfile.objects.create(user=self.cashier, full_name="Demo Cashier", role="cashier")

        self.coffee = Product.objects.create(
            sku="SKU-101",
            name="Roasted Coffee (250g)",
            category="Beverages",
            unit_price=Decimal("320.00"),
            stock=25,
        )
        self.milk = Product.objects.create(
            sku="SKU-103",
            name="Whole Milk (1L)",
            category="Dairy",
            unit_price=Decimal("95.00"),
            stock=12,
        )

    def _authenticate(self) -> None:
        res = self.client.post(
            "/api/accounts/login/",
            {"username": "cashier1", "pin": "1234"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")

    def test_health_endpoint_with_cors(self) -> None:
        response = self.client.get("/api/health/", HTTP_ORIGIN="http://localhost:5173")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok", "service": "easypos-backend"})
        self.assertEqual(response["Access-Control-Allow-Origin"], "http://localhost:5173")

    def test_jwt_login_and_me_endpoint(self) -> None:
        bad_res = self.client.post(
            "/api/accounts/login/",
            {"username": "cashier1", "pin": "0000"},
            format="json",
        )
        self.assertEqual(bad_res.status_code, 401)

        self._authenticate()
        me_res = self.client.get("/api/accounts/me/")
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.data["user"]["username"], "cashier1")
        self.assertEqual(me_res.data["user"]["role"], "cashier")

    def test_protected_endpoints_require_auth(self) -> None:
        self.assertEqual(self.client.get("/api/inventory/products/").status_code, 401)
        self.assertEqual(self.client.get("/api/reconciliation/summary/").status_code, 401)

    def test_inventory_products_and_atomic_checkout(self) -> None:
        self._authenticate()

        list_res = self.client.get("/api/inventory/products/")
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.data["products"]), 2)

        fail_res = self.client.post(
            "/api/sales/checkout/",
            {
                "items": [
                    {"sku": "SKU-101", "quantity": 1},
                    {"sku": "SKU-103", "quantity": 999},
                ],
            },
            format="json",
        )
        self.assertEqual(fail_res.status_code, 400)
        self.coffee.refresh_from_db()
        self.assertEqual(self.coffee.stock, 25)

        ok_res = self.client.post(
            "/api/sales/checkout/",
            {"items": [{"sku": "SKU-101", "quantity": 2}], "payment_method": "cash"},
            format="json",
        )
        self.assertEqual(ok_res.status_code, 201)
        self.assertEqual(ok_res.data["total"], 640.0)
        self.coffee.refresh_from_db()
        self.assertEqual(self.coffee.stock, 23)

        summary_res = self.client.get("/api/reconciliation/summary/")
        self.assertEqual(summary_res.status_code, 200)
        self.assertEqual(summary_res.data["today_sales_count"], 1)
        self.assertEqual(summary_res.data["today_revenue"], 640.0)

    def test_get_env_or_secret_reads_docker_secret_file(self) -> None:
        from config.settings import get_env_or_secret

        with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=False) as tmp:
            tmp.write("super-secret-value\n")
            secret_path = tmp.name

        try:
            os.environ["TEST_SECRET_FILE"] = secret_path
            os.environ["TEST_SECRET"] = "fallback-value"
            self.assertEqual(get_env_or_secret("TEST_SECRET"), "super-secret-value")

            os.environ.pop("TEST_SECRET_FILE", None)
            self.assertEqual(get_env_or_secret("TEST_SECRET"), "fallback-value")
            self.assertEqual(get_env_or_secret("MISSING_SECRET", "default-val"), "default-val")
        finally:
            os.environ.pop("TEST_SECRET_FILE", None)
            os.environ.pop("TEST_SECRET", None)
            Path(secret_path).unlink(missing_ok=True)
