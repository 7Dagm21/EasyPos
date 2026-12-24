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

from datetime import timedelta

from django.contrib.auth import get_user_model  # noqa: E402
from django.core import mail  # noqa: E402
from django.core.management import call_command  # noqa: E402
from django.test import override_settings  # noqa: E402
from django.utils import timezone  # noqa: E402
from rest_framework.test import APITestCase  # noqa: E402

from apps.accounts.models import EmailOTP, UserProfile, Workspace  # noqa: E402
from apps.inventory.models import Category, Product, StockMovement  # noqa: E402

User = get_user_model()


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class EasyPOSAPITests(APITestCase):
    """Verify Django API endpoints, JWT auth, atomic checkout, and secret loading."""

    def setUp(self) -> None:
        self.cashier = User.objects.create_user(username="cashier1", password="1234")
        UserProfile.objects.create(
            user=self.cashier,
            full_name="Demo Cashier",
            role="cashier",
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
        # Verify role in /api/auth/users/me/ reflects WorkspaceMembership ("owner")
        self.assertEqual(me_res.data["role"], "owner")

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

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_otp_email_verification_and_login_flow(self) -> None:
        import re

        mail.outbox.clear()
        reg_res = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Dawit Bekele",
                "username": "dawit_b",
                "email": "dawit@example.com",
                "password": "StrongPassword!2026",
                "password_confirm": "StrongPassword!2026",
            },
            format="json",
        )
        self.assertEqual(reg_res.status_code, 201)
        self.assertEqual(len(mail.outbox), 1)
        match = re.search(r"\b(\d{6})\b", mail.outbox[0].body)
        self.assertIsNotNone(match)
        otp_code = match.group(1)

        otp_row = EmailOTP.objects.get(email="dawit@example.com", is_used=False)
        self.assertNotEqual(otp_row.code_hash, otp_code)

        # Unverified user cannot log in
        unverified_login = self.client.post(
            "/api/auth/jwt/create/",
            {"username": "dawit_b", "password": "StrongPassword!2026"},
            format="json",
        )
        self.assertEqual(unverified_login.status_code, 401)

        # Wrong OTP increments attempts
        wrong_res = self.client.post(
            "/api/auth/verify-otp/",
            {"email": "dawit@example.com", "otp": "000000" if otp_code != "000000" else "999999"},
            format="json",
        )
        self.assertEqual(wrong_res.status_code, 400)
        otp_row.refresh_from_db()
        self.assertEqual(otp_row.attempts, 1)

        # Correct OTP verifies account
        ok_res = self.client.post(
            "/api/auth/verify-otp/",
            {"email": "dawit@example.com", "otp": otp_code},
            format="json",
        )
        self.assertEqual(ok_res.status_code, 200)
        self.assertTrue(ok_res.data["user"]["is_email_verified"])

        # Reused OTP is rejected
        reuse_res = self.client.post(
            "/api/auth/verify-otp/",
            {"email": "dawit@example.com", "otp": otp_code},
            format="json",
        )
        self.assertEqual(reuse_res.status_code, 400)

        # Verified user can log in
        verified_login = self.client.post(
            "/api/auth/jwt/create/",
            {"username": "dawit_b", "password": "StrongPassword!2026"},
            format="json",
        )
        self.assertEqual(verified_login.status_code, 200)
        self.assertIn("access", verified_login.data)

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_otp_expiry_max_attempts_and_resend_cooldown(self) -> None:
        mail.outbox.clear()
        self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Hanna Girma",
                "username": "hanna_g",
                "email": "hanna@example.com",
                "password": "StrongPassword!2026",
                "password_confirm": "StrongPassword!2026",
            },
            format="json",
        )

        # Resend cooldown blocks immediate resend
        cooldown_res = self.client.post(
            "/api/auth/resend-otp/",
            {"email": "hanna@example.com"},
            format="json",
        )
        self.assertEqual(cooldown_res.status_code, 429)
        self.assertIn("retry_after", cooldown_res.data)

        # Expired OTP rejected
        otp_row = EmailOTP.objects.get(email="hanna@example.com", is_used=False)
        EmailOTP.objects.filter(pk=otp_row.pk).update(
            expires_at=timezone.now() - timedelta(minutes=1),
            created_at=timezone.now() - timedelta(minutes=5),
        )
        expired_res = self.client.post(
            "/api/auth/verify-otp/",
            {"email": "hanna@example.com", "otp": "123456"},
            format="json",
        )
        self.assertEqual(expired_res.status_code, 400)

        # Resend succeeds after cooldown
        resend_ok = self.client.post(
            "/api/auth/resend-otp/",
            {"email": "hanna@example.com"},
            format="json",
        )
        self.assertEqual(resend_ok.status_code, 200)
        self.assertEqual(len(mail.outbox), 2)

        # Max failed attempts (5) locks out OTP
        for _ in range(5):
            attempt_res = self.client.post(
                "/api/auth/verify-otp/",
                {"email": "hanna@example.com", "otp": "000000"},
                format="json",
            )
        self.assertEqual(attempt_res.status_code, 429)

    def test_workspace_crud_duplicate_prevention_and_ownership(self) -> None:
        # Unauthenticated rejected
        self.assertEqual(self.client.get("/api/auth/workspace/").status_code, 401)

        # Cashier1 creates and updates own workspace (after removing default test workspace)
        self.workspace.delete()
        self._authenticate()
        self.assertEqual(self.client.get("/api/auth/workspace/").status_code, 404)

        create_res = self.client.post(
            "/api/auth/workspace/",
            {"name": "Cashier1 Store", "description": "Primary counter"},
            format="json",
        )
        self.assertEqual(create_res.status_code, 201)
        ws_id = create_res.data["id"]
        self.assertEqual(create_res.data["owner_username"], "cashier1")

        # Duplicate workspace creation prevented
        dup_res = self.client.post(
            "/api/auth/workspace/",
            {"name": "Second Store"},
            format="json",
        )
        self.assertEqual(dup_res.status_code, 400)

        # Retrieve and update own workspace
        get_res = self.client.get("/api/auth/workspace/")
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(get_res.data["name"], "Cashier1 Store")

        patch_res = self.client.patch(
            "/api/auth/workspace/",
            {"name": "Updated Store", "description": "Main branch"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data["name"], "Updated Store")

        # Another verified user cannot view or modify cashier1's workspace
        other = User.objects.create_user(username="other_user", password="OtherPassword!2026")
        UserProfile.objects.create(
            user=other, full_name="Other User", role="cashier", is_email_verified=True
        )
        other_login = self.client.post(
            "/api/auth/jwt/create/",
            {"username": "other_user", "password": "OtherPassword!2026"},
            format="json",
        )
        self.assertEqual(other_login.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {other_login.data['access']}")

        self.assertEqual(self.client.get(f"/api/auth/workspaces/{ws_id}/").status_code, 403)
        self.assertEqual(
            self.client.patch(
                f"/api/auth/workspaces/{ws_id}/",
                {"name": "Hijacked"},
                format="json",
            ).status_code,
            403,
        )

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_auto_workspace_created_on_email_verification(self) -> None:
        import re

        mail.outbox.clear()
        self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Meron Tadesse",
                "username": "meron_t",
                "email": "meron@example.com",
                "password": "StrongPassword!2026",
                "password_confirm": "StrongPassword!2026",
            },
            format="json",
        )
        otp_code = re.search(r"\b(\d{6})\b", mail.outbox[0].body).group(1)
        verify_res = self.client.post(
            "/api/auth/verify-otp/",
            {"email": "meron@example.com", "otp": otp_code},
            format="json",
        )
        self.assertEqual(verify_res.status_code, 200)
        user = User.objects.get(username="meron_t")
        ws = Workspace.objects.get(owner=user)
        self.assertIn("Meron Tadesse", ws.name)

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
            user=user_b, full_name="Owner B", role="cashier", is_email_verified=True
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

    def test_rbac_owner_manager_cashier_and_escalation_prevention(self) -> None:
        # Owner (self.cashier) creates a Manager and a Cashier in self.workspace
        self._authenticate()
        mgr_res = self.client.post(
            "/api/auth/workspace/members/",
            {
                "username": "ws_manager",
                "email": "mgr@example.com",
                "full_name": "Store Manager",
                "password": "StrongPassword!2026",
                "role": "manager",
            },
            format="json",
        )
        self.assertEqual(mgr_res.status_code, 201)
        mgr_member_id = mgr_res.data["id"]

        csh_res = self.client.post(
            "/api/auth/workspace/members/",
            {
                "username": "ws_cashier",
                "email": "csh@example.com",
                "full_name": "Store Cashier",
                "password": "StrongPassword!2026",
                "role": "cashier",
            },
            format="json",
        )
        self.assertEqual(csh_res.status_code, 201)
        csh_member_id = csh_res.data["id"]

        # Owner cannot assign Owner role to another user
        esc_res = self.client.post(
            "/api/auth/workspace/members/",
            {
                "username": "ws_owner2",
                "email": "o2@example.com",
                "full_name": "Fake Owner",
                "password": "StrongPassword!2026",
                "role": "owner",
            },
            format="json",
        )
        self.assertEqual(esc_res.status_code, 403)

        # Log in as Manager: can manage inventory/reconciliation & add cashiers, cannot edit workspace or promote to owner
        mgr_login = self.client.post(
            "/api/auth/jwt/create/",
            {"username": "ws_manager", "password": "StrongPassword!2026"},
            format="json",
        )
        self.assertEqual(mgr_login.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {mgr_login.data['access']}")

        self.assertEqual(self.client.get("/api/reconciliation/summary/").status_code, 200)
        self.assertEqual(
            self.client.patch("/api/auth/workspace/", {"name": "Renamed"}, format="json").status_code,
            403,
        )
        self.assertEqual(
            self.client.patch(
                f"/api/auth/workspace/members/{mgr_member_id}/",
                {"role": "owner"},
                format="json",
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.patch(
                f"/api/auth/workspace/members/{csh_member_id}/",
                {"role": "manager"},
                format="json",
            ).status_code,
            403,
        )

        # Log in as Cashier: can list products and checkout, cannot edit inventory, view reconciliation, or manage users/workspace
        csh_login = self.client.post(
            "/api/auth/jwt/create/",
            {"username": "ws_cashier", "password": "StrongPassword!2026"},
            format="json",
        )
        self.assertEqual(csh_login.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {csh_login.data['access']}")

        self.assertEqual(self.client.get("/api/inventory/products/").status_code, 200)
        self.assertEqual(
            self.client.post(
                "/api/sales/checkout/",
                {"items": [{"sku": "SKU-101", "quantity": 1}], "payment_method": "cash"},
                format="json",
            ).status_code,
            201,
        )
        self.assertEqual(
            self.client.post(
                "/api/inventory/products/",
                {
                    "sku": "SKU-999",
                    "name": "Unauthorized Item",
                    "category": "Test",
                    "unit_price": "10.00",
                    "stock": 5,
                },
                format="json",
            ).status_code,
            403,
        )
        self.assertEqual(self.client.get("/api/reconciliation/summary/").status_code, 403)
        self.assertEqual(self.client.get("/api/auth/workspace/members/").status_code, 403)
        self.assertEqual(
            self.client.patch("/api/auth/workspace/", {"name": "Hacked"}, format="json").status_code,
            403,
        )

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_user_profile_management_and_security(self) -> None:
        # Unauthenticated rejected
        self.assertEqual(self.client.get("/api/auth/profile/").status_code, 401)

        self._authenticate()
        get_res = self.client.get("/api/auth/profile/")
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(get_res.data["username"], "cashier1")
        self.assertEqual(get_res.data["role"], "owner")
        self.assertTrue(get_res.data["is_email_verified"])
        self.assertNotIn("password", get_res.data)

        # Invalid blank full_name rejected
        bad_res = self.client.patch(
            "/api/auth/profile/",
            {"full_name": "   "},
            format="json",
        )
        self.assertEqual(bad_res.status_code, 400)

        # Update full_name; attempted role/workspace escalation is ignored
        patch_res = self.client.patch(
            "/api/auth/profile/",
            {"full_name": "Updated Cashier Name", "role": "superuser", "workspace": {"id": 999}},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data["full_name"], "Updated Cashier Name")
        self.assertEqual(patch_res.data["role"], "owner")
        self.assertEqual(patch_res.data["workspace"]["id"], self.workspace.id)

        # Email change resets is_email_verified and sends a new OTP
        mail.outbox.clear()
        email_res = self.client.patch(
            "/api/auth/profile/",
            {"email": "new.cashier1@example.com"},
            format="json",
        )
        self.assertEqual(email_res.status_code, 200)
        self.assertEqual(email_res.data["email"], "new.cashier1@example.com")
        self.assertFalse(email_res.data["is_email_verified"])
        self.assertEqual(len(mail.outbox), 1)

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_change_password_and_forgot_reset_password_flow(self) -> None:
        import re

        self.cashier.email = "cashier1@example.com"
        self.cashier.save(update_fields=["email"])
        self._authenticate()

        # Wrong current password rejected
        wrong_pw = self.client.post(
            "/api/auth/change-password/",
            {
                "current_password": "wrong",
                "new_password": "NewStrongPassword!2026",
                "new_password_confirm": "NewStrongPassword!2026",
            },
            format="json",
        )
        self.assertEqual(wrong_pw.status_code, 400)

        # Weak password & mismatch rejected
        weak_pw = self.client.post(
            "/api/auth/change-password/",
            {
                "current_password": "1234",
                "new_password": "123",
                "new_password_confirm": "123",
            },
            format="json",
        )
        self.assertEqual(weak_pw.status_code, 400)

        mismatch_pw = self.client.post(
            "/api/auth/change-password/",
            {
                "current_password": "1234",
                "new_password": "NewStrongPassword!2026",
                "new_password_confirm": "Different!2026",
            },
            format="json",
        )
        self.assertEqual(mismatch_pw.status_code, 400)

        # Successful password change
        ok_pw = self.client.post(
            "/api/auth/change-password/",
            {
                "current_password": "1234",
                "new_password": "NewStrongPassword!2026",
                "new_password_confirm": "NewStrongPassword!2026",
            },
            format="json",
        )
        self.assertEqual(ok_pw.status_code, 200)
        self.cashier.refresh_from_db()
        self.assertTrue(self.cashier.check_password("NewStrongPassword!2026"))

        # Forgot password: identical 200 response for unregistered & registered email
        mail.outbox.clear()
        unreg_res = self.client.post(
            "/api/auth/forgot-password/",
            {"email": "nobody@example.com"},
            format="json",
        )
        reg_res = self.client.post(
            "/api/auth/forgot-password/",
            {"email": "cashier1@example.com"},
            format="json",
        )
        self.assertEqual(unreg_res.status_code, 200)
        self.assertEqual(reg_res.status_code, 200)
        self.assertEqual(unreg_res.data, reg_res.data)
        self.assertEqual(len(mail.outbox), 1)

        match = re.search(r"uid=([^&\s]+)&token=([^\s]+)", mail.outbox[0].body)
        self.assertIsNotNone(match)
        uid, token = match.group(1), match.group(2)

        # Expired / invalid token rejected
        bad_reset = self.client.post(
            "/api/auth/reset-password/",
            {
                "uid": uid,
                "token": "invalid-token",
                "new_password": "ResetStrongPassword!2026",
                "new_password_confirm": "ResetStrongPassword!2026",
            },
            format="json",
        )
        self.assertEqual(bad_reset.status_code, 400)

        # Successful reset
        ok_reset = self.client.post(
            "/api/auth/reset-password/",
            {
                "uid": uid,
                "token": token,
                "new_password": "ResetStrongPassword!2026",
                "new_password_confirm": "ResetStrongPassword!2026",
            },
            format="json",
        )
        self.assertEqual(ok_reset.status_code, 200)

        # Reused token rejected
        reuse_reset = self.client.post(
            "/api/auth/reset-password/",
            {
                "uid": uid,
                "token": token,
                "new_password": "AnotherPassword!2026",
                "new_password_confirm": "AnotherPassword!2026",
            },
            format="json",
        )
        self.assertEqual(reuse_reset.status_code, 400)

        # Login works with new password
        login_res = self.client.post(
            "/api/auth/jwt/create/",
            {"username": "cashier1", "password": "ResetStrongPassword!2026"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)

    def test_secure_logout_and_refresh_token_blacklisting(self) -> None:
        # Unauthenticated logout rejected
        self.assertEqual(
            self.client.post("/api/auth/logout/", {"refresh": "abc"}, format="json").status_code,
            401,
        )

        # Log in as cashier1 and as a second user
        login1 = self.client.post(
            "/api/auth/jwt/create/",
            {"username": "cashier1", "password": "1234"},
            format="json",
        )
        self.assertEqual(login1.status_code, 200)
        access1, refresh1 = login1.data["access"], login1.data["refresh"]

        user2 = User.objects.create_user(username="logout_u2", password="User2Password!2026")
        UserProfile.objects.create(
            user=user2, full_name="User Two", role="cashier", is_email_verified=True
        )
        Workspace.objects.create(owner=user2, name="User Two Store")
        login2 = self.client.post(
            "/api/auth/jwt/create/",
            {"username": "logout_u2", "password": "User2Password!2026"},
            format="json",
        )
        self.assertEqual(login2.status_code, 200)
        access2, refresh2 = login2.data["access"], login2.data["refresh"]

        # Invalid refresh token rejected
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access1}")
        self.assertEqual(
            self.client.post("/api/auth/logout/", {"refresh": "not-a-jwt"}, format="json").status_code,
            400,
        )

        # Cannot blacklist another user's refresh token
        self.assertEqual(
            self.client.post("/api/auth/logout/", {"refresh": refresh2}, format="json").status_code,
            403,
        )

        # Successful logout blacklists refresh1
        ok_logout = self.client.post("/api/auth/logout/", {"refresh": refresh1}, format="json")
        self.assertEqual(ok_logout.status_code, 200)

        # Blacklisted refresh1 cannot be used to refresh or log out again
        self.assertEqual(
            self.client.post("/api/auth/jwt/refresh/", {"refresh": refresh1}, format="json").status_code,
            401,
        )
        self.assertEqual(
            self.client.post("/api/auth/logout/", {"refresh": refresh1}, format="json").status_code,
            400,
        )

        # User 2's session remains unaffected
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access2}")
        self.assertEqual(
            self.client.post("/api/auth/jwt/refresh/", {"refresh": refresh2}, format="json").status_code,
            200,
        )

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_email_delivery_failure_handled_gracefully(self) -> None:
        import smtplib
        from unittest.mock import patch

        with patch("apps.accounts.otp.send_mail", side_effect=smtplib.SMTPException("SMTP down")):
            res = self.client.post(
                "/api/auth/register/",
                {
                    "full_name": "Fail Mail",
                    "username": "fail_mail_u",
                    "email": "failmail@example.com",
                    "password": "StrongPassword!2026",
                    "password_confirm": "StrongPassword!2026",
                },
                format="json",
            )
        self.assertEqual(res.status_code, 503)
        user = User.objects.get(username="fail_mail_u")
        self.assertFalse(user.profile.is_email_verified)
