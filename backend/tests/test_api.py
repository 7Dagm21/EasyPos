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

from apps.accounts.models import UserProfile, Workspace  # noqa: E402
from apps.inventory.models import Category, Product, StockMovement  # noqa: E402

User = get_user_model()


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class EasyPOSAPITests(APITestCase):
    """Verify atomic checkout, store isolation, and secret loading."""

    def setUp(self) -> None:
        self.cashier = User.objects.create_user(username="cashier1", password="1234")
        UserProfile.objects.create(
            user=self.cashier,
            full_name="Demo Cashier",
            is_email_verified=True,
        )
        self.workspace = Workspace.objects.create(owner=self.cashier, name="Cashier1 Workspace")

        self.beverages = Category.objects.create(workspace=self.workspace, name="Beverages")
        self.dairy = Category.objects.create(workspace=self.workspace, name="Dairy")

        self.coffee = Product.objects.create(
            workspace=self.workspace,
            sku="SKU-101",
            barcode="6291000001011",
            name="Roasted Coffee (250g)",
            category=self.beverages,
            unit_price=Decimal("320.00"),
            stock=25,
        )
        self.milk = Product.objects.create(
            workspace=self.workspace,
            sku="SKU-103",
            barcode="6291000001035",
            name="Whole Milk (1L)",
            category=self.dairy,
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

    def test_protected_endpoints_require_auth(self) -> None:
        self.assertEqual(self.client.get("/api/auth/profile/").status_code, 401)
        self.assertEqual(self.client.get("/api/inventory/products/").status_code, 401)
        self.assertEqual(self.client.get("/api/reconciliation/summary/").status_code, 401)

    def test_inventory_products_and_atomic_checkout(self) -> None:
        self._authenticate()

        list_res = self.client.get("/api/inventory/products/")
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.data), 2)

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

        sale_movement = StockMovement.objects.filter(
            product=self.coffee,
            movement_type=StockMovement.MovementType.SALE,
        ).first()
        self.assertIsNotNone(sale_movement)
        self.assertEqual(sale_movement.quantity_delta, -2)
        self.assertEqual(sale_movement.reference, ok_res.data["receipt_number"])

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
                "barcode": "6291000002056",
                "name": "Green Tea (100g)",
                "category_id": self.beverages.id,
                "unit_price": "150.00",
                "stock": 4,
                "low_stock_threshold": 5,
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201)
        self.assertEqual(create_res.data["sku"], "SKU-205")
        self.assertEqual(create_res.data["stock_status"], "low_stock")
        self.assertEqual(create_res.data["stock_status_label"], "Low stock")

        search_res = self.client.get("/api/inventory/products/?search=Tea")
        self.assertEqual(search_res.status_code, 200)
        self.assertEqual(len(search_res.data), 1)
        self.assertEqual(search_res.data[0]["sku"], "SKU-205")

        patch_res = self.client.patch(
            "/api/inventory/products/SKU-205/",
            {"unit_price": "165.00"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data["unit_price"], 165.0)

        move_res = self.client.post(
            "/api/inventory/stock-movements/",
            {
                "sku": "SKU-205",
                "movement_type": "restock",
                "quantity": 11,
                "reason": "Shelf restock",
            },
            format="json",
        )
        self.assertEqual(move_res.status_code, 201)
        self.assertEqual(move_res.data["stock_before"], 4)
        self.assertEqual(move_res.data["stock_after"], 15)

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

    def test_workspace_data_isolation_across_inventory_sales_reconciliation(self) -> None:
        # User A (cashier1) performs a sale in their workspace
        self._authenticate()
        sale_res = self.client.post(
            "/api/sales/checkout/",
            {"items": [{"sku": "SKU-101", "quantity": 1}], "payment_method": "cash"},
            format="json",
        )
        self.assertEqual(sale_res.status_code, 201)

        # User B registers/has their own workspace
        user_b = User.objects.create_user(username="owner_b", password="OwnerBPassword!2026")
        UserProfile.objects.create(
            user=user_b, full_name="Owner B", is_email_verified=True
        )
        ws_b = Workspace.objects.create(owner=user_b, name="Owner B Store")

        login_b = self.client.post(
            "/api/auth/jwt/create/",
            {"username": "owner_b", "password": "OwnerBPassword!2026"},
            format="json",
        )
        self.assertEqual(login_b.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_b.data['access']}")

        # User B cannot see User A's products, sales, or reconciliation
        self.assertEqual(self.client.get("/api/inventory/products/").data, [])
        self.assertEqual(self.client.get("/api/inventory/products/?search=Coffee").data, [])
        self.assertEqual(self.client.get("/api/inventory/products/SKU-101/").status_code, 404)
        self.assertEqual(
            self.client.patch("/api/inventory/products/SKU-101/", {"stock": 999}, format="json").status_code,
            404,
        )
        self.assertEqual(self.client.get("/api/sales/").data["sales"], [])
        rec_b = self.client.get("/api/reconciliation/summary/").data
        self.assertEqual(rec_b["sku_count"], 0)
        self.assertEqual(rec_b["today_sales_count"], 0)

        # User B cannot assign a product to User A's workspace; same SKU is allowed in User B's workspace
        create_b = self.client.post(
            "/api/inventory/products/",
            {
                "workspace": self.workspace.id,
                "sku": "SKU-101",
                "name": "Owner B Coffee",
                "category_id": Category.objects.get_or_create(workspace=ws_b, name="Beverages")[0].id,
                "unit_price": "200.00",
                "stock": 10,
            },
            format="json",
        )
        self.assertEqual(create_b.status_code, 201, create_b.data)
        self.assertTrue(Product.objects.filter(workspace=ws_b, sku="SKU-101").exists())
        self.assertEqual(Product.objects.get(workspace=self.workspace, sku="SKU-101").name, "Roasted Coffee (250g)")
