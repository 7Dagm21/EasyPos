"""Checkout: what is saved, what is refused, and two checkouts at the same time."""

from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db import connection
from django.test import TransactionTestCase, skipUnlessDBFeature
from rest_framework.exceptions import ValidationError

from apps.accounts.models import Workspace
from apps.inventory.models import Category, Product, StockMovement
from apps.sales.models import Sale
from tests.helpers import AccountTestCase

URL = "/api/sales/checkout/"


def add_product(store, sku: str, stock: int, price: str = "10.00", **details) -> Product:
    category, _ = Category.objects.get_or_create(workspace=store, name="Food")
    return Product.objects.create(
        workspace=store,
        category=category,
        sku=sku,
        name=f"Product {sku}",
        unit_price=Decimal(price),
        stock=stock,
        **details,
    )


class CheckoutTests(AccountTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.tea = add_product(self.store, "TEA", 5, "12.50")
        self.milk = add_product(self.store, "MILK", 3)
        self.cashier = self.add_member("cashier", "cashier")
        self.client.force_authenticate(self.cashier)

    def checkout(self, *items, status: int = 201, **details):
        payload = {"items": [{"sku": sku, "quantity": n} for sku, n in items], **details}
        response = self.client.post(URL, payload, format="json")
        self.assertEqual(response.status_code, status, response.data)
        return response.data

    def assert_nothing_sold(self) -> None:
        stock = dict(Product.objects.filter(workspace=self.store).values_list("sku", "stock"))
        self.assertEqual((stock["TEA"], stock["MILK"]), (5, 3))
        self.assertFalse(Sale.objects.exists())
        self.assertFalse(StockMovement.objects.exists())

    def test_sale_is_saved_and_taken_out_of_stock(self) -> None:
        sale = self.checkout(
            ("TEA", 2), ("MILK", 1), payment_method="mobile", customer_name="  Abebe  "
        )
        self.assertEqual((sale["total"], sale["payment_method"]), (35.0, "mobile"))
        self.assertEqual((sale["customer_name"], sale["cashier_username"]), ("Abebe", "cashier"))
        self.assertEqual([item["subtotal"] for item in sale["items"]], [25.0, 10.0])
        self.tea.refresh_from_db()
        self.assertEqual(self.tea.stock, 3)
        movements = StockMovement.objects.filter(reference=sale["receipt_number"])
        self.assertEqual(sorted(movements.values_list("quantity_delta", flat=True)), [-2, -1])

    def test_customer_name_and_payment_method_are_optional(self) -> None:
        sale = self.checkout(("TEA", 1))
        self.assertEqual((sale["customer_name"], sale["payment_method"]), ("", "cash"))
        self.checkout(("TEA", 1), customer_name="x" * 101, status=400)

    def test_one_failed_line_leaves_everything_unchanged(self) -> None:
        error = self.checkout(("TEA", 2), ("MILK", 4), status=400)
        self.assertEqual(error["detail"], "Only 3 of Product MILK in stock, not 4.")
        self.checkout(("TEA", 1), ("NOPE", 1), status=400)
        self.checkout(status=400)
        self.checkout(("TEA", 0), status=400)
        self.assert_nothing_sold()

    def test_the_same_product_twice_counts_together(self) -> None:
        self.checkout(("TEA", 3), ("tea", 3), status=400)
        self.assert_nothing_sold()
        self.assertEqual(len(self.checkout(("TEA", 3), ("tea", 2))["items"]), 1)

    def test_archived_and_other_stores_products_cannot_be_sold(self) -> None:
        add_product(self.store, "OLD", 5, is_active=False)
        other = Workspace.objects.create_with_owner(self.add_user("other"), "Other")
        add_product(other, "THEIRS", 5)
        self.checkout(("OLD", 1), status=400)
        self.checkout(("THEIRS", 1), status=400)
        self.assert_nothing_sold()

    def test_checkout_needs_sign_in(self) -> None:
        self.client.force_authenticate(None)
        self.checkout(("TEA", 1), status=401)


class CompetingCheckoutTests(TransactionTestCase):
    """Runs on PostgreSQL only: SQLite has no row locks."""

    @skipUnlessDBFeature("has_select_for_update")
    def test_the_last_unit_is_sold_once(self) -> None:
        cashier = get_user_model().objects.create_user("cashier")
        store = Workspace.objects.create_with_owner(cashier, "Corner Shop")
        add_product(store, "A", 1)
        add_product(store, "B", 1)

        def buy(skus) -> bool:
            try:
                Sale.objects.checkout(store, cashier, dict.fromkeys(skus, 1))
                return True
            except ValidationError:
                return False
            finally:
                connection.close()

        # Opposite orders would deadlock if rows were locked in the order of the cart.
        with ThreadPoolExecutor(8) as pool:
            sold = list(pool.map(buy, [("A", "B"), ("B", "A")] * 4))

        self.assertEqual(sold.count(True), 1)
        self.assertEqual(Sale.objects.count(), 1)
        self.assertEqual(set(Product.objects.values_list("stock", flat=True)), {0})
