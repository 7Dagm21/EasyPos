"""Database models for EasyPOS sales and receipts."""

from django.conf import settings
from django.db import models

from apps.inventory.models import Product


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
