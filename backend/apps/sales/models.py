"""Database models for EasyPOS sales and receipts."""

import uuid
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import models, transaction
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.inventory.models import Product, StockMovement
from apps.reconciliation.models import CashierShift


def new_receipt_number() -> str:
    return f"EPOS-{timezone.now():%Y%m%d%H%M%S}-{uuid.uuid4().hex[:6].upper()}"


class SaleQuerySet(models.QuerySet):
    def matching(self, search: str = "", date_from=None, date_to=None) -> "SaleQuerySet":
        """Narrow to sales by receipt number, customer, or cashier, and by day."""
        sales = self
        if search:
            sales = sales.filter(
                Q(receipt_number__icontains=search)
                | Q(customer_name__icontains=search)
                | Q(cashier__username__icontains=search)
            )
        if date_from:
            sales = sales.filter(created_at__date__gte=date_from)
        if date_to:
            sales = sales.filter(created_at__date__lte=date_to)
        return sales


class SaleManager(models.Manager.from_queryset(SaleQuerySet)):
    @transaction.atomic
    def checkout(self, workspace, cashier, quantities: dict[str, int], **details) -> "Sale":
        """Sell units, given by SKU, at today's prices. When any line fails, nothing is saved."""
        # Locked, so the shift can't close without this sale. Selling also works without one.
        shift = CashierShift.objects.open_for(workspace, cashier).select_for_update().first()
        # Always locked in the same order, so two checkouts can't wait for each other.
        products = {
            product.sku: product
            for product in Product.objects.active()
            .select_for_update()
            .filter(workspace=workspace, sku__in=quantities)
            .order_by("pk")
        }
        for sku, quantity in quantities.items():
            product = products.get(sku)
            if product is None:
                raise ValidationError({"detail": f"There is no product on sale with SKU {sku}."})
            if product.stock < quantity:
                raise ValidationError(
                    {"detail": f"Only {product.stock} of {product.name} in stock, not {quantity}."}
                )

        sale = self.model(
            workspace=workspace,
            cashier=cashier,
            shift=shift,
            receipt_number=new_receipt_number(),
            **details,
        )
        items = [
            SaleItem(
                sale=sale,
                product=products[sku],
                sku=sku,
                product_name=products[sku].name,
                quantity=quantity,
                unit_price=products[sku].unit_price,
                subtotal=products[sku].unit_price * quantity,
            )
            for sku, quantity in quantities.items()
        ]
        sale.total = sum(item.subtotal for item in items)
        sale.save()
        SaleItem.objects.bulk_create(items)
        StockMovement.objects.record_sale(products, quantities, cashier, sale.receipt_number)
        return sale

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
    shift = models.ForeignKey(
        CashierShift,
        on_delete=models.SET_NULL,
        related_name="sales",
        null=True,
        blank=True,
        help_text="Empty when the cashier had no open shift.",
    )
    customer_name = models.CharField(
        max_length=100, blank=True, default="", help_text="Blank for a walk-in customer."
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
