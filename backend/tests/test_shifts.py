"""Shifts: opening and closing a cash drawer, and who sees which shift."""

from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db import connection
from django.test import TransactionTestCase, skipUnlessDBFeature

from apps.accounts.models import Workspace, WorkspaceMembership
from apps.reconciliation.models import CashierShift
from apps.sales.models import Sale
from tests.helpers import AccountTestCase
from tests.test_checkout import add_product

URL = "/api/reconciliation/shifts/"


class ShiftTests(AccountTestCase):
    def setUp(self) -> None:
        super().setUp()
        add_product(self.store, "TEA", 50, "12.50")
        self.cashier = self.add_member("almaz", "cashier")
        self.client.force_authenticate(self.cashier)

    def call(self, name: str, status: int, **data):
        response = self.client.post(f"{URL}{name}/", data, format="json")
        self.assertEqual(response.status_code, status, response.data)
        return response.data

    def sell(self, quantity: int, method: str = "cash") -> Sale:
        response = self.client.post(
            "/api/sales/checkout/",
            {"items": [{"sku": "TEA", "quantity": quantity}], "payment_method": method},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        return Sale.objects.get(pk=response.data["id"])

    def seen(self) -> list[str]:
        response = self.client.get(URL)
        self.assertEqual(response.status_code, 200)
        return [shift["cashier_username"] for shift in response.data["results"]]

    def test_closing_compares_counted_cash_with_the_float_and_cash_sales(self) -> None:
        self.sell(1)  # Before the shift, so it is not part of it.
        opened = self.call("open", 201, opening_float="100.00")
        self.assertEqual((opened["opening_float"], opened["closed_at"]), (100.0, None))
        self.sell(2)
        self.sell(4, "card")
        self.sell(4, "mobile")

        current = self.client.get(f"{URL}current/").data
        self.assertEqual((current["id"], current["sales_count"]), (opened["id"], 3))
        # The cashier counts without being told the answer.
        self.assertIsNone(current["expected_cash"])

        closed = self.call("close", 200, counted_cash="120.00", notes=" Gave wrong change ")
        self.assertEqual(
            (closed["expected_cash"], closed["counted_cash"], closed["variance"]),
            (125.0, 120.0, -5.0),
        )
        self.assertEqual((closed["notes"], closed["sales_count"]), ("Gave wrong change", 3))
        self.assertIsNotNone(closed["closed_at"])
        self.assertEqual(self.client.get(f"{URL}current/").status_code, 204)
        self.assertIsNone(self.sell(1).shift)

    def test_a_shift_without_cash_sales_expects_the_float(self) -> None:
        self.call("open", 201, opening_float="0")
        self.assertEqual(self.call("close", 200, counted_cash="0")["variance"], 0)

    def test_one_open_shift_for_each_person(self) -> None:
        self.call("open", 201, opening_float="10")
        self.assertEqual(
            self.call("open", 400, opening_float="10")["detail"], "You already have an open shift."
        )
        self.client.force_authenticate(self.owner)
        self.call("open", 201, opening_float="10")
        self.assertIsNone(self.sell(1).shift.closed_at)

        self.client.force_authenticate(self.cashier)
        self.call("close", 200, counted_cash="10")
        self.assertEqual(
            self.call("close", 400, counted_cash="10")["detail"], "You have no open shift."
        )
        self.call("open", 201, opening_float="10")
        self.assertEqual(CashierShift.objects.count(), 3)

    def test_wrong_amounts_are_refused(self) -> None:
        for amount in ("-1", "abc", "", "1.234"):
            self.assertIn("opening_float", self.call("open", 400, opening_float=amount))
        self.call("open", 201, opening_float="10")
        self.assertIn("counted_cash", self.call("close", 400, counted_cash="-1"))
        self.assertIn("counted_cash", self.call("close", 400))
        self.assertIn("notes", self.call("close", 400, counted_cash="1", notes="x" * 256))

    def test_cashiers_see_their_own_shifts_and_managers_see_all(self) -> None:
        self.call("open", 201, opening_float="10")
        self.client.force_authenticate(self.owner)
        self.call("open", 201, opening_float="10")
        self.assertEqual(self.seen(), ["owner", "almaz"])
        self.client.force_authenticate(self.add_member("manager", "manager"))
        self.assertEqual(self.seen(), ["owner", "almaz"])
        self.client.force_authenticate(self.cashier)
        self.assertEqual(self.seen(), ["almaz"])

        other = self.add_user("other")
        Workspace.objects.create_with_owner(other, "Other")
        self.client.force_authenticate(other)
        self.assertEqual(self.seen(), [])
        self.client.force_authenticate(None)
        for url in (URL, f"{URL}current/"):
            self.assertEqual(self.client.get(url).status_code, 401)

    def test_sales_in_another_store_are_not_part_of_the_shift(self) -> None:
        self.call("open", 201, opening_float="10")
        other = Workspace.objects.create_with_owner(self.add_user("other"), "Other")
        WorkspaceMembership.objects.create(workspace=other, user=self.cashier, role="cashier")
        add_product(other, "TEA", 5)
        self.assertIsNone(Sale.objects.checkout(other, self.cashier, {"TEA": 1}).shift)


class CompetingShiftTests(TransactionTestCase):
    """Runs on PostgreSQL only: SQLite has no row locks."""

    @skipUnlessDBFeature("has_select_for_update")
    def test_sales_made_while_closing_are_counted_or_left_out(self) -> None:
        cashier = get_user_model().objects.create_user("cashier")
        store = Workspace.objects.create_with_owner(cashier, "Corner Shop")
        add_product(store, "TEA", 50)
        CashierShift.objects.open(store, cashier, Decimal("100"))

        def run(job) -> None:
            try:
                job()
            finally:
                connection.close()

        def sell() -> None:
            Sale.objects.checkout(store, cashier, {"TEA": 1})

        def close() -> None:
            CashierShift.objects.close(store, cashier, Decimal("100"))

        with ThreadPoolExecutor(8) as pool:
            list(pool.map(run, [sell, sell, sell, close, sell, sell, sell, sell]))

        shift = CashierShift.objects.get()
        self.assertEqual(Sale.objects.count(), 7)
        self.assertEqual(shift.expected_cash, 100 + sum(sale.total for sale in shift.sales.all()))
