"""Receipts: finding past sales, opening one, and keeping stores apart."""

import csv
from datetime import datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

from apps.accounts.models import Workspace
from apps.inventory.models import Product
from apps.sales.models import Sale
from tests.helpers import AccountTestCase
from tests.test_checkout import add_product

URL = "/api/sales/"
STORE_TIME = ZoneInfo("Africa/Addis_Ababa")


class ReceiptTests(AccountTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.cashier = self.add_member("almaz", "cashier")
        self.client.force_authenticate(self.cashier)

    def sell(self, number: str, *, at: datetime | None = None, store=None, **details) -> Sale:
        sale = Sale.objects.create(
            workspace=store or self.store,
            receipt_number=number,
            cashier=details.pop("cashier", self.owner),
            total=Decimal("10.00"),
            **details,
        )
        if at:
            Sale.objects.filter(pk=sale.pk).update(created_at=at)
        return sale

    def find(self, **params) -> list[str]:
        response = self.client.get(URL, params)
        self.assertEqual(response.status_code, 200, response.data)
        return [sale["receipt_number"] for sale in response.data["results"]]

    def test_search_by_receipt_number_customer_or_cashier(self) -> None:
        self.sell("EPOS-1", customer_name="Abebe Bikila")
        self.sell("EPOS-2", cashier=self.cashier)
        self.assertEqual(self.find(search="epos-1"), ["EPOS-1"])
        self.assertEqual(self.find(search=" bikila "), ["EPOS-1"])
        self.assertEqual(self.find(search="ALMAZ"), ["EPOS-2"])
        self.assertEqual(self.find(search=""), ["EPOS-2", "EPOS-1"])
        self.assertEqual(self.find(search="nobody"), [])

    def test_date_range_includes_both_days(self) -> None:
        self.sell("BEFORE", at=datetime(2026, 3, 1, 23, 59, 59, tzinfo=STORE_TIME))
        self.sell("FIRST", at=datetime(2026, 3, 2, 0, 0, tzinfo=STORE_TIME))
        self.sell("LAST", at=datetime(2026, 3, 3, 23, 59, 59, tzinfo=STORE_TIME))
        self.sell("AFTER", at=datetime(2026, 3, 4, 0, 0, tzinfo=STORE_TIME))
        self.assertEqual(self.find(date_from="2026-03-02", date_to="2026-03-03"), ["LAST", "FIRST"])
        self.assertEqual(self.find(date_from="2026-03-04"), ["AFTER"])
        self.assertEqual(self.find(date_to="2026-03-01"), ["BEFORE"])
        self.assertEqual(self.find(date_from="2026-03-02", search="last"), ["LAST"])

    def test_wrong_dates_are_refused(self) -> None:
        for params, field in (
            ({"date_from": "yesterday"}, "date_from"),
            ({"date_from": "2026-03-03", "date_to": "2026-03-02"}, "date_to"),
        ):
            response = self.client.get(URL, params)
            self.assertEqual(response.status_code, 400, params)
            self.assertIn(field, response.data)

    def test_receipts_come_in_pages_of_20_newest_first(self) -> None:
        same_moment = datetime(2026, 3, 1, tzinfo=STORE_TIME)
        for number in range(21):
            self.sell(f"R-{number}", at=same_moment)
        response = self.client.get(URL)
        self.assertEqual((response.data["count"], len(response.data["results"])), (21, 20))
        self.assertEqual(response.data["results"][0]["receipt_number"], "R-20")
        self.assertEqual(self.find(page=2), ["R-0"])

    def test_receipt_keeps_the_details_of_the_sale(self) -> None:
        product = add_product(self.store, "TEA", 5, "12.50")
        sale = self.client.post(
            f"{URL}checkout/", {"items": [{"sku": "TEA", "quantity": 2}]}, format="json"
        ).data
        Product.objects.filter(pk=product.pk).update(name="Coffee", unit_price=Decimal("99.00"))

        receipt = self.client.get(f"{URL}{sale['receipt_number']}/")
        self.assertEqual(receipt.status_code, 200)
        self.assertEqual(receipt.data, sale)
        self.assertEqual((receipt.data["store_name"], receipt.data["total"]), ("Corner Shop", 25.0))
        self.assertEqual(
            dict(receipt.data["items"][0]),
            {"sku": "TEA", "name": "Product TEA", "quantity": 2, "unit_price": 12.5, "subtotal": 25.0},
        )

    def test_another_stores_receipts_are_hidden(self) -> None:
        other = Workspace.objects.create_with_owner(self.add_user("other"), "Other")
        self.sell("THEIRS", store=other)
        self.assertEqual(self.find(), [])
        self.assertEqual(self.find(search="THEIRS"), [])
        self.assertEqual(self.client.get(f"{URL}THEIRS/").status_code, 404)

    def test_receipts_need_sign_in_and_cannot_be_changed(self) -> None:
        self.sell("EPOS-1")
        for method in ("put", "patch", "delete"):
            response = getattr(self.client, method)(f"{URL}EPOS-1/", {}, format="json")
            self.assertEqual(response.status_code, 405, method)
        self.client.force_authenticate(None)
        for url in (URL, f"{URL}EPOS-1/"):
            self.assertEqual(self.client.get(url).status_code, 401)

    def export(self, **params) -> list[dict]:
        response = self.client.get(f"{URL}export/", params)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "text/csv; charset=utf-8")
        return list(csv.DictReader(response.content.decode().splitlines()))

    def test_export_has_every_matching_receipt(self) -> None:
        self.client.force_authenticate(self.owner)
        add_product(self.store, "TEA", 5, "12.50")
        sale = self.client.post(
            f"{URL}checkout/",
            {"items": [{"sku": "TEA", "quantity": 2}], "customer_name": "አበበ, Jr"},
            format="json",
        ).data
        Sale.objects.update(created_at=datetime(2026, 3, 2, 0, 30, tzinfo=STORE_TIME))
        for number in range(21):
            self.sell(f"R-{number}", at=datetime(2026, 3, 1, tzinfo=STORE_TIME))
        other = Workspace.objects.create_with_owner(self.add_user("other"), "Other")
        self.sell("THEIRS", store=other)

        self.assertEqual(len(self.export()), 22)
        self.assertEqual(
            self.export(date_from="2026-03-02"),
            [
                {
                    "Receipt number": sale["receipt_number"],
                    "Date": "2026-03-02 00:30",
                    "Cashier": "owner",
                    "Customer": "አበበ, Jr",
                    "Payment": "Cash",
                    "Items": "2 x Product TEA",
                    "Total": "25.00",
                    "Currency": "ETB",
                }
            ],
        )

    def test_export_does_not_let_a_customer_name_run_as_a_formula(self) -> None:
        self.client.force_authenticate(self.owner)
        self.sell("EPOS-1", customer_name="=1+1")
        self.assertEqual(self.export()[0]["Customer"], "'=1+1")

    def test_export_is_for_owners_and_managers(self) -> None:
        self.assertEqual(self.client.get(f"{URL}export/").status_code, 403)
        self.client.force_authenticate(self.add_member("manager", "manager"))
        self.assertEqual(self.export(), [])
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(f"{URL}export/").status_code, 401)
