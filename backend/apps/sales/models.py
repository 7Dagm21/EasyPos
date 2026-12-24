"""Database models for EasyPOS sales and receipts."""

from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.inventory.models import Product


class SaleManager(models.Manager):
    def daily_totals(self, workspace, days: int) -> list[dict]:
        """Sales and money taken on each of the last `days` days, including today.

        `revenue` is also split by payment method.
        """
        today = timezone.localdate()
        first = today - timedelta(days=days - 1)
        zero = Decimal("0.00")
        methods = [method for method, _ in self.model.PAYMENT_CHOICES]
        rows = (
            self.filter(workspace=workspace, created_at__date__gte=first)
            .order_by()  # The default ordering would split the days into single sales.
            .annotate(date=TruncDate("created_at"))
            .values("date")
            .annotate(
                sales_count=Count("id"),
                revenue=Sum("total"),
                **{
                    method: Sum("total", filter=Q(payment_method=method), default=zero)
                    for method in methods
                },
            )
        )
        by_date = {row["date"]: row for row in rows}
        empty = {"sales_count": 0, "revenue": zero, **dict.fromkeys(methods, zero)}
        dates = (first + timedelta(days=offset) for offset in range(days))
        return [by_date.get(date, {"date": date, **empty}) for date in dates]


class Sale(models.Model):
    """Persisted POS checkout transaction."""

    PAYMENT_CASH = "cash"
    PAYMENT_CARD = "card"
    PAYMENT_MOBILE = "mobile"
    PAYMENT_CHOICES = [
        (PAYMENT_CASH, "Cash"),
        (PAYMENT_CARD, "Card"),
        (PAYMENT_MOBILE, "Mobile Money"),
    ]

    workspace = models.ForeignKey(
        "accounts.Workspace",
        on_delete=models.CASCADE,
        related_name="sales",
        null=True,
        blank=True,
    )
    receipt_number = models.CharField(max_length=40, unique=True, db_index=True)
    cashier = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="sales",
    )
    total = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=8, default="ETB")
    payment_method = models.CharField(max_length=20, choices=PAYMENT_CHOICES, default=PAYMENT_CASH)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = SaleManager()

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.receipt_number} ({self.total} {self.currency})"


class SaleItem(models.Model):
    """Line item belonging to a POS Sale."""

    sale = models.ForeignKey(Sale, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="sale_items")
    sku = models.CharField(max_length=32)
    product_name = models.CharField(max_length=255)
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)

    def __str__(self) -> str:
        return f"{self.sku} x{self.quantity}"
