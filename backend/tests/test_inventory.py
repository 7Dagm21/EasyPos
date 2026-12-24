"""Integration tests for the product catalog and inventory."""

from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.models import UserProfile, Workspace, WorkspaceMembership
from apps.inventory.models import Category, Product, StockMovement

User = get_user_model()


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class InventoryTests(APITestCase):
    """Verify category management, catalog CRUD/search, stock movements, and alerts."""

    def setUp(self) -> None:
        self.cashier = User.objects.create_user(username="cashier1", password="1234")
        UserProfile.objects.create(
            user=self.cashier,
            full_name="Demo Cashier",
            is_email_verified=True,
        )

        self.manager = User.objects.create_user(username="manager1", password="9999")
        UserProfile.objects.create(
            user=self.manager,
            full_name="Demo Manager",
            is_email_verified=True,
        )

        self.workspace = Workspace.objects.create(name="Main Store", owner=self.manager)
        WorkspaceMembership.objects.create(workspace=self.workspace, user=self.manager, role="manager")
        WorkspaceMembership.objects.create(workspace=self.workspace, user=self.cashier, role="cashier")

        self.beverages = Category.objects.create(workspace=self.workspace, name="Beverages", description="Hot and cold drinks")
        self.bakery = Category.objects.create(workspace=self.workspace, name="Bakery", description="Baked goods")

        self.in_stock_item = Product.objects.create(
            workspace=self.workspace,
            sku="SKU-301",
            barcode="6291000003015",
            name="Mineral Water (500ml)",
            category=self.beverages,
            unit_price=Decimal("25.00"),
            stock=20,
            low_stock_threshold=5,
        )
        self.low_stock_item = Product.objects.create(
            workspace=self.workspace,
            sku="SKU-302",
            barcode="6291000003022",
            name="Cold Brew Bottle",
            category=self.beverages,
            unit_price=Decimal("120.00"),
            stock=3,
            low_stock_threshold=5,
        )
        self.sold_out_item = Product.objects.create(
            workspace=self.workspace,
            sku="SKU-303",
            barcode="",
            name="Sourdough Loaf",
            category=self.bakery,
            unit_price=Decimal("180.00"),
            stock=0,
            low_stock_threshold=4,
        )

    def _auth_as(self, username: str, password: str) -> None:
        res = self.client.post(
            "/api/auth/jwt/create/",
            {"username": username, "password": password},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")

    def test_category_crud_and_protect_on_delete(self) -> None:
        self._auth_as("manager1", "9999")

        list_res = self.client.get("/api/inventory/categories/")
        self.assertEqual(list_res.status_code, 200)
        bev_row = next(c for c in list_res.data if c["name"] == "Beverages")
        self.assertEqual(bev_row["product_count"], 2)
        self.assertEqual(bev_row["low_stock_count"], 1)

        create_res = self.client.post(
            "/api/inventory/categories/",
            {"name": "Snacks", "description": "Packaged snacks"},
            format="json",
        )
        self.assertEqual(create_res.status_code, 201)
        snack_id = create_res.data["id"]

        dup_res = self.client.post(
            "/api/inventory/categories/",
            {"name": "snacks"},
            format="json",
        )
        self.assertEqual(dup_res.status_code, 400)

        rename_res = self.client.patch(
            f"/api/inventory/categories/{snack_id}/",
            {"name": "Healthy Snacks"},
            format="json",
        )
        self.assertEqual(rename_res.status_code, 200)
        self.assertEqual(rename_res.data["slug"], "healthy-snacks")

        # Cannot delete category with assigned products
        protected_del = self.client.delete(f"/api/inventory/categories/{self.beverages.id}/")
        self.assertEqual(protected_del.status_code, 409)

        # Can delete unused category
        empty_del = self.client.delete(f"/api/inventory/categories/{snack_id}/")
        self.assertEqual(empty_del.status_code, 204)

    def test_product_barcode_validation_edit_and_archive(self) -> None:
        self._auth_as("manager1", "9999")

        # Duplicate non-empty barcode rejected
        dup_barcode = self.client.post(
            "/api/inventory/products/",
            {
                "sku": "SKU-304",
                "barcode": "6291000003015",
                "name": "Duplicate Barcode Item",
                "category_id": self.beverages.id,
                "unit_price": "50.00",
                "stock": 5,
            },
            format="json",
        )
        self.assertEqual(dup_barcode.status_code, 400)

        # Multiple blank barcodes are allowed
        blank_barcode = self.client.post(
            "/api/inventory/products/",
            {
                "sku": "SKU-305",
                "barcode": "",
                "name": "Croissant",
                "category_id": self.bakery.id,
                "unit_price": "75.00",
                "stock": 8,
            },
            format="json",
        )
        self.assertEqual(blank_barcode.status_code, 201)
        self.assertEqual(
            StockMovement.objects.filter(
                product__sku="SKU-305",
                movement_type=StockMovement.MovementType.INITIAL,
            ).count(),
            1,
        )

        # Direct stock mutation via PATCH is rejected
        direct_stock_patch = self.client.patch(
            "/api/inventory/products/SKU-305/",
            {"stock": 99},
            format="json",
        )
        self.assertEqual(direct_stock_patch.status_code, 400)

        # Archive & include_inactive
        archive_res = self.client.delete("/api/inventory/products/SKU-305/")
        self.assertEqual(archive_res.status_code, 204)

        active_only = self.client.get("/api/inventory/products/")
        self.assertNotIn("SKU-305", [p["sku"] for p in active_only.data])

        with_archived = self.client.get("/api/inventory/products/?include_inactive=true")
        self.assertIn("SKU-305", [p["sku"] for p in with_archived.data])

    def test_search_category_and_stock_status_filters(self) -> None:
        self._auth_as("cashier1", "1234")

        barcode_res = self.client.get("/api/inventory/products/?search=6291000003022")
        self.assertEqual(barcode_res.status_code, 200)
        self.assertEqual([p["sku"] for p in barcode_res.data], ["SKU-302"])

        sold_out_res = self.client.get("/api/inventory/products/?stock_status=sold_out")
        self.assertEqual([p["sku"] for p in sold_out_res.data], ["SKU-303"])

        low_stock_res = self.client.get("/api/inventory/products/?stock_status=low_stock")
        self.assertEqual([p["sku"] for p in low_stock_res.data], ["SKU-302"])

        cat_res = self.client.get("/api/inventory/products/?category=bakery")
        self.assertEqual([p["sku"] for p in cat_res.data], ["SKU-303"])

    def test_stock_movements_receiving_correction_and_cross_user_persistence(self) -> None:
        self._auth_as("manager1", "9999")

        # Receiving delivery on sold out item
        recv_res = self.client.post(
            "/api/inventory/stock-movements/",
            {
                "sku": "SKU-303",
                "movement_type": "receiving",
                "quantity": 12,
                "reference": "PO-1001",
                "reason": "Morning bakery delivery",
            },
            format="json",
        )
        self.assertEqual(recv_res.status_code, 201)
        self.assertEqual(recv_res.data["stock_before"], 0)
        self.assertEqual(recv_res.data["stock_after"], 12)
        self.assertEqual(recv_res.data["performed_by_username"], "manager1")

        # Correction setting exact count
        corr_res = self.client.post(
            "/api/inventory/stock-movements/",
            {
                "sku": "SKU-301",
                "movement_type": "correction",
                "new_stock": 18,
                "reason": "2 damaged bottles",
            },
            format="json",
        )
        self.assertEqual(corr_res.status_code, 201)
        self.assertEqual(corr_res.data["quantity_delta"], -2)
        self.assertEqual(corr_res.data["stock_after"], 18)

        # Negative resulting stock rejected atomically
        bad_corr = self.client.post(
            "/api/inventory/stock-movements/",
            {
                "sku": "SKU-301",
                "movement_type": "correction",
                "quantity_delta": -50,
                "reason": "Invalid count",
            },
            format="json",
        )
        self.assertEqual(bad_corr.status_code, 400)
        self.in_stock_item.refresh_from_db()
        self.assertEqual(self.in_stock_item.stock, 18)

        # Second user (cashier1) sees updated inventory & alerts immediately
        self._auth_as("cashier1", "1234")
        alerts_res = self.client.get("/api/inventory/alerts/")
        self.assertEqual(alerts_res.status_code, 200)
        self.assertEqual(alerts_res.data["counts"]["total_active"], 3)
        self.assertEqual(alerts_res.data["counts"]["in_stock"], 2)
        self.assertEqual(alerts_res.data["counts"]["low_stock"], 1)
        self.assertEqual(alerts_res.data["counts"]["sold_out"], 0)

        history_res = self.client.get("/api/inventory/stock-movements/?sku=SKU-303")
        self.assertEqual(history_res.status_code, 200)
        self.assertEqual(history_res.data["count"], 1)
        self.assertEqual(history_res.data["results"][0]["reference"], "PO-1001")

    def _move(self, **data):
        return self.client.post(
            "/api/inventory/stock-movements/", {"sku": "SKU-301", **data}, format="json"
        )

    def test_correction_needs_a_reason_and_an_amount(self) -> None:
        self.client.force_authenticate(self.manager)
        self.assertIn("reason", self._move(movement_type="correction", new_stock=3).data)
        self.assertIn("new_stock", self._move(movement_type="correction", reason="Count").data)
        self.assertIn("quantity", self._move(movement_type="receiving", new_stock=3).data)
        unchanged = self._move(movement_type="correction", new_stock=20, reason="Count")
        self.assertEqual(unchanged.status_code, 400)
        self.assertFalse(StockMovement.objects.exists())

        # Counting nothing on the shelf is a valid correction.
        emptied = self._move(movement_type="correction", new_stock=0, reason="Count")
        self.assertEqual((emptied.status_code, emptied.data["stock_after"]), (201, 0))

    def test_history_is_searchable_and_paginated(self) -> None:
        self.client.force_authenticate(self.manager)
        for number in range(21):
            self._move(movement_type="restock", quantity=1, reference=f"PO-{number:02}")

        url = "/api/inventory/stock-movements/"
        first = self.client.get(url).data
        self.assertEqual((first["count"], len(first["results"])), (21, 20))
        self.assertEqual(len(self.client.get(f"{url}?page=2").data["results"]), 1)
        for search, count in (("po-07", 1), ("mineral", 21), ("sourdough", 0)):
            self.assertEqual(self.client.get(f"{url}?search={search}").data["count"], count, search)

    def test_daily_totals_group_each_day(self) -> None:
        self.client.force_authenticate(self.manager)
        self._move(movement_type="receiving", quantity=10)
        self._move(movement_type="restock", quantity=5)
        self._move(movement_type="correction", quantity_delta=-4, reason="Broken")
        old = self._move(movement_type="receiving", quantity=7).data["id"]
        now = timezone.now()
        StockMovement.objects.filter(pk=old).update(created_at=now - timedelta(days=3))
        too_old = self._move(movement_type="receiving", quantity=9).data["id"]
        StockMovement.objects.filter(pk=too_old).update(created_at=now - timedelta(days=14))

        StockMovement.objects.record_initial(self.low_stock_item, self.manager, "Not counted")

        days = self.client.get("/api/inventory/stock-movements/daily/").data
        self.assertEqual(len(days), 14)
        self.assertEqual((days[-1]["units_in"], days[-1]["units_out"]), (15, 4))
        self.assertEqual((days[-4]["units_in"], days[-4]["units_out"]), (7, 0))
        self.assertEqual(sum(day["units_in"] for day in days), 22)

        def total(sku):
            url = f"/api/inventory/stock-movements/daily/?sku={sku}"
            return sum(day["units_in"] for day in self.client.get(url).data)

        self.assertEqual((total("sku-301"), total("SKU-302")), (22, 0))

    def test_best_sellers_count_recent_sales_of_the_store(self) -> None:
        def sell(product, quantity):
            StockMovement.objects.record_sale(
                {product.sku: product}, {product.sku: quantity}, self.cashier, "R-1"
            )

        sell(self.low_stock_item, 3)
        sell(self.in_stock_item, 1)
        sell(self.in_stock_item, 4)
        old = StockMovement.objects.latest("id")
        sell(self.in_stock_item, 6)
        StockMovement.objects.filter(pk=old.pk).update(
            created_at=timezone.now() - timedelta(days=14)
        )
        self.client.force_authenticate(self.manager)
        url = "/api/inventory/stock-movements/best-sellers/"
        sellers = [(row["name"], row["units_sold"]) for row in self.client.get(url).data]
        self.assertEqual(sellers, [("Mineral Water (500ml)", 7), ("Cold Brew Bottle", 3)])

        other = User.objects.create_user(username="other_owner")
        Workspace.objects.create_with_owner(other, "Other")
        self.client.force_authenticate(other)
        self.assertEqual(self.client.get(url).data, [])


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class InventoryIsolationTests(APITestCase):
    """Verify that stores cannot reach each other's inventory and cashiers cannot change it."""

    def setUp(self) -> None:
        self.owner_a, self.store_a = self.add_store("owner_a")
        self.owner_b, self.store_b = self.add_store("owner_b")
        self.cashier_a = User.objects.create_user(username="cashier_a")
        WorkspaceMembership.objects.create(
            workspace=self.store_a, user=self.cashier_a, role="cashier"
        )
        # Store B's product is created first so an unscoped SKU lookup would pick the wrong row.
        self.category_b, self.product_b = self.add_product(self.store_b, stock=0)
        self.category_a, self.product_a = self.add_product(self.store_a, stock=10)

    def add_store(self, username):
        owner = User.objects.create_user(username=username)
        store = Workspace.objects.create(owner=owner, name=f"{username} store")
        WorkspaceMembership.objects.create(workspace=store, user=owner, role="owner")
        return owner, store

    def add_product(self, store, stock):
        category = Category.objects.create(workspace=store, name="Drinks")
        product = Product.objects.create(
            workspace=store,
            sku="SKU-1",
            barcode="111",
            name="Water",
            category=category,
            unit_price=Decimal("10.00"),
            stock=stock,
        )
        return category, product

    def receive(self, sku="SKU-1"):
        return self.client.post(
            "/api/inventory/stock-movements/",
            {"sku": sku, "movement_type": "receiving", "quantity": 3},
            format="json",
        )

    def test_shared_sku_adjusts_only_own_store(self) -> None:
        self.client.force_authenticate(self.owner_a)
        self.assertEqual(self.receive().status_code, 201)
        self.product_a.refresh_from_db()
        self.product_b.refresh_from_db()
        self.assertEqual((self.product_a.stock, self.product_b.stock), (13, 0))

    def test_other_store_sku_is_rejected(self) -> None:
        Product.objects.filter(pk=self.product_b.pk).update(sku="ONLY-B")
        self.client.force_authenticate(self.owner_a)
        self.assertEqual(self.receive("ONLY-B").status_code, 400)
        self.assertFalse(StockMovement.objects.exists())

    def test_history_and_alerts_show_only_own_store(self) -> None:
        self.client.force_authenticate(self.owner_b)
        movement_id = self.receive().data["id"]

        self.client.force_authenticate(self.owner_a)
        history = self.client.get("/api/inventory/stock-movements/?sku=SKU-1").data
        self.assertEqual(history["results"], [])
        days = self.client.get("/api/inventory/stock-movements/daily/").data
        self.assertEqual(sum(day["units_in"] for day in days), 0)
        detail = self.client.get(f"/api/inventory/stock-movements/{movement_id}/")
        self.assertEqual(detail.status_code, 404)
        alerts = self.client.get("/api/inventory/alerts/").data
        self.assertEqual(alerts["counts"]["total_active"], 1)
        self.assertEqual(alerts["low_stock_products"], [])

    def test_cashier_can_read_but_not_write(self) -> None:
        self.client.force_authenticate(self.cashier_a)
        category_url = f"/api/inventory/categories/{self.category_a.id}/"
        for url in ("categories/", "products/", "stock-movements/", "alerts/"):
            self.assertEqual(self.client.get(f"/api/inventory/{url}").status_code, 200, url)

        responses = [
            self.receive(),
            self.client.post("/api/inventory/categories/", {"name": "New"}, format="json"),
            self.client.patch(category_url, {"name": "Renamed"}, format="json"),
            self.client.put(category_url, {"name": "Renamed"}, format="json"),
            self.client.delete(category_url),
            self.client.post("/api/inventory/products/", {"sku": "X"}, format="json"),
            self.client.patch("/api/inventory/products/SKU-1/", {"name": "X"}, format="json"),
            self.client.delete("/api/inventory/products/SKU-1/"),
        ]
        self.assertEqual([r.status_code for r in responses], [403] * len(responses))
        self.product_a.refresh_from_db()
        self.assertEqual((self.product_a.stock, self.product_a.is_active), (10, True))

    def test_categories_are_private_to_each_store(self) -> None:
        self.client.force_authenticate(self.owner_a)
        listed = self.client.get("/api/inventory/categories/").data
        self.assertEqual([c["id"] for c in listed], [self.category_a.id])
        self.assertEqual(listed[0]["product_count"], 1)

        other = f"/api/inventory/categories/{self.category_b.id}/"
        self.assertEqual(self.client.patch(other, {"name": "X"}, format="json").status_code, 404)
        self.assertEqual(self.client.delete(other).status_code, 404)

        moved = self.client.patch(
            "/api/inventory/products/SKU-1/", {"category_id": self.category_b.id}, format="json"
        )
        self.assertEqual(moved.status_code, 400)

    def test_deleting_a_store_removes_only_its_catalog(self) -> None:
        self.store_b.delete()
        self.assertEqual(Product.objects.get(), self.product_a)
        self.assertEqual(Category.objects.get(), self.category_a)

    def test_names_and_barcodes_may_repeat_across_stores_only(self) -> None:
        Category.objects.create(workspace=self.store_b, name="Snacks")
        Product.objects.filter(pk=self.product_b.pk).update(barcode="222")
        self.client.force_authenticate(self.owner_a)
        created = self.client.post("/api/inventory/categories/", {"name": "Snacks"}, format="json")
        self.assertEqual((created.status_code, created.data["slug"]), (201, "snacks"))

        def add(sku, barcode):
            return self.client.post(
                "/api/inventory/products/",
                {
                    "sku": sku,
                    "barcode": barcode,
                    "name": "Item",
                    "category_id": self.category_a.id,
                    "unit_price": "5.00",
                },
                format="json",
            )

        self.assertEqual(add("SKU-2", "222").status_code, 201)
        self.assertEqual(add("SKU-3", "111").status_code, 400)
        self.assertIn("sku", add("sku-1", "333").data)
