"""Verify that databases created before workspaces and email verification upgrade cleanly."""

from decimal import Decimal
from io import StringIO

from django.core.management import call_command
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase

BEFORE_WORKSPACES = [
    ("accounts", "0001_initial"),
    ("inventory", "0002_category_stockmovement_and_product_fk"),
    ("sales", "0001_initial"),
]
BEFORE_FIX = [
    ("accounts", "0005_workspacemembership"),
    ("inventory", "0002_product_workspace"),
    ("sales", "0002_sale_workspace"),
]


class LegacyUpgradeTests(TransactionTestCase):
    """Run the real migrations against data shaped like the pre-workspace releases."""

    def migrate(self, targets):
        executor = MigrationExecutor(connection)
        executor.migrate(targets)
        return MigrationExecutor(connection).loader.project_state(targets).apps

    def migrate_to_latest(self):
        return self.migrate(MigrationExecutor(connection).loader.graph.leaf_nodes())

    def setUp(self) -> None:
        self.addCleanup(self.migrate_to_latest)
        self.old = self.migrate(BEFORE_WORKSPACES)

    def add_user(self, apps, username, role):
        user = apps.get_model("auth", "User").objects.create(username=username)
        apps.get_model("accounts", "UserProfile").objects.create(user=user, role=role)
        return user

    def add_legacy_store(self):
        cashier = self.add_user(self.old, "cashier1", "cashier")
        self.add_user(self.old, "manager1", "manager")
        category = self.old.get_model("inventory", "Category").objects.create(
            name="Bakery", slug="bakery"
        )
        self.old.get_model("inventory", "Product").objects.create(
            sku="SKU-109",
            barcode="6291000001097",
            name="Whole Grain Bread Loaf",
            category=category,
            unit_price=Decimal("65.00"),
        )
        self.old.get_model("sales", "Sale").objects.create(
            receipt_number="R-1", cashier=cashier, total=Decimal("65.00")
        )

    def assert_store_adopted(self, apps):
        workspace = apps.get_model("accounts", "Workspace").objects.get()
        self.assertEqual(workspace.owner.username, "manager1")
        members = apps.get_model("accounts", "WorkspaceMembership").objects.filter(
            workspace=workspace
        )
        self.assertEqual(
            dict(members.values_list("user__username", "role")),
            {"manager1": "owner", "cashier1": "cashier"},
        )
        product = apps.get_model("inventory", "Product").objects.get(sku="SKU-109")
        self.assertEqual(product.workspace_id, workspace.id)
        self.assertEqual(apps.get_model("sales", "Sale").objects.get().workspace_id, workspace.id)

    def test_direct_upgrade_adopts_store_and_seed_succeeds(self) -> None:
        self.add_legacy_store()
        apps = self.migrate_to_latest()
        self.assert_store_adopted(apps)
        profiles = apps.get_model("accounts", "UserProfile").objects
        self.assertFalse(profiles.filter(is_email_verified=False).exists())

        call_command("seed_data", username="manager1", stdout=StringIO())
        products = apps.get_model("inventory", "Product").objects
        self.assertEqual(products.filter(sku="SKU-109").count(), 1)
        self.assertEqual(products.values("workspace").distinct().count(), 1)
        self.assertEqual(apps.get_model("accounts", "Workspace").objects.count(), 1)

    def test_already_upgraded_database_excludes_later_registrations(self) -> None:
        self.add_legacy_store()
        partial = self.migrate(BEFORE_FIX)
        # Registered after the upgrade; the OTP email failed, so no EmailOTP row exists.
        newcomer = self.add_user(partial, "newcomer", "cashier")

        apps = self.migrate_to_latest()
        self.assert_store_adopted(apps)
        profiles = apps.get_model("accounts", "UserProfile").objects
        self.assertFalse(profiles.get(user_id=newcomer.id).is_email_verified)
        self.assertTrue(profiles.get(user__username="cashier1").is_email_verified)

    def test_conflicting_sku_is_left_unassigned(self) -> None:
        self.add_legacy_store()
        partial = self.migrate(BEFORE_FIX)
        manager = partial.get_model("auth", "User").objects.get(username="manager1")
        workspace = partial.get_model("accounts", "Workspace").objects.create(
            owner=manager, name="Existing"
        )
        Product = partial.get_model("inventory", "Product")
        legacy = Product.objects.get(sku="SKU-109")
        Product.objects.create(
            workspace=workspace,
            sku="SKU-109",
            name="Newer bread",
            category_id=legacy.category_id,
            unit_price=Decimal("70.00"),
        )

        apps = self.migrate_to_latest()
        product = apps.get_model("inventory", "Product").objects.get(pk=legacy.pk)
        self.assertIsNone(product.workspace_id)
        self.assertEqual(apps.get_model("sales", "Sale").objects.get().workspace_id, workspace.id)

    def test_shared_categories_are_split_and_merge_back(self) -> None:
        old = self.migrate(BEFORE_FIX)
        Category = old.get_model("inventory", "Category")
        Product = old.get_model("inventory", "Product")
        stores = []
        for name in ("a", "b"):
            owner = self.add_user(old, name, "manager")
            stores.append(
                old.get_model("accounts", "Workspace").objects.create(owner=owner, name=name).id
            )
        shared = Category.objects.create(name="Shared", slug="shared", description="Kept")
        only_b = Category.objects.create(name="Only B", slug="only-b")
        Category.objects.create(name="Unused", slug="unused")
        for store, category in ((0, shared), (1, shared), (1, only_b)):
            Product.objects.create(
                workspace_id=stores[store],
                sku=category.slug,
                name="Item",
                category=category,
                unit_price=Decimal("1.00"),
            )

        apps = self.migrate_to_latest()
        rows = apps.get_model("inventory", "Category").objects.values_list("workspace_id", "name")
        self.assertCountEqual(
            rows,
            [
                (stores[0], "Shared"),
                (stores[0], "Unused"),
                (stores[1], "Shared"),
                (stores[1], "Only B"),
                (stores[1], "Unused"),
            ],
        )
        for product in apps.get_model("inventory", "Product").objects.select_related("category"):
            self.assertEqual(product.category.workspace_id, product.workspace_id)
            self.assertEqual(product.category.slug, product.sku)

        apps = self.migrate(BEFORE_FIX)
        names = apps.get_model("inventory", "Category").objects.values_list("name", flat=True)
        self.assertCountEqual(names, ["Shared", "Only B", "Unused"])
        self.assertEqual(apps.get_model("inventory", "Product").objects.count(), 3)

    def test_empty_database_creates_no_workspace(self) -> None:
        apps = self.migrate_to_latest()
        self.assertFalse(apps.get_model("accounts", "Workspace").objects.exists())
