"""Daily sales totals for the charts."""

from datetime import timedelta
from decimal import Decimal

from django.utils import timezone

from apps.accounts.models import Workspace
from apps.sales.models import Sale
from tests.helpers import AccountTestCase

URL = "/api/reconciliation/daily/"


class DailySalesTests(AccountTestCase):
    def sell(self, total: str, method: str = "cash", *, days_ago: int = 0, store=None) -> None:
        sale = Sale.objects.create(
            workspace=store or self.store,
            receipt_number=f"R-{Sale.objects.count()}",
            cashier=self.owner,
            total=Decimal(total),
            payment_method=method,
        )
        Sale.objects.filter(pk=sale.pk).update(
            created_at=timezone.now() - timedelta(days=days_ago)
        )

    def test_totals_are_grouped_by_day_and_payment_method(self) -> None:
        self.sell("100.50")
        self.sell("50.00")
        self.sell("20.00", "card")
        self.sell("70.00", "mobile", days_ago=13)
        self.sell("999.00", days_ago=14)
        other = Workspace.objects.create_with_owner(self.add_user("other"), "Other")
        self.sell("500.00", store=other)

        self.client.force_authenticate(self.owner)
        days = self.client.get(URL).data
        self.assertEqual(len(days), 14)
        self.assertEqual(
            days[-1],
            {
                "date": timezone.localdate().isoformat(),
                "sales_count": 3,
                "revenue": 170.5,
                "cash": 150.5,
                "card": 20.0,
                "mobile": 0.0,
            },
        )
        self.assertEqual((days[0]["sales_count"], days[0]["mobile"]), (1, 70.0))
        self.assertEqual(sum(day["revenue"] for day in days), 240.5)

    def test_only_owners_and_managers_see_sales_totals(self) -> None:
        for role, status in (("manager", 200), ("cashier", 403)):
            self.client.force_authenticate(self.add_member(role, role))
            for url in (URL, "/api/reconciliation/summary/"):
                self.assertEqual(self.client.get(url).status_code, status, (role, url))
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(URL).status_code, 401)
