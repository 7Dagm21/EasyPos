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
from django.core.management import call_command  # noqa: E402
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
            "/api/auth/jwt/create/",
            {"username": "cashier1", "password": "1234"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")

    def test_health_endpoint_with_cors(self) -> None:
        response = self.client.get("/api/health/", HTTP_ORIGIN="http://localhost:5173")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok", "service": "easypos-backend"})
        self.assertEqual(response["Access-Control-Allow-Origin"], "http://localhost:5173")

    def test_djoser_jwt_login_and_me_endpoint(self) -> None:
        bad_res = self.client.post(
            "/api/auth/jwt/create/",
            {"username": "cashier1", "password": "0000"},
            format="json",
        )
        self.assertEqual(bad_res.status_code, 401)

        self._authenticate()
        me_res = self.client.get("/api/auth/users/me/")
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.data["username"], "cashier1")
        self.assertEqual(me_res.data["full_name"], "Demo Cashier")
        self.assertEqual(me_res.data["role"], "cashier")

    def test_protected_endpoints_require_auth(self) -> None:
        self.assertEqual(self.client.get("/api/auth/users/me/").status_code, 401)
        self.assertEqual(
            self.client.post(
                "/api/auth/users/",
                {"username": "rogue", "password": "StrongPassword123!"},
                format="json",
            ).status_code,
            401,
        )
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

        sales_res = self.client.get("/api/sales/")
        self.assertEqual(sales_res.status_code, 200)
        self.assertEqual(len(sales_res.data["sales"]), 1)
        self.assertEqual(sales_res.data["sales"][0]["receipt_number"], ok_res.data["receipt_number"])

    def test_token_refresh_and_inventory_crud_search(self) -> None:
        login_res = self.client.post(
            "/api/auth/jwt/create/",
            {"username": "cashier1", "password": "1234"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)

        refresh_res = self.client.post(
            "/api/auth/jwt/refresh/",
            {"refresh": login_res.data["refresh"]},
            format="json",
        )
        self.assertEqual(refresh_res.status_code, 200)
        self.assertIn("access", refresh_res.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {refresh_res.data['access']}")

        create_res = self.client.post(
            "/api/inventory/products/",
            {
                "sku": "sku-205",
                "name": "Green Tea (100g)",
                "category": "Beverages",
                "unit_price": "150.00",
                "stock": 4,
                "low_stock_threshold": 5,
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201)
        self.assertEqual(create_res.data["sku"], "SKU-205")

        search_res = self.client.get("/api/inventory/products/?search=Tea")
        self.assertEqual(search_res.status_code, 200)
        self.assertEqual(len(search_res.data["products"]), 1)
        self.assertEqual(search_res.data["products"][0]["sku"], "SKU-205")

        patch_res = self.client.patch(
            "/api/inventory/products/SKU-205/",
            {"stock": 15, "unit_price": "165.00"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data["stock"], 15)
        self.assertEqual(patch_res.data["unit_price"], 165.0)

    def test_seed_data_command_is_idempotent(self) -> None:
        call_command("seed_data")
        initial_count = Product.objects.count()
        self.assertGreaterEqual(initial_count, 8)
        self.assertTrue(User.objects.filter(username="manager1").exists())

        call_command("seed_data")
        self.assertEqual(Product.objects.count(), initial_count)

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

    def test_user_registration_success_and_security(self) -> None:
        payload = {
            "full_name": "Sara Tesfaye",
            "username": "sara_t",
            "email": "Sara.Tesfaye@Example.com",
            "password": "StrongPassword!2026",
            "password_confirm": "StrongPassword!2026",
        }
        res = self.client.post("/api/auth/register/", payload, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertNotIn("access", res.data)
        self.assertNotIn("refresh", res.data)
        self.assertEqual(res.data["user"]["username"], "sara_t")
        self.assertEqual(res.data["user"]["email"], "sara.tesfaye@example.com")
        self.assertEqual(res.data["user"]["full_name"], "Sara Tesfaye")
        self.assertFalse(res.data["user"]["is_email_verified"])

        user = User.objects.get(username="sara_t")
        self.assertNotEqual(user.password, "StrongPassword!2026")
        self.assertTrue(user.check_password("StrongPassword!2026"))
        self.assertFalse(user.profile.is_email_verified)

    def test_user_registration_validation_errors(self) -> None:
        # Missing required fields
        missing_res = self.client.post("/api/auth/register/", {"username": "only_user"}, format="json")
        self.assertEqual(missing_res.status_code, 400)

        # Invalid email
        bad_email = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Test User",
                "username": "testuser1",
                "email": "not-an-email",
                "password": "StrongPassword!2026",
                "password_confirm": "StrongPassword!2026",
            },
            format="json",
        )
        self.assertEqual(bad_email.status_code, 400)

        # Weak password
        weak_pw = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Test User",
                "username": "testuser2",
                "email": "test2@example.com",
                "password": "123",
                "password_confirm": "123",
            },
            format="json",
        )
        self.assertEqual(weak_pw.status_code, 400)

        # Password mismatch
        mismatch = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Test User",
                "username": "testuser3",
                "email": "test3@example.com",
                "password": "StrongPassword!2026",
                "password_confirm": "DifferentPassword!2026",
            },
            format="json",
        )
        self.assertEqual(mismatch.status_code, 400)

        # Duplicate email (case-insensitive)
        self.client.post(
            "/api/auth/register/",
            {
                "full_name": "First User",
                "username": "first_u",
                "email": "dup@example.com",
                "password": "StrongPassword!2026",
                "password_confirm": "StrongPassword!2026",
            },
            format="json",
        )
        dup_res = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Second User",
                "username": "second_u",
                "email": "DUP@example.com",
                "password": "StrongPassword!2026",
                "password_confirm": "StrongPassword!2026",
            },
            format="json",
        )
        self.assertEqual(dup_res.status_code, 400)
