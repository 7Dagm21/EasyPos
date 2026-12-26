"""Sales report: totals that agree with the receipts and the CSV file of the same days."""

import csv
from datetime import datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

from apps.accounts.models import Workspace
from apps.inventory.models import Product
from apps.sales.models import Sale
from tests.helpers import AccountTestCase
from tests.test_checkout import add_product

URL = "/api/reconciliation/reports/sales/"
STORE_TIME = ZoneInfo("Africa/Addis_Ababa")


class SalesReportTests(AccountTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.tea = add_product(self.store, "TEA", 100, "10.00")
        add_product(self.store, "MILK", 100, "45.05")
        self.client.force_authenticate(self.owner)

    def sell(self, day: int, quantities, *, hour=12, minute=0, method="cash", store=None) -> Sale:
        sale = Sale.objects.checkout(
            store or self.store, self.owner, quantities, payment_method=method
        )
        moment = datetime(2026, 3, day, hour, minute, tzinfo=STORE_TIME)
        Sale.objects.filter(pk=sale.pk).update(created_at=moment)
        return sale

    def report(self, first: str, last: str, status: int = 200):
        response = self.client.get(URL, {"date_from": first, "date_to": last})
        self.assertEqual(response.status_code, status, response.data)
        return response.data

    def test_totals_days_and_best_sellers(self) -> None:
        self.sell(2, {"TEA": 5})
        self.sell(2, {"MILK": 1}, method="card")
        self.sell(4, {"TEA": 1, "MILK": 1}, method="mobile")
        report = self.report("2026-03-02", "2026-03-04")

        self.assertEqual((report["sales_count"], report["revenue"]), (3, 150.1))
        self.assertEqual(report["average_sale"], Decimal("50.03"))
        self.assertEqual(
            [(day["date"], day["sales_count"], day["revenue"]) for day in report["days"]],
            [("2026-03-02", 2, 95.05), ("2026-03-03", 0, 0.0), ("2026-03-04", 1, 55.05)],
        )
        self.assertEqual((report["days"][0]["cash"], report["days"][0]["card"]), (50.0, 45.05))
        self.assertEqual(
            [(p["name"], p["units_sold"], p["revenue"]) for p in report["best_sellers"]],
            [("Product MILK", 2, 90.1), ("Product TEA", 6, 60.0)],
        )

    def test_past_sales_keep_their_price(self) -> None:
        self.sell(2, {"TEA": 1})
        Product.objects.filter(pk=self.tea.pk).update(unit_price=Decimal("99.00"), is_active=False)
        report = self.report("2026-03-02", "2026-03-02")
        self.assertEqual((report["revenue"], report["best_sellers"][0]["revenue"]), (10.0, 10.0))

    def test_days_start_at_midnight_in_the_store(self) -> None:
        self.sell(1, {"TEA": 1}, hour=23, minute=59)
        self.sell(2, {"TEA": 2}, hour=0)
        self.sell(3, {"TEA": 3}, hour=23, minute=59)
        self.sell(4, {"TEA": 4}, hour=0)
        self.assertEqual(self.report("2026-03-02", "2026-03-03")["revenue"], 50.0)

    def test_report_receipts_and_csv_agree(self) -> None:
        for day in range(1, 8):
            self.sell(day, {"TEA": day, "MILK": 1})
        days = {"date_from": "2026-03-03", "date_to": "2026-03-06"}
        report = self.report(*days.values())
        receipts = self.client.get("/api/sales/", days).data["results"]
        rows = self.client.get("/api/sales/export/", days).content.decode().splitlines()
        totals = [Decimal(row["Total"]) for row in csv.DictReader(rows)]

        self.assertEqual(report["sales_count"], 4)
        self.assertEqual((len(receipts), len(totals)), (4, 4))
        self.assertEqual(report["revenue"], float(sum(totals)))
        self.assertEqual(report["revenue"], float(sum(sale["total"] for sale in receipts)))
        self.assertEqual(
            report["revenue"], round(sum(p["revenue"] for p in report["best_sellers"]), 2)
        )

    def test_a_store_sees_only_its_own_sales(self) -> None:
        other = Workspace.objects.create_with_owner(self.add_user("other"), "Other")
        add_product(other, "TEA", 5)
        self.sell(2, {"TEA": 1}, store=other)
        report = self.report("2026-03-02", "2026-03-02")
        self.assertEqual((report["sales_count"], report["average_sale"]), (0, 0))
        self.assertEqual(report["best_sellers"], [])

    def test_wrong_ranges_are_refused(self) -> None:
        self.assertIn("date_to", self.report("2026-03-02", "2026-03-01", 400))
        self.assertIn("date_from", self.report("", "2026-03-01", 400))
        self.assertIn("date_from", self.report("2025-01-01", "2026-01-02", 400))
        self.assertEqual(len(self.report("2024-01-01", "2024-12-31")["days"]), 366)
        self.assertEqual(set(self.client.get(URL).data), {"date_from", "date_to"})

    def test_reports_are_for_owners_and_managers(self) -> None:
        days = {"date_from": "2026-03-01", "date_to": "2026-03-01"}
        for role, status in (("manager", 200), ("cashier", 403)):
            self.client.force_authenticate(self.add_member(role, role))
            self.assertEqual(self.client.get(URL, days).status_code, status, role)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(URL, days).status_code, 401)
