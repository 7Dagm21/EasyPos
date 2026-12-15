"""Database models for EasyPOS product inventory."""

from django.db import models


class Product(models.Model):
    """Represents a sellable retail item tracked in inventory."""

    sku = models.CharField(max_length=32, unique=True, db_index=True)
    name = models.CharField(max_length=255)
    category = models.CharField(max_length=100, default="General")
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    stock = models.PositiveIntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(default=5)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["sku"]

    def __str__(self) -> str:
        return f"{self.sku} - {self.name}"
