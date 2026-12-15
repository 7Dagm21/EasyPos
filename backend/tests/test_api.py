"""Django REST API tests for EasyPOS endpoints."""

import os
import sys
import tempfile
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django  # noqa: E402

django.setup()

from django.test import override_settings  # noqa: E402
from rest_framework.test import APITestCase  # noqa: E402


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class EasyPOSAPITests(APITestCase):
    """Verify Django API endpoints and CORS headers."""

    def test_health_endpoint(self) -> None:
        response = self.client.get("/api/health/", HTTP_ORIGIN="http://localhost:5173")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok", "service": "easypos-backend"})
        self.assertEqual(response["Access-Control-Allow-Origin"], "http://localhost:5173")

    def test_inventory_products_endpoint(self) -> None:
        response = self.client.get("/api/inventory/products/")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data["products"]), 3)

    def test_accounts_login_endpoint(self) -> None:
        ok_res = self.client.post(
            "/api/accounts/login/",
            {"username": "cashier1", "pin": "1234"},
            format="json",
        )
        self.assertEqual(ok_res.status_code, 200)
        self.assertEqual(ok_res.json()["user"]["username"], "cashier1")

        bad_res = self.client.post(
            "/api/accounts/login/",
            {"username": "cashier1", "pin": "0000"},
            format="json",
        )
        self.assertEqual(bad_res.status_code, 401)

    def test_sales_checkout_endpoint(self) -> None:
        res = self.client.post(
            "/api/sales/checkout/",
            {"items": [{"sku": "SKU-101", "quantity": 2}]},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["total"], 640.0)

        err_res = self.client.post(
            "/api/sales/checkout/",
            {"items": []},
            format="json",
        )
        self.assertEqual(err_res.status_code, 400)

    def test_reconciliation_summary_endpoint(self) -> None:
        res = self.client.get("/api/reconciliation/summary/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["sku_count"], 3)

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
